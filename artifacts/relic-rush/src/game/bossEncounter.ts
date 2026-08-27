/**
 * Boss encounter system.
 *
 * Every 500m the standard endless flow pauses and the player is dropped into
 * a 1-v-1 combat overlay against a rotating roster of mythic monsters
 * (Dragon → Colossus → Leviathan → Phoenix). Snipers and distance accrual
 * are halted for the duration; the player must defeat the monster (mandatory)
 * before the run resumes.  Encounters fire in every run mode — not just
 * Super Boss.
 *
 * The combat loop is intentionally lightweight (no engine/AI): the monster
 * runs an attack-telegraph countdown; the player taps Attack to deal weapon
 * damage and Dodge during the brief window before the monster strikes. Any
 * un-dodged attack costs one of the player's 3 HP; losing all HP routes
 * through the existing die() flow so revives + invulnerability all still
 * apply.
 *
 * Weapons are purchasable from the Characters page with coins. Fists are
 * always free; each subsequent tier costs more. The purchased set persists
 * in localStorage.
 */

// Character IDs are plain strings in this codebase (see characters.ts).
type CharacterId = string;

// ─── Monster roster ─────────────────────────────────────────────────

/** Stable ID for one of the four mythic boss-encounter monsters. */
export type BossMonsterKind = "dragon" | "colossus" | "leviathan" | "phoenix";

export interface BossMonsterDef {
  id: BossMonsterKind;
  name: string;
  /** Single emoji used as the on-overlay "sprite". */
  emoji: string;
  /** Hex tint used for the HP bar + arena glow so the four feel distinct. */
  color: string;
  /** Maximum HP. Higher = longer fight. */
  maxHp: number;
  /**
   * Seconds between this monster's telegraphed attacks. Lower = more pressure.
   * The dodge window is always the last 0.6s of this cycle.
   */
  attackCycleSeconds: number;
  /** Flavor blurb shown under the name. */
  blurb: string;
}

/**
 * Rotating roster: encounter N picks `MONSTERS[N % MONSTERS.length]` so the
 * first super-boss run always opens with the Dragon (the "tutorial" monster
 * for the encounter system).
 */
export const MONSTERS: BossMonsterDef[] = [
  {
    id: "dragon",
    name: "Vyrmaak the Ash-Drake",
    emoji: "🐉",
    color: "#ff5a3c",
    maxHp: 8,
    attackCycleSeconds: 3.0,
    blurb: "Fire breath. Sturdy scales. Average tempo.",
  },
  {
    id: "colossus",
    name: "Stonefather Goram",
    emoji: "🗿",
    color: "#9c8c70",
    maxHp: 12,
    attackCycleSeconds: 4.5,
    blurb: "Slow, brutal hammer-blows. Bring patience.",
  },
  {
    id: "leviathan",
    name: "Tide-Wraith Nereth",
    emoji: "🐙",
    color: "#3aa0ff",
    maxHp: 10,
    attackCycleSeconds: 3.5,
    blurb: "Tentacle slams between haunting silences.",
  },
  {
    id: "phoenix",
    name: "Aurix the Reborn",
    emoji: "🔥",
    color: "#ffb020",
    maxHp: 7,
    attackCycleSeconds: 2.5,
    blurb: "Fastest in the roster — frail but relentless.",
  },
];

/** Lookup helper. Throws on unknown ids — callers are typed. */
export function getMonsterDef(id: BossMonsterKind): BossMonsterDef {
  const m = MONSTERS.find((x) => x.id === id);
  if (!m) throw new Error(`Unknown boss monster: ${id}`);
  return m;
}

/** Pick the monster for a given 1-indexed encounter number (1 = first). */
export function chooseMonsterForEncounter(encounterIndex: number): BossMonsterKind {
  if (encounterIndex < 1) encounterIndex = 1;
  return MONSTERS[(encounterIndex - 1) % MONSTERS.length].id;
}

// ─── Weapons ────────────────────────────────────────────────────────

/** Stable ID for a fightable weapon. */
export type WeaponId =
  | "fists"
  | "iron_sword"
  | "venom_dagger"
  | "war_axe"
  | "crystal_bow"
  | "storm_spear"
  | "flame_staff"
  | "tide_wand"
  | "void_blade";

/** Maximum upgrade level. Levels run 0 (base) → MAX_WEAPON_LEVEL. */
export const MAX_WEAPON_LEVEL = 3;

