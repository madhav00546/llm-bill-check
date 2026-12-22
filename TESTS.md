# Tests

Run everything with:

```bash
npm test
```

Vitest, unit tests only — they run offline, with no API keys and no
network. CI (`.github/workflows/ci.yml`) runs lint, type-check and
these tests on every push to main.

## Cost engine — `lib/cost.test.ts` (8 tests)

- calculates current cost at plain list price
- recommends the cheapest allowed model when quality is cheapest
  (and returns a top 3)
- prices the repeated-prefix share at the cached input rate
- never stacks batch and caching where the provider forbids it
  (Groq: 100% batch + 100% cached costs exactly the batch price)
- lever savings add up exactly to total savings (no double-counting),
  and savings can never exceed current cost
- applies Meterline 20% once, last
- never routes frontier-quality lines down to a small model
- adds up a multi-line workload and flags big savings

## Formatting — `lib/format.test.ts` (2 tests)

USD formatting for the results page (whole dollars for large amounts,
cents where they matter).

## LLM output validation — `lib/intake.test.ts` (4 tests)

- accepts well-formed LLM JSON and returns workload lines
- rejects an unknown model id so the manual form fallback is used
- rejects invalid task types, quality values and non-JSON text
- clamps out-of-range numbers and converts percents to shares

## Report capture validation — `lib/report.test.ts` (4 tests)

- accepts a good email and workload, trimming optional fields
- rejects a bad email and an unknown model
- clamps out-of-range numbers instead of storing them raw
- makes random-looking slugs

## Total

18 tests. The two areas the brief cares most about are covered first:
the cost engine (including the no-double-count proof) and validation of
untrusted LLM output. Report-capture validation is tested because the
server recomputes and stores whatever passes it.
