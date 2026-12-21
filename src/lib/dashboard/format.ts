// Pure display helpers for the Dashboard analytics section (server and client).

const BYTE_UNITS = ["B", "KiB", "MiB", "GiB", "TiB", "PiB"];

/** 1536 -> "1.5 KiB". Binary units, one decimal above bytes. */
export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "-";
  let v = n;
  let i = 0;
  while (v >= 1024 && i < BYTE_UNITS.length - 1) {
    v /= 1024;
    i++;
  }
  return i === 0 ? `${Math.round(v)} B` : `${v.toFixed(1)} ${BYTE_UNITS[i]}`;
}

/** "just now", "4 min ago", "3 h ago", "2 d ago"; "-" when never seen or unparseable. */
export function formatRelative(iso: string | null, now: number): string {
  if (!iso) return "-";
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "-";
  const s = Math.max(0, Math.round((now - then) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.floor(h / 24)} d ago`;
}

export type SourceKind = "QPU" | "QRNG" | "Hardware" | "Public beacon" | "Simulated";

/**
 * EMS source_type (proto SourceType, lowercased: qrng_anu, iqm_resonance,
 * qpu_rigetti, public_beacon, rdseed, ...) to a display kind. The id is
 * checked too, as EMS admin's own dashboard does, so new ids of a known
 * family classify without a code change.
 */
export function sourceKind(sourceType: string, sourceId: string): SourceKind {
  const s = `${sourceType} ${sourceId}`.toLowerCase();
  // "sim_dev_001", "lightrider_qec_sim_001", or a simulated source_type.
  if (/simulat|(^|[\s_])sim(_|$)/.test(s)) return "Simulated";
  // CURBy publishes its randomness as a beacon, like NIST and Inmetro; the
  // public hydrophone archives (MBARI, OOI, ONC) are published data too.
  if (/beacon|curby|hydrophone|mbari_|ooi_|onc_/.test(s)) return "Public beacon";
  if (/qpu|iqm|resonance|ibm|rigetti|ionq|cloud_quantum|qec/.test(s)) return "QPU";
  if (/rdseed|jitter|hwrng|trng|hardware/.test(s)) return "Hardware";
  return "QRNG";
}

export type ValueUnit = "quality" | "bytes" | "count";

/** A chart value in its unit: "87/100", "1.5 MiB", "1,204". */
export function formatValue(v: number, unit: ValueUnit): string {
  if (unit === "bytes") return formatBytes(v);
  if (unit === "quality") return `${Math.round(v * 10) / 10}/100`;
  return Math.round(v).toLocaleString("en-US");
}
