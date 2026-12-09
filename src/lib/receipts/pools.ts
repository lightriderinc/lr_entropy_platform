import { POOL_OPTIONS, sourceDisplayName } from "@/lib/entropy/modes";

// The Pool a receipt is listed under on the Receipts page, shared by the
// table, the detail modal, the Pool filter's options (client) and the filter
// query (server). A key is one of:
//
//   <pool_id>        - a preset pool draw ("pool_fastest").
//   custom:multi     - a Custom pool draw blending several sources.
//   source:<source>  - a single-source draw (policy single_source): one
//                      source's own ring, pool_id "pool_src_<source>".
//
// Display only: stored receipts are never rewritten. Keys from before the
// single-source key existed ("custom:<source>") still parse as single source.

export const CUSTOM_MULTI_KEY = "custom:multi";
const CUSTOM_PREFIX = "custom:";
const SOURCE_PREFIX = "source:";
const SOURCE_RING_PREFIX = "pool_src_";

/** A source's own ring pool id, as single-source receipts carry it. */
export function sourceRingPoolId(sourceId: string): string {
  return `${SOURCE_RING_PREFIX}${sourceId}`;
}

/** Receipt policies for a blend of several sources. */
export const MULTI_SOURCE_POLICIES = ["multi_source", "custom_pool"];
export const SINGLE_SOURCE_POLICY = "single_source";

export function receiptPoolKey(policy: string, poolId: string, sources: string[]): string {
  if (MULTI_SOURCE_POLICIES.includes(policy)) return CUSTOM_MULTI_KEY;
  if (policy === SINGLE_SOURCE_POLICY && sources.length > 0) return `${SOURCE_PREFIX}${sources[0]}`;
  // A source's own ring (ems-egress ringset.rs source_pool_id).
  if (poolId.startsWith(SOURCE_RING_PREFIX)) return `${SOURCE_PREFIX}${poolId.slice(SOURCE_RING_PREFIX.length)}`;
  return poolId;
}

export type ParsedPoolKey =
  | { kind: "multi" }
  | { kind: "source"; sourceId: string }
  | { kind: "pool"; poolId: string };

export function parsePoolKey(key: string): ParsedPoolKey {
  if (key === CUSTOM_MULTI_KEY) return { kind: "multi" };
  if (key.startsWith(SOURCE_PREFIX)) return { kind: "source", sourceId: key.slice(SOURCE_PREFIX.length) };
  if (key.startsWith(CUSTOM_PREFIX)) return { kind: "source", sourceId: key.slice(CUSTOM_PREFIX.length) };
  return { kind: "pool", poolId: key };
}

/** Preset pools sort first in the Pool filter, then custom and single-source keys. */
export function isPresetPoolKey(key: string): boolean {
  return parsePoolKey(key).kind === "pool";
}

/** "Fastest pool", "Custom: Multi-source", "Single source: ANU Quantum RNG", else the pool id. */
export function poolKeyLabel(key: string): string {
  const k = parsePoolKey(key);
  if (k.kind === "multi") return "Custom: Multi-source";
  if (k.kind === "source") return `Single source: ${sourceDisplayName(k.sourceId)}`;
  return POOL_OPTIONS.find((p) => p.poolId === k.poolId)?.name ?? k.poolId;
}

/** The Pool label for a signed receipt's own fields (session history, Get Entropy result). */
export function receiptPoolLabel(r: { policy: string; pool_id: string; contributing_sources: string[] }): string {
  return poolKeyLabel(receiptPoolKey(r.policy, r.pool_id, r.contributing_sources ?? []));
}
