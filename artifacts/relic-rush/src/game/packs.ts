/**
 * Real-money pack store (LOCAL STUB).
 *
 * Three pack tiers entitle the player to a permanent "mythical-beast spawn
 * boost" that increases the in-run probability of encountering a high-reward
 * mythical beast. Higher-priced packs grant a larger boost. Owning multiple
 * packs uses the **maximum** of their boosts (not additive) — we don't want
 * to incentivize stacking purchases past the top tier.
 *
 * **No real charges happen.** Until a payment integration is wired up, the
 * "Buy" button is a local stub that immediately marks the pack as owned and
 * persists ownership to localStorage. The UI is honest about this.
 */

export type PackTier =
  | "starter"
  | "pro"
  | "legendary"
  | "mega"
  | "legend"
  | "forge-expansion"
  | "ultimate";

export interface PackDef {
  id: PackTier;
  label: string;
  priceUsd: number;
  /** Multiplier added to the base mythical-beast spawn rate (e.g. 0.25 = +25%). */
  spawnBoost: number;
  blurb: string;
  /** Accent color used by the store card. */
  color: string;
  /** Bonus in-game coins immediately granted on purchase. */
  bonusCoins: number;
  /** Bonus gems immediately granted on purchase. Defaults to 0. */
  bonusGems?: number;
  /**
   * Optional character id to immediately unlock on purchase (e.g. limited
   * editions sold ONLY through the pack store — never offered through the
   * normal coin shop, daily rewards, or spin wheel).
   */
  unlocksCharacterId?: string;
  /** True if this pack should be highlighted as a limited edition. */
  isLimitedEdition?: boolean;
  /**
   * If true, purchasing this pack grants the full developer-mode unlock
   * bundle: max coins/gems/ores, every character (incl. limited editions),
   * every gear, every boost stockpiled, every other pack flagged as owned,
   * and every per-character stat upgrade maxed to MAX_STAT_LEVEL.
   *
   * The dev-mode badge is NOT toggled — this is a paid SKU, not a debug
   * tool — but the entitlements granted are identical to `tryDevCode`.
   */
  unlocksEverything?: boolean;
  /**
   * If true, purchasing this pack permanently raises the gear-equip slot
   * count to MAX_GEAR_SLOT_COUNT (6). Players can otherwise expand slots
   * one-at-a-time by spending gems.
   */
  unlocksAllGearSlots?: boolean;
}

