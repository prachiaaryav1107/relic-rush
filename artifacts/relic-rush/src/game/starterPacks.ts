/**
 * Starter Packs — local-only IAP stub.
 *
 * Defines 20 starter packs with prices stepping by $10 USD from $4.99 up
 * through $194.99, plus a final $199.99 "whale" tier. Each pack grants a
 * scaling bundle of coins + gems and can only be claimed ONCE per device
 * (tracked in localStorage). Higher-priced packs add a "value bonus" %
 * that increases the gem payout to make late tiers feel better than just
 * linearly buying the cheapest pack repeatedly.
 *
 * NOTE: There is no real payment processing. The "Get" button immediately
 * credits the rewards locally. The UI carries an honest disclaimer.
 */

const STORAGE_KEY = "relicRush.starterPacks.claimed.v1";

/** A single starter pack offering. */
export interface StarterPack {
  id: string;
  /** Display price in USD (e.g. 4.99, 14.99). */
  priceUsd: number;
  /** Coin reward when claimed. */
  coins: number;
  /** Gem reward when claimed (already includes valueBonusPct). */
  gems: number;
  /** Marketing label for the pack. */
  name: string;
  /** Bonus % above the linear baseline (cosmetic copy on the card). */
  valueBonusPct: number;
  /** Theme accent color for the card. */
  accent: string;
  /** Short tagline / "best value" badge or empty. */
  badge: string;
}

/** Tier name lookup keyed by index — keeps the price array readable. */
const TIER_NAMES = [
  "Pebble",        // 4.99
  "Spark",         // 14.99
  "Ember",         // 24.99
  "Flame",         // 34.99
  "Bonfire",       // 44.99
  "Inferno",       // 54.99
  "Stoneheart",    // 64.99
  "Ironclad",      // 74.99
  "Goldveil",      // 84.99
  "Platinum",      // 94.99
  "Mythril",       // 104.99
  "Adamant",       // 114.99
  "Stellar",       // 124.99
  "Nebular",       // 134.99
  "Galactic",      // 144.99
  "Cosmic",        // 154.99
  "Void Walker",   // 164.99
  "Eclipsed",      // 174.99
  "Ascendant",     // 184.99
  "Sovereign",     // 199.99 (whale tier)
];

/** Color ramp from cheap → premium so the cards visually escalate. */
const TIER_COLORS = [
  "#9aa3b2", "#7ce0a8", "#7ce0ff", "#74a8ff", "#a78bff",
  "#d27cff", "#ff9ec7", "#ffb37c", "#ffcc66", "#ffe085",
  "#ffe44a", "#fff066", "#bfffd4", "#7cffd6", "#7cf0ff",
  "#a8d4ff", "#c4a8ff", "#e69cff", "#ff8cd4", "#ff5c7a",
];

/** Generated price ladder: 4.99, 14.99, ... 184.99, then 199.99. */
function makePrices(): number[] {
  const out: number[] = [];
  for (let i = 0; i < 19; i += 1) out.push(4.99 + i * 10);
  out.push(199.99); // honor the user-requested upper bound
  return out;
}

/** All 20 starter packs sorted cheapest → most expensive. */
export const STARTER_PACKS: StarterPack[] = makePrices().map((price, i) => {
  // Bonus % grows every tier; capped by index. The cheapest pack has 0 bonus.
  const valueBonusPct = i * 5;
  // Baseline economy: $1 USD → 1000 coins + 10 gems. Higher tiers also
  // get the bonus % applied to gems (premium currency feels rewarding).
  const baseCoins = Math.round(price * 1000);
  const baseGems = Math.round(price * 10);
  const gems = Math.round(baseGems * (1 + valueBonusPct / 100));
  // Highlight a few "best value" tiers so players have a recommended path.
  let badge = "";
  if (i === 2) badge = "STARTER";
  else if (i === 7) badge = "POPULAR";
  else if (i === 13) badge = "BEST VALUE";
  else if (i === 19) badge = "★ MEGA";
  return {
    id: `pack_${i}`,
    priceUsd: price,
    coins: baseCoins,
    gems,
    name: TIER_NAMES[i] ?? `Tier ${i + 1}`,
    valueBonusPct,
    accent: TIER_COLORS[i] ?? "#7ce0ff",
    badge,
  };
});

/** Format a USD price with the $ prefix and 2 decimals. */
export function formatPrice(usd: number): string {
  return `$${usd.toFixed(2)}`;
}

/** Read the set of pack IDs already claimed on this device. */
export function loadClaimedPacks(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return new Set();
    return new Set(arr.filter((x): x is string => typeof x === "string"));
  } catch {
    return new Set();
  }
}

/** Persist the claimed-pack set after granting a reward. */
export function saveClaimedPacks(set: Set<string>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...set]));
  } catch {
    // ignore quota / privacy-mode errors
  }
}
