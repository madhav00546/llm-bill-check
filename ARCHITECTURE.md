# Architecture

## Diagram

```mermaid
flowchart TD
    V[Visitor] -->|manual form| UI[Next.js app - workload form + results]
    V -->|plain English| UI
    UI -->|POST /api/intake| INTAKE[Server route: Gemini extraction]
    INTAKE -->|JSON| VAL[lib/intake.ts - schema validation]
    VAL -->|valid lines, marked inferred| UI
    VAL -->|invalid / timeout| UI
    UI --> COST[lib/cost.ts - deterministic cost engine]
    MODELS[lib/models.ts - 16-model price catalog] --> COST
    COST --> UI
    UI -->|POST /api/report| REPORT[Server route: validate + rate limit]
    REPORT --> DB[(Supabase - reports table, RLS on)]
    DB --> PUB[Public /r/slug page - email/company stripped]
    PUB --> OG[Dynamic OG image - next/og]
```

## Data flow: intake to report

1. The visitor either fills the multi-line workload form directly, or
   describes the workload in plain English. The form persists in
   localStorage across reloads.
2. Plain-English text (capped at 2,000 characters) goes to
   `POST /api/intake`, a server route. The Gemini key never reaches the
   browser. The model returns JSON only; `lib/intake.ts` validates it in
   code — model ids must exist in the catalog, task types and quality
   values must be from the allowed lists, numbers are clamped to sane
   ranges, at most 5 lines. Anything invalid is rejected and the user
   falls back to the manual form. Extracted fields are shown for review
   and editing before any calculation, and inferred values are marked.
3. All cost maths is deterministic code in `lib/cost.ts` over the price
   catalog in `lib/models.ts`. The LLM never calculates savings. Each
   workload line is split into buckets (routing split, then batch split,
   then caching inside each bucket) so levers cannot double-count the
   same token; Meterline's flat 20% committed-capacity discount is
   applied once, last, to the optimised total only.
4. After seeing results, the visitor may leave an email.
   `POST /api/report` validates the email and workload server-side
   (`lib/report.ts`), rate-limits per IP (10 reports/hour), recomputes
   the result on the server rather than trusting the client, and stores
   the report in Supabase with a random 16-hex-character slug.
5. `/r/[slug]` renders the public report with email and company stripped,
   plus a dynamic Open Graph image (`next/og`) showing the savings, so
   shared links preview well.

## Stack rationale

Next.js (App Router) + TypeScript + Tailwind, deployed on Vercel,
Supabase (Postgres) for report storage. One framework covers the page,
the two API routes and the OG image, which keeps a one-person build
simple and explainable. TypeScript types are the contract between the
form, the intake validation and the cost engine — the same
`WorkloadLine` type is validated on intake, priced by the engine, and
re-validated on report save. Tailwind gives a presentable results page
without a component library or template. Vercel deploys on every push to
main, so the live URL always matches the repo. Supabase is a real
Postgres backend with row-level security on; the service-role key is
used server-side only.

## LLM cost and latency bounds

The only LLM call is intake extraction. Input is capped at 2,000
characters and output is a small JSON object, on a low-cost Gemini
model, so one call costs well under a cent at list prices. A hard cap
of 300 intake calls/day is enforced in the route; even at list prices
that stays far below the brief's $5/day ceiling. When the cap is hit, or
the model times out or returns invalid JSON, the manual form still
works — the product is fully usable with AI off. Typical intake latency
is a few seconds; the form path has no network dependency at all.

## Scaling to 10,000 reports/day

The calculator itself is stateless and cheap: pricing a workload is
arithmetic over 16 models, so the page and results scale with Vercel's
edge/serverless capacity. The two stateful points are intake and report
storage. Intake is bounded by the daily cap (raise it deliberately, with
per-IP limits, as usage grows; the per-call cost stays under a cent).
Report writes are one small row each — 10,000/day is trivial for
Postgres; the public report page is read-heavy and cacheable per slug,
and the OG image can be cached at the edge. The in-memory per-IP rate
limit would move to a shared store (e.g. Upstash Redis) once there are
multiple server instances, and email sending would move to a queued
transactional provider. None of this needs a rewrite: the routes are
already separate from the page, and the engine is pure functions.
