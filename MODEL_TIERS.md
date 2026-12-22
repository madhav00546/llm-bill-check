# Model tiers

How the 16 models in `lib/models.ts` are placed into quality tiers,
and which tier each task type needs. Placements use the provider's own
positioning on its pricing/model docs where one exists (quoted or
paraphrased, with the source); where a provider gives no positioning,
the placement is my judgment from price and family order, and is
labelled as judgment. Prices are in PRICING_SOURCES.md.

## The three tiers

- **Frontier** — the provider's most capable model. For work where a
  wrong answer is expensive: hard reasoning, complex code, long
  agentic runs.
- **Mid** — the everyday workhorse. Most production chat, RAG,
  summarisation and code assistance.
- **Small** — fast and cheap. Classification, extraction, routing,
  simple transforms, high-volume simple chat.

## Placements by provider

### OpenAI
Source: https://developers.openai.com/api/docs/pricing (2026-12-22)

- Frontier: GPT-6.3 Astra ($8/$40) — top of the price list; judgment
  from family order.
- Mid: GPT-6.2 Sol ($2/$10) — judgment from family order.
- Small: GPT-6 Luna ($0.10/$0.50) — cheapest model on the page;
  judgment from price.

### Anthropic
Source: https://platform.claude.com/docs/en/about-claude/pricing
(2026-12-22), positioning lines quoted from the pricing table.

- Frontier: Claude Fable 5.2 — "for demanding reasoning and
  long-horizon agentic work".
- Mid: Claude Sonnet 5.5 — the Sonnet line is positioned as "the best
  combination of speed and intelligence" (line quoted for Sonnet 5.6;
  5.5 is the same family and price).
- Small: Claude Haiku 5.5 — "for high-volume, latency-sensitive tasks
  such as classification, extraction, and routing".

### Google (Gemini)
Source: https://aistudio.google.com/docs/pricing (2026-12-22),
descriptions paraphrased from each model's section.

- Frontier: Gemini Carbon (`gemini-4-carbon`) — "our most capable
  reasoning model", for complex software engineering, maths/science
  and multi-step agents.
- Mid: Gemini Hydrogen (`gemini-4-hydrogen`) — cutting-edge
  intelligence with speed and efficiency for everyday coding and
  agentic workflows.
- Small: Gemini 3.5 Flash-Lite — "a cost-efficient model, optimized
  for high-volume agentic tasks, translation, and simple data
  processing".

### Mistral
Source: https://docs.mistral.ai/inference/pricing (2026-12-22).
Mistral's pricing page gives no per-model positioning for these three,
so placements are judgment from family order and price.

- Frontier: Mistral Large 4 ($0.70/$2.10) — largest of the three.
- Mid: Mistral Small 4 ($0.15/$0.60).
- Small: Ministral 3 (3B) ($0.10/$0.10) — a 3B edge model.

Judgment note: Mistral's frontier is far cheaper than OpenAI's or
Anthropic's frontier. The tier means "best this provider offers", not
"equal capability across providers" — the app shows the trade-off
text with every recommendation for exactly this reason.

### DeepSeek
Source: https://api-docs.deepseek.com/quick_start/pricing/
(2026-12-22). DeepSeek lists only two models on its own API.

- Frontier: DeepSeek V4 Pro — the larger, pricier of the two.
- Small: DeepSeek Flash (V4.1) — the cheaper, faster of the two.
- No mid tier exists for this provider; the app does not invent one.

### Groq (open-weight GPT-OSS, hosted)
Sources: https://console.groq.com/docs/model/openai/gpt-oss-120b and
https://console.groq.com/docs/model/openai/gpt-oss-20b (2026-12-22),
benchmarks as published on those pages.

- Frontier (of this provider): GPT-OSS 120B — "flagship open-weight
  MoE model"; published benchmarks include MMLU 90.0% and SWE-Bench
  Verified 62.4%. Judgment note: as with Mistral, "frontier" here
  means best this provider offers; the catalog does not claim it
  equals the closed frontier models.
- Small: GPT-OSS 20B — "compact… optimized for cost-efficient
  deployment"; published MMLU 85.3%, SWE-Bench Verified 60.7%.

## Which tier each task needs

This mapping is judgment, informed by the provider positioning above
(Haiku/Flash-Lite for classification and extraction; frontier lines
for demanding reasoning and complex code). The user can override it
per line with the quality requirement (must stay frontier / good
enough / cheapest that works).

| Task type | Default tier | Why |
|---|---|---|
| Classification / extraction | Small | Providers position their small models for exactly this; output is short and checkable. |
| Chat / support | Mid, with routing | Most turns are easy; hard turns keep the mid model. |
| Summarisation | Mid | Needs faithful reading, rarely frontier reasoning. |
| RAG / Q&A | Mid | Retrieval quality usually matters more than model size. |
| Code generation | Mid, frontier for complex work | Everyday code is mid-tier work; hard debugging/architecture is frontier. |
| Agentic | Frontier or mid | Long-horizon agents are what frontier models are sold for; short tool loops can run mid. |

## Routing assumption

For a line on a mid or frontier model, the engine assumes 70% of
requests are "easy" and can go to a small model, 30% stay on the
recommended model. This is an assumption, labelled as such in the
app: most classification, extraction and support traffic is easy,
while a minority of requests genuinely need the bigger model. The
split is not applied to lines that must stay frontier.