export interface WeaponDef {
  id: WeaponId;
  name: string;
  emoji: string;
  /** Base damage per Attack tap at level 0. */
  damage: number;
  /** Base cooldown seconds at level 0. */
  cooldownSeconds: number;
  /** One-line blurb for the weapon picker. */
  blurb: string;
  /**
   * Purchase price in coins. 0 = always available (Fists). Higher tiers
   * cost progressively more. Once bought the weapon is permanently unlocked.
   */
  coinPrice: number;
  /**
   * Coin cost to upgrade from level 0 → 1. Each subsequent level costs
   * 1.6× the previous so the curve stays steep but not impossible.
   */
  upgradeBaseCost: number;
  /**
   * Special effect tag (optional). Weapons without an effect just deal flat
   * damage; effects are handled in the combat tick.
   */
  effect?: "burn" | "poison" | "chill" | "none";
}

/** Effective stats for a weapon at a given upgrade level. */
export interface WeaponStats {
  damage: number;
  cooldownSeconds: number;
}

/**
 * Returns effective damage and cooldown for `weapon` at `level` (0–MAX).
 * Each level adds +1 damage and reduces cooldown by 0.05s (floor 0.15s).
 */
export function getWeaponAtLevel(weapon: WeaponDef, level: number): WeaponStats {
  const lvl = Math.max(0, Math.min(level, MAX_WEAPON_LEVEL));
  return {
    damage: weapon.damage + lvl,
    cooldownSeconds: Math.max(0.15, weapon.cooldownSeconds - lvl * 0.05),
  };
}

/**
 * Coin cost to upgrade from `currentLevel` to `currentLevel + 1`.
 * Returns Infinity when already at max level.
 */
export function getUpgradeCost(weapon: WeaponDef, currentLevel: number): number {
  if (currentLevel >= MAX_WEAPON_LEVEL) return Infinity;
  // Each level costs 1.6× the previous to create a meaningful curve.
  return Math.round(weapon.upgradeBaseCost * Math.pow(1.6, currentLevel));
}

/**
 * The nine weapons available to the player.
 *
 * Tier layout (by coinPrice):
 *   Free    — Fists
 *   Tier 1  — Iron Sword, Venom Dagger
 *   Tier 2  — War Axe, Crystal Bow
 *   Tier 3  — Storm Spear, Flame Staff
 *   Tier 4  — Tide Wand
 *   Tier 5  — Void Blade (legendary)
 */
export const WEAPONS: WeaponDef[] = [
  {
    id: "fists",
    name: "Bare Fists",
    emoji: "👊",
    damage: 1,
    cooldownSeconds: 0.5,
    blurb: "Always available. You'll be tapping a lot.",
    coinPrice: 0,
    upgradeBaseCost: 80,
    effect: "none",
  },
  {
    id: "iron_sword",
    name: "Iron Sword",
    emoji: "🗡️",
    damage: 2,
    cooldownSeconds: 0.5,
    blurb: "Reliable, balanced. A good first buy.",
    coinPrice: 200,
    upgradeBaseCost: 150,
    effect: "none",
  },
  {
    id: "venom_dagger",
    name: "Venom Dagger",
    emoji: "🗡",
    damage: 1,
    cooldownSeconds: 0.25,
    blurb: "Lightning fast. Each hit poisons for 1 dmg over 2s.",
    coinPrice: 350,
    upgradeBaseCost: 200,
    effect: "poison",
  },
  {
    id: "war_axe",
    name: "War Axe",
    emoji: "🪓",
    damage: 3,
    cooldownSeconds: 0.85,
    blurb: "Heavy hits, slow swing. Patient damage.",
    coinPrice: 500,
    upgradeBaseCost: 280,
    effect: "none",
  },
  {
    id: "crystal_bow",
    name: "Crystal Bow",
    emoji: "🏹",
    damage: 2,
    cooldownSeconds: 0.35,
    blurb: "Rapid fire — best DPS on slow monsters.",
    coinPrice: 700,
    upgradeBaseCost: 350,
    effect: "none",
  },
  {
    id: "storm_spear",
    name: "Storm Spear",
    emoji: "⚡",
    damage: 4,
    cooldownSeconds: 1.1,
    blurb: "Thunderous impact. Slow but devastating.",
    coinPrice: 900,
    upgradeBaseCost: 420,
    effect: "none",
  },
  {
    id: "flame_staff",
    name: "Flame Staff",
    emoji: "🔥",
    damage: 2,
    cooldownSeconds: 0.55,
    blurb: "Each hit burns the monster for +1 dmg over 1.5s.",
    coinPrice: 1100,
    upgradeBaseCost: 500,
    effect: "burn",
  },
  {
    id: "tide_wand",
    name: "Tide Wand",
    emoji: "🌊",
    damage: 2,
    cooldownSeconds: 0.4,
    blurb: "Chills the monster — slows its attack cycle by 30% for 2s.",
    coinPrice: 1400,
    upgradeBaseCost: 600,
    effect: "chill",
  },
  {
    id: "void_blade",
    name: "Void Blade",
    emoji: "💎",
    damage: 5,
    cooldownSeconds: 1.3,
    blurb: "Legendary. Cleaves through armour — pure, raw power.",
    coinPrice: 2000,
    upgradeBaseCost: 800,
    effect: "none",
  },
];

