// Deterministic cost engine for LLM Bill Check.
//
// All money maths lives here and nowhere else. The LLM intake only fills
// in workload fields; it never calculates savings. Each workload line is
// split into buckets (routing share, then batch share, then cached share
// inside each bucket) so the same token is never discounted twice.
// Assumptions (labelled in the app and BUILD_LOG.md):
// - Current cost = plain list price, no caching / batch / routing yet.
// - Routing: 70% of requests are "easy" and can use a small model,
//   except frontier-quality lines, which never route down.
// - Cache-write cost is ignored in v1, so caching savings are slightly
//   overstated. Meterline's 20% applies once, last, to the optimised cost.

import { MODELS, getModel, type ModelPrice } from "./models";

export type Quality = "frontier" | "good-enough" | "cheapest";
export type TaskType = "chat" | "classification-extraction" | "summarisation" | "code-generation" | "rag-qa" | "agentic";

export type WorkloadLine = {
  id: string;
  label: string;
  taskType: TaskType;
  modelId: string;
  requestsPerMonth: number;
  inputTokensPerRequest: number;
  outputTokensPerRequest: number;
  repeatedPrefixShare: number; // 0..1 of input tokens that repeat
  batchEligibleShare: number; // 0..1 of requests that can wait 24h
  quality: Quality;
};

export type LeverSavings = {
  downgrade: number;
  caching: number;
  batch: number;
  routing: number;
  meterline: number;
};

export type LineResult = {
  line: WorkloadLine;
  currentModel: ModelPrice;
  recommendedModel: ModelPrice;
  routingModel: ModelPrice | null;
  currentCost: number;
  costBeforeMeterline: number;
  optimisedCost: number; // after Meterline 20%
  savings: number;
  savingsPercent: number;
  levers: LeverSavings;
  topModels: { model: ModelPrice; cost: number }[];
};

const EASY_REQUEST_SHARE = 0.7;
const METERLINE_DISCOUNT = 0.2;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function monthlyTokens(line: WorkloadLine) {
  const requests = Math.max(0, line.requestsPerMonth);
  return {
    input: requests * Math.max(0, line.inputTokensPerRequest),
    output: requests * Math.max(0, line.outputTokensPerRequest),
  };
}

// Cost of given token totals on one model, with caching and batch applied
// by bucket: batch share first, cached share inside each bucket. Where
// batch does not stack with caching (Groq, DeepSeek off-peak), the batch
// bucket pays the normal input price, never batch x cache.
export function costForModel(
  model: ModelPrice,
  inputTokens: number,
  outputTokens: number,
  repeatedPrefixShare: number,
  batchEligibleShare: number,
): number {
  const cachedShare = clamp01(repeatedPrefixShare);
  const batchShare = clamp01(batchEligibleShare);
  const cachedPrice = model.cachedInputPer1M ?? model.inputPer1M;
  const batchMultiplier =
    model.batchDiscount === null ? 1 : 1 - model.batchDiscount;

  function bucketCost(share: number, isBatch: boolean): number {
    if (share === 0) return 0;
    const useCache = !isBatch || model.batchStacksWithCache;
    const inputPrice = useCache
      ? cachedShare * cachedPrice + (1 - cachedShare) * model.inputPer1M
      : model.inputPer1M;
    const multiplier = isBatch ? batchMultiplier : 1;
    const inputCost = (inputTokens * share * inputPrice) / 1_000_000;
    const outputCost =
      (outputTokens * share * model.outputPer1M) / 1_000_000;
    return (inputCost + outputCost) * multiplier;
  }

  return bucketCost(1 - batchShare, false) + bucketCost(batchShare, true);
}

function plainCost(model: ModelPrice, line: WorkloadLine): number {
  const tokens = monthlyTokens(line);
  return costForModel(model, tokens.input, tokens.output, 0, 0);
}

function optimisedModelCost(model: ModelPrice, line: WorkloadLine): number {
  const tokens = monthlyTokens(line);
  return costForModel(
    model,
    tokens.input,
    tokens.output,
    line.repeatedPrefixShare,
    line.batchEligibleShare,
  );
}

function allowedTiers(quality: Quality): ModelPrice["tier"][] {
  if (quality === "frontier") return ["flagship"];
  if (quality === "good-enough") return ["flagship", "mid"];
  return ["flagship", "mid", "small"];
}

export function analyseLine(line: WorkloadLine): LineResult {
  const currentModel = getModel(line.modelId);
  const currentCost = plainCost(currentModel, line);

  // Rank every model the quality setting allows, cheapest optimised first.
  const ranked = MODELS.filter((m) =>
    allowedTiers(line.quality).includes(m.tier),
  )
    .map((model) => ({ model, cost: optimisedModelCost(model, line) }))
    .sort((a, b) => a.cost - b.cost);
  const recommendedModel = ranked[0].model;

  // Lever waterfall: each step is measured after the previous ones, so
  // the five lever savings add up exactly to the total saving.
  const afterDowngrade = plainCost(recommendedModel, line);
  const tokens = monthlyTokens(line);
  const afterCaching = costForModel(
    recommendedModel,
    tokens.input,
    tokens.output,
    line.repeatedPrefixShare,
    0,
  );
  const afterBatch = optimisedModelCost(recommendedModel, line);

  // Routing: easy share to the cheapest small model, but only if it is
  // actually cheaper, and never for frontier-quality lines.
  let routingModel: ModelPrice | null = null;
  let afterRouting = afterBatch;
  if (line.quality !== "frontier") {
    const smallRanked = MODELS.filter((m) => m.tier === "small")
      .map((model) => ({ model, cost: optimisedModelCost(model, line) }))
      .sort((a, b) => a.cost - b.cost);
    const cheapestSmall = smallRanked[0];
    if (cheapestSmall.cost < afterBatch) {
      routingModel = cheapestSmall.model;
      afterRouting =
        (1 - EASY_REQUEST_SHARE) * afterBatch +
        EASY_REQUEST_SHARE * cheapestSmall.cost;
    }
  }

  const optimisedCost = afterRouting * (1 - METERLINE_DISCOUNT);
  const savings = currentCost - optimisedCost;

  return {
    line,
    currentModel,
    recommendedModel,
    routingModel,
    currentCost,
    costBeforeMeterline: afterRouting,
    optimisedCost,
    savings,
    savingsPercent: currentCost === 0 ? 0 : (savings / currentCost) * 100,
    levers: {
      downgrade: currentCost - afterDowngrade,
      caching: afterDowngrade - afterCaching,
      batch: afterCaching - afterBatch,
      routing: afterBatch - afterRouting,
      meterline: afterRouting - optimisedCost,
    },
    topModels: ranked.slice(0, 3),
  };
}

export function analyseWorkload(lines: WorkloadLine[]) {
  const results = lines.map(analyseLine);
  const currentCost = results.reduce((sum, r) => sum + r.currentCost, 0);
  const optimisedCost = results.reduce((sum, r) => sum + r.optimisedCost, 0);
  const savings = currentCost - optimisedCost;
  return {
    results,
    currentCost,
    optimisedCost,
    savings,
    savingsPercent: currentCost === 0 ? 0 : (savings / currentCost) * 100,
    // Brief rules: over $1,000/mo savings, surface Meterline prominently;
    // under $50/mo, say honestly that the setup is already efficient.
    meterlineProminent: savings > 1000,
    alreadyEfficient: savings < 50,
  };
}
