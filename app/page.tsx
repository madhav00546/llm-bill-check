"use client";

// LLM Bill Check home page: workload form + live results.
//
// The form is multi-line (one line per use case), persists to
// localStorage so a refresh does not lose work, and every number on the
// results side comes from the deterministic engine in lib/cost.ts.
// The plain-English intake above the form asks the server route
// (app/api/intake) to extract fields with an LLM; the user reviews and
// edits every inferred field here before trusting the results. If the
// AI is off or fails, this manual form still works on its own.

import { useEffect, useMemo, useState } from "react";
import {
  analyseWorkload,
  type Quality,
  type TaskType,
  type WorkloadLine,
} from "../lib/cost";
import { MAX_INTAKE_CHARS, TASK_TYPE_OPTIONS } from "../lib/intake";
import { SPEND_BANDS } from "../lib/report";
import { MODELS, PRICES_CHECKED_ON } from "../lib/models";
import { formatUsd } from "../lib/format";

const STORAGE_KEY = "llm-bill-check-lines-v1";

const DEFAULT_LINES: WorkloadLine[] = [
  {
    id: "line-1",
    label: "Support replies",
    taskType: "chat",
    modelId: "gpt-6-3-astra",
    requestsPerMonth: 50000,
    inputTokensPerRequest: 2000,
    outputTokensPerRequest: 500,
    repeatedPrefixShare: 0.6,
    batchEligibleShare: 0.2,
    quality: "good-enough",
  },
];

const PROVIDERS = [...new Set(MODELS.map((m) => m.provider))];

const LEVER_LABELS: Record<string, string> = {
  downgrade: "Model downgrade",
  caching: "Prompt caching",
  batch: "Batch pricing",
  routing: "Routing easy requests",
  meterline: "Meterline committed capacity (20%)",
};

function newLine(): WorkloadLine {
  return {
    id: `line-${Date.now()}`,
    label: "New use case",
    taskType: "chat",
    modelId: "claude-sonnet-5-5",
    requestsPerMonth: 10000,
    inputTokensPerRequest: 1000,
    outputTokensPerRequest: 300,
    repeatedPrefixShare: 0.5,
    batchEligibleShare: 0,
    quality: "good-enough",
  };
}

function NumberField(props: {
  id: string;
  label: string;
  value: number;
  min?: number;
  max?: number;
  help?: string;
  onChange: (value: number) => void;
}) {
  return (
    <div>
      <label htmlFor={props.id} className="block text-sm font-medium">
        {props.label}
      </label>
      <input
        id={props.id}
        type="number"
        inputMode="numeric"
        min={props.min ?? 0}
        max={props.max}
        value={props.value}
        onChange={(event) => props.onChange(Number(event.target.value) || 0)}
        className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 dark:border-neutral-700 dark:bg-neutral-900"
      />
      {props.help ? (
        <p className="mt-1 text-xs text-neutral-500">{props.help}</p>
      ) : null}
    </div>
  );
}

