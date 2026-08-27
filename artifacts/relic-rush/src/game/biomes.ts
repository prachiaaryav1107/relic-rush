export type BiomeId =
  | "ruins"
  | "snow"
  | "forest"
  | "coast"
  | "neon"
  | "volcano"
  | "crystal"
  | "steppe"
  | "underworld"
  | "mars";

export interface Biome {
  id: BiomeId;
  name: string;
  skyTop: string;
  skyHorizon: string;
  fogNear: number;
  fogFar: number;
  ambientIntensity: number;
  ambientColor: string;
  sunColor: string;
  sunIntensity: number;
  rimColor: string;
  rimIntensity: number;
  trackBase: string;
  trackEdge: string;
  laneLine: string;
  groundColor: string;
}

export const BIOMES: Biome[] = [
  {
    id: "ruins",
    name: "Ancient Ruins",
    skyTop: "#5a7fa8",
    skyHorizon: "#d4956a",
    fogNear: 40,
    fogFar: 100,
    ambientIntensity: 0.6,
    ambientColor: "#ffffff",
    sunColor: "#ffffff",
    sunIntensity: 1.4,
    rimColor: "#ffa040",
    rimIntensity: 0.3,
    trackBase: "#c4955a",
    trackEdge: "#8a6240",
    laneLine: "#a07040",
    groundColor: "#d4a96a",
  },
  {
    id: "snow",
    name: "Frozen Peaks",
    skyTop: "#7090b0",
    skyHorizon: "#cfd8e0",
    fogNear: 25,
    fogFar: 80,
    ambientIntensity: 0.85,
    ambientColor: "#dceaff",
    sunColor: "#fff8e8",
    sunIntensity: 1.2,
    rimColor: "#88aacc",
    rimIntensity: 0.4,
    trackBase: "#a8b4c0",
    trackEdge: "#6d7a86",
    laneLine: "#dde6ee",
    groundColor: "#eaf1f7",
  },
  {
    id: "forest",
    name: "Verdant Forest",
    skyTop: "#5a7048",
    skyHorizon: "#9bb27e",
    fogNear: 18,
    fogFar: 70,
    ambientIntensity: 0.55,
    ambientColor: "#c0d8a0",
    sunColor: "#fff0c8",
    sunIntensity: 1.1,
    rimColor: "#446020",
    rimIntensity: 0.4,
    trackBase: "#5e4a30",
    trackEdge: "#3a2c1c",
    laneLine: "#7a6240",
    groundColor: "#3d5a28",
  },
  {
    id: "coast",
    name: "Coastal Shores",
    skyTop: "#5fa0c8",
    skyHorizon: "#f0d4a0",
    fogNear: 50,
    fogFar: 130,
    ambientIntensity: 0.75,
    ambientColor: "#e8f4ff",
    sunColor: "#fff4d8",
    sunIntensity: 1.5,
    rimColor: "#ffb070",
    rimIntensity: 0.35,
    trackBase: "#d8c89a",
    trackEdge: "#9a7c50",
    laneLine: "#b89c70",
    groundColor: "#3a8aaa",
  },
  {
    id: "neon",
    name: "Neon Highway",
    skyTop: "#0a0420",
    skyHorizon: "#3a1a4a",
    fogNear: 30,
    fogFar: 85,
    ambientIntensity: 0.4,
    ambientColor: "#5a4a8a",
    sunColor: "#aa88ff",
    sunIntensity: 0.7,
    rimColor: "#ff2080",
    rimIntensity: 0.9,
    trackBase: "#1a1a22",
    trackEdge: "#0a0a14",
    laneLine: "#ffee44",
    groundColor: "#0a0612",
  },
  {
    id: "volcano",
    name: "Molten Rift",
    skyTop: "#4a0a0a",
    skyHorizon: "#ff5a1a",
    fogNear: 22,
    fogFar: 75,
    ambientIntensity: 0.5,
    ambientColor: "#ff8a4a",
    sunColor: "#ffb060",
    sunIntensity: 1.3,
    rimColor: "#ff3010",
    rimIntensity: 0.8,
    trackBase: "#3a1a14",
    trackEdge: "#1a0a08",
    laneLine: "#ff6a20",
    groundColor: "#1a0808",
  },
  {
    id: "crystal",
    name: "Crystal Caverns",
    skyTop: "#1a0a3a",
    skyHorizon: "#6a3aaa",
    fogNear: 20,
    fogFar: 70,
    ambientIntensity: 0.65,
    ambientColor: "#c8a0ff",
    sunColor: "#e0c8ff",
    sunIntensity: 0.9,
    rimColor: "#40e0d0",
    rimIntensity: 0.7,
    trackBase: "#3a2a5a",
    trackEdge: "#1a0e2c",
    laneLine: "#a080ff",
    groundColor: "#2a1a44",
  },
  {
    id: "steppe",
    name: "Stormy Steppe",
    skyTop: "#3a4858",
    skyHorizon: "#6a7888",
    fogNear: 28,
    fogFar: 90,
    ambientIntensity: 0.5,
    ambientColor: "#a0b0c0",
    sunColor: "#dadce0",
    sunIntensity: 0.8,
    rimColor: "#9ab8d0",
    rimIntensity: 0.5,
    trackBase: "#4a4030",
    trackEdge: "#2a2418",
    laneLine: "#8a7050",
    groundColor: "#3a4030",
  },
  {
    // Underworld — deep red/black hellscape with brimstone ambient and
    // sulphur-yellow lane lines. Tighter fog than volcano so it feels
    // claustrophobic.
    id: "underworld",
    name: "Underworld",
    skyTop: "#0a0204",
    skyHorizon: "#5a0a18",
    fogNear: 18,
    fogFar: 60,
    ambientIntensity: 0.45,
    ambientColor: "#a02030",
    sunColor: "#ff6040",
    sunIntensity: 0.7,
    rimColor: "#ff2050",
    rimIntensity: 1.0,
    trackBase: "#1c0608",
    trackEdge: "#0a0204",
    laneLine: "#ffaa30",
    groundColor: "#0a0204",
  },
  {
    // Mars — dusty orange sky, rust ground, pale-grey rocks. Lower
    // ambient (thin atmosphere) but bright sun so contrast is high.
    id: "mars",
    name: "Martian Dunes",
    skyTop: "#3a1408",
    skyHorizon: "#d86a3a",
    fogNear: 32,
    fogFar: 110,
    ambientIntensity: 0.4,
    ambientColor: "#d8a070",
    sunColor: "#fff0d8",
    sunIntensity: 1.25,
    rimColor: "#ff9060",
    rimIntensity: 0.6,
    trackBase: "#6a3018",
    trackEdge: "#3a1808",
    laneLine: "#f0d090",
    groundColor: "#8a3818",
  },
];

