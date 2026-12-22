import { describe, expect, it } from "vitest";
import { makeReportSlug, validateReportInput } from "./report";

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

describe("validateReportInput", () => {
  it("accepts a good email and workload, trimming optional fields", () => {
    const result = validateReportInput({
      email: "  Founder@Example.com ",
      company: "  Acme  ",
      spendBand: "$50–$500/month",
      lines: [goodLine],
    });
    expect("input" in result && result.input.email).toBe("founder@example.com");
    expect("input" in result && result.input.company).toBe("Acme");
    expect("input" in result && result.input.lines).toHaveLength(1);
  });

  it("rejects a bad email and an unknown model", () => {
    expect(validateReportInput({ email: "nope", lines: [goodLine] })).toHaveProperty("error");
    expect(
      validateReportInput({
        email: "a@example.com",
        lines: [{ ...goodLine, modelId: "made-up-model" }],
      }),
    ).toHaveProperty("error");
  });

  it("clamps out-of-range numbers instead of storing them raw", () => {
    const result = validateReportInput({
      email: "a@example.com",
      lines: [{ ...goodLine, requestsPerMonth: 999_999_999, repeatedPrefixShare: 5 }],
    });
    expect("input" in result && result.input.lines[0].requestsPerMonth).toBe(10_000_000);
    expect("input" in result && result.input.lines[0].repeatedPrefixShare).toBe(1);
  });

  it("makes random-looking slugs", () => {
    expect(makeReportSlug()).toMatch(/^[0-9a-f]{16}$/);
    expect(makeReportSlug()).not.toBe(makeReportSlug());
  });
});
