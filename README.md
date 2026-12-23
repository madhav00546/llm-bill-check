# LLM Bill Check

A free, no-login web app for engineers and founders who overpay for LLM
APIs. Describe your workload — in a form, or in plain English — and get
a line-by-line breakdown of what you pay now versus what you'd pay with
the right model, prompt caching, batch pricing and routing, with every
number traceable to a published provider price.

**Live:** https://llm-bill-check.vercel.app

## Screenshots and demo

**Demo video:** https://youtu.be/Ie9YyRgexfM

![Home and plain-English intake](docs/screenshot-home.png)

![Savings results with lever breakdown](docs/screenshot-results.png)

![Shareable public report](docs/screenshot-report.png)

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
```

Checks:

```bash
npm test           # Vitest unit tests
npm run lint
npm run typecheck
npm run build
```

### Environment variables

Create `.env.local` (never commit it):

```bash
GEMINI_API_KEY=            # plain-English intake (server-side only)
SUPABASE_URL=              # report storage
SUPABASE_SERVICE_ROLE_KEY= # server-side only, never exposed to browser
```

The app works without `GEMINI_API_KEY` — the manual form is fully
functional with AI off. Without the Supabase variables, results still
calculate; only saving/emailing a report is unavailable.

### Deploy

Push to `main`; Vercel deploys automatically. Set the three environment
variables above in Vercel → Settings → Environments → Production.
GitHub Actions (`.github/workflows/ci.yml`) runs lint, type-check and
tests on every push to main.

## How it works

- **Workload input:** multiple lines across 6 providers / 16 models
  (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, open-weight
  GPT-OSS on Groq). Per line: model, requests/month, average input/output
  tokens, task type, quality requirement, % repeated prefix, % that can
  wait 24h. The form persists across reloads.
- **Plain-English intake:** an LLM extracts workload fields as JSON,
  validated in code against the catalog; inferred values are marked and
  editable; any failure falls back to the manual form. See PROMPTS.md.
- **Cost engine:** deterministic code only — the LLM never does maths.
  Each line is split into buckets (routing, then batch, then caching)
  so levers cannot double-count; Meterline's flat 20% committed-capacity
  discount applies once, last, shown as its own line.
- **Results:** headline current vs optimised spend, annual savings,
  per-line breakdown with reasons, top-3 model options per line, and a
  chart of lever contributions. Savings under $50/month are reported
  honestly as already efficient.
- **Report:** optional email capture after results, stored in Supabase,
  with a shareable public URL (email/company stripped) and a dynamic OG
  image. Honest limitation: transactional email sending is wired in code
  (Resend, enabled by `RESEND_API_KEY` + `REPORT_FROM_EMAIL`) but not
  switched on, because every provider in the brief requires a verified
  domain I own to email real visitors, and I do not own one yet. Until
  then the report is saved and its link is shown on screen, and the UI
  says so plainly instead of pretending an email was sent.

## Decisions

1. **16 models, not 100.** A small catalog I can explain and defend,
   with every price traced to an official pricing page
   (PRICING_SOURCES.md), beats a large catalog nobody can verify.
   DeepSeek has two models because that is all it lists on its own API;
   GPT-OSS on Groq is the open-weight option because it has a public,
   citable price.
2. **Bucket splitting instead of stacking percentages.** Discounts
   applied in sequence double-count the same token. Splitting each line
   into routing → batch → caching buckets makes double-counting
   impossible by construction, and a test proves it.
3. **The LLM extracts, code calculates.** Savings numbers must be
   auditable. The model's JSON is schema-validated, clamped, and shown
   for review; if anything is off, the manual form takes over.
4. **70/30 routing assumption, stated openly.** For lines that don't
   need frontier quality, 70% of requests are assumed easy enough for
   the small model. It is an assumption, labelled as one, not a
   measured fact.
5. **Email after value, never before.** No login, no email wall. The
   report is the lead magnet; asking for an email before showing the
   number would kill completion and trust.

## More docs

ARCHITECTURE.md · BUILD_LOG.md · RETRO.md · TESTS.md ·
PRICING_SOURCES.md · MODEL_TIERS.md · PROMPTS.md · GTM.md ·
UNIT_ECONOMICS.md · CUSTOMER_CONVERSATIONS.md · LANDING_COPY.md ·
METRICS.md
