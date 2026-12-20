// Model price catalog for LLM Bill Check.
//
// Prices are USD per 1M tokens, standard tier, short-context rates,
// checked on PRICES_CHECKED_ON against each provider's official pricing
// page (sourceUrl). They must be re-verified before submission and listed
// in PRICING_SOURCES.md. Assumptions are labelled in ASSUMPTIONS.md /
// BUILD_LOG.md: cache-write cost is ignored in v1, DeepSeek uses peak
// rates for current cost and off-peak rates for the batch-eligible share.

export type Tier = "flagship" | "mid" | "small";

export type ModelPrice = {
  id: string;
  provider: string;
  name: string;
  tier: Tier;
  inputPer1M: number;
  cachedInputPer1M: number | null; // null = no caching offered
  outputPer1M: number;
  batchDiscount: number | null; // 0.5 = half price, null = no batch
  batchStacksWithCache: boolean;
  sourceUrl: string;
};

export const PRICES_CHECKED_ON = "2026-12-20";

export const MODELS: ModelPrice[] = [
  // OpenAI
  { id: "gpt-6-3-astra", provider: "OpenAI", name: "GPT-6.3 Astra", tier: "flagship", inputPer1M: 8, cachedInputPer1M: 0.4, outputPer1M: 40, batchDiscount: 0.5, batchStacksWithCache: true, sourceUrl: "https://developers.openai.com/api/docs/pricing" },
  { id: "gpt-6-2-sol", provider: "OpenAI", name: "GPT-6.2 Sol", tier: "mid", inputPer1M: 2, cachedInputPer1M: 0.1, outputPer1M: 10, batchDiscount: 0.5, batchStacksWithCache: true, sourceUrl: "https://developers.openai.com/api/docs/pricing" },
  { id: "gpt-6-luna", provider: "OpenAI", name: "GPT-6 Luna", tier: "small", inputPer1M: 0.1, cachedInputPer1M: 0.01, outputPer1M: 0.5, batchDiscount: 0.5, batchStacksWithCache: true, sourceUrl: "https://developers.openai.com/api/docs/pricing" },

  // Anthropic
  { id: "claude-fable-5-2", provider: "Anthropic", name: "Claude Fable 5.2", tier: "flagship", inputPer1M: 8, cachedInputPer1M: 0.2, outputPer1M: 40, batchDiscount: 0.5, batchStacksWithCache: true, sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing" },
  { id: "claude-sonnet-5-5", provider: "Anthropic", name: "Claude Sonnet 5.5", tier: "mid", inputPer1M: 2, cachedInputPer1M: 0.1, outputPer1M: 10, batchDiscount: 0.5, batchStacksWithCache: true, sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing" },
  { id: "claude-haiku-5-5", provider: "Anthropic", name: "Claude Haiku 5.5", tier: "small", inputPer1M: 0.1, cachedInputPer1M: 0.01, outputPer1M: 0.5, batchDiscount: 0.5, batchStacksWithCache: true, sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing" },

  // Google
  { id: "gemini-4-carbon", provider: "Google", name: "Gemini 4 Carbon", tier: "flagship", inputPer1M: 4, cachedInputPer1M: 0.2, outputPer1M: 20, batchDiscount: 0.5, batchStacksWithCache: true, sourceUrl: "https://aistudio.google.com/docs/pricing" },
  { id: "gemini-4-hydrogen", provider: "Google", name: "Gemini 4 Hydrogen", tier: "mid", inputPer1M: 1.5, cachedInputPer1M: 0.075, outputPer1M: 7.5, batchDiscount: 0.5, batchStacksWithCache: true, sourceUrl: "https://aistudio.google.com/docs/pricing" },
  { id: "gemini-3-5-flash-lite", provider: "Google", name: "Gemini 3.5 Flash-Lite", tier: "small", inputPer1M: 0.3, cachedInputPer1M: 0.03, outputPer1M: 2.5, batchDiscount: 0.5, batchStacksWithCache: true, sourceUrl: "https://aistudio.google.com/docs/pricing" },

  // Mistral
  { id: "mistral-large-4", provider: "Mistral", name: "Mistral Large 4", tier: "flagship", inputPer1M: 0.7, cachedInputPer1M: 0.07, outputPer1M: 2.1, batchDiscount: 0.5, batchStacksWithCache: true, sourceUrl: "https://docs.mistral.ai/inference/pricing" },
  { id: "mistral-small-4", provider: "Mistral", name: "Mistral Small 4", tier: "mid", inputPer1M: 0.15, cachedInputPer1M: 0.015, outputPer1M: 0.6, batchDiscount: 0.5, batchStacksWithCache: true, sourceUrl: "https://docs.mistral.ai/inference/pricing" },
  { id: "ministral-3-3b", provider: "Mistral", name: "Ministral 3 3B", tier: "small", inputPer1M: 0.1, cachedInputPer1M: 0.01, outputPer1M: 0.1, batchDiscount: 0.5, batchStacksWithCache: true, sourceUrl: "https://docs.mistral.ai/inference/pricing" },

  // DeepSeek lists only two models on its own API, so flagship + small.
  // Peak rates here; batchDiscount 0.5 means off-peak scheduling, and it
  // does not stack with caching in our engine (conservative).
  { id: "deepseek-v4-pro", provider: "DeepSeek", name: "DeepSeek V4 Pro", tier: "flagship", inputPer1M: 1.32, cachedInputPer1M: 0.044, outputPer1M: 3.96, batchDiscount: 0.5, batchStacksWithCache: false, sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing/" },
  { id: "deepseek-flash-v4-1", provider: "DeepSeek", name: "DeepSeek Flash (V4.1)", tier: "small", inputPer1M: 0.3, cachedInputPer1M: 0.006, outputPer1M: 1.2, batchDiscount: 0.5, batchStacksWithCache: false, sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing/" },

  // Groq (open-weight GPT-OSS). Batch and caching do not stack on Groq.
  { id: "gpt-oss-120b-groq", provider: "Groq", name: "GPT-OSS 120B (Groq)", tier: "flagship", inputPer1M: 0.33, cachedInputPer1M: 0.17, outputPer1M: 0.71, batchDiscount: 0.5, batchStacksWithCache: false, sourceUrl: "https://console.groq.com/docs/model/openai/gpt-oss-120b" },
  { id: "gpt-oss-20b-groq", provider: "Groq", name: "GPT-OSS 20B (Groq)", tier: "small", inputPer1M: 0.17, cachedInputPer1M: 0.09, outputPer1M: 0.36, batchDiscount: 0.5, batchStacksWithCache: false, sourceUrl: "https://console.groq.com/docs/model/openai/gpt-oss-20b" },
];

export function getModel(id: string): ModelPrice {
  const model = MODELS.find((m) => m.id === id);
  if (!model) {
    throw new Error(`Unknown model id: ${id}`);
  }
  return model;
}
