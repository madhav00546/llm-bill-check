// Plain-English intake: validation for LLM output.
//
// The LLM only extracts workload fields from a description. It never
// calculates savings — that is lib/cost.ts. Everything the model returns
// is treated as untrusted: model ids must exist in the catalog, task
// types and quality values must be from the allowed lists, and numbers
// are clamped to sane ranges. Anything else is rejected and the user
// falls back to the manual form.

import { MODELS } from "./models";
import type { Quality, TaskType, WorkloadLine } from "./cost";

export const MAX_INTAKE_CHARS = 2000;
export const MAX_INTAKE_LINES = 5;

// Hard daily cap on intake calls, enforced in app/api/intake/route.ts.
// At Gemini 3.5 Flash-Lite list prices, one call costs well under a cent
// (input is capped at MAX_INTAKE_CHARS), so 300 calls/day stays far
// below the brief's $5/day LLM spend cap.
export const DAILY_INTAKE_LIMIT = 300;

export const TASK_TYPE_OPTIONS: { value: TaskType; label: string }[] = [
  { value: "chat", label: "Chat" },
  { value: "classification-extraction", label: "Classification / extraction" },
  { value: "summarisation", label: "Summarisation" },
  { value: "code-generation", label: "Code generation" },
  { value: "rag-qa", label: "RAG / Q&A" },
  { value: "agentic", label: "Agentic" },
];

const TASK_TYPES = TASK_TYPE_OPTIONS.map((option) => option.value);
const QUALITIES: Quality[] = ["frontier", "good-enough", "cheapest"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function clampNumber(
  value: unknown,
  min: number,
  max: number,
): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.min(max, Math.max(min, value));
}

// Shares arrive as 0..1. If the model sends a percent (e.g. 60), treat
// values above 1 up to 100 as percents instead of rejecting the line.
function clampShare(value: unknown): number | null {
  const number = clampNumber(value, 0, 100);
  if (number === null) return null;
  return number > 1 ? number / 100 : number;
}

export function validateIntake(value: unknown): WorkloadLine[] | null {
  if (!isRecord(value) || !Array.isArray(value.lines)) return null;
  if (value.lines.length === 0 || value.lines.length > MAX_INTAKE_LINES) {
    return null;
  }

  const lines: WorkloadLine[] = [];
  for (const [index, raw] of value.lines.entries()) {
    if (!isRecord(raw)) return null;

    const modelId = raw.modelId;
    if (
      typeof modelId !== "string" ||
      !MODELS.some((model) => model.id === modelId)
    ) {
      return null;
    }
    if (!TASK_TYPES.includes(raw.taskType as TaskType)) return null;
    if (!QUALITIES.includes(raw.quality as Quality)) return null;

    const requestsPerMonth = clampNumber(raw.requestsPerMonth, 0, 10_000_000);
    const inputTokensPerRequest = clampNumber(
      raw.inputTokensPerRequest,
      0,
      1_000_000,
    );
    const outputTokensPerRequest = clampNumber(
      raw.outputTokensPerRequest,
      0,
      1_000_000,
    );
    const repeatedPrefixShare = clampShare(raw.repeatedPrefixShare);
    const batchEligibleShare = clampShare(raw.batchEligibleShare);
    if (
      requestsPerMonth === null ||
      inputTokensPerRequest === null ||
      outputTokensPerRequest === null ||
      repeatedPrefixShare === null ||
      batchEligibleShare === null
    ) {
      return null;
    }

    const label =
      typeof raw.label === "string" && raw.label.trim()
        ? raw.label.trim().slice(0, 80)
        : `Use case ${index + 1}`;

    lines.push({
      id: `intake-${Date.now()}-${index}`,
      label,
      taskType: raw.taskType as TaskType,
      modelId,
      requestsPerMonth: Math.round(requestsPerMonth),
      inputTokensPerRequest: Math.round(inputTokensPerRequest),
      outputTokensPerRequest: Math.round(outputTokensPerRequest),
      repeatedPrefixShare,
      batchEligibleShare,
      quality: raw.quality as Quality,
    });
  }
  return lines;
}

// Parse the model's reply text as JSON, then validate it. Code fences
// are stripped because models sometimes add them despite instructions.
export function parseIntakeText(text: string): WorkloadLine[] | null {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  try {
    return validateIntake(JSON.parse(cleaned));
  } catch {
    return null;
  }
}

export function buildIntakePrompt(description: string): string {
  const modelList = MODELS.map(
    (model) => `${model.id} (${model.provider} ${model.name}, ${model.tier})`,
  ).join("\n");
  return [
    "Extract LLM workload lines from the user's description.",
    "Return only JSON matching the schema. Do not calculate costs or savings.",
    "Rules:",
    `- At most ${MAX_INTAKE_LINES} lines, one per distinct use case.`,
    "- modelId must be exactly one of the ids below. If the user names a",
    "  model that is not listed, pick the closest listed model from the",
    "  same provider; if the provider is not listed, pick claude-sonnet-5-5.",
    "- If a number is not stated, estimate it from the description and",
    "  typical values for that task type. Never leave a field out.",
    "- repeatedPrefixShare and batchEligibleShare are fractions from 0 to 1.",
    "- quality: frontier only if the user says they need the best model;",
    "  cheapest only if they say cost matters most; otherwise good-enough.",
    "",
    "Model ids:",
    modelList,
    "",
    "User description:",
    description,
  ].join("\n");
}
