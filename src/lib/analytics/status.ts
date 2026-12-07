// Pure source-status helpers (server and client).
//
// EMS sets a source "online" on every collector heartbeat (every 10 s) but
// rarely sets it back when the collector stops, so its own status overstates
// what is running. Here a source only counts as online while its heartbeats
// are recent.

export type SourceStatusKey =
  | "online"
  | "refill_pending"
  | "not_reporting"
  | "offline"
  | "disabled"
  | "unknown"
  | "coming_soon";

/** Heartbeats older than this mean the collector has stopped. */
export const REPORTING_WINDOW_MS = 5 * 60 * 1000;

export function sourceStatus(
  s: { enabled: boolean; status: string; lastSeen: string | null },
  now: number,
): SourceStatusKey {
  if (!s.enabled) return "disabled";
  if (s.status !== "online") return "offline";
  const seen = s.lastSeen ? Date.parse(s.lastSeen) : NaN;
  return !Number.isNaN(seen) && now - seen <= REPORTING_WINDOW_MS ? "online" : "not_reporting";
}

export const isOnline = (k: SourceStatusKey) => k === "online" || k === "refill_pending";

export const STATUS_LABEL: Record<SourceStatusKey, string> = {
  online: "Online",
  refill_pending: "Refill pending",
  not_reporting: "Not reporting",
  offline: "Offline",
  disabled: "Disabled",
  unknown: "Unknown",
  coming_soon: "Coming soon",
};
