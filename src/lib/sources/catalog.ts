import { summarizeSource } from "@/lib/analytics/data";
import { batchBytesFor } from "@/lib/analytics/quality";
import { groupBySource } from "@/lib/analytics/sourceStats";
import { isOnline } from "@/lib/analytics/status";
import { loadDashboard, type QualityPoint, type ReceiptQualityPoint } from "@/lib/dashboard/data";
import { sourceKind, type SourceKind } from "@/lib/dashboard/format";
import {
  isOfferedSource,
  ownRingState,
  POOL_OPTIONS,
  SITE_SOURCES,
  siteSource,
  sourceDisplayName,
  type EntropyCatalog,
  type SiteSource,
  type SourceTag,
} from "@/lib/entropy/modes";
import { getEntropyCatalog } from "./egress";
import type { SourceDetail } from "./ems";
import type { CatalogSource, SourceAccess } from "./filters";

// Server-only. The Sources page list: every source the platform monitors
// (EMS registry, minus simulators and sources silent for 7 days), plus the
// site's own listed sources that EMS doesn't report yet (coming soon, or EMS
// unreachable).

const KIND_TAG: Record<Exclude<SourceKind, "Simulated">, SourceTag> = {
  QPU: "QPU",
  QRNG: "QRNG",
  Hardware: "Hardware RNG",
  "Public beacon": "Beacon",
};

const KIND_DESCRIPTION: Record<Exclude<SourceKind, "Simulated">, string> = {
  QPU: "Quantum processor",
  QRNG: "Quantum random number generator",
  Hardware: "Hardware random number generator",
  "Public beacon": "Public randomness beacon",
};

/** Descriptions for sources that aren't in SITE_SOURCES. */
const DESCRIPTIONS: Record<string, string> = {
  jitter_local_001: "CPU timing jitter",
  hwrng_hq_001: "Host hardware RNG, backup supply for the Highest-quality pool",
  hwrng_qv_001: "Host hardware RNG, backup supply for the Quantum-verified pool",
  nist_beacon_001: "NIST public randomness beacon",
  inmetro_beacon_001: "Inmetro public randomness beacon",
  curby_q_jila_001: "Bell-test certified quantum beacon (CU Boulder)",
  curby_rng_jila_001: "Classical randomness beacon (CU Boulder)",
  mbari_soundscape_001: "Public ocean sound recordings (Monterey Bay)",
  ooi_hydrophone_001: "Public deep-sea hydrophone recordings (Axial Seamount)",
  onc_hydrophone_001: "Public deep-sea hydrophone recordings (Barkley Canyon)",
  ql_lab_001: "Quantum light lab source",
};

const ACCESS_ORDER: Record<SourceAccess, number> = { direct: 0, pools_only: 1, coming_soon: 2 };

const poolName = (tier: string | null | undefined) => POOL_OPTIONS.find((p) => p.id === tier)?.name ?? null;

/** Bytes ready in a source's own ring, from the egress catalogs. */
function ringBytes(id: string, catalog: EntropyCatalog): number | null {
  const single = catalog.sources.find((s) => s.source_id === id && s.state !== "unavailable");
  if (single) return single.bytes_available;
  const multi = catalog.multiSources.find((s) => s.source_id === id && s.bytes_from === "own_ring");
  return multi ? (multi.bytes_available ?? 0) : null;
}

function accessFor(site: SiteSource | undefined, hasRing: boolean, egressDown: boolean): SourceAccess {
  if (site?.comingSoon) return "coming_soon";
  if (site && isOfferedSource(site.id) && (hasRing || egressDown)) return "direct";
  return "pools_only";
}

function base(id: string, site: SiteSource | undefined, kind: Exclude<SourceKind, "Simulated">) {
  return {
    id,
    name: site?.name ?? sourceDisplayName(id),
    alias: site?.alias ?? null,
    tag: site?.tag ?? KIND_TAG[kind],
    description: site?.kind ?? DESCRIPTIONS[id] ?? KIND_DESCRIPTION[kind],
  };
}

type Histories = { snapshots: Map<string, QualityPoint[]>; receipts: Map<string, ReceiptQualityPoint[]> };

function fromLive(
  d: SourceDetail,
  history: Histories,
  catalog: EntropyCatalog,
  egressDown: boolean,
  /** When `d` was fetched from EMS: statuses are judged as of then. */
  asOf: number,
): CatalogSource {
  const site = siteSource(d.sourceId);
  const kind = sourceKind(d.sourceType, d.sourceId) as Exclude<SourceKind, "Simulated">;
  const ring = egressDown ? null : ownRingState(d.sourceId, catalog);
  const access = accessFor(site, ring !== null, egressDown);
  const summary = summarizeSource(
    d,
    history.snapshots.get(d.sourceId) ?? [],
    asOf,
    history.receipts.get(d.sourceId) ?? [],
  );
  const refilling = access === "direct" && isOnline(summary.status) && ring === "empty";

  return {
    ...base(d.sourceId, site, kind),
    ...summary,
    status: refilling ? "refill_pending" : summary.status,
    access,
    pool: poolName(site?.tier ?? d.backstopPool),
    ringBytes: access === "direct" && !egressDown ? ringBytes(d.sourceId, catalog) : null,
    bytesProduced: d.bytesProduced,
    lastSeen: d.lastSeen,
  };
}

/** A listed site source EMS didn't report: coming soon, or of unknown state. */
function fromSite(site: SiteSource, emsDown: boolean): CatalogSource {
  const kind = sourceKind("", site.id) as Exclude<SourceKind, "Simulated">;
  return {
    ...base(site.id, site, kind),
    status: site.comingSoon ? "coming_soon" : emsDown ? "unknown" : "offline",
    access: site.comingSoon ? "coming_soon" : "direct",
    pool: poolName(site.tier),
    ringBytes: null,
    quality: null,
    quality24h: null,
    batchBytes: batchBytesFor(site.id),
    history: [],
    bytesProduced: null,
    produced24h: null,
    lastSeen: null,
    pausedReason: null,
  };
}

export async function getSourceCatalog(): Promise<{ sources: CatalogSource[]; now: number }> {
  const [{ sources: live, qualityHistory, receiptQuality, now, sourcesAt }, catalog] = await Promise.all([
    loadDashboard(),
    getEntropyCatalog(),
  ]);
  const egressDown = !catalog.ok && catalog.sources.length === 0 && catalog.multiSources.length === 0;
  const history: Histories = {
    snapshots: groupBySource(qualityHistory ?? []),
    receipts: groupBySource(receiptQuality ?? []),
  };

  const out = (live ?? []).map((d) => fromLive(d, history, catalog, egressDown, sourcesAt ?? now));
  const listed = new Set(out.map((s) => s.id));
  for (const site of SITE_SOURCES) {
    if (listed.has(site.id)) continue;
    if (site.comingSoon || isOfferedSource(site.id)) out.push(fromSite(site, live === null));
  }

  out.sort(
    (a, b) =>
      ACCESS_ORDER[a.access] - ACCESS_ORDER[b.access] ||
      Number(isOnline(b.status)) - Number(isOnline(a.status)) ||
      a.name.localeCompare(b.name),
  );
  return { sources: out, now };
}
