import {
  AIRPLANE_Y,
  AERIAL_BOOST_Y,
  PAD_INTERVAL_DISTANCE,
  PLATFORM_HEIGHT,
  SEGMENT_LENGTH,
} from "./constants";

export type AerialKind =
  | "jumpPad"
  | "platform"
  | "ufo"
  | "airplane"
  | "lift"
  | "frog"
  | "eagle"
  | "snake"
  | "mythical";

/** Friendly NPC creature kinds — a subset of AerialKind that the player can greet. */
export type CreatureKind = "frog" | "eagle" | "snake";

export function isCreatureKind(k: AerialKind): k is CreatureKind {
  return k === "frog" || k === "eagle" || k === "snake";
}

export interface AerialEntity {
  id: string;
  kind: AerialKind;
  /** Lane (0..2) the entity is anchored in. */
  lane: number;
  /** Z offset within the segment (0..SEGMENT_LENGTH). */
  zOffset: number;
  /** Y altitude the player must reach to "catch" this entity. */
  y: number;
  /** For platforms: how long (z-depth) the walkable top is. */
  length?: number;
  /** Sideways drift speed (units/sec). UFOs and airplanes drift across lanes. */
  driftSpeed?: number;
  /** True if this entity grants the 50m aerial boost when caught. */
  grantsBoost?: boolean;
  /** Coin reward when caught (UFOs/airplanes/lifts pay out). */
  coinReward?: number;
  /** True if catching this entity lifts the player to AERIAL_BOOST_Y. */
  liftsPlayer?: boolean;
}

function r(seed: number): number {
  const x = Math.sin(seed * 999.13 + 1.7) * 43758.5453;
  return x - Math.floor(x);
}

/** True if this segment is the one that should host the every-600m jump pad. */
function isPadSegment(segIndex: number): boolean {
  // Distance at the *start* of segment N is roughly N * SEGMENT_LENGTH.
  // We pick the segment whose start crosses each multiple of PAD_INTERVAL_DISTANCE.
  const segStart = segIndex * SEGMENT_LENGTH;
  const segEnd = segStart + SEGMENT_LENGTH;
  const nextMilestone =
    Math.ceil(segStart / PAD_INTERVAL_DISTANCE) * PAD_INTERVAL_DISTANCE;
  return nextMilestone > 0 && nextMilestone < segEnd;
}

/**
 * Deterministic per-segment aerial entity layout. Returns 0..N entities for
 * the segment. The first 2 segments are kept clean so the player has a
 * gentle ramp into the new mechanics.
 */
