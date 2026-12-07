import { useId } from "react";

export type SupercarProps = {
  bodyColor?: string;
  /** Darker shade used for panel edges and shading. */
  shadeColor?: string;
  stripeColor?: string | null;
  glassColor?: string;
};

/**
 * Top-down artwork of a late-80s wedge supercar (F40-style): boxy body with a
 * wide flat nose, corner headlights, wraparound windscreen, short roof with
 * side-window strips, clear slatted engine cover and an integrated rear wing.
 * Fills its parent box; nose points right (+x).
 *
 * Any replacement car passed to <WelcomeDriftAnimation car={...} /> should
 * follow the same contract: fill 100% of its box, nose to the right.
 */
export default function Supercar({
  bodyColor = "#ef3b39",
  shadeColor = "#a8201f",
  stripeColor = "rgba(255, 255, 255, 0.9)",
  glassColor = "#14181f",
}: SupercarProps) {
  const id = useId().replace(/:/g, "");
  const bodyGrad = `car-body-${id}`;
  const glassGrad = `car-glass-${id}`;
  const engineGrad = `car-engine-${id}`;
  const dark = "#15161a";

  return (
    <svg
      viewBox="0 0 200 90"
      preserveAspectRatio="none"
      width="100%"
      height="100%"
      aria-hidden
    >
      <defs>
        <linearGradient id={bodyGrad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={shadeColor} />
          <stop offset="14%" stopColor={bodyColor} />
          <stop offset="86%" stopColor={bodyColor} />
          <stop offset="100%" stopColor={shadeColor} />
        </linearGradient>
        <linearGradient id={glassGrad} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={glassColor} />
          <stop offset="65%" stopColor={glassColor} />
          <stop offset="100%" stopColor="#3a4452" />
        </linearGradient>
        <radialGradient id={engineGrad} cx="50%" cy="50%" r="60%">
          <stop offset="0%" stopColor="#9aa0a8" />
          <stop offset="55%" stopColor="#4a4f57" />
          <stop offset="100%" stopColor={glassColor} />
        </radialGradient>
      </defs>

      {/* Mirrors, on the doors at the base of the windscreen */}
      <g fill={bodyColor} stroke={shadeColor} strokeWidth="1">
        <path d="M137 6 C138 3 140 2 143 2 C145 2 146 3 145.5 6 Z" />
        <path d="M137 84 C138 87 140 88 143 88 C145 88 146 87 145.5 84 Z" />
      </g>

      {/* Body: boxy, straight-sided, wide nearly flat nose */}
      <path
        d="M6 10 C6 6 8 4 14 4 L60 4 C80 4.5 120 6 150 6 L182 6 C192 6 197 10 198 18 C200 34 200 56 198 72 C197 80 192 84 182 84 L150 84 C120 84 80 85.5 60 86 L14 86 C8 86 6 84 6 80 Z"
        fill={`url(#${bodyGrad})`}
        stroke={shadeColor}
        strokeWidth="1.5"
      />

      {/* Racing stripes (glass areas are drawn over them) */}
      {stripeColor && (
        <g fill={stripeColor}>
          <rect x="6" y="37" width="193" height="4" />
          <rect x="6" y="49" width="193" height="4" />
        </g>
      )}

      {/* Integrated rear wing: separated from the deck by a shadow line */}
      <path d="M15 8 L15 82" stroke={dark} strokeWidth="1.6" opacity="0.7" />
      <path d="M17 8 L17 82" stroke="#fff" strokeWidth="0.6" opacity="0.25" />

      {/* Fender intakes along the rear flanks */}
      <g fill={dark} opacity="0.7">
        <rect x="34" y="6.5" width="22" height="3" rx="1.5" />
        <rect x="34" y="80.5" width="22" height="3" rx="1.5" />
        <rect x="62" y="7" width="12" height="2.5" rx="1.25" />
        <rect x="62" y="80.5" width="12" height="2.5" rx="1.25" />
      </g>

      {/* Clear engine cover: a shield of glass showing the engine through slats */}
      <path
        d="M80 18 C80 16 79 15 77 15 L32 18 C28 18 26 21 26 25 L26 65 C26 69 28 72 32 72 L77 75 C79 75 80 74 80 72 Z"
        fill={`url(#${engineGrad})`}
        stroke={dark}
        strokeWidth="1.5"
      />
      <rect x="40" y="38" width="28" height="14" rx="2" fill="#c3c7cd" opacity="0.55" />
      <g stroke={dark} strokeWidth="2.2" opacity="0.75">
        {[34, 40, 46, 52, 58, 64, 70, 76].map((x) => (
          <line key={x} x1={x} y1={x > 60 ? 17 : 19} x2={x} y2={x > 60 ? 73 : 71} />
        ))}
      </g>

      {/* Side windows: thin strips along the cabin */}
      <g fill={glassColor}>
        <path d="M88 15 L140 11 L142 14.5 L90 19.5 Z" />
        <path d="M88 75 L140 79 L142 75.5 L90 70.5 Z" />
      </g>

      {/* Wraparound windscreen */}
      <path
        d="M120 22 L141 12 C147 24 148 66 141 78 L120 68 C121 56 121 34 120 22 Z"
        fill={`url(#${glassGrad})`}
      />

      {/* Short roof, narrower than the body */}
      <path
        d="M85 22 L120 21 C121 34 121 56 120 69 L85 68 C84 56 84 34 85 22 Z"
        fill={bodyColor}
        stroke={shadeColor}
        strokeWidth="0.8"
      />
      {stripeColor && (
        <g fill={stripeColor}>
          <rect x="84.5" y="37" width="36" height="4" />
          <rect x="84.5" y="49" width="36" height="4" />
        </g>
      )}

      {/* Small rear window between roof and engine cover */}
      <rect x="81" y="23" width="3" height="44" rx="1" fill={glassColor} />

      {/* Bonnet: shut line and two small NACA ducts */}
      <path
        d="M150 9 C153 30 153 60 150 81"
        stroke={shadeColor}
        strokeWidth="0.8"
        fill="none"
      />
      <g fill={dark} opacity="0.7">
        <path d="M168 25 L180 27.5 L168 31 Z" />
        <path d="M168 65 L180 62.5 L168 59 Z" />
      </g>

      {/* Headlights: small dark rectangular lamps tucked into the front corners */}
      <g>
        <path d="M183 9.5 L192 12 L195 22 L184 20 Z" fill={glassColor} />
        <path d="M183 80.5 L192 78 L195 68 L184 70 Z" fill={glassColor} />
        <path d="M186 12 L191 13.5 L192.5 18 L187 17 Z" fill="#f4f7ff" opacity="0.85" />
        <path d="M186 78 L191 76.5 L192.5 72 L187 73 Z" fill="#f4f7ff" opacity="0.85" />
      </g>
    </svg>
  );
}