export const PACK_DEFS: PackDef[] = [
  {
    id: "starter",
    label: "Starter Hoard",
    priceUsd: 24.99,
    spawnBoost: 0.25,
    bonusCoins: 5_000,
    color: "#7ce0ff",
    blurb: "+25% mythical-beast spawn rate, forever. 5,000 starter coins.",
  },
  {
    id: "pro",
    label: "Pro Hoard",
    priceUsd: 49.99,
    spawnBoost: 0.5,
    bonusCoins: 12_500,
    color: "#c084fc",
    blurb: "+50% mythical-beast spawn rate. 12,500 coins. Best value.",
  },
  {
    id: "legendary",
    label: "Legendary Hoard",
    priceUsd: 99.99,
    spawnBoost: 1.0,
    bonusCoins: 30_000,
    color: "#fcd34d",
    blurb: "+100% mythical-beast spawn rate. 30,000 coins. Maximum boost.",
  },
  {
    // Whale-tier vanity SKU. Doesn't change the active boost (legendary
    // already grants +100% and `getMythicalSpawnBoost` takes the max), but
    // delivers a bragging-rights coin haul and the highest "owned" badge.
    id: "mega",
    label: "Mega Hoard",
    priceUsd: 2999.99,
    spawnBoost: 1.0,
    bonusCoins: 1_500_000,
    color: "#ff5acf",
    blurb:
      "Maxed mythical-beast spawn rate + 1,500,000 coins. The ultimate flex hoard.",
  },
  {
    // ── LIMITED EDITION ──
    // Sold-only-here SKU that bundles a character unlock with consumables.
    // The Legend character carries a flat +500% coin-pickup bonus and the
    // pack itself adds a permanent +50% mythical-beast spawn rate, so the
    // value prop is "this single purchase makes every run pay out more".
    // Excluded from random unlock paths (spin wheel + daily reward) so the
    // exclusivity is real — see `buildSpin` / `grantSimpleReward`.
    id: "legend",
    label: "The Legend · Limited Edition",
    priceUsd: 199.99,
    spawnBoost: 0.5,
    bonusCoins: 1_000,
    bonusGems: 100,
    unlocksCharacterId: "legend",
    isLimitedEdition: true,
    color: "#ffd76b",
    blurb:
      "Unlock The Legend (+500% rewards). +50% mythical-beast spawn rate, 100 gems, 1,000 coins.",
  },
  {
    // ── FORGE EXPANSION ──
    // Real-money shortcut to the maxed-out 6-slot gear loadout. Players who
    // would rather not grind gems for slot upgrades can buy the full set in
    // one go. Carries no spawn boost or character unlock — its sole value
    // proposition is the slot expansion itself.
    id: "forge-expansion",
    label: "Forge Expansion Kit",
    priceUsd: 39.99,
    spawnBoost: 0,
    bonusCoins: 0,
    bonusGems: 50,
    color: "#a8c4ff",
    unlocksAllGearSlots: true,
    blurb:
      "Permanently expand your gear loadout to all 6 slots. Stack every gear effect at once. Includes 50 gems.",
  },
  {
    // ── ULTIMATE UNLOCK ──
    // Single-purchase "I want everything" SKU. Functionally equivalent to
    // entering the developer code, but sold as a paid product so non-dev
    // players can have the same shortcut. Grants: max coins/gems/ores,
    // every character (incl. The Legend), every gear, full boost stock,
    // every other pack marked as owned, and every per-character stat
    // maxed to level 5. See `purchasePack` in gameStore for the wiring.
    id: "ultimate",
    label: "Ultimate Unlock",
    priceUsd: 2999.99,
    spawnBoost: 1.0,
    bonusCoins: 0,
    unlocksEverything: true,
    color: "#7ce0a8",
    blurb:
      "EVERYTHING unlocked at once: every character (incl. The Legend), every gear, every boost stockpiled, every other pack, max coins, gems, ores, and every character stat maxed to level 5. The single-purchase shortcut for players who want it all.",
  },
];

export interface PurchaseRecord {
  id: PackTier;
  /** Epoch ms when purchased (locally simulated). */
  purchasedAt: number;
}

const LS_KEY = "relicRush.packs.v1";

/** Base per-segment probability that a mythical beast spawns. */
export const BASE_MYTHICAL_SPAWN_RATE = 0.04;

export function loadPurchases(): PurchaseRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const valid: PurchaseRecord[] = [];
    for (const p of parsed) {
      if (
        p &&
        typeof p === "object" &&
        "id" in p &&
        typeof (p as PurchaseRecord).id === "string" &&
        PACK_DEFS.some((d) => d.id === (p as PurchaseRecord).id)
      ) {
        valid.push({
          id: (p as PurchaseRecord).id,
          purchasedAt:
            typeof (p as PurchaseRecord).purchasedAt === "number"
              ? (p as PurchaseRecord).purchasedAt
              : Date.now(),
        });
      }
    }
    return valid;
  } catch {
    return [];
  }
}

export function savePurchases(records: PurchaseRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LS_KEY, JSON.stringify(records));
  } catch {
    // ignore
  }
}

/**
 * Returns the active mythical-beast spawn boost (0 = none, 0.25/0.5/1.0).
 * Multiple packs do not stack — the maximum boost wins.
 */
export function getMythicalSpawnBoost(records: PurchaseRecord[]): number {
  let max = 0;
  for (const rec of records) {
    const def = PACK_DEFS.find((d) => d.id === rec.id);
    if (def && def.spawnBoost > max) max = def.spawnBoost;
  }
  return max;
}
