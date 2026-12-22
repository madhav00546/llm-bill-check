// Public shareable report (feature 6): /r/<slug>
//
// Shows the workload and savings only. Email, company, role and spend
// band are never selected from the database for this page (see
// getPublicReport in lib/supabase-server.ts), so sharing the link
// cannot leak who asked for the report.

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatUsd } from "../../../lib/format";
import { getModel } from "../../../lib/models";
import { getPublicReport } from "../../../lib/supabase-server";
export const instant = false;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const report = await getPublicReport(slug);
  if (!report) return { title: "Report not found — LLM Bill Check" };
  const savings = formatUsd(Math.max(0, report.result.savings));
  const title = `Save ${savings}/month on LLM API costs — LLM Bill Check`;
  const description = `Current estimate ${formatUsd(report.result.currentCost)}/month, optimised ${formatUsd(report.result.optimisedCost)}/month. See where the saving comes from.`;
  return {
    title,
    description,
    openGraph: { title, description, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function ReportPage({ params }: Props) {
  const { slug } = await params;
  const report = await getPublicReport(slug);
  if (!report) notFound();
  const { result } = report;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <p className="text-sm font-medium text-neutral-500">LLM Bill Check report</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">
        You could save {formatUsd(Math.max(0, result.savings))}/month
        {result.currentCost > 0 ? ` (${result.savingsPercent.toFixed(1)}%)` : ""}
      </h1>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">
        Current estimate {formatUsd(result.currentCost)}/month → optimised{" "}
        {formatUsd(result.optimisedCost)}/month. That is{" "}
        {formatUsd(Math.max(0, result.savings) * 12)} saved over a year.
      </p>

      {result.alreadyEfficient ? (
        <p className="mt-4 font-medium">
          Honestly, this setup already looks efficient — under $50/month of
          savings here.
        </p>
      ) : null}
      {result.meterlineProminent ? (
        <p className="mt-4 font-medium">
          Savings this large usually mean committed capacity is worth a
          conversation: Meterline sells the same models at a flat 20% below
          list, already included above.
        </p>
      ) : null}

      <h2 className="mt-8 font-semibold">Per use case</h2>
      <div className="mt-3 space-y-4">
        {result.results.map((lineResult) => (
          <article
            key={lineResult.line.id}
            className="rounded-lg border border-neutral-200 p-4 dark:border-neutral-800"
          >
            <h3 className="font-medium">{lineResult.line.label}</h3>
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
              {lineResult.currentModel.name} → {lineResult.recommendedModel.name}
              {lineResult.routingModel
                ? `, easy requests routed to ${lineResult.routingModel.name}`
                : ""}
              . {formatUsd(lineResult.currentCost)} →{" "}
              {formatUsd(lineResult.optimisedCost)}/month.
            </p>
            <p className="mt-1 text-sm text-neutral-500">
              {lineResult.line.requestsPerMonth.toLocaleString()} requests/month
              on {getModel(lineResult.line.modelId).name}
            </p>
          </article>
        ))}
      </div>

      <p className="mt-8 text-sm">
        <Link href="/" className="font-medium underline">
          Check your own LLM bill — free, no login
        </Link>
      </p>
      <p className="mt-2 text-xs text-neutral-500">
        Estimates from public list prices; assumptions are shown on the home
        page. This public report does not show the email or company of the
        person who created it.
      </p>
    </main>
  );
}
