/**
 * Mines, materials, crafting.
 *
 * Off-road mine entrances spawn periodically on the main track. Running into
 * one diverts the player into a mine sub-run (themed track + dense ore field)
 * for a fixed distance, after which the path reconnects to the main route in
 * the same difficulty tier.
 *
 * Ore harvested in mines feeds the Forge — used to craft gears (persistent
 * equipped items granting passive run bonuses) and boosts (single-run
 * consumables auto-applied at the start of the next run).
 */

export type Material = "silver" | "gold" | "diamond";

export const MATERIALS: Material[] = ["silver", "gold", "diamond"];

/**
 * Forward-progress multiplier applied while the player is inside a mine
 * tributary. Distance still increases (never backward), but at a reduced
 * rate — the trade-off for harvesting ore. 0.7 = ~30 % slower river current.
 */
export const MINE_SPEED_MULT = 0.7;

export interface MineType {
  id: Material;
  name: string;
  /** Earliest difficulty tier this mine can appear in. */
  minTier: number;
  /** How far the player runs inside this mine before reconnecting (m). */
  length: number;
  /** Visual track tint while inside. */
  trackBase: string;
  trackEdge: string;
  laneLine: string;
  groundColor: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  /** Vein decal color glowing on the track surface. */
  veinColor: string;
  /** Crystal/ore display color. */
  oreColor: string;
  oreEmissive: string;
}

export const MINE_TYPES: Record<Material, MineType> = {
  silver: {
    id: "silver",
    name: "Silver Lode",
    minTier: 0,
    length: 280,
    trackBase: "#3a3e44",
    trackEdge: "#1c1e22",
    laneLine: "#9aa6b4",
    groundColor: "#1a1c20",
    fogColor: "#1a1e22",
    fogNear: 14,
    fogFar: 60,
    veinColor: "#cfd8e0",
    oreColor: "#dde6ee",
    oreEmissive: "#5a6a7a",
  },
  gold: {
    id: "gold",
    name: "Gold Vein",
    minTier: 1,
    length: 360,
    trackBase: "#3a2c14",
    trackEdge: "#1c1408",
    laneLine: "#ffcc55",
    groundColor: "#1a1208",
    fogColor: "#1a1408",
    fogNear: 12,
    fogFar: 55,
    veinColor: "#ffd24a",
    oreColor: "#ffdc66",
    oreEmissive: "#a07000",
  },
  diamond: {
    id: "diamond",
    name: "Diamond Hollow",
    minTier: 2,
    length: 460,
    trackBase: "#1c2a3a",
    trackEdge: "#0a141e",
    laneLine: "#9ee6ff",
    groundColor: "#08101a",
    fogColor: "#0a1626",
    fogNear: 10,
    fogFar: 50,
    veinColor: "#b8f4ff",
    oreColor: "#cffaff",
    oreEmissive: "#3aa0c8",
  },
};

/** Per-ore-pickup yield for each mine type. */
export function oreYieldPerPickup(type: Material): number {
  if (type === "diamond") return 1;
  if (type === "gold") return 1;
  return 1;
}

// ─────────────────────────── crafting ────────────────────────────

export type GearEffect =
  | "extraStartSpeed"
  | "longerMagnet"
  | "startWithShield"
  | "doubleCoinReward"
  /** Begin every run with the magnet active for `effectAmount` seconds. */
  | "startWithMagnetGear"
  /** Begin every run with `effectAmount` ghost-shield charges. */
  | "startWithGhostShieldGear"
  /** Begin every run with `effectAmount` extra free revives. */
  | "extraStartRevive"
  /** Begin every run with `effectAmount` seconds of bonus invulnerability. */
  | "extraStartInvuln";

export interface Gear {
  id: string;
  name: string;
  blurb: string;
  cost: { silver?: number; gold?: number; diamond?: number };
  effect: GearEffect;
  effectAmount: number;
  icon: string;
}

