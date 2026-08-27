import type { Material } from "@/game/mines";

export type SpinRewardKind =
  | "coins"
  | "gems"
  | "ore"
  | "boost"
  | "gear"
  | "character";

export interface SpinReward {
  kind: SpinRewardKind;
  amount: number;
  oreType?: Material;
  boostId?: string;
  /** Gear id resolved at build-time against the player's owned-gear set. */
  gearId?: string;
  characterId?: string;
  label: string;
  icon: string;
  color: string;
  rarity: "common" | "uncommon" | "rare" | "epic";
}

export interface SpinSegment {
  id: string;
  weight: number;
  label: string;
  icon: string;
  color: string;
  rarity: SpinReward["rarity"];
  build: (rng: () => number) => SpinReward;
}

export const SPIN_FREE_COOLDOWN_MS = 12 * 60 * 60 * 1000;
export const SPIN_GEM_COST = 25;
export const SPIN_BULK_COUNT = 10;
export const SPIN_BULK_GEM_COST = 200;

/**
 * Bulk-spin tier ladder. Each tier is a fixed-size pack at a discounted
 * gem rate vs. single-spinning. Discount grows with tier so 1000-spin
 * "whales" get the steepest break — encourages the gem-rich to commit.
 *
 * Discount % is approximate (gem prices are rounded to nice numbers).
 */
export interface SpinTier {
  count: number;
  gemCost: number;
  discountPct: number;
  label: string;
  badge: string;
  badgeColor: string;
  buttonColor: string;
}

export const SPIN_TIERS: SpinTier[] = [
  { count: 25,   gemCost: 500,    discountPct: 20, label: "25× Spin Pack",    badge: "VALUE",    badgeColor: "#7ce0ff", buttonColor: "#7ce0ff" },
  { count: 50,   gemCost: 950,    discountPct: 24, label: "50× Spin Pack",    badge: "POPULAR",  badgeColor: "#a0e060", buttonColor: "#a0e060" },
  { count: 100,  gemCost: 1800,   discountPct: 28, label: "100× Spin Pack",   badge: "BEST",     badgeColor: "#ffcc77", buttonColor: "#ffcc77" },
  { count: 1000, gemCost: 16_000, discountPct: 36, label: "1000× Mega Pack",  badge: "WHALE",    badgeColor: "#ff6acf", buttonColor: "#ff6acf" },
];

const LS_NEXT_FREE = "relic-rush-spin-next-free";

export function loadNextFreeSpinAt(): number {
  try {
    const raw = localStorage.getItem(LS_NEXT_FREE);
    if (!raw) return 0;
    const n = Number(raw);
    return isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

export function saveNextFreeSpinAt(ts: number): void {
  try {
    localStorage.setItem(LS_NEXT_FREE, String(ts));
  } catch {
    // ignore
  }
}

export const SPIN_SEGMENTS: SpinSegment[] = [
  {
    id: "coins-small",
    weight: 28,
    label: "50 Coins",
    icon: "🪙",
    color: "#ffd166",
    rarity: "common",
    build: () => ({
      kind: "coins",
      amount: 50,
      label: "+50 Coins",
      icon: "🪙",
      color: "#ffd166",
      rarity: "common",
    }),
  },
  {
    id: "ore-silver",
    weight: 18,
    label: "5 Silver",
    icon: "🥈",
    color: "#cfd8e0",
    rarity: "common",
    build: () => ({
      kind: "ore",
      oreType: "silver",
      amount: 5,
      label: "+5 Silver Ore",
      icon: "🥈",
      color: "#cfd8e0",
      rarity: "common",
    }),
  },
  {
    id: "coins-big",
    weight: 16,
    label: "250 Coins",
    icon: "💰",
    color: "#ffcc55",
    rarity: "uncommon",
    build: () => ({
      kind: "coins",
      amount: 250,
      label: "+250 Coins",
      icon: "💰",
      color: "#ffcc55",
      rarity: "uncommon",
    }),
  },
  {
    id: "ore-gold",
    weight: 13,
    label: "3 Gold",
    icon: "🥇",
    color: "#ffd24a",
    rarity: "uncommon",
    build: () => ({
      kind: "ore",
      oreType: "gold",
      amount: 3,
      label: "+3 Gold Ore",
      icon: "🥇",
      color: "#ffd24a",
      rarity: "uncommon",
    }),
  },
  {
    id: "gems",
    weight: 10,
    label: "10 Gems",
    icon: "💎",
    color: "#7ce0ff",
    rarity: "uncommon",
    build: () => ({
      kind: "gems",
      amount: 10,
      label: "+10 Gems",
      icon: "💎",
      color: "#7ce0ff",
      rarity: "uncommon",
    }),
  },
  {
    id: "boost",
    weight: 7,
    label: "Random Boost",
    icon: "⚡",
    color: "#ffcc77",
    rarity: "rare",
    build: (rng) => {
      const ids = ["iron-lure", "rocket-fuel", "phoenix-heart"];
      const boostId = ids[Math.floor(rng() * ids.length) % ids.length];
      return {
        kind: "boost",
        boostId,
        amount: 1,
        label: "+1 Boost Charge",
        icon: "⚡",
        color: "#ffcc77",
        rarity: "rare",
      };
    },
  },
  {
    id: "ore-diamond",
    weight: 5,
    label: "1 Diamond",
    icon: "💠",
    color: "#b8f4ff",
    rarity: "rare",
    build: () => ({
      kind: "ore",
      oreType: "diamond",
      amount: 1,
      label: "+1 Diamond Ore",
      icon: "💠",
      color: "#b8f4ff",
      rarity: "rare",
    }),
  },
  {
    id: "gear",
    weight: 4,
    label: "Mystery Gear",
    icon: "🛠",
    color: "#c8a8ff",
    rarity: "epic",
    build: () => ({
      // Resolved against the player's owned-gear set in buildSpin so the
      // reveal label (and bulk-pre-walk) match what's actually granted.
      kind: "gear",
      amount: 1,
      label: "Mystery Gear",
      icon: "🛠",
      color: "#c8a8ff",
      rarity: "epic",
    }),
  },
  {
    id: "character",
    weight: 3,
    label: "Character!",
    icon: "🌟",
    color: "#ff9ed1",
    rarity: "epic",
    build: () => ({
      kind: "character",
      amount: 1,
      label: "Mystery Character",
      icon: "🌟",
      color: "#ff9ed1",
      rarity: "epic",
    }),
  },
];

/** Pick a segment index by weight using the supplied RNG (0..1). */
export function pickSegmentIndex(rng: () => number): number {
  const total = SPIN_SEGMENTS.reduce((s, seg) => s + seg.weight, 0);
  let r = rng() * total;
  for (let i = 0; i < SPIN_SEGMENTS.length; i++) {
    r -= SPIN_SEGMENTS[i].weight;
    if (r <= 0) return i;
  }
  return SPIN_SEGMENTS.length - 1;
}

export function formatCooldown(ms: number): string {
  if (ms <= 0) return "Ready";
  const totalSec = Math.ceil(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m.toString().padStart(2, "0")}m`;
  if (m > 0) return `${m}m ${s.toString().padStart(2, "0")}s`;
  return `${s}s`;
}
