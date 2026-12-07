"use client";

import { COMPARE_BATCH_SIZES, formatBatch, type CompareBatchSize } from "@/lib/analytics/quality";

/** Segmented control choosing the batch size quality is compared at. */
export default function BatchSizeToggle({
  value,
  onChange,
}: {
  value: CompareBatchSize;
  onChange: (v: CompareBatchSize) => void;
}) {
  return (
    <div className="flex items-center gap-2 text-sm text-gray-500">
      <span id="batch-size-label">Compare at</span>
      <div
        role="radiogroup"
        aria-labelledby="batch-size-label"
        className="flex items-center gap-1 default-radius border border-gray-100 p-1"
      >
        {COMPARE_BATCH_SIZES.map((size) => {
          const on = size === value;
          return (
            <button
              key={size}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(size)}
              className={`default-radius px-3 py-1 text-sm tabular-nums transition-colors cursor-pointer ${
                on ? "bg-gray-700 text-white" : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              {formatBatch(size)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
