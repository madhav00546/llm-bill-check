import { describe, expect, it } from "vitest";
import { parseIntakeText, validateIntake } from "./intake";

const goodLine = {
  label: "Support replies",
  taskType: "chat",
  modelId: "gpt-6-3-astra",
  requestsPerMonth: 50000,
  inputTokensPerRequest: 2000,
  outputTokensPerRequest: 500,
  repeatedPrefixShare: 0.6,
  batchEligibleShare: 0.2,
  quality: "good-enough",
};

describe("LLM intake validation", () => {
  it("accepts well-formed LLM JSON and returns workload lines", () => {
    const lines = validateIntake({ lines: [goodLine] });
    expect(lines).toHaveLength(1);
    expect(lines?.[0].modelId).toBe("gpt-6-3-astra");
    expect(lines?.[0].taskType).toBe("chat");
    expect(lines?.[0].requestsPerMonth).toBe(50000);
  });

  it("rejects an unknown model id so the manual form fallback is used", () => {
    expect(
      validateIntake({ lines: [{ ...goodLine, modelId: "made-up-model" }] }),
    ).toBeNull();
  });

  it("rejects invalid task types, quality values and non-JSON text", () => {
    expect(
      validateIntake({ lines: [{ ...goodLine, taskType: "poetry" }] }),
    ).toBeNull();
    expect(
      validateIntake({ lines: [{ ...goodLine, quality: "perfect" }] }),
    ).toBeNull();
    expect(parseIntakeText("Sorry, I cannot help with that.")).toBeNull();
    expect(parseIntakeText("{not json")).toBeNull();
  });

  it("clamps out-of-range numbers and converts percents to shares", () => {
    const lines = validateIntake({
      lines: [
        {
          ...goodLine,
          requestsPerMonth: 999_999_999,
          repeatedPrefixShare: 60,
          batchEligibleShare: -5,
        },
      ],
    });
    expect(lines?.[0].requestsPerMonth).toBe(10_000_000);
    expect(lines?.[0].repeatedPrefixShare).toBe(0.6);
    expect(lines?.[0].batchEligibleShare).toBe(0);
  });
});
