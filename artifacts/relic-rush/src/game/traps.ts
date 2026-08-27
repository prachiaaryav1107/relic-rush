/**
 * Per-difficulty trap & pit overlay.
 *
 * Distinct from the deterministic per-segment obstacles (pillar/arch/fire),
 * traps and pits are an additional hazard layer whose **density scales with
 * the player's selected difficulty**. This lets us add real challenge to
 * Hard mode without making Easy mode unfair for new players.
 *
 *  - **Pit** — a hole in the lane. Falling in is fatal. Survivable by any
 *    state that lifts the player off the ground: jumping (briefly), the
 *    aerial boost, riding a platform/lift, or holding a Ghost shroud.
 *  - **Trap** — a low spike plate. Touching it on the ground is fatal.
 *    Survivable by jumping, sliding (just barely), aerial boost, Shield,
 *    Ghost, or melting it with a Snake venom charge.
 *  - **Dynamite** — a primed explosive on the lane. Hitting it on the
 *    ground triggers a blast that knocks the player back 60m and grants
 *    1.5s of invuln (NOT fatal — designed to feel like a setback, not a
 *    death). Survivable by jumping high enough to clear the blast radius
 *    (overhead), aerial boost, ghost, shield, or venom. Only spawns from
 *    medium difficulty upward — kept out of "Normal" so new players don't
 *    learn an unfamiliar push-back mechanic before they've mastered the
 *    basics.
 *
 * Both are rendered + collided separately from the regular obstacle pipeline
 * so adding them never collides with existing segment generation logic.
 */

import { Difficulty } from "./runConfig";
import { SEGMENT_LENGTH } from "./constants";

export type TrapKind = "pit" | "trap" | "dynamite";

export interface TrapEntity {
  id: string;
  kind: TrapKind;
  /** Lane index 0..2. */
  lane: number;
  /** Z offset within the segment (0..SEGMENT_LENGTH). */
  zOffset: number;
}

/** Per-segment probability that a trap or pit spawns, by difficulty. */
export const TRAP_DENSITY_BY_DIFFICULTY: Record<Difficulty, number> = {
  easy: 0.05,
  medium: 0.18,
  hard: 0.42,
};

function r(seed: number): number {
  const x = Math.sin(seed * 911.7 + 3.1) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Returns 0..1 trap entities for the given segment, chosen by difficulty.
 * Stable per `(segIndex, difficulty)` so the layout doesn't shimmer between
 * frames but does change visibly when the player switches difficulty.
 *
 * The first 4 segments are kept clean — never strand a brand-new player on
 * a death tile during the first second of their run.
 */
export function getTrapsForSegment(
  segIndex: number,
  difficulty: Difficulty,
  /** Multiplier on the per-segment density (boss mode passes 2). */
  densityMultiplier: number = 1,
): TrapEntity[] {
  if (segIndex < 4) return [];
  const density = Math.min(
    0.95,
    TRAP_DENSITY_BY_DIFFICULTY[difficulty] * densityMultiplier,
  );
  // Quantize difficulty into the seed so the same seg/difficulty pair is
  // deterministic across renders.
  const diffKey = difficulty === "easy" ? 1 : difficulty === "medium" ? 2 : 3;
  const seed = segIndex * 83.7 + 13 + diffKey * 17.3;
  const roll = r(seed);
  if (roll >= density) return [];
  const lane = Math.floor(r(seed + 1) * 3);
  // Pick which hazard kind. Pits are rarest (always-fatal). Dynamite only
  // unlocks from medium up — its push-back mechanic is non-fatal but
  // introduces a third response pattern that new players shouldn't need to
  // learn. Distribution at hard ≈ 35% trap / 35% dynamite / 30% pit; on
  // easy/normal it stays at the original 60% trap / 40% pit split.
  const kindRoll = r(seed + 2);
  let kind: TrapKind;
  if (difficulty === "easy") {
    kind = kindRoll < 0.4 ? "pit" : "trap";
  } else {
    // medium + hard: split the trap allocation with dynamite.
    if (kindRoll < 0.3) kind = "pit";
    else if (kindRoll < 0.65) kind = "trap";
    else kind = "dynamite";
  }
  return [
    {
      id: `${kind}-${segIndex}-${diffKey}`,
      kind,
      lane,
      // Center-ish of the segment so the player has some warning.
      zOffset: SEGMENT_LENGTH * (0.4 + r(seed + 3) * 0.2),
    },
  ];
}
