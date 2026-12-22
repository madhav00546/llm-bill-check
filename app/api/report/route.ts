// POST /api/report — save a report and email its link (feature 5).
//
// Abuse protection: input is size-capped and validated in
// lib/report.ts, each IP is rate-limited, and the savings result is
// recomputed here with the deterministic engine (a browser-sent
// result is never trusted). The LLM spend cap lives in the intake
// route; this route makes no LLM calls at all.
//
// Email: sent through Resend when RESEND_API_KEY and
// REPORT_FROM_EMAIL are set. Without a verified domain Resend's test
// sender only delivers to the account owner's own address, so until a
// domain is verified the report still saves and the visitor gets the
// link on screen — email failure never loses the report.

import { analyseWorkload } from "../../../lib/cost";
import { formatUsd } from "../../../lib/format";
import {
  MAX_REPORT_BODY_CHARS,
  makeReportSlug,
  validateReportInput,
} from "../../../lib/report";
import { insertReport } from "../../../lib/supabase-server";

// Per-IP rate limit: 10 reports per hour. In-memory, so it resets on
// redeploy — a documented v1 limitation, same as the intake cap.
const RATE_LIMIT_PER_HOUR = 10;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > RATE_LIMIT_PER_HOUR;
}

async function sendReportEmail(
  email: string,
  reportUrl: string,
  savings: number,
): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.REPORT_FROM_EMAIL;
  if (!apiKey || !from) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: `Your LLM Bill Check report — save ${formatUsd(Math.max(0, savings))}/month`,
        text: [
          "Here is your LLM Bill Check report:",
          reportUrl,
          "",
          "It shows your current estimated cost, the optimised cost, and",
          "where each saving comes from. The public link does not show",
          "your email or company.",
        ].join("\n"),
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  if (rateLimited(ip)) {
    return Response.json(
      { error: "Too many reports from this connection — try again in an hour." },
      { status: 429 },
    );
  }

  const bodyText = await request.text();
  if (bodyText.length > MAX_REPORT_BODY_CHARS) {
    return Response.json({ error: "That report is too large." }, { status: 413 });
  }
  let body: unknown;
  try {
    body = JSON.parse(bodyText);
  } catch {
    return Response.json({ error: "Could not read that report." }, { status: 400 });
  }

  const validated = validateReportInput(body);
  if ("error" in validated) {
    return Response.json({ error: validated.error }, { status: 400 });
  }
  const { email, company, role, spendBand, lines } = validated.input;

  const result = analyseWorkload(lines);
  const slug = makeReportSlug();
  const saved = await insertReport({
    slug,
    email,
    company,
    role,
    spend_band: spendBand,
    workload: lines,
    result,
  });
  if (!saved) {
    return Response.json(
      { error: "Reports are not switched on yet — your results above still work." },
      { status: 503 },
    );
  }

  const origin =
    process.env.NEXT_PUBLIC_SITE_URL ?? new URL(request.url).origin;
  const reportUrl = `${origin.replace(/\/$/, "")}/r/${slug}`;
  const emailSent = await sendReportEmail(email, reportUrl, result.savings);

  return Response.json({ slug, reportUrl, emailSent });
}
