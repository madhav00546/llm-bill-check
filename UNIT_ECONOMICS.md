# Unit economics

All numbers below are stated assumptions with ranges, not measured facts.
The point is to show what conversion is *needed*, so the funnel can be
judged against a target instead of a hope.

## What a customer is worth

Assumptions: a paying Meterline customer routes committed LLM capacity
through Meterline and saves a flat 20% off list. Meterline's margin is
assumed to be 5–10% of the customer's routed spend (the spread between
the committed rate Meterline negotiates and the 20%-off price the
customer pays). A typical customer from this tool spends $1,000–$5,000/
month on LLM APIs before optimisation; after optimisation the routed
spend is lower, so assume $800–$3,000/month routed.

- Low case: $800/month routed × 5% margin = $40/month = **$480/year**.
- Mid case: $1,500/month routed × 7.5% margin = $112.50/month =
  **$1,350/year**.
- High case: $3,000/month routed × 10% margin = $300/month =
  **$3,600/year**.

Assume average customer lifetime of 18 months (some churn when they
rebuild their stack; some grow). Lifetime value is therefore roughly
$720 (low), $2,025 (mid), $5,400 (high).

## Cost to acquire, per GTM channel

The GTM channels are unpaid, so CAC is mostly time. Assume a loaded cost
of $25/hour for the person running them:

- Build-in-public posts + shared reports: ~10 hours/month producing
  ~40 reports → ~$6 per completed report.
- Community answers: ~10 hours/month producing ~30 reports → ~$8 per
  report.
- Direct founder outreach: ~15 hours/month producing ~30 reports →
  ~$12.50 per report, but these are the most qualified.

Blended: roughly **$9 per completed report**. Hosting and LLM intake
costs are small by design: intake is capped at 300 calls/day on a
low-cost model, far below $5/day even at list prices.

## Conversion needed

Funnel: completed report → sales call → paying customer. Assume
report→call is 5–10% (only reports with large savings get a call; the
tool surfaces Meterline prominently above $1,000/month saved) and
call→paying is 20–30%.

- Per 100 reports: 5–10 calls, 1–3 paying customers.
- Cost per 100 reports: ~$900. So CAC per paying customer is
  **$300–$900**.
- Against mid-case LTV of ~$2,025, that is an LTV:CAC ratio of roughly
  2.3:1 to 6.8:1. The low case ($720 LTV) only works at the good end of
  conversion, which is why the tool pushes small savers to a price-drop
  signup instead of a sales call: a call with a $50/month saver destroys
  the maths.

Break-even conversion: at $9/report and mid-case LTV, the funnel needs
report→paying conversion of about 0.45% just to cover acquisition time,
and about 1.5% for a healthy 3:1 LTV:CAC. That is the number to watch.

## Path to $1M ARR in 18 months

$1M ARR at mid-case $1,350/year per customer needs about 740 paying
customers. At 1–3 paying customers per 100 reports, that is roughly
25,000–74,000 completed reports over 18 months, or about 1,400–4,100
reports/month by the end, growing from the first-100-users base. That
growth cannot come from manual outreach alone; it needs the shared-report
loop and search traffic for "LLM API bill" queries to compound, plus
Meterline's own sales motion attaching a report to every prospect. If
report→paying conversion lands below 1%, the honest conclusion is that
this is a good lead magnet for Meterline's existing pipeline rather than
a standalone $1M ARR channel — still worth running, but judged on
pipeline influenced, not ARR alone.
