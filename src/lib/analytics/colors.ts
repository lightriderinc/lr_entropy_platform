// Categorical series colors, fixed order (validated on the light surface).

export const SERIES_COLORS = [
  "#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17",
  "#6a4ce2", "#ec4647", "#0aa5c2", "#8c564b", "#b5179e", "#5c6b00",
];
export const OVERFLOW_COLOR = "#919191";

/**
 * One color per source id, assigned alphabetically over every id given, so a
 * source keeps its color across charts and when others are filtered out.
 */
export function sourceColors(ids: Iterable<string>): Record<string, string> {
  const sorted = [...new Set(ids)].sort();
  return Object.fromEntries(sorted.map((id, i) => [id, SERIES_COLORS[i] ?? OVERFLOW_COLOR]));
}

/**
 * Source mix slice colors: the border color of each kind's tag on the Sources
 * page (TAG_CLASS in components/sources/SourceStatus.tsx), as hex because SVG
 * fills can't use Tailwind classes. Change both together.
 */
export const KIND_COLORS = {
  QPU: "#9810fa", // purple-600
  QRNG: "#155dfc", // blue-600
  Hardware: "#009966", // emerald-600
  "Public beacon": "#e17100", // amber-600
} as const;
