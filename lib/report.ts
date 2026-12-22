// Report lead capture: validation for untrusted browser input.
//
// The browser sends an email plus the workload lines. Everything is
// checked here before it reaches the database, and the savings result
// is always recomputed on the server with lib/cost.ts — a result sent
// by the browser is never trusted or stored.

import { TASK_TYPE_OPTIONS } from "./intake";
import { MODELS } from "./models";
import type { Quality, TaskType, WorkloadLine } from "./cost";

export const MAX_REPORT_LINES = 10;
export const MAX_REPORT_BODY_CHARS = 50_000;

export const SPEND_BANDS = [
  "Under $50/month",
  "$50–$500/month",
  "$500–$5,000/month",
  "Over $5,000/month",
  "Not sure",
] as const;

export type ReportInput = {
  email: string;
  company: string | null;
  role: string | null;
  spendBand: string | null;
  lines: WorkloadLine[];
};

const TASK_TYPES = TASK_TYPE_OPTIONS.map((option) => option.value);
const QUALITIES: Quality[] = ["frontier", "good-enough", "cheapest"];
// Deliberately simple: one @, a dot in the domain, no spaces. The real
// proof an address works is the report email arriving.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function clampNumber(value: unknown, min: number, max: number): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.min(max, Math.max(min, value));
}

function optionalText(value: unknown, maxChars: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().slice(0, maxChars);
  return trimmed ? trimmed : null;
}

export function validateReportInput(
  value: unknown,
): { input: ReportInput } | { error: string } {
  if (!isRecord(value)) return { error: "Please send your email and workload." };

  const email =
    typeof value.email === "string" ? value.email.trim().toLowerCase() : "";
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return { error: "That email address does not look complete." };
  }

  if (!Array.isArray(value.lines) || value.lines.length === 0) {
    return { error: "Add at least one use case before saving a report." };
  }
  if (value.lines.length > MAX_REPORT_LINES) {
    return { error: `Please keep a report to ${MAX_REPORT_LINES} use cases.` };
  }

  const lines: WorkloadLine[] = [];
  for (const [index, raw] of value.lines.entries()) {
    if (!isRecord(raw)) return { error: "One use case could not be read." };
    if (
      typeof raw.modelId !== "string" ||
      !MODELS.some((model) => model.id === raw.modelId)
    ) {
      return { error: "One use case uses a model we do not know." };
    }
    if (!TASK_TYPES.includes(raw.taskType as TaskType)) {
      return { error: "One use case has an unknown task type." };
    }
    if (!QUALITIES.includes(raw.quality as Quality)) {
      return { error: "One use case has an unknown quality setting." };
    }
    const requestsPerMonth = clampNumber(raw.requestsPerMonth, 0, 10_000_000);
    const inputTokens = clampNumber(raw.inputTokensPerRequest, 0, 1_000_000);
    const outputTokens = clampNumber(raw.outputTokensPerRequest, 0, 1_000_000);
    const repeated = clampNumber(raw.repeatedPrefixShare, 0, 1);
    const batch = clampNumber(raw.batchEligibleShare, 0, 1);
    if (
      requestsPerMonth === null ||
      inputTokens === null ||
      outputTokens === null ||
      repeated === null ||
      batch === null
    ) {
      return { error: "One use case has a missing or invalid number." };
    }
    lines.push({
      id: `line-${index + 1}`,
      label: optionalText(raw.label, 80) ?? `Use case ${index + 1}`,
      taskType: raw.taskType as TaskType,
      modelId: raw.modelId,
      requestsPerMonth: Math.round(requestsPerMonth),
      inputTokensPerRequest: Math.round(inputTokens),
      outputTokensPerRequest: Math.round(outputTokens),
      repeatedPrefixShare: repeated,
      batchEligibleShare: batch,
      quality: raw.quality as Quality,
    });
  }

  const spendBand = optionalText(value.spendBand, 40);
  return {
    input: {
      email,
      company: optionalText(value.company, 100),
      role: optionalText(value.role, 100),
      spendBand:
        spendBand && (SPEND_BANDS as readonly string[]).includes(spendBand)
          ? spendBand
          : null,
      lines,
    },
  };
}

// Short random public id for /r/<slug>. Random, not sequential, so
// reports cannot be guessed by counting up.
export function makeReportSlug(): string {
  return crypto.randomUUID().replaceAll("-", "").slice(0, 16);
}
