import { useId } from "react";

export type SupercarProps = {
  bodyColor?: string;
  /** Darker shade used for panel edges and shading. */
  shadeColor?: string;
  stripeColor?: string | null;
  glassColor?: string;
};

/**
 * Top-down supercar artwork. Fills its parent box; nose points right (+x).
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
          <stop offset="22%" stopColor={bodyColor} />
          <stop offset="78%" stopColor={bodyColor} />
          <stop offset="100%" stopColor={shadeColor} />
        </linearGradient>
        <linearGradient id={glassGrad} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={glassColor} />
          <stop offset="70%" stopColor={glassColor} />
          <stop offset="100%" stopColor="#3a4452" />
        </linearGradient>
      </defs>

      {/* Tyres (peek out from under the body) */}
      <g fill="#0b0b0c">
        <rect x="30" y="0" width="34" height="14" rx="4" />
        <rect x="30" y="76" width="34" height="14" rx="4" />
        <rect x="140" y="3" width="30" height="12" rx="4" />
        <rect x="140" y="75" width="30" height="12" rx="4" />
      </g>

      {/* Body */}
      <path
        d="M16 12 L62 5 C100 3 130 6 152 10 L180 18 C194 24 198 34 198 45 C198 56 194 66 180 72 L152 80 C130 84 100 87 62 85 L16 78 C8 72 6 60 6 45 C6 30 8 18 16 12 Z"
        fill={`url(#${bodyGrad})`}
        stroke={shadeColor}
        strokeWidth="1.5"
      />

      {/* Racing stripes */}
      {stripeColor && (
        <g fill={stripeColor}>
          <path d="M10 37 L196 37 L197 41 L8 41 Z" />
          <path d="M8 49 L197 49 L196 53 L10 53 Z" />
        </g>
      )}

      {/* Rear wing */}
      <rect x="8" y="10" width="12" height="70" rx="3" fill="#15161a" />
      <rect x="10" y="12" width="3" height="66" rx="1.5" fill="#2c2e35" />

      {/* Engine cover vents */}
      <g stroke="#15161a" strokeWidth="2.5" strokeLinecap="round" opacity="0.75">
        <line x1="34" y1="26" x2="34" y2="64" />
        <line x1="44" y1="24" x2="44" y2="66" />
        <line x1="54" y1="23" x2="54" y2="67" />
        <line x1="64" y1="23" x2="64" y2="67" />
      </g>

      {/* Glass canopy, then roof panel on top leaves windscreen + rear glass visible */}
      <path
        d="M76 21 C100 15 130 17 154 28 C160 36 160 54 154 62 C130 73 100 75 76 69 C70 58 70 32 76 21 Z"
        fill={`url(#${glassGrad})`}
      />
      <path
        d="M90 27 C106 24 124 25 137 31 C140 39 140 51 137 59 C124 65 106 66 90 63 C87 54 87 36 90 27 Z"
        fill={bodyColor}
      />
      {stripeColor && (
        <g fill={stripeColor}>
          <rect x="88" y="37" width="51" height="4" />
          <rect x="88" y="49" width="51" height="4" />
        </g>
      )}

      {/* Mirrors */}
      <g fill={shadeColor}>
        <ellipse cx="146" cy="7" rx="6" ry="4" />
        <ellipse cx="146" cy="83" rx="6" ry="4" />
      </g>

      {/* Headlights */}
      <g fill="#f4f7ff">
        <path d="M178 21 L192 28 L190 32 L176 26 Z" />
        <path d="M178 69 L192 62 L190 58 L176 64 Z" />
      </g>

      {/* Tail lights */}
      <g fill="#ff2a2a">
        <rect x="21" y="16" width="4" height="14" rx="2" />
        <rect x="21" y="60" width="4" height="14" rx="2" />
      </g>
    </svg>
  );
}