export const GEARS: Gear[] = [
  // ─── tier 0 — early game, silver only ─────────────────────────────
  {
    id: "bronze-sprintplate",
    name: "Bronze Sprintplate",
    blurb: "A modest tin-and-leather greave. Every run starts a hair quicker.",
    cost: { silver: 4 },
    effect: "extraStartSpeed",
    effectAmount: 0.8,
    icon: "🦶",
  },
  {
    id: "silverstep-boots",
    name: "Silverstep Boots",
    blurb: "Hand-stitched runners' boots. Begin every run noticeably faster.",
    cost: { silver: 8 },
    effect: "extraStartSpeed",
    effectAmount: 1.5,
    icon: "👟",
  },
  {
    id: "magnetar-coil",
    name: "Magnetar Coil",
    blurb: "A wound silver lodestone. Begin every run with the magnet active for 4 s.",
    cost: { silver: 10, gold: 1 },
    effect: "startWithMagnetGear",
    effectAmount: 4,
    icon: "🌀",
  },

  // ─── tier 1 — gold-bearing pieces ────────────────────────────────
  {
    id: "goldweave-magnet",
    name: "Goldweave Magnet",
    blurb: "Magnet relics last 2 seconds longer once activated.",
    cost: { silver: 6, gold: 4 },
    effect: "longerMagnet",
    effectAmount: 2,
    icon: "🧲",
  },
  {
    id: "silvercatch-net",
    name: "Silvercatch Net",
    blurb: "A finely-woven mesh that grips relics tighter — magnet duration +4 s.",
    cost: { silver: 8, gold: 6 },
    effect: "longerMagnet",
    effectAmount: 4,
    icon: "🕸",
  },
  {
    id: "veterans-sigil",
    name: "Veteran's Sigil",
    blurb: "Engraved with old prospectors' marks. +2 s of starting invulnerability.",
    cost: { silver: 6, gold: 5 },
    effect: "extraStartInvuln",
    effectAmount: 2,
    icon: "🎖",
  },
  {
    id: "wraith-cloak",
    name: "Wraith Cloak",
    blurb: "Spectral linen woven from temple shadows. Begin each run with 1 ghost-shield charge.",
    cost: { silver: 8, gold: 5, diamond: 1 },
    effect: "startWithGhostShieldGear",
    effectAmount: 1,
    icon: "🥷",
  },

  // ─── tier 2 — diamond-bearing endgame ────────────────────────────
  {
    id: "diamond-aegis",
    name: "Diamond Aegis",
    blurb: "Spawn each run with a free shield bubble.",
    cost: { silver: 4, gold: 4, diamond: 2 },
    effect: "startWithShield",
    effectAmount: 1,
    icon: "🛡",
  },
  {
    id: "prospectors-charm",
    name: "Prospector's Charm",
    blurb: "Every relic is worth one extra coin.",
    cost: { silver: 10, gold: 6, diamond: 1 },
    effect: "doubleCoinReward",
    effectAmount: 1,
    icon: "🪬",
  },
  {
    id: "treasurers-crown",
    name: "Treasurer's Crown",
    blurb: "Royal favor of the temple kings. Every relic is worth two extra coins.",
    cost: { silver: 12, gold: 10, diamond: 3 },
    effect: "doubleCoinReward",
    effectAmount: 2,
    icon: "👑",
  },
  {
    id: "galewalker-greaves",
    name: "Galewalker Greaves",
    blurb: "Diamond-spurred greaves. Begin every run dramatically faster.",
    cost: { silver: 10, gold: 8, diamond: 3 },
    effect: "extraStartSpeed",
    effectAmount: 3,
    icon: "🌪",
  },
  {
    id: "phoenix-sigil",
    name: "Phoenix Sigil",
    blurb: "A diamond pendant that hums with ember-light. Begin every run with one extra free revive.",
    cost: { silver: 8, gold: 8, diamond: 4 },
    effect: "extraStartRevive",
    effectAmount: 1,
    icon: "🔥",
  },
];

export type BoostEffect =
  | "startWithMagnet"
  | "startWithSpeed"
  | "freeRevive"
  /** Begin the run with N ghost-shield charges (one consumed per cursed-relic hit). */
  | "startWithGhostShield"
  /** Adds a flat % to the run's coin-pickup bonus (stacks with character ability). */
  | "startWithCoinBonus"
  /** Adds a flat unit/s to the run's persistent speed bonus (faster every frame, not a timed boost). */
  | "startWithSpeedBonus"
  /** Begin the run with the shield bubble active (one free hit). */
  | "startWithShield"
  /** Multiplies the run's score-reward multiplier (e.g. 1.2× score). */
  | "startWithRewardMult"
  /** Begin the run with N seconds of plain invulnerability (no shield bubble). */
  | "startWithInvuln";

