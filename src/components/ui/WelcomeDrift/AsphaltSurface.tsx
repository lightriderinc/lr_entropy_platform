import { useId } from "react";
import type { DriftConfig } from "./driftConfig";

type AsphaltSurfaceProps = {
  surface: DriftConfig["surface"];
};

/** Static top-down asphalt: base colour, noise grain, painted edge line, vignette. */
export default function AsphaltSurface({ surface }: AsphaltSurfaceProps) {
  const id = useId().replace(/:/g, "");
  const grainId = `asphalt-grain-${id}`;
  const vignetteId = `asphalt-vignette-${id}`;

  return (
    <div aria-hidden className="absolute inset-0">
      <Grain grainId={grainId} vignetteId={vignetteId} surface={surface} />
      {surface.showBorderLine && (
        <div
          className="absolute inset-[14px] rounded-md"
          style={{ border: `5px groove ${surface.lineColor}` }}
        />
      )}
    </div>
  );
}

function Grain({
  grainId,
  vignetteId,
  surface,
}: {
  grainId: string;
  vignetteId: string;
  surface: DriftConfig["surface"];
}) {
  return (
    <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
      <defs>
        <filter id={grainId} x="0" y="0" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency={surface.grainFrequency}
            numOctaves={3}
            stitchTiles="stitch"
            result="noise"
          />
          <feColorMatrix
            in="noise"
            type="matrix"
            values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.6 -0.55"
          />
        </filter>
        <radialGradient id={vignetteId} cx="50%" cy="50%" r="75%">
          <stop offset="55%" stopColor="#000" stopOpacity={0} />
          <stop offset="100%" stopColor="#000" stopOpacity={surface.vignette} />
        </radialGradient>
      </defs>

      <rect width="100%" height="100%" fill={surface.color} />
      <rect
        width="100%"
        height="100%"
        filter={`url(#${grainId})`}
        opacity={surface.grainOpacity}
      />
      {surface.vignette > 0 && (
        <rect width="100%" height="100%" fill={`url(#${vignetteId})`} />
      )}
    </svg>
  );
}