/** Lookup helper. Falls back to fists on unknown ids so saved data never crashes. */
export function getWeaponDef(id: WeaponId): WeaponDef {
  return WEAPONS.find((w) => w.id === id) ?? WEAPONS[0];
}

/**
 * Per-character "starting weapon" recommendation. Used by the title-screen
 * picker to default to something thematic when the player selects a new
 * character. Players can still override.
 */
export function recommendedWeaponFor(characterId: CharacterId): WeaponId {
  switch (characterId) {
    case "warrior":
      return "iron_sword";
    case "mage":
      return "flame_staff";
    case "ranger":
      return "crystal_bow";
    case "berserker":
      return "war_axe";
    default:
      return "iron_sword";
  }
}

// ─── Combat constants ───────────────────────────────────────────────

/** Distance (m) between consecutive boss encounters in every run mode. */
export const BOSS_ENCOUNTER_INTERVAL_M = 500;
/** Player starts each encounter with this many HP. */
export const PLAYER_ENCOUNTER_HP = 3;
/** The last N seconds of the monster's attack cycle is the dodge window. */
export const DODGE_WINDOW_SECONDS = 0.6;
/** Damage taken per un-dodged monster attack. */
export const MONSTER_HIT_DAMAGE = 1;
/** Reward for defeating a monster — coins. */
export const MONSTER_DEFEAT_COINS = 250;
/** Reward for defeating a monster — gems. */
export const MONSTER_DEFEAT_GEMS = 5;
/** Burn duration applied by the flame staff (seconds). */
export const FLAME_STAFF_BURN_SECONDS = 1.5;
/** Total burn damage spread evenly across FLAME_STAFF_BURN_SECONDS. */
export const FLAME_STAFF_BURN_DAMAGE = 1;

// ─── Persistence ────────────────────────────────────────────────────

// ─── Weapon persistence ────────────────────────────────────────────────

const LS_OWNED_WEAPONS_KEY = "relicRush.ownedWeapons.v1";
const LS_WEAPON_LEVELS_KEY = "relicRush.weaponLevels.v1";

/** Load the set of purchased weapon IDs from localStorage. Fists always owned. */
export function loadOwnedWeapons(): Set<WeaponId> {
  const base = new Set<WeaponId>(["fists"]);
  if (typeof window === "undefined") return base;
  try {
    const raw = window.localStorage.getItem(LS_OWNED_WEAPONS_KEY);
    if (raw) {
      const arr = JSON.parse(raw) as unknown[];
      for (const v of arr) {
        if (typeof v === "string" && WEAPONS.some((w) => w.id === v)) {
          base.add(v as WeaponId);
        }
      }
    }
  } catch {
    // ignore
  }
  return base;
}

/** Persist the full set of owned weapon IDs. */
export function saveOwnedWeapons(owned: Set<WeaponId>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LS_OWNED_WEAPONS_KEY, JSON.stringify([...owned]));
  } catch {
    // ignore
  }
}

/** Load persisted upgrade levels. Defaults to 0 for every weapon. */
export function loadWeaponLevels(): Record<WeaponId, number> {
  const base: Record<string, number> = {};
  for (const w of WEAPONS) base[w.id] = 0;
  if (typeof window === "undefined") return base as Record<WeaponId, number>;
  try {
    const raw = window.localStorage.getItem(LS_WEAPON_LEVELS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      for (const w of WEAPONS) {
        const v = parsed[w.id];
        if (typeof v === "number" && v >= 0 && v <= MAX_WEAPON_LEVEL) {
          base[w.id] = v;
        }
      }
    }
  } catch {
    // ignore
  }
  return base as Record<WeaponId, number>;
}

