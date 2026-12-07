import ComingSoonTag from "@/components/ui/ComingSoonTag";
import { STATUS_LABEL, type SourceStatusKey } from "@/lib/analytics/status";
import type { SourceTag } from "@/lib/entropy/modes";
import type { SourceAccess } from "@/lib/sources/filters";

const TAG_CLASS: Record<SourceTag, string> = {
  // Keep the border colors in step with KIND_COLORS in lib/analytics/colors.ts (source mix chart).
  QPU: "text-purple-700 border border-purple-600 bg-purple-100",
  QRNG: "text-blue-700 border border-blue-600 bg-blue-50",
  "Hardware RNG": "text-emerald-600 border border-emerald-600 bg-emerald-50",
  Beacon: "text-amber-700 border border-amber-600 bg-amber-50",
};

export function SourceTagBadge({ tag, muted = false }: { tag: SourceTag; muted?: boolean }) {
  const cls = muted ? "text-gray-400 border border-gray-200 bg-gray-50" : TAG_CLASS[tag];
  return <span className={`whitespace-nowrap text-xs font-medium px-2 py-0.5 rounded ${cls}`}>{tag}</span>;
}

/** Marks sources that can't be drawn from on their own. */
export function AccessBadge({ access }: { access: SourceAccess }) {
  if (access !== "pools_only") return null;
  return (
    <span
      className="whitespace-nowrap rounded border border-gray-200 px-2 py-0.5 text-xs font-medium text-gray-500"
      title="Feeds the shared pools; can't be selected on its own"
    >
      Pools only
    </span>
  );
}

const DOT: Record<Exclude<SourceStatusKey, "coming_soon">, [dot: string, text: string]> = {
  online: ["bg-emerald-500", "text-emerald-700"],
  refill_pending: ["bg-amber-500", "text-amber-700"],
  not_reporting: ["bg-amber-500", "text-amber-700"],
  offline: ["bg-red-500", "text-red-700"],
  disabled: ["bg-gray-400", "text-gray-500"],
  unknown: ["bg-gray-300", "text-gray-400"],
};

export function SourceStatusBadge({ status }: { status: SourceStatusKey }) {
  if (status === "coming_soon") return <ComingSoonTag />;
  const [dot, text] = DOT[status];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium ${text}`}>
      <span className={`h-2 w-2 rounded-full ${dot}`} />
      {STATUS_LABEL[status]}
    </span>
  );
}
