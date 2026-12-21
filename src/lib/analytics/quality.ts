// Pure quality-score helpers (server and client).
//
// EMS collectors score each batch 0-100 (source-collectors health.py:
// average of a fidelity term and the most-common-value min-entropy). Both
// terms are estimated from the batch itself, so a small batch scores lower
// even when its bytes are perfectly random. Raw scores from sources with
// different batch sizes are therefore not comparable; these helpers put them
// on the same footing.

/**
 * Mean score of perfectly random bytes at each batch size, from a Monte Carlo
 * run of health.py's exact formula (2,000 trials per size up to 8 KiB).
 */
const IDEAL_SCORE: [bytes: number, score: number][] = [
  [64, 64.2],
  [128, 72.8],
  [256, 80.1],
  [384, 83.6],
  [512, 85.6],
  [768, 88.0],
  [1024, 89.5],
  [1536, 91.3],
  [2048, 92.4],
  [2560, 93.2],
  [3072, 93.7],
  [4096, 94.3],
  [6144, 95.3],
  [8192, 95.9],
  [16384, 97.1],
  [32768, 98.0],
  [65536, 98.1],
];

/** Expected score of perfectly random data in a batch of `bytes` (interpolated on log2). */
export function idealScore(bytes: number): number {
  const first = IDEAL_SCORE[0];
  const last = IDEAL_SCORE[IDEAL_SCORE.length - 1];
  if (bytes <= first[0]) return first[1];
  if (bytes >= last[0]) return last[1];
  const x = Math.log2(bytes);
  for (let i = 1; i < IDEAL_SCORE.length; i++) {
    const [b1, s1] = IDEAL_SCORE[i];
    if (bytes <= b1) {
      const [b0, s0] = IDEAL_SCORE[i - 1];
      const f = (x - Math.log2(b0)) / (Math.log2(b1) - Math.log2(b0));
      return s0 + f * (s1 - s0);
    }
  }
  return last[1];
}

/**
 * Bytes per scored batch, from each collector's configured default (EMS
 * source-collectors). Used only when EMS doesn't report `batch_bytes` itself.
 * Sources missing here are left out of batch-size comparisons rather than
 * guessed.
 */
const KNOWN_BATCH_BYTES: Record<string, number> = {
  anu_aws_001: 1024, // anu.py: LR_ANU_LENGTH=1024 uint8 values
  iqm_resonance_001: 2560, // iqm.py: 5 qubits x 4,096 shots
  qispace_kds_001: 4096, // qispace.py: BLOCK_SIZE
  hwrng_hq_001: 4096, // hwrng.py: BLOCK_SIZE
  hwrng_qv_001: 4096,
  rdseed_local_001: 4096, // rdseed.py reuses the hwrng loop
  ql_lab_001: 4096,
  nist_beacon_001: 512, // nist_beacon.py: _EMIT_BYTES
  curby_q_jila_001: 256, // curby.py: _MIN_BATCH_BYTES
  curby_rng_jila_001: 256,
  mbari_soundscape_001: 65536, // hydrophone.py: batch_bytes default
  ooi_hydrophone_001: 65536,
  onc_hydrophone_001: 65536,
};

/** Batch size for a source: EMS's own report first, then the known default; null if unknown. */
export function batchBytesFor(sourceId: string, reported?: number | null): number | null {
  if (reported && reported > 0) return reported;
  return KNOWN_BATCH_BYTES[sourceId] ?? null;
}

/**
 * A score measured on `fromBytes` batches, restated for `toBytes` batches by
 * keeping the source's distance from ideal random data. An approximation,
 * but it removes the batch-size effect that dominates raw differences.
 */
export function scoreAtBatchSize(score: number, fromBytes: number, toBytes: number): number {
  const v = score - idealScore(fromBytes) + idealScore(toBytes);
  return Math.min(100, Math.max(0, v));
}

/** Points below ideal random data at the source's own batch size (negative = above). */
export function gapToIdeal(score: number, batchBytes: number): number {
  return idealScore(batchBytes) - score;
}

/** A source this far below ideal (24 h average) is flagged as low quality. */
export const LOW_QUALITY_GAP = 6;

export const isLowQuality = (score: number, batchBytes: number) => gapToIdeal(score, batchBytes) > LOW_QUALITY_GAP;

/** Batch sizes offered for side-by-side comparison. */
export const COMPARE_BATCH_SIZES = [256, 1024, 4096] as const;
export type CompareBatchSize = (typeof COMPARE_BATCH_SIZES)[number];
export const DEFAULT_COMPARE_BATCH: CompareBatchSize = 4096;

/** One decimal: 93.2 */
export const formatScore = (v: number) => (Math.round(v * 10) / 10).toFixed(1);

/** Batch sizes read as written: "256 B", "1 KiB", "2.5 KiB". */
export function formatBatch(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kib = bytes / 1024;
  return `${Number.isInteger(kib) ? kib : kib.toFixed(1)} KiB`;
}

/** Plain-language read of a score against random data at the same batch size. */
export function qualityVerdict(score: number, batchBytes: number): { tone: "good" | "watch"; text: string } {
  const gap = gapToIdeal(score, batchBytes);
  if (gap <= 1.5) return { tone: "good", text: "In line with perfectly random data at this batch size." };
  const pts = `${formatScore(gap)} points below random data at this batch size`;
  return gap > LOW_QUALITY_GAP
    ? { tone: "watch", text: `${pts}. Worth checking.` }
    : { tone: "good", text: `${pts}, within the normal range.` };
}