export interface Boost {
  id: string;
  name: string;
  blurb: string;
  cost: { silver?: number; gold?: number; diamond?: number };
  effect: BoostEffect;
  icon: string;
}

export const BOOSTS: Boost[] = [
  {
    id: "iron-lure",
    name: "Iron Lure",
    blurb: "Begin your next run with the magnet active.",
    cost: { silver: 5 },
    effect: "startWithMagnet",
    icon: "🌀",
  },
  {
    id: "solar-engine",
    name: "Solar Engine",
    blurb: "Begin your next run with a speed boost.",
    cost: { silver: 4, gold: 3 },
    effect: "startWithSpeed",
    icon: "🔥",
  },
  {
    id: "phoenix-heart",
    name: "Phoenix Heart",
    blurb: "Revive once for free on your next run.",
    cost: { silver: 6, gold: 4, diamond: 2 },
    effect: "freeRevive",
    icon: "🪶",
  },
  {
    id: "ghost-ward",
    name: "Ghost Ward",
    blurb: "Start with 2 ghost-shield charges. Each absorbs one cursed-relic shroud.",
    cost: { silver: 5, gold: 3, diamond: 1 },
    effect: "startWithGhostShield",
    icon: "👻",
  },
  {
    id: "treasure-map",
    name: "Treasure Map",
    blurb: "Inked on saint's vellum. Every relic on this run pays out +25% coins.",
    cost: { silver: 6, gold: 2 },
    effect: "startWithCoinBonus",
    icon: "🗺",
  },
  {
    id: "tail-wind",
    name: "Tail Wind",
    blurb: "Bottled mountain gale. Permanently +1.0 base speed for this run only.",
    cost: { silver: 5, gold: 3 },
    effect: "startWithSpeedBonus",
    icon: "🌬",
  },
  {
    id: "aegis-mantle",
    name: "Aegis Mantle",
    blurb: "A consecrated cloak. Begin the run with the shield bubble already up.",
    cost: { silver: 4, gold: 4 },
    effect: "startWithShield",
    icon: "🛡",
  },
  {
    id: "diviners-lens",
    name: "Diviner's Lens",
    blurb: "Crystal-cut focus. Score gains for this run are multiplied by 1.2×.",
    cost: { silver: 4, gold: 3, diamond: 1 },
    effect: "startWithRewardMult",
    icon: "🔮",
  },
  {
    id: "battle-standard",
    name: "Battle Standard",
    blurb: "A war-torn banner planted at the gate. Begin the run with 4s of invulnerability.",
    cost: { silver: 5, gold: 4, diamond: 1 },
    effect: "startWithInvuln",
    icon: "🚩",
  },
];

/** Per-boost numeric magnitudes applied at run start. Centralized so the UI
 *  blurbs and the `startGame` consumer agree on the same values. */
export const BOOST_MAGNITUDES = {
  /** Flat % added to coinPickupBonusPct per Treasure Map consumed. */
  coinBonusPct: 25,
  /** Flat unit/s added to runSpeedBonus (and startSpeed) per Tail Wind. */
  speedBonusUnits: 1.0,
  /** Multiplicative factor applied to runRewardMult per Diviner's Lens. */
  rewardMultPer: 1.2,
  /** Seconds of plain invulnerability per Battle Standard. */
  invulnSeconds: 4,
} as const;

export function getGearById(id: string | null): Gear | null {
  if (!id) return null;
  return GEARS.find((g) => g.id === id) ?? null;
}

export function getBoostById(id: string): Boost | null {
  return BOOSTS.find((b) => b.id === id) ?? null;
}

export function canAffordCost(
  cost: { silver?: number; gold?: number; diamond?: number },
  ores: { silver: number; gold: number; diamond: number },
): boolean {
  return (
    ores.silver >= (cost.silver ?? 0) &&
    ores.gold >= (cost.gold ?? 0) &&
    ores.diamond >= (cost.diamond ?? 0)
  );
}

// ─────────────────────────── persistence ─────────────────────────

