/**
 * Decorative monster creatures — non-super-boss modes.
 *
 * In every run mode except super_boss, mythic creatures appear along the
 * track as visual flavour. They are NOT collidable; the player runs right
 * through them. Think of them as ambient wildlife that hint at the boss-
 * encounter system without interrupting the run.
 *
 * Spawn: one creature per segment at ~20% probability, stable per segment
 * index so the layout doesn't shimmer between renders.
 */

import { SEGMENT_LENGTH } from "./constants";

export type CreatureKind = "dragon" | "colossus" | "leviathan" | "phoenix";

export interface MonsterCreatureEntity {
  id: string;
  kind: CreatureKind;
  lane: number;
  zOffset: number;
}

/** Emojis shown on the in-world billboard. */
export const CREATURE_EMOJI: Record<CreatureKind, string> = {
  dragon: "🐉",
  colossus: "🗿",
  leviathan: "🐙",
  phoenix: "🔥",
};

/** Accent colours for the glow ring under each creature. */
export const CREATURE_COLOR: Record<CreatureKind, string> = {
  dragon: "#ff4e4e",
  colossus: "#7ccaff",
  leviathan: "#4ee8c8",
  phoenix: "#ffb347",
};

const KINDS: CreatureKind[] = ["dragon", "colossus", "leviathan", "phoenix"];
const SPAWN_PROBABILITY = 0.2;

function r(seed: number): number {
  const x = Math.sin(seed * 911.7 + 3.1) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Returns 0 or 1 creature entity for the given segment. Stable per
 * `segIndex` — same seed means same creature in the same spot every render.
 * Returns an empty array for the first 6 segments so new players aren't
 * greeted by a crowd before they've oriented.
 */
export function getCreaturesForSegment(
  segIndex: number,
): MonsterCreatureEntity[] {
  if (segIndex < 6) return [];
  const seed = segIndex * 137.3 + 29.7;
  if (r(seed) >= SPAWN_PROBABILITY) return [];
  const lane = Math.floor(r(seed + 1) * 3);
  const kindIdx = Math.floor(r(seed + 2) * KINDS.length);
  const kind = KINDS[kindIdx];
  return [
    {
      id: `creature-${kind}-${segIndex}`,
      kind,
      lane,
      zOffset: SEGMENT_LENGTH * (0.3 + r(seed + 3) * 0.4),
    },
  ];
}
