import type { DriftConfig } from "./driftConfig";
import type { Simulation } from "./driftSimulation";

/** Paint tire marks and smoke onto the effects canvas (CSS-pixel coordinates). */
export function drawEffects(
  ctx: CanvasRenderingContext2D,
  sim: Simulation,
  config: DriftConfig,
  width: number,
  height: number,
  now: number,
) {
  ctx.clearRect(0, 0, width, height);

  const tm = config.tireMarks;
  if (tm.enabled && sim.marks.length) {
    ctx.lineWidth = tm.width;
    ctx.lineCap = "butt";
    for (const m of sim.marks) {
      const age = now - m.t;
      let life = 1;
      if (age > tm.holdMs) {
        const f = Math.min(1, (age - tm.holdMs) / Math.max(1, tm.fadeMs));
        life = 1 - f * f * (3 - 2 * f); // smoothstep fade
      }
      const alpha = tm.opacity * m.strength * life;
      if (alpha <= 0.005) continue;
      ctx.strokeStyle = `rgba(${tm.color}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(m.x1, m.y1);
      ctx.lineTo(m.x2, m.y2);
      ctx.stroke();
    }
  }

  const sm = config.smoke;
  if (sm.enabled && sim.smoke.length) {
    for (const s of sim.smoke) {
      const t = Math.min(1, (now - s.born) / sm.lifeMs);
      const radius = sm.startSize + (sm.endSize - sm.startSize) * Math.sqrt(t);
      const alpha = sm.opacity * (1 - t) * (1 - t);
      if (alpha <= 0.005) continue;
      const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, radius);
      g.addColorStop(0, `rgba(${sm.color}, ${alpha.toFixed(3)})`);
      g.addColorStop(1, `rgba(${sm.color}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