export default function Home() {
  const [lines, setLines] = useState<WorkloadLine[]>(DEFAULT_LINES);
  const [loaded, setLoaded] = useState(false);
  const [description, setDescription] = useState("");
  const [intakeBusy, setIntakeBusy] = useState(false);
  const [intakeMessage, setIntakeMessage] = useState<string | null>(null);
  const [inferred, setInferred] = useState(false);
  const [reportEmail, setReportEmail] = useState("");
  const [reportCompany, setReportCompany] = useState("");
  const [reportRole, setReportRole] = useState("");
  const [reportSpendBand, setReportSpendBand] = useState("");
  const [reportBusy, setReportBusy] = useState(false);
  const [reportMessage, setReportMessage] = useState<string | null>(null);
  const [reportUrl, setReportUrl] = useState<string | null>(null);

  // Load saved form once, then save on every change.
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as WorkloadLine[];
        const valid = parsed
          .filter((line) =>
            MODELS.some((model) => model.id === line.modelId),
          )
          // Lines saved before the task-type field existed default to chat.
          .map((line) => ({
            ...line,
            taskType: TASK_TYPE_OPTIONS.some(
              (option) => option.value === line.taskType,
            )
              ? line.taskType
              : ("chat" as TaskType),
          }));
        // One-time load from localStorage, an external system: this
        // setState in an effect is intentional and runs only on mount.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (valid.length > 0) setLines(valid);
      }
    } catch {
      // Corrupt saved data: keep the default example line.
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    }
  }, [lines, loaded]);

  const result = useMemo(() => analyseWorkload(lines), [lines]);

  const leverTotals = useMemo(() => {
    const totals: Record<string, number> = {
      downgrade: 0,
      caching: 0,
      batch: 0,
      routing: 0,
      meterline: 0,
    };
    for (const lineResult of result.results) {
      for (const key of Object.keys(totals)) {
        totals[key] += lineResult.levers[key as keyof typeof lineResult.levers];
      }
    }
    return totals;
  }, [result]);

  const maxLever = Math.max(1, ...Object.values(leverTotals).map(Math.abs));

  async function runIntake() {
    setIntakeBusy(true);
    setIntakeMessage(null);
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description }),
      });
      const data = (await response.json()) as {
        lines?: WorkloadLine[];
        error?: string;
      };
      if (!response.ok || !data.lines || data.lines.length === 0) {
        setIntakeMessage(
          data.error ??
            "AI intake could not read that — the manual form below still works.",
        );
        return;
      }
      setLines(data.lines);
      setInferred(true);
      setIntakeMessage(
        "Filled the form from your description. Please review every field below — token counts and shares are estimates — then check the results.",
      );
    } catch {
      setIntakeMessage(
        "AI intake could not be reached — the manual form below still works.",
      );
    } finally {
      setIntakeBusy(false);
    }
  }

  async function saveReport() {
    setReportBusy(true);
    setReportMessage(null);
    setReportUrl(null);
    try {
      const response = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: reportEmail,
          company: reportCompany,
          role: reportRole,
          spendBand: reportSpendBand,
          lines,
        }),
      });
      const data = (await response.json()) as {
        reportUrl?: string;
        emailSent?: boolean;
        error?: string;
      };
      if (!response.ok || !data.reportUrl) {
        setReportMessage(data.error ?? "Could not save that report — try again.");
        return;
      }
      setReportUrl(data.reportUrl);
      setReportMessage(
        data.emailSent
          ? "Saved — we emailed you the report link. You can also copy it here:"
          : "Saved — here is your shareable report link (email sending is not switched on yet):",
      );
    } catch {
      setReportMessage("Could not reach the server — your results above still work.");
    } finally {
      setReportBusy(false);
    }
  }

  function updateLine(id: string, changes: Partial<WorkloadLine>) {
    setLines((current) =>
      current.map((line) => (line.id === id ? { ...line, ...changes } : line)),
    );
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10">
      <header className="max-w-2xl">
        <h1 className="text-4xl font-bold tracking-tight">LLM Bill Check</h1>
        <p className="mt-3 text-lg text-neutral-600 dark:text-neutral-400">
          See what your LLM API bill could be with a cheaper model, prompt
          caching, batch pricing and routing — with every number shown.
          No login. Results first, email only if you want the report.
        </p>
      </header>

      <section
        aria-label="Describe your workload"
        className="mt-10 rounded-xl border border-neutral-200 p-5 dark:border-neutral-800"
      >
        <h2 className="font-semibold">Describe it in plain English</h2>
        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
          Example: &quot;We run support replies on GPT-6.3 Astra, about
          50,000 a month, each with a long repeated system prompt. Answers
          are short and quality just needs to be good enough.&quot; AI fills
          the form; the savings maths is deterministic and shown below.
        </p>
        <label htmlFor="intake-description" className="sr-only">
          Describe your LLM workload
        </label>
        <textarea
          id="intake-description"
          value={description}
          maxLength={MAX_INTAKE_CHARS}
          rows={4}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="What do you use LLMs for, which model, and roughly how much each month?"
          className="mt-3 w-full rounded-md border border-neutral-300 px-3 py-2 dark:border-neutral-700 dark:bg-neutral-900"
        />
        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            disabled={intakeBusy || description.trim().length < 10}
            onClick={runIntake}
            className="rounded-md bg-neutral-900 px-4 py-2 font-medium text-white disabled:opacity-50 dark:bg-white dark:text-neutral-900"
          >
            {intakeBusy ? "Reading…" : "Fill the form for me"}
          </button>
          <span className="text-xs text-neutral-500">
            {description.length}/{MAX_INTAKE_CHARS} characters
          </span>
        </div>
        {intakeMessage ? (
          <p role="status" className="mt-3 text-sm font-medium">
            {intakeMessage}
          </p>
        ) : null}
      </section>

      <section aria-label="Your workload" className="mt-10 space-y-6">
        {inferred ? (
          <div className="rounded-xl bg-amber-50 p-4 text-sm dark:bg-amber-950">
            <p>
              <strong>Review these AI-filled fields.</strong> Model, volume
              and task type come from your description; token counts and
              shares are estimates. Edit anything that looks wrong — results
              update as you type.
            </p>
            <button
              type="button"
              onClick={() => setInferred(false)}
              className="mt-2 font-medium underline"
            >
              I have checked these
            </button>
          </div>
        ) : null}
        {lines.map((line, index) => (
          <fieldset
            key={line.id}
            className="rounded-xl border border-neutral-200 p-5 dark:border-neutral-800"
          >
            <legend className="px-2 font-semibold">
              Use case {index + 1}
            </legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={`${line.id}-label`}
                  className="block text-sm font-medium"
                >
                  What is it for?
                </label>
                <input
                  id={`${line.id}-label`}
                  type="text"
                  value={line.label}
                  maxLength={80}
                  onChange={(event) =>
                    updateLine(line.id, { label: event.target.value })
                  }
                  className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 dark:border-neutral-700 dark:bg-neutral-900"
                />
              </div>
              <div>
                <label
                  htmlFor={`${line.id}-task`}
                  className="block text-sm font-medium"
                >
                  Task type
                </label>
                <select
                  id={`${line.id}-task`}
                  value={line.taskType}
                  onChange={(event) =>
                    updateLine(line.id, {
                      taskType: event.target.value as TaskType,
                    })
                  }
                  className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 dark:border-neutral-700 dark:bg-neutral-900"
                >
                  {TASK_TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor={`${line.id}-model`}
                  className="block text-sm font-medium"
                >
                  Model you use now
                </label>
                <select
                  id={`${line.id}-model`}
                  value={line.modelId}
                  onChange={(event) =>
                    updateLine(line.id, { modelId: event.target.value })
                  }
                  className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 dark:border-neutral-700 dark:bg-neutral-900"
                >
                  {PROVIDERS.map((provider) => (
                    <optgroup key={provider} label={provider}>
                      {MODELS.filter((m) => m.provider === provider).map(
                        (model) => (
                          <option key={model.id} value={model.id}>
                            {model.name} ({model.tier})
                          </option>
                        ),
                      )}
                    </optgroup>
                  ))}
                </select>
              </div>
              <NumberField
                id={`${line.id}-requests`}
                label="Requests per month"
                value={line.requestsPerMonth}
                onChange={(value) =>
                  updateLine(line.id, { requestsPerMonth: value })
                }
              />
              <div>
                <label
                  htmlFor={`${line.id}-quality`}
                  className="block text-sm font-medium"
                >
                  Quality you need
                </label>
                <select
                  id={`${line.id}-quality`}
                  value={line.quality}
                  onChange={(event) =>
                    updateLine(line.id, {
                      quality: event.target.value as Quality,
                    })
                  }
                  className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 dark:border-neutral-700 dark:bg-neutral-900"
                >
                  <option value="frontier">Frontier — best model only</option>
                  <option value="good-enough">
                    Good enough — mid tier or better
                  </option>
                  <option value="cheapest">Cheapest that works</option>
                </select>
              </div>
              <NumberField
                id={`${line.id}-input`}
                label="Input tokens per request"
                value={line.inputTokensPerRequest}
                onChange={(value) =>
                  updateLine(line.id, { inputTokensPerRequest: value })
                }
              />
              <NumberField
                id={`${line.id}-output`}
                label="Output tokens per request"
                value={line.outputTokensPerRequest}
                onChange={(value) =>
                  updateLine(line.id, { outputTokensPerRequest: value })
                }
              />
              <NumberField
                id={`${line.id}-repeated`}
                label="Repeated prompt share (%)"
                value={Math.round(line.repeatedPrefixShare * 100)}
                max={100}
                help="How much of each prompt is the same system prompt or context every time? That part can be cached."
                onChange={(value) =>
                  updateLine(line.id, {
                    repeatedPrefixShare: Math.min(100, Math.max(0, value)) / 100,
                  })
                }
              />
              <NumberField
                id={`${line.id}-batch`}
                label="Can wait 24 hours (%)"
                value={Math.round(line.batchEligibleShare * 100)}
                max={100}
                help="Share of requests that do not need an instant answer. Those can use batch pricing."
                onChange={(value) =>
                  updateLine(line.id, {
                    batchEligibleShare: Math.min(100, Math.max(0, value)) / 100,
                  })
                }
              />
            </div>
            {lines.length > 1 ? (
              <button
                type="button"
                onClick={() =>
                  setLines((current) =>
                    current.filter((item) => item.id !== line.id),
                  )
                }
                className="mt-4 text-sm font-medium text-red-600 underline"
              >
                Remove this use case
              </button>
            ) : null}
          </fieldset>
        ))}

        <button
          type="button"
          onClick={() => setLines((current) => [...current, newLine()])}
          className="rounded-md border border-neutral-300 px-4 py-2 font-medium dark:border-neutral-700"
        >
          + Add another use case
        </button>
        <p className="text-xs text-neutral-500">
          Your entries are saved in this browser only, so a refresh will not
          lose them.
        </p>
      </section>

      <section
        aria-label="Your savings"
        className="mt-12 rounded-xl bg-neutral-100 p-6 dark:bg-neutral-900"
      >
        <h2 className="text-2xl font-bold">
          You could save {formatUsd(Math.max(0, result.savings))}/month
          {result.currentCost > 0
            ? ` (${result.savingsPercent.toFixed(1)}%)`
            : ""}
        </h2>
        <p className="mt-2 text-neutral-600 dark:text-neutral-400">
          Current estimate {formatUsd(result.currentCost)}/month → optimised{" "}
          {formatUsd(result.optimisedCost)}/month. That is{" "}
          {formatUsd(Math.max(0, result.savings) * 12)} saved over a year.
        </p>

        {result.alreadyEfficient ? (
          <p className="mt-4 font-medium">
            Honestly, your setup already looks efficient — under $50/month of
            savings here. The best next step is a price-drop alert, not a
            migration.
          </p>
        ) : null}
        {result.meterlineProminent ? (
          <p className="mt-4 font-medium">
            Savings this large usually mean committed capacity is worth a
            conversation: Meterline sells the same models at a flat 20% below
            list, already included above.
          </p>
        ) : null}

        <h3 className="mt-8 font-semibold">Where the saving comes from</h3>
        <div className="mt-3 space-y-3">
          {Object.entries(leverTotals).map(([key, value]) => (
            <div key={key}>
              <div className="flex justify-between text-sm">
                <span>{LEVER_LABELS[key]}</span>
                <span>{formatUsd(value)}/month</span>
              </div>
              <div
                className="mt-1 h-3 rounded bg-neutral-200 dark:bg-neutral-800"
                role="img"
                aria-label={`${LEVER_LABELS[key]} saves ${formatUsd(value)} per month`}
              >
                <div
                  className="h-3 rounded bg-emerald-600"
                  style={{
                    width: `${Math.max(0, (value / maxLever) * 100)}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        <h3 className="mt-8 font-semibold">Per use case</h3>
        <div className="mt-3 space-y-4">
          {result.results.map((lineResult) => (
            <article
              key={lineResult.line.id}
              className="rounded-lg bg-white p-4 dark:bg-neutral-950"
            >
              <h4 className="font-medium">{lineResult.line.label}</h4>
              <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
                {lineResult.currentModel.name} →{" "}
                {lineResult.recommendedModel.name}
                {lineResult.routingModel
                  ? `, easy requests routed to ${lineResult.routingModel.name}`
                  : ""}
                . {formatUsd(lineResult.currentCost)} →{" "}
                {formatUsd(lineResult.optimisedCost)}/month.
              </p>
              <p className="mt-2 text-sm">
                Cheapest alternatives:{" "}
                {lineResult.topModels
                  .map(
                    (entry) =>
                      `${entry.model.name} (${entry.model.tier} tier) ${formatUsd(entry.cost)}/month`,
                  )
                  .join(" · ")}
              </p>
            </article>
          ))}
        </div>

        <p className="mt-8 text-xs text-neutral-500">
          Assumptions, labelled honestly: prices are USD list prices checked{" "}
          {PRICES_CHECKED_ON}, short-context rates. Current cost assumes no
          caching, batch or routing yet. Routing assumes 70% of requests are
          easy enough for a small model (never for frontier lines).
          Cache-write cost is ignored in this version, so caching savings are
          slightly overstated.
        </p>
      </section>

      <section
        aria-label="Email my report"
        className="mt-10 rounded-xl border border-neutral-200 p-5 dark:border-neutral-800"
      >
        <h2 className="font-semibold">
          {result.alreadyEfficient
            ? "Get a price-drop alert"
            : "Email me this report"}
        </h2>
        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
          We save this report and send you a shareable link. The public link
          shows the savings only — never your email or company.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="report-email" className="block text-sm font-medium">
              Email
            </label>
            <input
              id="report-email"
              type="email"
              autoComplete="email"
              value={reportEmail}
              onChange={(event) => setReportEmail(event.target.value)}
              className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 dark:border-neutral-700 dark:bg-neutral-900"
            />
          </div>
          <div>
            <label htmlFor="report-company" className="block text-sm font-medium">
              Company (optional)
            </label>
            <input
              id="report-company"
              type="text"
              autoComplete="organization"
              value={reportCompany}
              onChange={(event) => setReportCompany(event.target.value)}
              className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 dark:border-neutral-700 dark:bg-neutral-900"
            />
          </div>
          <div>
            <label htmlFor="report-role" className="block text-sm font-medium">
              Role (optional)
            </label>
            <input
              id="report-role"
              type="text"
              value={reportRole}
              onChange={(event) => setReportRole(event.target.value)}
              className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 dark:border-neutral-700 dark:bg-neutral-900"
            />
          </div>
          <div>
            <label htmlFor="report-spend" className="block text-sm font-medium">
              Current LLM spend (optional)
            </label>
            <select
              id="report-spend"
              value={reportSpendBand}
              onChange={(event) => setReportSpendBand(event.target.value)}
              className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 dark:border-neutral-700 dark:bg-neutral-900"
            >
              <option value="">Prefer not to say</option>
              {SPEND_BANDS.map((band) => (
                <option key={band} value={band}>
                  {band}
                </option>
              ))}
            </select>
          </div>
        </div>
        <button
          type="button"
          onClick={saveReport}
          disabled={reportBusy || !reportEmail.trim()}
          className="mt-4 rounded-md bg-neutral-900 px-4 py-2 font-medium text-white disabled:opacity-50 dark:bg-white dark:text-neutral-900"
        >
          {reportBusy ? "Saving…" : "Save and email my report"}
        </button>
        {reportMessage ? (
          <p className="mt-3 text-sm" role="status">
            {reportMessage}
          </p>
        ) : null}
        {reportUrl ? (
          <p className="mt-1 break-all text-sm">
            <a href={reportUrl} className="font-medium underline">
              {reportUrl}
            </a>
          </p>
        ) : null}
      </section>
    </main>
  );
}
