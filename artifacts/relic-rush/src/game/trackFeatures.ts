/**
 * Lane infrastructure features: travelators, escalators, and trains.
 *
 * These are per-segment, deterministic (stable across renders for the same
 * segment + difficulty) hazards/aids that sit on a single lane and span a
 * fixed length along Z. Visually distinct from obstacles and traps so the
 * player can identify them on approach:
 *
 *  - **Travelator** — a moving belt strip. Standing on it grants a brief
 *    refreshing speed boost (it pushes you forward). Pure aid, no penalty.
 *  - **Escalator** — a short ramp. Standing on it lifts the player to
 *    aerial height for the duration; safe over pits and spike traps.
 *  - **Train** — a long lane-blocking carriage. Solid, fatal on contact
 *    unless the player is ghosted/shielded/venom-immune. Forces a
 *    well-timed lane switch.
 *
 * Each feature is seeded per segment so layout is stable per
 * (segIndex, difficulty) pair but visibly changes when difficulty flips.
 * First 4 segments are kept clean.
 */

import { Difficulty } from "./runConfig";
import { SEGMENT_LENGTH } from "./constants";

export type TrackFeatureKind = "travelator" | "escalator" | "train";

export interface TrackFeatureEntity {
  id: string;
  kind: TrackFeatureKind;
  /** Lane index 0..2. */
  lane: number;
  /** Z center within the segment (0..SEGMENT_LENGTH). */
  zOffset: number;
  /** Length along Z in world units. */
  length: number;
}

/**
 * Per-segment density for any track feature spawning. Sparing on easy,
 * meaningful on medium, frequent on hard so the player feels the world get
 * busier as they progress / pick a tougher mode.
 */
export const TRACK_FEATURE_DENSITY_BY_DIFFICULTY: Record<Difficulty, number> = {
  easy: 0.08,
  medium: 0.22,
  hard: 0.45,
};

/** Default lengths per kind (world units along Z). */
const FEATURE_LENGTHS: Record<TrackFeatureKind, number> = {
  travelator: 8,
  escalator: 6,
  train: 16,
};

function r(seed: number): number {
  const x = Math.sin(seed * 197.3 + 7.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Returns 0..1 track feature entities for the given segment.
 *
 * `densityMultiplier` lets boss mode pass 2 for double feature frequency.
 */
export function getTrackFeaturesForSegment(
  segIndex: number,
  difficulty: Difficulty,
  densityMultiplier: number = 1,
): TrackFeatureEntity[] {
  if (segIndex < 4) return [];
  const density = Math.min(
    0.9,
    TRACK_FEATURE_DENSITY_BY_DIFFICULTY[difficulty] * densityMultiplier,
  );
  const diffKey = difficulty === "easy" ? 1 : difficulty === "medium" ? 2 : 3;
  const seed = segIndex * 119.7 + 41 + diffKey * 23.3;
  const roll = r(seed);
  if (roll >= density) return [];

  // Pick the kind. Trains are the rarest (highest threat); travelators and
  // escalators split the remainder roughly evenly.
  const kindRoll = r(seed + 1);
  let kind: TrackFeatureKind;
  if (kindRoll < 0.45) kind = "travelator";
  else if (kindRoll < 0.85) kind = "escalator";
  else kind = "train";

  const lane = Math.floor(r(seed + 2) * 3);
  const length = FEATURE_LENGTHS[kind];
  // Center-ish of the segment, biased away from the edges so the feature
  // doesn't visually bleed across slot boundaries.
  const zOffset = SEGMENT_LENGTH * (0.35 + r(seed + 3) * 0.3);
  return [
    {
      id: `feat-${kind}-${segIndex}-${diffKey}`,
      kind,
      lane,
      zOffset,
      length,
    },
  ];
}
