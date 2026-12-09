// Server-only: EMS admin registry calls. The egress (data plane) side lives
// in ./egress.ts. Call these directly from server code, never through this
// app's own /api routes (a server-side fetch to the app's own URL breaks on
// protected preview deployments).

import { baseUrl, getJsonWithRetry } from "./http";

// Production: https://ems.lightriderinc.com (its nginx routes /api/v1 to EMS
// admin). The fallback is the EMS host's admin port directly.
const EMS_ADMIN = baseUrl(process.env.EMS_ADMIN_URL, "http://93.127.215.63:5001");

/** One row of GET /api/v1/sources, as EMS admin sends it (only the fields used here). */
type AdminSourceRow = {
  source_id: string;
  source_type: string;
  status: string; // online | offline | unknown
  quality_score: number; // 0-100
  last_seen?: string | null;
  capabilities?: {
    bytes_produced?: number;
    cloud_jobs?: number;
    /** Tier pool a backstop source tops up (host hardware RNGs). */
    backstop_pool?: string;
    /** Bytes per scored batch, when the collector reports it. */
    batch_bytes?: number;
    settings?: {
      enabled?: boolean;
      budget_cap_bytes?: number | null;
      /** Set by a collector that disabled itself (e.g. upstream API forbidden). */
      auto_disabled_reason?: string;
    };
  } | null;
};

/** A source's registry state at the moment it was read. */
export type SourceDetail = {
  sourceId: string;
  sourceType: string;
  status: string;
  /** ISO timestamp of the collector's last heartbeat, or null if never seen. */
  lastSeen: string | null;
  qualityScore: number;
  /** Operator toggle; a source with no setting is enabled. */
  enabled: boolean;
  /** Cumulative bytes this source has produced (overwritten on each heartbeat). */
  bytesProduced: number;
  /** Cumulative cloud QPU jobs; 0 for non-cloud sources. */
  cloudJobs: number;
  budgetCapBytes: number | null;
  autoDisabledReason: string | null;
  /** Tier pool id suffix a backstop source tops up ("highest_quality"), or null. */
  backstopPool: string | null;
  /** Bytes per scored batch as reported by EMS; null when not reported. */
  batchBytes: number | null;
};

/** GET /api/v1/sources (unauthenticated on EMS admin), with a timeout and one retry. */
async function fetchAdminSources(): Promise<AdminSourceRow[]> {
  const rows = await getJsonWithRetry<AdminSourceRow[]>(`${EMS_ADMIN}/api/v1/sources`);
  if (!Array.isArray(rows)) throw new Error("EMS /api/v1/sources did not return a list");
  return rows;
}

/** Coerce an optional JSON number to a finite, non-negative integer. */
function count(n: unknown): number {
  const v = Number(n ?? 0);
  return Number.isFinite(v) && v > 0 ? Math.trunc(v) : 0;
}

/** Every registered source with its current state. Throws when EMS is unreachable. */
export async function getSourceDetails(): Promise<SourceDetail[]> {
  const rows = await fetchAdminSources();
  return rows.map((s) => {
    const caps = s.capabilities ?? {};
    const settings = caps.settings ?? {};
    return {
      sourceId: s.source_id,
      sourceType: s.source_type,
      status: s.status,
      lastSeen: s.last_seen ?? null,
      qualityScore: Number(s.quality_score) || 0,
      enabled: settings.enabled !== false,
      bytesProduced: count(caps.bytes_produced),
      cloudJobs: count(caps.cloud_jobs),
      budgetCapBytes: settings.budget_cap_bytes ?? null,
      autoDisabledReason: settings.auto_disabled_reason || null,
      backstopPool: typeof caps.backstop_pool === "string" ? caps.backstop_pool : null,
      batchBytes: count(caps.batch_bytes) || null,
    };
  });
}

/** EMS admin registry: source_id -> online? Throws when EMS is unreachable. */
export async function fetchSourceOnline(): Promise<Record<string, boolean>> {
  const rows = await fetchAdminSources();
  return Object.fromEntries(rows.map((s) => [s.source_id, s.status === "online"]));
}
