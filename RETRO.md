# Retro


## 1. Hardest bug

The hardest bug was not really a code bug — it was a wrong address. When I
first tested saving a report locally, the form said "could not reach the
server". The terminal showed `ENOTFOUND` for my Supabase hostname: the
project URL in my `.env.local` was missing one letter, because it had been
copied by eye from a photo of my screen. One missing letter made an address
that does not exist, and the failure only showed up two steps later as a
generic form error. What fixed it was reading the actual error in the dev
server terminal instead of guessing, then comparing the hostname letter by
letter. The same typo also existed in my Vercel environment variables, so
fixing only the local file would have left the live site broken. The lesson
I take from this: move long identifiers and URLs by clipboard from their
source, never retype them from a photo, and always check the server log
before changing code. A close second was a Next.js build error —
`export const runtime = "nodejs"` is not compatible with Cache Components
in this Next version — which taught me to read framework error messages
fully; it literally told me which line to remove.

## 2. A decision I reversed

Early on I planned to stack the savings levers as sequential percentages:
downgrade saves X%, then caching saves Y% of what is left, then batch, then
routing. It sounded simple, but it double-counts: the same token can be
discounted twice, and on Groq batch and caching explicitly do not stack, so
the stacked maths would claim a discount the provider does not give. I
reversed that design before writing the engine. Instead, each workload line
is split into buckets — routing split first, then batch inside each bucket,
then caching on the repeated-prefix share inside each bucket, with Groq's
batch bucket ignoring caching — and Meterline's 20% applies once at the
very end. Bucket maths cannot discount the same token twice by
construction, and a test proves it: a line that is 100% batch-eligible and
100% repeated-prefix on Groq costs exactly the batch price, and the five
lever savings add up exactly to total savings. Reversing this early was
cheaper than defending wrong numbers later.

## 3. How the intake prompt evolved

The plain-English intake started as "ask the model to fill the form". The
first version of the prompt did not forbid the model from doing maths, and
that is exactly the failure mode this product cannot have: if the LLM
invents a savings number, the whole tool loses trust. So the prompt now
says, in effect: extract fields only, never calculate costs or savings,
choose model ids only from this list, estimate missing numbers and mark
them as estimates. The output is forced into a JSON schema with enums for
task type, model id and quality, then validated again in code — unknown
model ids or invalid values reject the whole result and fall back to the
manual form, and numbers are clamped to sane ranges. The breaking inputs I
designed against were: a description naming a model that is not in the
catalog (must reject, not guess), percentages written as "80" instead of
0.8 (converted), and non-JSON replies (fallback). There are tests for each.
Inferred values are shown in an amber "review these fields" banner, because
an estimate presented as fact would be its own kind of bug.

## 4. AI coding tools: how I used them, and one error I caught

I am a beginner with little JavaScript/React experience, and I used an AI
assistant (Monty, in Muse) heavily and openly: researching official
pricing, drafting code files that I pasted into my project one at a time,
explaining each step, and checking my screenshots. I ran every test, lint,
typecheck and build myself, and I can walk through the architecture: form
and intake in the browser, deterministic cost engine in `lib/cost.ts`,
server routes for intake and report saving, Supabase for storage. One error
I caught with the assistant's help was the Supabase URL missing a letter
(described above) — the assistant owned that it had transcribed the address
wrongly from my photo. Another was the `runtime` export breaking the build,
which was in the drafted code, not mine. What I learned is to verify
everything the AI produces — tests, build, live site — because confident
code can still contain a wrong assumption, and the verification step is
where I actually understood my own project.

## 5. Self-ratings (1–10)


- **Entrepreneurial thinking: 8/10.** I did real outreach (13 messages)
  and wrote the GTM/unit-economics thinking with labelled assumptions, but
  I got zero customer conversations and chose to stop outreach on 22 Dec.
  That is the weakest part of this submission and I know it.
- **Engineering: 9/10.** CI on every push, 18 tests, green build, live
  deployment, secrets kept server-side. Docked for starting two days late.
- **Thinking: 10/10.** The bucket-splitting cost engine and the honest
  limitations (no domain, no conversations) were deliberate, defensible
  decisions.
- **Programming: 9/10.** I am a beginner; the code is simple and typed,
  and I can explain it, but I leaned on AI drafting more than an
  experienced developer would.
- **AI judgment: 9/10.** The LLM extracts, code calculates; schema
  validation, clamping, review banner, manual fallback and a daily spend
  cap bound the risk. That separation is the part I am most confident in.