const LS_ORES = "relic-rush-ores";
const LS_OWNED_GEARS = "relic-rush-owned-gears";
const LS_EQUIPPED_GEAR = "relic-rush-equipped-gear"; // legacy: single id
const LS_EQUIPPED_GEAR_IDS = "relic-rush-equipped-gear-ids"; // new: array
const LS_GEAR_SLOT_COUNT = "relic-rush-gear-slot-count";
const LS_BOOSTS = "relic-rush-boost-inventory";

/** Default loadout: a single equip slot until expanded via gems / pack. */
export const DEFAULT_GEAR_SLOT_COUNT = 1;
/** Hard cap on equip slots — also the number granted by the Forge Expansion. */
export const MAX_GEAR_SLOT_COUNT = 6;
/**
 * Per-slot gem costs to expand from N→N+1 slots. Slot 1 is free; slots 2..6
 * climb steeply so the pack offer stays attractive.
 *   slot 2: 200 gems
 *   slot 3: 400 gems
 *   slot 4: 800 gems
 *   slot 5: 1500 gems
 *   slot 6: 3000 gems
 */
export const GEAR_SLOT_GEM_COSTS: number[] = [0, 200, 400, 800, 1500, 3000];

export interface OreState {
  silver: number;
  gold: number;
  diamond: number;
}

export function loadOres(): OreState {
  try {
    const raw = localStorage.getItem(LS_ORES);
    if (!raw) return { silver: 0, gold: 0, diamond: 0 };
    const p = JSON.parse(raw);
    return {
      silver: Math.max(0, Number(p.silver) || 0),
      gold: Math.max(0, Number(p.gold) || 0),
      diamond: Math.max(0, Number(p.diamond) || 0),
    };
  } catch {
    return { silver: 0, gold: 0, diamond: 0 };
  }
}

export function saveOres(ores: OreState): void {
  try {
    localStorage.setItem(LS_ORES, JSON.stringify(ores));
  } catch {
    // ignore
  }
}

export function loadOwnedGears(): string[] {
  try {
    const raw = localStorage.getItem(LS_OWNED_GEARS);
    if (!raw) return [];
    const p = JSON.parse(raw);
    if (Array.isArray(p)) return p.filter((id) => typeof id === "string");
  } catch {
    // ignore
  }
  return [];
}

export function saveOwnedGears(ids: string[]): void {
  try {
    localStorage.setItem(LS_OWNED_GEARS, JSON.stringify(ids));
  } catch {
    // ignore
  }
}

