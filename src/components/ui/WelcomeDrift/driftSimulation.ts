/**
 * Framework-free simulation for the welcome drift animation: a simple
 * top-down car model, a random "driver" that picks waypoints and throws the
 * car into drifts, plus the tire-mark and smoke particle stores.
 */
import type { DriftConfig } from "./driftConfig";

export type Vec = { x: number; y: number };

export type CarState = {
  x: number;
  y: number;
  /** Heading in radians, 0 = pointing right (+x). */
  heading: number;
  vx: number;
  vy: number;
  yawRate: number;
  /** Smoothed steering input, -1 (left) .. 1 (right). */
  steer: number;
  /** 0 = full grip, 1 = full drift grip. Smoothed. */
  slide: number;
};

export type DriverState = {
  target: Vec;
  targetAge: number;
  drifting: boolean;
  driftDir: 1 | -1;
  driftTimeLeft: number;
  /** Steering lock for the current drift. */
  driftSteer: number;
  cooldown: number;
  noisePhase: number;
};

export type MarkSegment = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Timestamp (ms) the segment was laid down. */
  t: number;
  strength: number;
};

export type SmokeParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
};

export type Bounds = { width: number; height: number };

export type Simulation = {
  car: CarState;
  driver: DriverState;
  marks: MarkSegment[];
  smoke: SmokeParticle[];
  /** Last world position of each wheel that was skidding (null = not skidding). */
  lastWheel: (Vec | null)[];
  time: number;
};

const TAU = Math.PI * 2;

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
const wrapAngle = (a: number) => {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
};
/** Frame-rate independent approach factor. */
const approach = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

function randomWaypoint(bounds: Bounds, config: DriftConfig): Vec {
  const m = Math.min(
    config.driver.waypointMargin,
    bounds.width / 3,
    bounds.height / 3,
  );
  return {
    x: rand(m, bounds.width - m),
    y: rand(m, bounds.height - m),
  };
}

export function createSimulation(bounds: Bounds, config: DriftConfig): Simulation {
  return {
    car: {
      x: bounds.width / 2,
      y: bounds.height / 2,
      heading: rand(-Math.PI, Math.PI),
      vx: 0,
      vy: 0,
      yawRate: 0,
      steer: 0,
      slide: 0,
    },
    driver: {
      target: randomWaypoint(bounds, config),
      targetAge: 0,
      drifting: false,
      driftDir: 1,
      driftTimeLeft: 0,
      driftSteer: 1,
      cooldown: 1,
      noisePhase: rand(0, 100),
    },
    marks: [],
    smoke: [],
    lastWheel: [null, null, null, null],
    time: 0,
  };
}

/** World positions of the wheels: [rearLeft, rearRight, frontLeft, frontRight]. */
export function wheelPositions(car: CarState, config: DriftConfig): Vec[] {
  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  const rx = -fy;
  const ry = fx;
  const halfLen = config.car.length / 2;
  const halfTrack = (config.car.width * config.car.track) / 2;
  const rear = -halfLen * config.car.rearAxle;
  const front = halfLen * config.car.frontAxle;
  const at = (along: number, side: number): Vec => ({
    x: car.x + fx * along + rx * side,
    y: car.y + fy * along + ry * side,
  });
  return [
    at(rear, -halfTrack),
    at(rear, halfTrack),
    at(front, -halfTrack),
    at(front, halfTrack),
  ];
}

