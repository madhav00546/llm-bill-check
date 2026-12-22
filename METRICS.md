# Metrics

## North Star

**Qualified savings reports per week**: completed reports where the
user's current spend is at least $500/month and the identified savings
are at least $200/month (thresholds are assumptions, to be tuned against
real reports). This is a lead-generation asset for Meterline, so it
should be judged on qualified leads produced, not page views or daily
active users — a founder who checks their bill once, gets a big number,
and books a call is a success, and they will never be a "daily active
user". The $500/$200 thresholds keep the metric honest: reports from
people spending $20/month are nice, but they cannot become Meterline
customers at a margin that covers a sales call.

## Three input metrics

1. **Report completion rate** — completed reports ÷ visitors who start
   the form. This measures whether the form asks too much before showing
   value. Target: 25–40% of visitors completing a report.
2. **Email capture rate** — emails captured ÷ completed reports. Email
   is only asked after results, so this measures whether the report was
   valuable enough to trade an address for. Target: 30–50%.
3. **Share rate** — public report URLs shared (or opened by a second
   visitor) ÷ completed reports. This measures whether the results page
   is screenshot-worthy and whether the viral loop in GTM.md exists at
   all. Target: at least 10% in week 1.

## First instrumentation

Keep it boring and privacy-light: server-side counts only, no
third-party trackers. Count form starts, report completions (with spend
and savings bands, never the raw workload), email captures, share-link
opens, and intake usage (plain-English vs manual, and how often intake
falls back). The report table already stores saved reports; add an
aggregate weekly query over it for the North Star, and simple counters
for the three input metrics. Review weekly, in one sitting, against the
targets above.

## Number that would change direction

If, after the first 100 completed reports, **fewer than 10% are
qualified** (current spend ≥ $500/month and savings ≥ $200/month), the
tool is attracting the wrong audience — hobbyists checking tiny bills —
and the direction changes: lead with the margin/trigger framing in
landing copy, target outreach only at products with visible scale, and
consider gating the detailed breakdown behind the email. The opposite
surprise would also change direction: if share rate is above 25%, the
report itself is the channel, and the next build should be share
features (comparison cards, price-drop alerts) before any new calculator
features.
