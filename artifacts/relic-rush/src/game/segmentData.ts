import { OBSTACLE_TYPES, ObstacleType, SEGMENT_COUNT, SEGMENT_LENGTH } from "./constants";

export interface ObstacleData {
  lane: number;
  type: ObstacleType;
  id: string;
}

export interface RelicData {
  lane: number;
  type:
    | "gold"
    | "ghost"
    | "speed"
    | "magnet"
    | "shield"
    /** Cursed: triggers a 2–5s vision-shroud unless absorbed by a ghost shield. */
    | "cursed"
    /** +1 ghost-shield charge (rare in-run pickup). */
    | "ghostShield";
  id: string;
}

export interface SegmentData {
  id: number;
  obstacles: ObstacleData[];
  relics: RelicData[];
}

function seededRandom(seed: number): number {
  const x = Math.sin(seed + 1) * 10000;
  return x - Math.floor(x);
}

function generateSegmentData(segIndex: number): SegmentData {
  const seed = segIndex * 137 + 42;
  const obstacles: ObstacleData[] = [];
  const relics: RelicData[] = [];

  const numObstacles = seededRandom(seed) < 0.3 ? 0 : seededRandom(seed + 1) < 0.6 ? 1 : 2;
  const usedLanes = new Set<number>();

  for (let i = 0; i < numObstacles; i++) {
    const lane = Math.floor(seededRandom(seed + i * 7 + 2) * 3);
    if (usedLanes.has(lane)) continue;
    usedLanes.add(lane);
    const typeIdx = Math.floor(seededRandom(seed + i * 11 + 3) * OBSTACLE_TYPES.length);
    obstacles.push({
      lane,
      type: OBSTACLE_TYPES[typeIdx],
      id: `obs-${segIndex}-${i}`,
    });
  }

  const r20 = seededRandom(seed + 20);
  const numRelics = Math.floor(seededRandom(seed + 21) * 3) + 1;

  const freeLanes = [0, 1, 2].filter((l) => !usedLanes.has(l));
  for (let i = 0; i < Math.min(numRelics, freeLanes.length); i++) {
    const laneIdx = Math.floor(seededRandom(seed + i * 5 + 30) * freeLanes.length);
    const lane = freeLanes[laneIdx];

    let type: RelicData["type"] = "gold";
    if (i === 0) {
      if (r20 < 0.08) {
        type = "ghost";
      } else if (r20 < 0.14) {
        type = "speed";
      } else if (r20 < 0.20) {
        type = "magnet";
      } else if (r20 < 0.25) {
        type = "shield";
      } else if (r20 < 0.32) {
        // ~7% — cursed relic: avoid! Spawns a haunting ghost on contact.
        type = "cursed";
      } else if (r20 < 0.34) {
        // ~2% — rare ghost-shield pickup that absorbs one cursed-relic hit.
        type = "ghostShield";
      }
    }

    const suffix = type !== "gold" ? type : `${i}`;
    relics.push({ lane, type, id: `relic-${segIndex}-${suffix}` });
  }

  return { id: segIndex, obstacles, relics };
}

export const PRE_GENERATED_SEGMENTS: SegmentData[] = Array.from(
  { length: 500 },
  (_, i) => generateSegmentData(i)
);

export function getSegmentData(segIndex: number): SegmentData {
  return PRE_GENERATED_SEGMENTS[segIndex % PRE_GENERATED_SEGMENTS.length];
}

export function getInitialSegmentPositions(): number[] {
  return Array.from({ length: SEGMENT_COUNT }, (_, i) => -i * SEGMENT_LENGTH);
}
