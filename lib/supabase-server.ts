// Server-only Supabase access for reports, via the REST API.
//
// No extra library: two fetch calls are all we need. The secret key
// (sb_secret_... on new projects, or the legacy service_role JWT)
// bypasses row-level security, so it must only ever run on the server
// and live in environment variables — never in browser code.
//
// Header rule that bites people: new sb_secret_ keys are not JWTs and
// go in the `apikey` header ONLY. Legacy service_role JWTs go in both
// `apikey` and `Authorization: Bearer`.

import type { WorkloadLine } from "./cost";

export type StoredReport = {
  slug: string;
  created_at: string;
  workload: WorkloadLine[];
  result: StoredResult;
};

// The slice of the cost-engine result the public page shows. The full
// result JSON is stored; this type just names what we read back.
export type StoredResult = {
  currentCost: number;
  optimisedCost: number;
  savings: number;
  savingsPercent: number;
  alreadyEfficient: boolean;
  meterlineProminent: boolean;
  results: {
    line: WorkloadLine;
    currentModel: { name: string };
    recommendedModel: { name: string };
    routingModel: { name: string } | null;
    currentCost: number;
    optimisedCost: number;
  }[];
};

function supabaseConfig(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ""), key };
}

function authHeaders(key: string): Record<string, string> {
  return key.startsWith("sb_")
    ? { apikey: key }
    : { apikey: key, Authorization: `Bearer ${key}` };
}

export async function insertReport(row: {
  slug: string;
  email: string;
  company: string | null;
  role: string | null;
  spend_band: string | null;
  workload: WorkloadLine[];
  result: unknown;
}): Promise<boolean> {
  const config = supabaseConfig();
  if (!config) return false;
  const response = await fetch(`${config.url}/rest/v1/reports`, {
    method: "POST",
    headers: {
      ...authHeaders(config.key),
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify(row),
    cache: "no-store",
  });
  return response.ok;
}

// Public read: only slug, date, workload and result are selected.
// Email, company, role and spend band never leave the database here,
// so the shareable page cannot leak them.
export async function getPublicReport(
  slug: string,
): Promise<StoredReport | null> {
  const config = supabaseConfig();
  if (!config || !/^[0-9a-f]{16}$/.test(slug)) return null;
  const query = new URLSearchParams({
    slug: `eq.${slug}`,
    select: "slug,created_at,workload,result",
    limit: "1",
  });
  const response = await fetch(`${config.url}/rest/v1/reports?${query}`, {
    headers: authHeaders(config.key),
    cache: "no-store",
  });
  if (!response.ok) return null;
  const rows = (await response.json()) as StoredReport[];
  return rows[0] ?? null;
}
