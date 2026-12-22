// Dynamic OG image for a shared report link (feature 6).
// Next.js serves this at /r/<slug>/opengraph-image and links it from
// the page metadata automatically. No extra library: ImageResponse
// from next/og renders the JSX below to a 1200x630 PNG.

import { ImageResponse } from "next/og";
import { formatUsd } from "../../../lib/format";
import { getPublicReport } from "../../../lib/supabase-server";

export const alt = "LLM Bill Check savings report";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const report = await getPublicReport(slug);
  const headline = report
    ? `Save ${formatUsd(Math.max(0, report.result.savings))}/month`
    : "LLM Bill Check";
  const subline = report
    ? `${formatUsd(report.result.currentCost)}/month → ${formatUsd(report.result.optimisedCost)}/month on LLM API costs`
    : "See what your LLM API bill could be";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          backgroundColor: "#0a0a0a",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 36, color: "#a3a3a3" }}>LLM Bill Check</div>
        <div style={{ fontSize: 92, fontWeight: 700, marginTop: 24 }}>
          {headline}
        </div>
        <div style={{ fontSize: 40, color: "#d4d4d4", marginTop: 24 }}>
          {subline}
        </div>
      </div>
    ),
    size,
  );
}
