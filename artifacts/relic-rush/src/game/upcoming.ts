/**
 * Upcoming-item helper: enumerates relics, obstacles, and aerial entities
 * within a forward-distance window of the player's current position. Used
 * by the proximity-alert HUD overlay so the player can opt into early
 * warnings about boosts / debuffs / ground hazards / aerial pickups.
 *
 * Returns are sorted by ascending distance (nearest first). Coarse-grained
 * by design — exact lane / collision math stays in the runtime systems.
 */

import { SEGMENT_LENGTH } from "./constants";
import { getSegmentData } from "./segmentData";
import { getAerialForSegment } from "./aerial";
import type { ProximityCategory, ProximitySettings } from "./proximity";

export interface UpcomingItem {
  key: string;
  category: ProximityCategory;
  label: string;
  emoji: string;
  /** Forward distance (m) from the player to the entity. */
  ahead: number;
  /** Lane index (0..2). */
  lane: number;
}

/** Display metadata for each relic / obstacle / aerial subtype. */
const META: Record<string, { label: string; emoji: string; category: ProximityCategory }> = {
  // Relic boosts
  ghost: { label: "Ghost", emoji: "👻", category: "boost" },
  speed: { label: "Speed", emoji: "💨", category: "boost" },
  magnet: { label: "Magnet", emoji: "🧲", category: "boost" },
  shield: { label: "Shield", emoji: "🛡", category: "boost" },
  ghostShield: { label: "Ghost Shield", emoji: "✨", category: "boost" },
  // Relic debuffs
  cursed: { label: "Cursed Relic", emoji: "💀", category: "debuff" },
  // Ground obstacles
  pillar: { label: "Pillar", emoji: "🪨", category: "ground" },
  arch: { label: "Arch", emoji: "🏛", category: "ground" },
  fire: { label: "Fire", emoji: "🔥", category: "ground" },
  // Aerial entities
  jumpPad: { label: "Jump Pad", emoji: "🟢", category: "aerial" },
  platform: { label: "Platform", emoji: "🟫", category: "aerial" },
  lift: { label: "Lift", emoji: "🛗", category: "aerial" },
  ufo: { label: "UFO", emoji: "🛸", category: "aerial" },
  airplane: { label: "Airplane", emoji: "✈", category: "aerial" },
};

/**
 * Enumerate items the player will encounter in the next `lookahead` meters.
 * `currentDistance` is in meters (player's stored `distance` field). Filters
 * out anything not enabled by `settings.categories`.
 */
export function getUpcomingItems(
  currentDistance: number,
  lookahead: number,
  settings: ProximitySettings,
): UpcomingItem[] {
  if (!settings.enabled) return [];
  const enabled = new Set<ProximityCategory>(
    (Object.entries(settings.categories) as [ProximityCategory, boolean][])
      .filter(([, on]) => on)
      .map(([c]) => c),
  );
  if (enabled.size === 0) return [];

  const items: UpcomingItem[] = [];
  const startSeg = Math.max(0, Math.floor(currentDistance / SEGMENT_LENGTH));
  const endSeg = Math.floor((currentDistance + lookahead) / SEGMENT_LENGTH);
  for (let seg = startSeg; seg <= endSeg; seg++) {
    const segStart = seg * SEGMENT_LENGTH;
    const data = getSegmentData(seg);

    // Relics — boost OR debuff (skip plain "gold" coins; not actionable).
    for (const r of data.relics) {
      if (r.type === "gold") continue;
      const meta = META[r.type];
      if (!meta || !enabled.has(meta.category)) continue;
      const itemZ = segStart + SEGMENT_LENGTH * 0.5;
      const ahead = itemZ - currentDistance;
      if (ahead < 0 || ahead > lookahead) continue;
      items.push({
        key: r.id,
        category: meta.category,
        label: meta.label,
        emoji: meta.emoji,
        ahead,
        lane: r.lane,
      });
    }

    // Ground obstacles.
    if (enabled.has("ground")) {
      for (const o of data.obstacles) {
        const meta = META[o.type];
        if (!meta) continue;
        const itemZ = segStart + SEGMENT_LENGTH * 0.5;
        const ahead = itemZ - currentDistance;
        if (ahead < 0 || ahead > lookahead) continue;
        items.push({
          key: o.id,
          category: meta.category,
          label: meta.label,
          emoji: meta.emoji,
          ahead,
          lane: o.lane,
        });
      }
    }

    // Aerial entities (filter friendly NPCs — frog/eagle/snake — they're
    // greet-only, not boosts/hazards).
    if (enabled.has("aerial")) {
      for (const a of getAerialForSegment(seg)) {
        const meta = META[a.kind];
        if (!meta) continue;
        const itemZ = segStart + a.zOffset;
        const ahead = itemZ - currentDistance;
        if (ahead < 0 || ahead > lookahead) continue;
        items.push({
          key: a.id,
          category: meta.category,
          label: meta.label,
          emoji: meta.emoji,
          ahead,
          lane: a.lane,
        });
      }
    }
  }

  items.sort((a, b) => a.ahead - b.ahead);
  return items;
}