/** Decide steering, target speed and drift state for this step. */
function drive(
  sim: Simulation,
  bounds: Bounds,
  config: DriftConfig,
  dt: number,
  forwardSpeed: number,
) {
  const { car, driver } = sim;
  const d = config.driver;
  const p = config.physics;

  // Waypoints.
  driver.targetAge += dt;
  const toTarget = Math.hypot(driver.target.x - car.x, driver.target.y - car.y);
  if (toTarget < d.waypointReachDistance || driver.targetAge > d.waypointTimeout) {
    driver.target = randomWaypoint(bounds, config);
    driver.targetAge = 0;
  }

  // Wall danger: where will we be shortly?
  const look = d.lookAhead / 1000;
  const px = car.x + car.vx * look;
  const py = car.y + car.vy * look;
  const wm = d.wallMargin;
  const danger =
    px < wm || px > bounds.width - wm || py < wm || py > bounds.height - wm;

  const angleTo = (x: number, y: number) =>
    wrapAngle(Math.atan2(y - car.y, x - car.x) - car.heading);

  // A wall is "imminent" when even the short-range prediction leaves the plane;
  // until then a drift keeps going but is steered away from the wall.
  const half = config.car.length / 2;
  const qx = car.x + car.vx * look * 0.45;
  const qy = car.y + car.vy * look * 0.45;
  const imminent =
    qx < half || qx > bounds.width - half || qy < half || qy > bounds.height - half;

  const toCentre = angleTo(bounds.width / 2, bounds.height / 2);

  // Drift lifecycle.
  driver.cooldown -= dt;
  driver.noisePhase += dt;
  if (driver.drifting) {
    driver.driftTimeLeft -= dt;
    if (driver.driftTimeLeft <= 0 || imminent) {
      driver.drifting = false;
      driver.cooldown = d.driftCooldown * rand(0.5, 1.5);
    } else if (danger) {
      // Swing the slide round towards the open space.
      driver.driftDir = (Math.sign(toCentre) || driver.driftDir) as 1 | -1;
    } else if (Math.random() < d.driftSwitchChancePerSecond * dt) {
      driver.driftDir = -driver.driftDir as 1 | -1;
      driver.driftSteer = rand(d.driftSteerMin, d.driftSteerMax);
    }
  } else if (
    !danger &&
    driver.cooldown <= 0 &&
    forwardSpeed > d.minDriftSpeed &&
    Math.random() < d.driftChancePerSecond * dt
  ) {
    driver.drifting = true;
    driver.driftTimeLeft = rand(d.driftDurationMin, d.driftDurationMax);
    driver.driftSteer = rand(d.driftSteerMin, d.driftSteerMax);
    // Usually drift towards the waypoint side, sometimes the other way.
    const side = Math.sign(angleTo(driver.target.x, driver.target.y)) || 1;
    driver.driftDir = (Math.random() < 0.8 ? side : -side) as 1 | -1;
  }

  const wobble = (amount: number) =>
    amount *
    (Math.sin(driver.noisePhase * 1.3) * 0.6 +
      Math.sin(driver.noisePhase * 2.9 + 1.7) * 0.4);

  let steerTarget: number;
  let speedTarget: number;

  if (driver.drifting) {
    const lock = danger ? 1 : driver.driftSteer;
    steerTarget = clamp(
      driver.driftDir * (lock + wobble(d.driftSteerWobble)),
      -1,
      1,
    );
    speedTarget = p.driftSpeed;
  } else if (danger) {
    steerTarget = clamp(toCentre * 3, -1, 1);
    // Slow down more the further we point away from the centre: tighter turn.
    speedTarget =
      p.cruiseSpeed * (0.85 - 0.45 * Math.min(1, Math.abs(toCentre) / (Math.PI / 2)));
  } else {
    const a = angleTo(driver.target.x, driver.target.y);
    steerTarget = clamp(a * 2 + wobble(d.steerNoise), -1, 1);
    // Slow down for sharp turns.
    speedTarget = p.cruiseSpeed * (1 - 0.35 * Math.min(1, Math.abs(a) / Math.PI));
  }

  return { steerTarget, speedTarget, drifting: driver.drifting };
}

