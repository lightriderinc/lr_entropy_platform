/**
 * Every tunable value for the welcome drift animation lives here.
 *
 * Pass a partial override to <WelcomeDriftAnimation config={...} /> to change
 * any of these per-instance; anything you leave out falls back to the defaults
 * below. Units: distances in CSS pixels, speeds in px/s, times in ms unless the
 * name says otherwise.
 */
export type DriftConfig = {
  layout: {
    /** Height of the asphalt plane. Width is fluid (100%, capped by maxWidth). */
    height: number;
    maxWidth: number;
    borderRadius: number;
  };

  car: {
    /** Rendered car size. The car artwork must point its nose to the right (+x). */
    length: number;
    width: number;
    /** Distance from car centre to each axle, as a fraction of half the length. */
    frontAxle: number;
    rearAxle: number;
    /** Distance between left/right wheel centres, as a fraction of car width. */
    track: number;
    /** CSS drop-shadow under the car. Empty string to disable. */
    shadow: string;
  };

  physics: {
    /** Target forward speed while cruising / while drifting. */
    cruiseSpeed: number;
    driftSpeed: number;
    acceleration: number;
    braking: number;
    /** Max turn rate (rad/s) at full steering lock. */
    maxYawRate: number;
    /** Multiplier on yaw rate while drifting (rear steps out). */
    driftYawBoost: number;
    /** Forward speed at which full yaw authority is reached. */
    yawSpeedRef: number;
    /** How quickly yaw rate / steering follow their targets (higher = snappier). */
    yawResponse: number;
    steerResponse: number;
    /** Lateral grip (decay rate of sideways velocity). Lower = more slide. */
    grip: number;
    driftGrip: number;
    /** How quickly grip blends between normal and drift (higher = snappier). */
    gripTransition: number;
  };

  driver: {
    /** Average number of drifts started per second while eligible. */
    driftChancePerSecond: number;
    driftDurationMin: number;
    driftDurationMax: number;
    /** Minimum time between two drifts. */
    driftCooldown: number;
    /** Minimum forward speed before a drift can start. */
    minDriftSpeed: number;
    /** Steering lock held during a drift, picked at random per drift (0–1).
     *  Lower = wider, longer sweeping slides; 1 = tight, spinning slides. */
    driftSteerMin: number;
    driftSteerMax: number;
    /** How much the steering wanders during a drift, so no two look alike. */
    driftSteerWobble: number;
    /** Chance per second of flicking the drift to the other side (S-drift). */
    driftSwitchChancePerSecond: number;
    /** Keep random waypoints this far from the edges. */
    waypointMargin: number;
    waypointReachDistance: number;
    /** Pick a new waypoint if the current one isn't reached within this time. */
    waypointTimeout: number;
    /** If the car's predicted position (lookAhead ms ahead) leaves the
     *  inner rectangle inset by wallMargin, it steers back to the centre. */
    wallMargin: number;
    lookAhead: number;
    /** Random wobble added to the steering, for a less robotic line. */
    steerNoise: number;
  };

  tireMarks: {
    enabled: boolean;
    /** RGB triplet, e.g. "18, 18, 20". Alpha is computed per mark. */
    color: string;
    width: number;
    opacity: number;
    /** Marks stay at full strength for holdMs, then fade out over fadeMs. */
    holdMs: number;
    fadeMs: number;
    /** Sideways speed (px/s) at which marks start / reach full strength. */
    skidThreshold: number;
    skidFull: number;
    /** Also leave (lighter) marks from the front wheels. */
    frontWheels: boolean;
    maxSegments: number;
  };

  smoke: {
    enabled: boolean;
    /** RGB triplet. */
    color: string;
    opacity: number;
    lifeMs: number;
    /** Puffs per second per rear wheel at full skid. */
    spawnRate: number;
    startSize: number;
    endSize: number;
    maxParticles: number;
  };

  surface: {
    color: string;
    /** Strength of the asphalt grain texture (0–1). */
    grainOpacity: number;
    /** Scale of the grain noise; higher = finer grain. */
    grainFrequency: number;
    /** Faded painted border line around the lot. */
    showBorderLine: boolean;
    lineColor: string;
    /** Darkened edges. 0 disables. */
    vignette: number;
  };

  /** Render a parked car instead of animating if the user prefers reduced motion. */
  respectReducedMotion: boolean;
};

export const DEFAULT_DRIFT_CONFIG: DriftConfig = {
  layout: {
    height: 440,
    maxWidth: 720,
    borderRadius: 10,
  },

  car: {
    length: 64,
    width: 30,
    frontAxle: 0.6,
    rearAxle: 0.55,
    track: 0.85,
    shadow: "drop-shadow(0 6px 6px rgba(0,0,0,0.45))",
  },

  physics: {
    cruiseSpeed: 190,
    driftSpeed: 210,
    acceleration: 220,
    braking: 320,
    maxYawRate: 2.6,
    driftYawBoost: 1.55,
    yawSpeedRef: 120,
    yawResponse: 6,
    steerResponse: 5,
    grip: 9,
    driftGrip: 1.1,
    gripTransition: 4,
  },

  driver: {
    driftChancePerSecond: 1.1,
    driftDurationMin: 1.6,
    driftDurationMax: 4,
    driftCooldown: 0.5,
    minDriftSpeed: 110,
    driftSteerMin: 0.45,
    driftSteerMax: 0.95,
    driftSteerWobble: 0.2,
    driftSwitchChancePerSecond: 0.3,
    waypointMargin: 70,
    waypointReachDistance: 60,
    waypointTimeout: 4,
    wallMargin: 70,
    lookAhead: 900,
    steerNoise: 0.25,
  },

  tireMarks: {
    enabled: true,
    color: "14, 14, 16",
    width: 5,
    opacity: 0.55,
    holdMs: 3500,
    fadeMs: 4000,
    skidThreshold: 35,
    skidFull: 140,
    frontWheels: false,
    maxSegments: 4000,
  },

  smoke: {
    enabled: true,
    color: "225, 225, 230",
    opacity: 0.18,
    lifeMs: 1100,
    spawnRate: 22,
    startSize: 6,
    endSize: 26,
    maxParticles: 160,
  },

  surface: {
    color: "#2b2d31",
    grainOpacity: 0.35,
    grainFrequency: 0.9,
    showBorderLine: true,
    lineColor: "rgba(235, 235, 220, 0.18)",
    vignette: 0.45,
  },

  respectReducedMotion: true,
};

export type DriftConfigOverrides = {
  [K in keyof DriftConfig]?: DriftConfig[K] extends object
    ? Partial<DriftConfig[K]>
    : DriftConfig[K];
};

/** Merge a partial override onto the defaults (one level deep). */
export function resolveDriftConfig(
  overrides: DriftConfigOverrides = {},
): DriftConfig {
  const out = { ...DEFAULT_DRIFT_CONFIG } as Record<string, unknown>;
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) continue;
    const base = (DEFAULT_DRIFT_CONFIG as Record<string, unknown>)[key];
    out[key] =
      base && typeof base === "object" && typeof value === "object"
        ? { ...base, ...value }
        : value;
  }
  return out as DriftConfig;
}
