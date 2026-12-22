# Prompts

There is exactly one LLM prompt in this product: the plain-English
intake extractor. The LLM extracts workload fields; it never calculates
costs or savings. All maths is deterministic code in `lib/cost.ts`.

## Intake prompt (built in `lib/intake.ts`, `buildIntakePrompt`)

```text
Extract LLM workload lines from the user's description.
Return only JSON matching the schema. Do not calculate costs or savings.
Rules:
- At most 5 lines, one per distinct use case.
- modelId must be exactly one of the ids below. If the user names a
  model that is not listed, pick the closest listed model from the
  same provider; if the provider is not listed, pick claude-sonnet-5-5.
- If a number is not stated, estimate it from the description and
  typical values for that task type. Never leave a field out.
- repeatedPrefixShare and batchEligibleShare are fractions from 0 to 1.
- quality: frontier only if the user says they need the best model;
  cheapest only if they say cost matters most; otherwise good-enough.

Model ids:
<one line per catalog model: id (provider name, tier)>

User description:
<the visitor's text, capped at 2,000 characters>
```

The model list is generated from `lib/models.ts`, so the prompt can
never offer a model the catalog does not price.

## Output schema

```json
{
  "lines": [
    {
      "label": "string, short use-case name",
      "taskType": "chat | classification-extraction | summarisation | code-generation | rag-qa | agentic",
      "modelId": "one of the catalog ids",
      "requestsPerMonth": "number",
      "inputTokensPerRequest": "number",
      "outputTokensPerRequest": "number",
      "repeatedPrefixShare": "0..1",
      "batchEligibleShare": "0..1",
      "quality": "frontier | good-enough | cheapest"
    }
  ]
}
```

## Validation (why the prompt alone is not trusted)

Everything the model returns is treated as untrusted input and checked
in `lib/intake.ts` before it touches the form:

- The reply must parse as JSON (code fences are stripped first, because
  models add them despite instructions).
- 1–5 lines; every `modelId` must exist in the catalog; `taskType` and
  `quality` must be from the allowed lists. Any failure rejects the
  whole extraction and the user falls back to the manual form.
- Numbers are clamped to sane ranges (requests ≤ 10,000,000/month,
  tokens ≤ 1,000,000/request). Shares sent as percents (e.g. `60`
  instead of `0.6`) are converted rather than rejected.
- Extracted fields are shown to the user for review and editing, with
  inferred values marked, before any calculation runs.

## Rationale

- **Extraction, not calculation.** An LLM doing savings maths would be
  unauditable and occasionally wrong in ways that look right. Keeping
  the model to field extraction means every number on the results page
  can be traced to a price in PRICING_SOURCES.md and a line of code.
- **Estimate, never omit.** Early versions let the model leave unknown
  fields out, which produced half-empty forms. Asking for a typical
  estimate plus marking it as inferred gives the user something editable
  instead of blanks.
- **Closest-model rule.** Users name models that are not in a 16-model
  catalog. Without the rule the model invented ids, which validation
  then rejected, wasting the call. Mapping to the closest listed model
  from the same provider keeps the extraction usable, and the review
  screen lets the user correct it.

## What didn't work

- Asking for prose plus JSON: the prose sometimes contained numbers that
  disagreed with the JSON, confusing the review step. JSON only fixed it.
- Letting shares be "percent or fraction, your choice": the model mixed
  both in one reply. The prompt now demands fractions, and validation
  still converts percents defensively.
- No model list in the prompt: invented model ids, rejected by
  validation, manual-form fallback every time. The generated id list is
  the single most important line in the prompt.
