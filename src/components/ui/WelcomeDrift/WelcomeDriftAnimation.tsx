"use client";

import { type ReactNode, useEffect, useMemo, useRef } from "react";
import AsphaltSurface from "./AsphaltSurface";
import { drawEffects } from "./drawEffects";
import {
  type DriftConfigOverrides,
  resolveDriftConfig,
} from "./driftConfig";
import {
  type Bounds,
  type Simulation,
  clampToBounds,
  createSimulation,
  stepSimulation,
} from "./driftSimulation";
import Supercar from "./Supercar";

type WelcomeDriftAnimationProps = {
  /** Partial overrides for any value in DEFAULT_DRIFT_CONFIG. */
  config?: DriftConfigOverrides;
  /**
   * The car artwork. Must fill its box and point its nose to the right.
   * Defaults to <Supercar />.
   */
  car?: ReactNode;
  className?: string;
};

/** Fixed physics step, for consistent behaviour across refresh rates. */
const STEP = 1 / 120;
/** Never simulate more than this per frame (e.g. after a tab switch). */
const MAX_FRAME = 0.1;

/**
 * Top-down view of an asphalt lot with a car driving and drifting at random,
 * leaving tire marks that hold for a while and then fade away.
 */
export default function WelcomeDriftAnimation({
  config: overrides,
  car,
  className = "",
}: WelcomeDriftAnimationProps) {
  // Overrides are often passed inline; compare by value so the animation
  // doesn't restart on every parent render.
  const overridesKey = JSON.stringify(overrides ?? {});
  const config = useMemo(
    () => resolveDriftConfig(JSON.parse(overridesKey) as DriftConfigOverrides),
    [overridesKey],
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const carRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const carEl = carRef.current;
    if (!container || !canvas || !carEl) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const bounds: Bounds = { width: 0, height: 0 };
    let sim: Simulation | null = null;

    const placeCar = () => {
      if (!sim) return;
      const { x, y, heading } = sim.car;
      carEl.style.transform = `translate3d(${x - config.car.length / 2}px, ${
        y - config.car.width / 2
      }px, 0) rotate(${heading}rad)`;
      carEl.style.visibility = "visible";
    };

    const resize = () => {
      const rect = container.getBoundingClientRect();
      bounds.width = rect.width;
      bounds.height = rect.height;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!sim) sim = createSimulation(bounds, config);
      else clampToBounds(sim, bounds, config);
      placeCar();
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const reducedMotion =
      config.respectReducedMotion &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      return () => ro.disconnect();
    }

    let raf = 0;
    let last = 0;
    let acc = 0;
    let visible = true;

    const frame = (ts: number) => {
      raf = requestAnimationFrame(frame);
      if (!sim || !visible) {
        last = ts;
        return;
      }
      const dt = last ? Math.min(MAX_FRAME, (ts - last) / 1000) : 0;
      last = ts;
      acc += dt;
      // Spread mark timestamps across sub-steps for an even fade.
      let subTime = ts - acc * 1000;
      while (acc >= STEP) {
        subTime += STEP * 1000;
        stepSimulation(sim, bounds, config, STEP, subTime);
        acc -= STEP;
      }
      placeCar();
      drawEffects(ctx, sim, config, bounds.width, bounds.height, ts);
    };
    raf = requestAnimationFrame(frame);

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(container);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [config]);

  const { layout } = config;

  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-hidden ${className}`}
      style={{
        maxWidth: layout.maxWidth,
        height: layout.height,
        borderRadius: layout.borderRadius,
        border: "1px solid #21262d",
      }}
      aria-hidden
    >
      <AsphaltSurface surface={config.surface} />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <div
        ref={carRef}
        className="absolute left-0 top-0 will-change-transform"
        style={{
          width: config.car.length,
          height: config.car.width,
          transformOrigin: "50% 50%",
          visibility: "hidden",
          filter: config.car.shadow || undefined,
        }}
      >
        {car ?? <Supercar />}
      </div>
    </div>
  );
}