export function getAerialForSegment(segIndex: number): AerialEntity[] {
  if (segIndex < 2) return [];
  const out: AerialEntity[] = [];
  const seed = segIndex * 53.9 + 11;

  // ── guaranteed jump pad every PAD_INTERVAL_DISTANCE ──
  if (isPadSegment(segIndex)) {
    const lane = Math.floor(r(seed) * 3);
    out.push({
      id: `pad-${segIndex}`,
      kind: "jumpPad",
      lane,
      zOffset: SEGMENT_LENGTH * 0.5,
      y: 0,
      grantsBoost: true,
    });
  }

  // ── elevated platform (~12% segments, never on the same lane as a pad) ──
  if (r(seed + 1) < 0.12) {
    const padLane = out.find((e) => e.kind === "jumpPad")?.lane;
    let lane = Math.floor(r(seed + 2) * 3);
    if (padLane !== undefined && lane === padLane) lane = (lane + 1) % 3;
    out.push({
      id: `plat-${segIndex}`,
      kind: "platform",
      lane,
      zOffset: SEGMENT_LENGTH * 0.3,
      y: PLATFORM_HEIGHT,
      length: 4,
    });
  }

  // ── flying UFO (~10% segments) — sideways drifting reward at high altitude ──
  if (r(seed + 3) < 0.1) {
    const lane = Math.floor(r(seed + 4) * 3);
    out.push({
      id: `ufo-${segIndex}`,
      kind: "ufo",
      lane,
      zOffset: SEGMENT_LENGTH * 0.65,
      y: AERIAL_BOOST_Y,
      driftSpeed: 0.4 + r(seed + 5) * 0.5,
      coinReward: 200,
      grantsBoost: true,
    });
  }

  // ── airplane flyby (~7% segments) — even higher, bigger reward ──
  if (r(seed + 6) < 0.07) {
    const lane = Math.floor(r(seed + 7) * 3);
    out.push({
      id: `plane-${segIndex}`,
      kind: "airplane",
      lane,
      zOffset: SEGMENT_LENGTH * 0.4,
      y: AIRPLANE_Y,
      driftSpeed: 0.7 + r(seed + 8) * 0.6,
      coinReward: 350,
      grantsBoost: true,
    });
  }

  // ── comedic sky-lift (~6% segments) — touch the rising disc, ride to the sky ──
  if (r(seed + 9) < 0.06) {
    const lane = Math.floor(r(seed + 10) * 3);
    out.push({
      id: `lift-${segIndex}`,
      kind: "lift",
      lane,
      zOffset: SEGMENT_LENGTH * 0.2,
      y: 0.8, // disc starts low so the player can step on at ground level
      coinReward: 0,
      liftsPlayer: true,
    });
  }

  // ── friendly NPC creatures (frog/eagle/snake) ──
  // Gated past segIndex 3 so brand-new players don't see them before they
  // have learned basic controls. We never share a lane with the guaranteed
  // jump pad so a creature spawn can never replace a critical traversal.
  if (segIndex >= 3) {
    const padLane = out.find((e) => e.kind === "jumpPad")?.lane;
    const pickLane = (rv: number): number => {
      let lane = Math.floor(rv * 3);
      if (padLane !== undefined && lane === padLane) lane = (lane + 1) % 3;
      return lane;
    };
    if (r(seed + 11) < 0.08) {
      out.push({
        id: `frog-${segIndex}`,
        kind: "frog",
        lane: pickLane(r(seed + 12)),
        zOffset: SEGMENT_LENGTH * 0.55,
        y: 0,
      });
    }
    if (r(seed + 13) < 0.07) {
      out.push({
        id: `eagle-${segIndex}`,
        kind: "eagle",
        lane: pickLane(r(seed + 14)),
        zOffset: SEGMENT_LENGTH * 0.35,
        y: 1.6,
      });
    }
    if (r(seed + 15) < 0.06) {
      out.push({
        id: `snake-${segIndex}`,
        kind: "snake",
        lane: pickLane(r(seed + 16)),
        zOffset: SEGMENT_LENGTH * 0.7,
        y: 0,
      });
    }
  }

  return out;
}

/** Coins granted when the player catches a mythical beast. Far higher than
 *  any other in-run pickup so the boost from real-money packs is visceral. */
export const MYTHICAL_BEAST_COIN_REWARD = 1500;

/**
 * Returns 0 or 1 mythical beast for the given segment. Pure function of
 * `(segIndex, spawnBoost)` so the same pack tier always yields a stable
 * stream of beasts for a given run, but toggling the boost changes the
 * pattern (so the player visibly experiences the upgrade).
 *
 * `spawnBoost` is added to the base rate (e.g. 0.25 → +25 percentage points
 * over the base BASE_MYTHICAL_SPAWN_RATE).
 */
export function getMythicalForSegment(
  segIndex: number,
  spawnBoost: number,
  baseRate: number,
): AerialEntity[] {
  if (segIndex < 5) return [];
  // Quantize the boost so the seed is stable across renders within a tier.
  const boostKey = Math.round(spawnBoost * 100);
  const seed = segIndex * 71.3 + 19 + boostKey * 0.137;
  const roll = r(seed);
  const effective = baseRate * (1 + spawnBoost);
  if (roll >= effective) return [];
  const lane = Math.floor(r(seed + 1) * 3);
  return [
    {
      id: `mythical-${segIndex}-b${boostKey}`,
      kind: "mythical",
      lane,
      zOffset: SEGMENT_LENGTH * 0.5,
      y: AERIAL_BOOST_Y * 0.7,
      driftSpeed: 0.3 + r(seed + 2) * 0.4,
      coinReward: MYTHICAL_BEAST_COIN_REWARD,
      grantsBoost: true,
    },
  ];
}
