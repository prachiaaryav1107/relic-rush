export const LANE_POSITIONS = [-2, 0, 2] as const;
export const LANE_COUNT = 3;

export const SEGMENT_LENGTH = 24;
export const SEGMENT_WIDTH = 7;
export const SEGMENT_COUNT = 10;

export const PLAYER_SPAWN_Z = 0;
export const RECYCLE_Z = 18;
export const SPAWN_Z = -(SEGMENT_COUNT * SEGMENT_LENGTH);

export const JUMP_HEIGHT = 3.2;
export const JUMP_DURATION = 0.55;
export const GRAVITY = 22;
export const SLIDE_DURATION = 0.6;

export const LANE_SWITCH_SPEED = 12;

export const PLAYER_WIDTH = 0.8;
export const PLAYER_HEIGHT = 1.2;
export const PLAYER_DEPTH = 0.8;

export const OBSTACLE_TYPES = ["pillar", "arch", "fire"] as const;
export type ObstacleType = (typeof OBSTACLE_TYPES)[number];

// ─── aerial / hard-to-reach extras ───
/** Distance interval (m) between guaranteed jump pads. */
export const PAD_INTERVAL_DISTANCE = 600;
/** Distance (m) the aerial boost carries the player after a pad/UFO. */
export const AERIAL_BOOST_DISTANCE = 50;
/** Speed multiplier applied to base speed while the aerial boost is active. */
export const AERIAL_BOOST_SPEED_MULT = 1.6;
/** Locked Y altitude during aerial boost, and altitude UFOs/airplanes fly at. */
export const AERIAL_BOOST_Y = 3.0;
/** Altitude of standard elevated platform top surfaces. */
export const PLATFORM_HEIGHT = 1.5;
/** Altitude of airplane flybys (slightly higher than UFOs). */
export const AIRPLANE_Y = 3.6;
/**
 * Altitude of the BOTTOM rung of the rope ladder hanging beneath an airplane.
 * The standard jump apex (sqrt(2*GRAVITY*JUMP_HEIGHT) → y≈3.2) clears this
 * value comfortably, but the catch zone in `Player.tsx` requires the player
 * to be near the ladder's mid/upper region (~y>2.4) so it's not a free
 * grab — it still rewards a well-timed jump as the plane passes overhead.
 */
export const AIRPLANE_LADDER_BOTTOM_Y = 2.4;

export const COLORS = {
  sandstone: "#c4955a",
  darksand: "#8a6240",
  sand: "#d4a96a",
  amber: "#f5a623",
  terracotta: "#c1440e",
  gold: "#ffd700",
  ghostCyan: "#00ffee",
  skyTop: "#5a7fa8",
  skyHorizon: "#d4956a",
  trackBase: "#b8874a",
  obstacleRed: "#8b2500",
  fire: "#ff6600",
  archBrown: "#6b4226",
  speedYellow: "#ffee00",
  magnetOrange: "#ff7700",
  shieldBlue: "#3399ff",
} as const;