/** Advance the simulation by dt seconds. `now` is a ms timestamp for marks. */
export function stepSimulation(
  sim: Simulation,
  bounds: Bounds,
  config: DriftConfig,
  dt: number,
  now: number,
) {
  const { car } = sim;
  const p = config.physics;
  sim.time += dt;

  // Car-frame velocity.
  let fx = Math.cos(car.heading);
  let fy = Math.sin(car.heading);
  let forward = car.vx * fx + car.vy * fy;
  let lateral = car.vx * -fy + car.vy * fx;

  const { steerTarget, speedTarget, drifting } = drive(
    sim,
    bounds,
    config,
    dt,
    forward,
  );

  // Smooth inputs.
  car.steer += (steerTarget - car.steer) * approach(p.steerResponse, dt);
  car.slide += ((drifting ? 1 : 0) - car.slide) * approach(p.gripTransition, dt);

  // Yaw.
  const authority = Math.min(1, Math.abs(forward) / p.yawSpeedRef);
  const boost = 1 + (p.driftYawBoost - 1) * car.slide;
  const yawTarget = car.steer * p.maxYawRate * authority * boost;
  car.yawRate += (yawTarget - car.yawRate) * approach(p.yawResponse, dt);
  car.heading = wrapAngle(car.heading + car.yawRate * dt);

  // Re-project velocity onto the new heading so the slide emerges naturally.
  fx = Math.cos(car.heading);
  fy = Math.sin(car.heading);
  forward = car.vx * fx + car.vy * fy;
  lateral = car.vx * -fy + car.vy * fx;

  const dv = speedTarget - forward;
  forward += clamp(dv * 3, -p.braking, p.acceleration) * dt;

  const grip = p.grip + (p.driftGrip - p.grip) * car.slide;
  lateral *= Math.exp(-grip * dt);

  car.vx = fx * forward - fy * lateral;
  car.vy = fy * forward + fx * lateral;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Soft walls as a safety net (the driver should avoid them anyway).
  const r = config.car.length / 2;
  if (car.x < r) { car.x = r; car.vx = Math.abs(car.vx) * 0.3; }
  if (car.x > bounds.width - r) { car.x = bounds.width - r; car.vx = -Math.abs(car.vx) * 0.3; }
  if (car.y < r) { car.y = r; car.vy = Math.abs(car.vy) * 0.3; }
  if (car.y > bounds.height - r) { car.y = bounds.height - r; car.vy = -Math.abs(car.vy) * 0.3; }

  emitEffects(sim, config, Math.abs(lateral), dt, now);
}

function emitEffects(
  sim: Simulation,
  config: DriftConfig,
  lateralSpeed: number,
  dt: number,
  now: number,
) {
  const tm = config.tireMarks;
  const sm = config.smoke;
  const skid = clamp(
    (lateralSpeed - tm.skidThreshold) / Math.max(1, tm.skidFull - tm.skidThreshold),
    0,
    1,
  );
  const wheels = wheelPositions(sim.car, config);

  for (let i = 0; i < wheels.length; i++) {
    const isFront = i >= 2;
    const w = wheels[i];
    const active = tm.enabled && skid > 0 && (!isFront || tm.frontWheels);
    const last = sim.lastWheel[i];
    if (active) {
      if (last) {
        sim.marks.push({
          x1: last.x,
          y1: last.y,
          x2: w.x,
          y2: w.y,
          t: now,
          strength: skid * (isFront ? 0.5 : 1),
        });
      }
      sim.lastWheel[i] = w;
    } else {
      sim.lastWheel[i] = null;
    }

    if (sm.enabled && !isFront && skid > 0.25) {
      const expected = sm.spawnRate * skid * dt;
      if (Math.random() < expected && sim.smoke.length < sm.maxParticles) {
        sim.smoke.push({
          x: w.x,
          y: w.y,
          vx: -sim.car.vx * 0.08 + rand(-12, 12),
          vy: -sim.car.vy * 0.08 + rand(-12, 12),
          born: now,
        });
      }
    }
  }

  // Prune expired effects.
  const markLife = tm.holdMs + tm.fadeMs;
  let firstAlive = 0;
  while (firstAlive < sim.marks.length && now - sim.marks[firstAlive].t > markLife) {
    firstAlive++;
  }
  const overflow = sim.marks.length - firstAlive - tm.maxSegments;
  if (overflow > 0) firstAlive += overflow;
  if (firstAlive > 0) sim.marks.splice(0, firstAlive);

  if (sim.smoke.length) {
    sim.smoke = sim.smoke.filter((s) => now - s.born < sm.lifeMs);
    for (const s of sim.smoke) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= Math.exp(-2 * dt);
      s.vy *= Math.exp(-2 * dt);
    }
  }
}

/** Keep the car inside the plane if the container is resized. */
export function clampToBounds(sim: Simulation, bounds: Bounds, config: DriftConfig) {
  const r = config.car.length / 2;
  sim.car.x = clamp(sim.car.x, r, Math.max(r, bounds.width - r));
  sim.car.y = clamp(sim.car.y, r, Math.max(r, bounds.height - r));
}