export function loadEquippedGear(): string | null {
  try {
    const raw = localStorage.getItem(LS_EQUIPPED_GEAR);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveEquippedGear(id: string | null): void {
  try {
    localStorage.setItem(LS_EQUIPPED_GEAR, JSON.stringify(id));
  } catch {
    // ignore
  }
}

/**
 * Multi-slot equip persistence. The array is the canonical source of truth
 * once the player has ever crafted gear. The legacy singular key is kept in
 * sync with `equippedGearIds[0] ?? null` so older code paths still see "the
 * primary slot" without breaking.
 */
export function loadEquippedGearIds(): string[] {
  try {
    const raw = localStorage.getItem(LS_EQUIPPED_GEAR_IDS);
    if (raw) {
      const p = JSON.parse(raw);
      if (Array.isArray(p)) {
        return p.filter((x): x is string => typeof x === "string");
      }
    }
  } catch {
    // fall through to legacy
  }
  // Migration: an existing player only had the singular slot.
  const legacy = loadEquippedGear();
  return legacy ? [legacy] : [];
}

export function saveEquippedGearIds(ids: string[]): void {
  try {
    localStorage.setItem(LS_EQUIPPED_GEAR_IDS, JSON.stringify(ids));
    // Keep the legacy key mirrored so any older read paths still resolve to
    // the primary slot.
    localStorage.setItem(LS_EQUIPPED_GEAR, JSON.stringify(ids[0] ?? null));
  } catch {
    // ignore
  }
}

export function loadGearSlotCount(): number {
  try {
    const raw = localStorage.getItem(LS_GEAR_SLOT_COUNT);
    if (!raw) return DEFAULT_GEAR_SLOT_COUNT;
    const n = Math.floor(Number(JSON.parse(raw)));
    if (Number.isFinite(n)) {
      return Math.max(DEFAULT_GEAR_SLOT_COUNT, Math.min(MAX_GEAR_SLOT_COUNT, n));
    }
  } catch {
    // ignore
  }
  return DEFAULT_GEAR_SLOT_COUNT;
}

export function saveGearSlotCount(n: number): void {
  try {
    const clamped = Math.max(
      DEFAULT_GEAR_SLOT_COUNT,
      Math.min(MAX_GEAR_SLOT_COUNT, Math.floor(n)),
    );
    localStorage.setItem(LS_GEAR_SLOT_COUNT, JSON.stringify(clamped));
  } catch {
    // ignore
  }
}

export function loadBoostInventory(): Record<string, number> {
  try {
    const raw = localStorage.getItem(LS_BOOSTS);
    if (!raw) return {};
    const p = JSON.parse(raw);
    if (p && typeof p === "object" && !Array.isArray(p)) {
      const out: Record<string, number> = {};
      for (const [k, v] of Object.entries(p)) {
        const n = Math.max(0, Math.floor(Number(v) || 0));
        if (n > 0) out[k] = n;
      }
      return out;
    }
  } catch {
    // ignore
  }
  return {};
}

export function saveBoostInventory(inv: Record<string, number>): void {
  try {
    localStorage.setItem(LS_BOOSTS, JSON.stringify(inv));
  } catch {
    // ignore
  }
}

// ─────────────────────── per-segment placement ────────────────────

/** Lightweight 32-bit hash for deterministic mine placement. */
function hash32(a: number, b: number): number {
  let h = (a * 0x9e3779b1 + b * 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export interface MineEntranceSpawn {
  lane: number;
  type: Material;
  /** Stable id used for collision dedupe. */
  id: string;
}

/**
 * Deterministic mine entrance placement on the main track.
 * Roughly 1 in 7 segments hosts an entrance. Type is gated by current
 * difficulty tier so silver dominates early, gold and diamond appear later.
 */
export function getMineEntranceForSegment(
  segIndex: number,
  tier: number,
): MineEntranceSpawn | null {
  const h = hash32(segIndex, 9013);
  // ~14% spawn chance per segment, with a small lead-in so the first ~3
  // segments are clean.
  if (segIndex < 3) return null;
  if ((h & 0xff) > 35) return null;

  const lane = (h >>> 8) % 3;
  const typeRoll = (h >>> 16) & 0xff;

  let type: Material = "silver";
  if (tier >= 2 && typeRoll < 35) {
    type = "diamond";
  } else if (tier >= 1 && typeRoll < 95) {
    type = "gold";
  } else {
    type = "silver";
  }

  return { lane, type, id: `mine-${segIndex}` };
}

/**
 * Deterministic ore pickup spawn for a single mine-run segment slot.
 * Up to 3 lanes × up to 3 z-offsets, generally 4–8 ores per slot.
 */
export interface OreSpawn {
  id: string;
  lane: number;
  zOffset: number; // local z within segment
  type: Material;
}

const ORE_Z_OFFSETS = [-8, -4, 0, 4, 8];

export function getOresForSegment(
  slotKey: string | number,
  type: Material,
): OreSpawn[] {
  const h = hash32(typeof slotKey === "number" ? slotKey : strHash(slotKey), 13721);
  const out: OreSpawn[] = [];
  let counter = 0;
  for (let lane = 0; lane < 3; lane++) {
    let laneCount = 0;
    for (let zi = 0; zi < ORE_Z_OFFSETS.length; zi++) {
      const r = (hash32(h ^ (lane * 31 + zi * 7), counter++) & 0xff) / 255;
      // Sparser for diamond (rare), denser for silver (common).
      const threshold =
        type === "diamond" ? 0.42 : type === "gold" ? 0.55 : 0.65;
      if (r < threshold) {
        out.push({
          id: `ore-${slotKey}-${lane}-${zi}`,
          lane,
          zOffset: ORE_Z_OFFSETS[zi],
          type,
        });
        laneCount++;
      }
    }
    // Guarantee at least one ore per lane so every lane choice is rewarding.
    if (laneCount === 0) {
      const zi = (h >>> (lane * 4)) % ORE_Z_OFFSETS.length;
      out.push({
        id: `ore-${slotKey}-${lane}-fill`,
        lane,
        zOffset: ORE_Z_OFFSETS[zi],
        type,
      });
    }
  }
  return out;
}

function strHash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}