/** Persist upgrade levels. */
export function saveWeaponLevels(levels: Record<WeaponId, number>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LS_WEAPON_LEVELS_KEY, JSON.stringify(levels));
  } catch {
    // ignore
  }
}

const LS_WEAPON_KEY = "relicRush.weapon.v1";

export function loadSelectedWeapon(): WeaponId {
  if (typeof window === "undefined") return "iron_sword";
  try {
    const v = window.localStorage.getItem(LS_WEAPON_KEY);
    if (v && WEAPONS.some((w) => w.id === v)) return v as WeaponId;
  } catch {
    // ignore
  }
  return "iron_sword";
}

export function saveSelectedWeapon(id: WeaponId): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LS_WEAPON_KEY, id);
  } catch {
    // ignore
  }
}

// ─── Encounter snapshot type (mirrored in gameStore) ────────────────

/**
 * Live state for an in-progress encounter. Stored on the gameStore so React
 * can subscribe selectively; updated each frame by `tickBossEncounter`.
 */
export interface BossEncounterState {
  /** Which monster is being fought. */
  monster: BossMonsterKind;
  /** 1-indexed encounter number for the current run (1, 2, 3, …). */
  encounterIndex: number;
  /** Monster HP left. <=0 → victory. */
  monsterHp: number;
  /** Player HP left. <=0 → die() (which handles revive flow). */
  playerHp: number;
  /**
   * Seconds remaining on the monster's *current* attack cycle. When this
   * reaches DODGE_WINDOW_SECONDS the dodge prompt lights up. At 0 the
   * monster strikes; un-dodged → playerHp -= MONSTER_HIT_DAMAGE.
   */
  monsterAttackTimer: number;
  /** Base attack cycle of the monster before chill is applied. */
  baseAttackCycle: number;
  /** Seconds left on the player's weapon cooldown. 0 = ready. */
  weaponCooldown: number;
  /** True while the player has dodged the current cycle (gates the strike). */
  dodgedThisCycle: boolean;
  /** Flame staff: burn DOT seconds remaining. 0 = inactive. */
  burnTimer: number;
  /** Accumulator so partial burn ticks don't lose fractional damage. */
  burnAccumulator: number;
  /** Venom dagger: poison DOT seconds remaining. 0 = inactive. */
  poisonTimer: number;
  /** Accumulator for poison ticks. */
  poisonAccumulator: number;
  /** Tide wand: chill slow seconds remaining. Slows monster attack cycle. */
  chillTimer: number;
  /**
   * Brief "victory pose" after monsterHp hits 0 so the player sees the win
   * animation before the overlay closes. Counts down to 0 then resumes the run.
   */
  victoryHoldTimer: number;
  /** Brief "monster attack landed" flash for visual feedback. */
  hitFlashTimer: number;
}

/** Poison DOT: duration per stack (seconds). */
export const VENOM_POISON_SECONDS = 2.0;
/** Poison DOT: total damage per stack. */
export const VENOM_POISON_DAMAGE = 1;
/** Tide wand: chill duration (seconds). */
export const TIDE_CHILL_SECONDS = 2.0;
/** Tide wand: monster attack-cycle slowdown multiplier during chill. */
export const TIDE_CHILL_SLOW = 0.7; // 30% slower

/** Build a fresh encounter snapshot. */
export function makeEncounter(
  encounterIndex: number,
  monster: BossMonsterKind,
): BossEncounterState {
  const def = getMonsterDef(monster);
  return {
    monster,
    encounterIndex,
    monsterHp: def.maxHp,
    playerHp: PLAYER_ENCOUNTER_HP,
    monsterAttackTimer: def.attackCycleSeconds,
    baseAttackCycle: def.attackCycleSeconds,
    weaponCooldown: 0,
    dodgedThisCycle: false,
    burnTimer: 0,
    burnAccumulator: 0,
    poisonTimer: 0,
    poisonAccumulator: 0,
    chillTimer: 0,
    victoryHoldTimer: 0,
    hitFlashTimer: 0,
  };
}
