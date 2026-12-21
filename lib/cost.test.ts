import { describe, expect, it } from "vitest";
import {
  analyseLine,
  analyseWorkload,
  costForModel,
  type WorkloadLine,
} from "./cost";
import { getModel } from "./models";

// 1,000 requests x 1,000 input + 1,000 output tokens = 1M tokens each way.
function line(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: "1",
    label: "Support replies",
    taskType: "chat",
    modelId: "gpt-6-3-astra",
    requestsPerMonth: 1000,
    inputTokensPerRequest: 1000,
    outputTokensPerRequest: 1000,
    repeatedPrefixShare: 0,
    batchEligibleShare: 0,
    quality: "cheapest",
    ...overrides,
  };
}

describe("cost engine", () => {
  it("calculates current cost at plain list price", () => {
    // GPT-6.3 Astra: $8 input + $40 output per 1M tokens.
    expect(analyseLine(line()).currentCost).toBeCloseTo(48);
  });

  it("recommends the cheapest allowed model when quality is cheapest", () => {
    const result = analyseLine(line());
    expect(result.recommendedModel.id).toBe("ministral-3-3b");
    // Ministral: $0.10 + $0.10 = $0.20, minus Meterline 20% = $0.16.
    expect(result.optimisedCost).toBeCloseTo(0.16);
    expect(result.topModels).toHaveLength(3);
  });

  it("prices the repeated-prefix share at the cached rate", () => {
    // Sonnet: half of 1M input at $2, half cached at $0.10 = $1.05.
    const cost = costForModel(
      getModel("claude-sonnet-5-5"),
      1_000_000,
      0,
      0.5,
      0,
    );
    expect(cost).toBeCloseTo(1.05);
  });

  it("never stacks batch and caching where the provider forbids it", () => {
    // Groq GPT-OSS 120B, 100% batch + 100% cached: batch price only,
    // $0.33 x 0.5 = $0.165, not cached x batch = $0.085.
    const cost = costForModel(
      getModel("gpt-oss-120b-groq"),
      1_000_000,
      0,
      1,
      1,
    );
    expect(cost).toBeCloseTo(0.165);
  });

  it("lever savings add up exactly to total savings (no double-counting)", () => {
    const result = analyseLine(
      line({
        repeatedPrefixShare: 1,
        batchEligibleShare: 1,
        quality: "good-enough",
      }),
    );
    const leverSum = Object.values(result.levers).reduce(
      (sum, value) => sum + value,
      0,
    );
    expect(leverSum).toBeCloseTo(result.savings);
    expect(result.savings).toBeLessThanOrEqual(result.currentCost);
    expect(result.optimisedCost).toBeGreaterThanOrEqual(0);
  });

  it("applies Meterline 20% once, last", () => {
    const result = analyseLine(line({ quality: "good-enough" }));
    expect(result.optimisedCost).toBeCloseTo(
      result.costBeforeMeterline * 0.8,
    );
    expect(result.levers.meterline).toBeCloseTo(
      result.costBeforeMeterline * 0.2,
    );
  });

  it("never routes frontier-quality lines down to a small model", () => {
    const result = analyseLine(line({ quality: "frontier" }));
    expect(result.recommendedModel.tier).toBe("flagship");
    expect(result.routingModel).toBeNull();
    expect(result.levers.routing).toBe(0);
  });

  it("adds up a multi-line workload and flags big savings", () => {
    const small = analyseWorkload([line(), line()]);
    expect(small.currentCost).toBeCloseTo(96);
    expect(small.meterlineProminent).toBe(false);

    const big = analyseWorkload([line({ requestsPerMonth: 100_000 })]);
    expect(big.savings).toBeGreaterThan(1000);
    expect(big.meterlineProminent).toBe(true);
    expect(big.alreadyEfficient).toBe(false);
  });
});
