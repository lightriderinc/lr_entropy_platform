import type { SourceStatusKey } from "@/lib/analytics/status";
import type { SourceTag } from "@/lib/entropy/modes";

/** How a source can be used: drawn from on its own, only through the shared pools, or not yet. */
export type SourceAccess = "direct" | "pools_only" | "coming_soon";

/** One Sources page entry (lib/sources/catalog.ts). Plain data, safe to send to the client. */
export interface CatalogSource {
  id: string;
  name: string;
  /** Short developer-API name ("anu"), when the source has one. */
  alias: string | null;
  tag: SourceTag;
  description: string;
  status: SourceStatusKey;
  access: SourceAccess;
  /** Display name of the tier pool this source feeds, when known. */
  pool: string | null;
  /** Bytes ready in the source's own ring (direct sources only). */
  ringBytes: number | null;
  /** Latest batch score, 0-100; null when not scored. */
  quality: number | null;
  /** Mean score over the last 24 h; null without history. */
  quality24h: number | null;
  /** Bytes per scored batch; null when unknown. */
  batchBytes: number | null;
  /** Scored snapshots over the last 24 h. */
  history: { t: number; q: number }[];
  /** All-time bytes that passed health checks. */
  bytesProduced: number | null;
  /** Bytes that passed health checks in the last 24 h. */
  produced24h: number | null;
  lastSeen: string | null;
  /** Why the collector paused itself, while it is disabled. */
  pausedReason: string | null;
}

export interface SourceFilterState {
  tag: Set<string>;
  status: Set<string>;
  access: Set<string>;
}

export type SourceFilterGroup = keyof SourceFilterState;

export function createEmptyFilters(): SourceFilterState {
  return { tag: new Set(), status: new Set(), access: new Set() };
}

/** The Status filter's three choices, over the finer status keys. */
export function statusGroup(status: SourceStatusKey): "online" | "offline" | "disabled" | null {
  switch (status) {
    case "online":
    case "refill_pending":
      return "online";
    case "not_reporting":
    case "offline":
    case "unknown":
      return "offline";
    case "disabled":
      return "disabled";
    default:
      return null;
  }
}

function matchesQuery(s: CatalogSource, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [s.name, s.id, s.alias ?? "", s.description].some((v) => v.toLowerCase().includes(q));
}

// Groups AND together; values within a group OR together. An empty group
// doesn't constrain anything.
export function filterSources(sources: CatalogSource[], filters: SourceFilterState, query = ""): CatalogSource[] {
  return sources.filter((s) => {
    const group = statusGroup(s.status);
    return (
      (filters.tag.size === 0 || filters.tag.has(s.tag)) &&
      (filters.status.size === 0 || (group !== null && filters.status.has(group))) &&
      (filters.access.size === 0 || filters.access.has(s.access)) &&
      matchesQuery(s, query)
    );
  });
}
