# Build log

One entry per day, 18–24 December 2026. Hours are honest, including the
two days nothing was done. Commits are on GitHub
(`madhav00546/llm-bill-check`); this log matches that history.

## 2026-12-18

- Hours worked: 0
- What I did: nothing on the assignment. The brief arrived today; I did
  not start.
- Assumptions/decisions: none yet.

## 2026-12-19

- Hours worked: 0
- What I did: nothing on the assignment.
- Assumptions/decisions: none yet. Starting two days late meant commits
  were needed on every remaining day (20–24 Dec) to reach five distinct
  commit days.

## 2026-12-20

- Hours worked: about 4–6
- What I did: set up GitHub, the Next.js + TypeScript project, CI
  (lint/typecheck/tests), and Vercel deployment. Researched and locked a
  16-model, 6-provider price catalog from official pricing pages. Built
  the deterministic cost engine (downgrade, caching, batch, routing,
  Meterline 20%, bucket-splitting so levers cannot double-count) with 8
  cost-engine tests, plus the multi-line workload form with persistence
  and the live results page. Sent 11 outreach messages (X DMs, public
  replies, emails) to founders who publicly document LLM API spend.
- Assumptions/decisions: product name "LLM Bill Check". Small catalog I
  can defend over a large one I cannot. DeepSeek has flagship + small
  only because it lists two models; GPT-OSS on Groq is the open-weight
  option because it has a citable public price. Routing assumes 70% of
  requests are easy. Build on labelled assumptions where customer
  conversations have not yet validated anything; never invent
  conversations or prices.

## 2026-12-21

- Hours worked: about 4–6 hours
- What I did: sent 2 more outreach messages (13 total; no replies).
  Added the task-type field and the plain-English LLM intake: Gemini
  extracts workload fields as JSON, code schema-validates and clamps it,
  inferred fields are shown for review/edit, and any failure falls back
  to the manual form. 14 tests passing; committed and pushed
  (`760ea31`); verified the intake live. Set up Supabase (project +
  `reports` table with row-level security, server-only access) and built
  features 5+6 locally: email capture with rate limiting and
  server-side recomputation, shareable public report URL with
  email/company stripped, dynamic OG image. 18 tests passing; local
  report save and public page verified. Found that all three brief-listed
  email providers require a verified domain I own to email real
  visitors; deferred the domain decision to 22 Dec. (Also completed an
  unrelated internship assessment the same day.)
- Assumptions/decisions: the LLM extracts fields only and never
  calculates savings. Daily intake cap of 300 calls keeps worst-case LLM
  spend far below the brief's $5/day. Email sending stays behind
  environment variables so nothing breaks before the domain decision.

## 2026-12-22

- Hours worked: about 1–2 hours
- What I did: checked for outreach replies (none). Committed and pushed
  features 5+6 (`03680b2`, commit day 3 of 5) after a green local build;
  verified live intake, report save and the public report page. Wrote
  and pushed README, ARCHITECTURE, TESTS and PROMPTS (`2eaeac0`), then
  GTM, UNIT_ECONOMICS, LANDING_COPY and METRICS (`cd74f96`).
  Re-verified all 16 catalog prices against official provider pages for
  PRICING_SOURCES.md — no price had changed since 20 Dec. Also pushed
  PRICING_SOURCES.md, MODEL_TIERS.md, CUSTOMER_CONVERSATIONS.md and
  RETRO.md (with my own self-ratings), added README screenshots
  (home, results, public report), and ran Lighthouse mobile:
  Performance 100, Accessibility 96, Best Practices 100, SEO 100.
  That is 12 of the 13 required docs pushed; only this BUILD_LOG
  remains.
- Assumptions/decisions: **no domain** — email sending stays off and is
  documented honestly in the README (Resend is wired in code and needs a
  verified domain; the report link is shown on screen meanwhile).
  **Skip further customer-conversation outreach** — 13 messages, 0
  replies; CUSTOMER_CONVERSATIONS.md states that honestly with labelled
  assumptions instead of invented interviews.

## 2026-12-23

- Hours worked: about 1–2 hours
- What I did: recorded the demo video of the live site and added the
  demo link to the README, then committed this BUILD_LOG
  (commit day 4 of 5).
- Assumptions/decisions: none new. The demo shows the live site as it
  is; email sending remains documented as needing a verified domain.

## 2026-12-24

- Hours worked: about 1 hour
- What I did: final check of the live site, README links and required
  documents, committed this final BUILD_LOG (commit day 5 of 5), and
  submitted the assignment form before the deadline.
- Assumptions/decisions: none new. Email sending and customer
  conversations remain documented honestly as they are.
