// Server route for the plain-English intake.
//
// The browser sends a short description; this route asks a small Gemini
// model to extract workload fields as JSON, validates the result in
// lib/intake.ts, and returns form lines for the user to review and edit.
// The API key stays on the server. Savings maths never happens here.
//
// Abuse limits: descriptions are capped at MAX_INTAKE_CHARS, output is
// capped, and a daily counter caps total calls (DAILY_INTAKE_LIMIT) so
// LLM spend stays far below $5/day. The counter is in-memory, so it
// resets on redeploy — acceptable for v1, documented in ARCHITECTURE.md.

import { NextResponse } from "next/server";
import {
  DAILY_INTAKE_LIMIT,
  MAX_INTAKE_CHARS,
  TASK_TYPE_OPTIONS,
  buildIntakePrompt,
  parseIntakeText,
} from "../../../lib/intake";
import { MODELS } from "../../../lib/models";


const MODEL = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";

// Daily call counter, kept on globalThis so it survives module reloads
// within one server instance.
const counter = globalThis as typeof globalThis & {
  intakeDay?: string;
  intakeCalls?: number;
};

function dailyLimitReached(): boolean {
  const today = new Date().toISOString().slice(0, 10);
  if (counter.intakeDay !== today) {
    counter.intakeDay = today;
    counter.intakeCalls = 0;
  }
  if ((counter.intakeCalls ?? 0) >= DAILY_INTAKE_LIMIT) return true;
  counter.intakeCalls = (counter.intakeCalls ?? 0) + 1;
  return false;
}

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    lines: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          label: { type: "STRING" },
          taskType: {
            type: "STRING",
            enum: TASK_TYPE_OPTIONS.map((option) => option.value),
          },
          modelId: {
            type: "STRING",
            enum: MODELS.map((model) => model.id),
          },
          requestsPerMonth: { type: "NUMBER" },
          inputTokensPerRequest: { type: "NUMBER" },
          outputTokensPerRequest: { type: "NUMBER" },
          repeatedPrefixShare: { type: "NUMBER" },
          batchEligibleShare: { type: "NUMBER" },
          quality: {
            type: "STRING",
            enum: ["frontier", "good-enough", "cheapest"],
          },
        },
        required: [
          "label",
          "taskType",
          "modelId",
          "requestsPerMonth",
          "inputTokensPerRequest",
          "outputTokensPerRequest",
          "repeatedPrefixShare",
          "batchEligibleShare",
          "quality",
        ],
      },
    },
  },
  required: ["lines"],
};

function friendlyError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: Request) {
  let description: unknown;
  try {
    const body = (await request.json()) as { description?: unknown };
    description = body.description;
  } catch {
    return friendlyError("Please describe your workload in words.", 400);
  }

  if (typeof description !== "string" || description.trim().length < 10) {
    return friendlyError(
      "Please write a sentence or two about your workload first.",
      400,
    );
  }
  if (description.length > MAX_INTAKE_CHARS) {
    return friendlyError(
      `Please keep the description under ${MAX_INTAKE_CHARS} characters.`,
      400,
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return friendlyError(
      "AI intake is not switched on here yet — the manual form below still works.",
      503,
    );
  }
  if (dailyLimitReached()) {
    return friendlyError(
      "AI intake has hit today's limit — the manual form below still works.",
      429,
    );
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [
            { role: "user", parts: [{ text: buildIntakePrompt(description) }] },
          ],
          generationConfig: {
            temperature: 0,
            maxOutputTokens: 1000,
            responseMimeType: "application/json",
            responseSchema: RESPONSE_SCHEMA,
          },
        }),
        signal: AbortSignal.timeout(20_000),
      },
    );

    if (!response.ok) {
      return friendlyError(
        "AI intake could not read that just now — try again, or use the manual form below.",
        502,
      );
    }

    const data = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = (data.candidates?.[0]?.content?.parts ?? [])
      .map((part) => part.text ?? "")
      .join("");
    const lines = parseIntakeText(text);
    if (!lines) {
      return friendlyError(
        "AI intake could not turn that into form fields — try adding your model and rough monthly volume, or use the manual form below.",
        422,
      );
    }

    return NextResponse.json({ lines });
  } catch {
    return friendlyError(
      "AI intake timed out — try again, or use the manual form below.",
      502,
    );
  }
}
