# Pricing sources

All prices are USD per 1 million tokens, standard (synchronous) tier,
unless a row says otherwise. Every price below was re-checked on the
provider's official pricing page on **2026-12-22**. The same numbers
live in `lib/models.ts`; if a provider changes a price, update both.

Estimates use short-context rates. Long-context surcharges, regional /
data-residency uplifts, priority/fast tiers and tool charges are out of
scope and are not modelled.

## OpenAI

Source: https://developers.openai.com/api/docs/pricing (checked 2026-12-22)

| Model | Input | Cached input | Cache write (30m) | Output | Batch |
|---|---:|---:|---:|---:|---|
| GPT-6.3 Astra (`gpt-6.3-astra`) | 8.00 | 0.40 | 10.00 | 40.00 | 50% off |
| GPT-6.2 Sol (`gpt-6.2-sol`) | 2.00 | 0.10 | 2.50 | 10.00 | 50% off |
| GPT-6 Luna (`gpt-6-luna`) | 0.10 | 0.01 | 0.125 | 0.50 | 50% off |

Notes: rates above are the short-context rates; the page lists higher
long-context rates. Batch API requests are billed at 50% of the
standard rate. (OpenAI also lists separate background-request
discounts of 30%/40%; this app models the Batch API rate only.)

## Anthropic

Source: https://platform.claude.com/docs/en/about-claude/pricing
(checked 2026-12-22)

| Model | Input | Cache read | Cache write (5m) | Output | Batch |
|---|---:|---:|---:|---:|---|
| Claude Fable 5.2 | 8.00 | 0.20 | 10.00 | 40.00 | 50% off |
| Claude Sonnet 5.5 | 2.00 | 0.10 | 2.50 | 10.00 | 50% off |
| Claude Haiku 5.5 | 0.10 | 0.01 | 0.125 | 0.50 | 50% off |

Notes: cache write is 1.25x input for the 5-minute cache and 2x for
the 1-hour cache; cache multipliers stack with the Batch API discount.
Haiku 5.5 rates above are for prompts up to 100,000 tokens; above that
the page lists 5x rates ($0.50 input / $2.50 output), which this app
does not model.

## Google (Gemini)

Source: https://aistudio.google.com/docs/pricing (checked 2026-12-22),
paid tier, standard service tier.

| Model | Input | Cached input | Output | Batch |
|---|---:|---:|---:|---|
| Gemini Carbon (`gemini-4-carbon`) | 4.00 | 0.20 | 20.00 | 50% off |
| Gemini Hydrogen (`gemini-4-hydrogen`) | 1.50 | 0.075 | 7.50 | 50% off |
| Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`) | 0.30 | 0.03 | 2.50 | 50% off |

Notes: output price includes thinking tokens. Batch prices on the
page are exactly half of standard for all three models. Flash-Lite
context caching also carries a storage charge ($1.00 per 1M tokens per
hour) that this app does not model.

## Mistral

Sources: https://docs.mistral.ai/inference/pricing and
https://docs.mistral.ai/inference/conversations/advanced/prompt-caching
and https://docs.mistral.ai/inference/batch-processing
(checked 2026-12-22)

| Model | Input | Cached input | Output | Batch |
|---|---:|---:|---:|---|
| Mistral Large 4 | 0.70 | 0.07 | 2.10 | 50% off |
| Mistral Small 4 | 0.15 | 0.015 | 0.60 | 50% off |
| Ministral 3 (3B) | 0.10 | 0.01 | 0.10 | 50% off |

Notes: Mistral's pricing page lists a cached-input price only for
Mistral Large 4 ($0.07); Small 4 and Ministral 3 (3B) show a dash.
The 0.015 and 0.01 figures come from Mistral's prompt-caching
documentation, which states cached prompt tokens are billed at 10% of
the standard input price for most models unless the pricing page
lists a different cached price. Batch processing is documented at a
50% discount. Regional inference adds 10% and is not modelled.

## DeepSeek

Source: https://api-docs.deepseek.com/quick_start/pricing/
(checked 2026-12-22)

DeepSeek lists only two models on its own API, so this catalog has a
flagship and a small model for this provider and no mid tier.

| Model | Input (cache miss) | Input (cache hit) | Output |
|---|---:|---:|---:|
| DeepSeek V4 Pro (peak) | 1.32 | 0.044 | 3.96 |
| DeepSeek V4 Pro (off-peak) | 0.66 | 0.022 | 1.98 |
| DeepSeek Flash, V4.1 (peak) | 0.30 | 0.006 | 1.20 |
| DeepSeek Flash, V4.1 (off-peak) | 0.15 | 0.003 | 0.60 |

Notes: off-peak rates are half of peak. Peak hours are 01:00-04:00 and
06:00-10:00 UTC, Monday-Friday (excluding Chinese public holidays).
This app prices current cost at peak rates (conservative) and treats
the batch-eligible share as off-peak scheduling at half price, rather
than claiming a DeepSeek batch API.

## Groq (open-weight, hosted)

Sources: https://console.groq.com/docs/model/openai/gpt-oss-120b,
https://console.groq.com/docs/model/openai/gpt-oss-20b and
https://console.groq.com/docs/batch (checked 2026-12-22)

| Model | Input | Cached input | Output | Batch |
|---|---:|---:|---:|---|
| GPT-OSS 120B (`openai/gpt-oss-120b`) | 0.33 | 0.17 | 0.71 | 50% off |
| GPT-OSS 20B (`openai/gpt-oss-20b`) | 0.17 | 0.09 | 0.36 | 50% off |

Notes: GPT-OSS is the open-weight family in this catalog, served by
Groq as the hosted provider. Groq's Batch API is a 50% discount and
explicitly does **not** stack with prompt-caching discounts; the cost
engine honours that (a batch bucket on Groq ignores caching).

## Meterline committed-capacity discount

The flat 20% committed-capacity discount is Meterline's own figure
from the assignment brief, not a provider price. It is applied once,
last, to the optimised total only — never to current cost.