export const BIOME_LENGTH = 700;

// Deterministic per-block hash so the random biome sequence is stable for a
// given run seed (set in startGame). Avoids repeating the same biome twice in
// a row.
function hashBlock(seed: number, blockIdx: number): number {
  let h = (seed ^ (blockIdx * 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export function getBiomeIndexForBlock(
  seed: number,
  blockIdx: number,
): number {
  if (blockIdx <= 0) return 0; // always start in ruins for a familiar opening
  const n = BIOMES.length;
  // Iteratively roll the deterministic sequence forward so each block is
  // compared against the previous block's *adjusted* index (not raw hash) —
  // guaranteeing no immediate biome repeat in any sequence.
  let prev = 0;
  for (let i = 1; i <= blockIdx; i++) {
    const raw = hashBlock(seed, i) % n;
    prev = raw === prev ? (raw + 1) % n : raw;
  }
  return prev;
}

export function getBiomeIndexForDistance(
  distance: number,
  seed: number,
): number {
  const blockIdx = Math.floor(Math.max(0, distance) / BIOME_LENGTH);
  return getBiomeIndexForBlock(seed, blockIdx);
}

export function getBiomeForDistance(distance: number, seed: number): Biome {
  return BIOMES[getBiomeIndexForDistance(distance, seed)];
}
