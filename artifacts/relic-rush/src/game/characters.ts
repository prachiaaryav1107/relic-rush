export type AccentKind =
  | "fedora"
  | "antenna"
  | "plume"
  | "headband"
  | "visor"
  | "hood"
  | "tricorn"
  | "halo";

/**
 * Each character has a passive ability that activates when they're equipped.
 * Ability strength scales with how many TOTAL characters the player owns —
 * so unlocking the full roster makes every individual ability stronger.
 *
 * Effect kinds:
 * - `coinPickupBonus`        — % bonus added to every relic coin reward.
 * - `startShieldAndInvuln`   — Begin run with shield active + N seconds of
 *                              invulnerability.
 * - `extraFreeRevive`        — Begin run with N additional Phoenix-Heart
 *                              free revives.
 * - `startSpeedBonus`        — Add N to base run speed (units/s).
 * - `startSpeedBoost`        — Begin run with the speed boost active for
 *                              N seconds (overrides shorter active boost).
 * - `startInvuln`            — Begin run with N seconds of invulnerability
 *                              (no shield bubble, just iframes).
 * - `startMagnet`            — Begin run with the magnet active for N
 *                              seconds (overrides shorter active magnet).
 */
export type AbilityEffect =
  | "coinPickupBonus"
  | "startShieldAndInvuln"
  | "extraFreeRevive"
  | "startSpeedBonus"
  | "startSpeedBoost"
  | "startInvuln"
  | "startMagnet";

export interface CharacterAbility {
  id: string;
  name: string;
  effect: AbilityEffect;
  /** Compute the effect magnitude given how many characters the player owns. */
  scale: (ownedCount: number) => number;
  /** Render a player-facing description of the ability at the given power. */
  describe: (power: number) => string;
}

/**
 * Signature Buff — a one-time-per-run reward earned by surviving 350m of a
 * single life. Each character gets a distinct, themed effect that triggers
 * automatically when armed.
 *
 * Effect kinds map to existing run-state primitives so the buff integrates
 * with the rest of the game systems (shield bubble, ghost iframes, etc.).
 *  - `shieldAndInvuln` — re-arm shield + grant `seconds` of invuln
 *  - `magnet`          — start magnet active for `seconds`
 *  - `ghost`           — start ghost (phase-through) for `seconds`
 *  - `speedBoost`      — start speed boost for `seconds`
 *  - `invuln`          — grant `seconds` of pure iframes (no shield bubble)
 *  - `extraRevive`     — grant `amount` extra free revives
 *  - `aerialBoost`     — trigger `amount` metres of aerial boost
 *  - `coinBurst`       — instantly award `amount` coins
 */
export type SignatureEffect =
  | "shieldAndInvuln"
  | "magnet"
  | "ghost"
  | "speedBoost"
  | "invuln"
  | "extraRevive"
  | "aerialBoost"
  | "coinBurst";

export interface SignatureBuff {
  /** Marketing name shown on the HUD progress meter and arming toast. */
  name: string;
  /** Short flavor blurb used on the upgrade panel. */
  blurb: string;
  effect: SignatureEffect;
  /** Duration (seconds) for time-bounded effects, otherwise 0. */
  seconds: number;
  /** Magnitude for non-duration effects (revives count, coins, metres). */
  amount: number;
  /** Accent emoji shown on toasts/HUD. */
  icon: string;
}

/** Distance (m) the player must accumulate in a single life to arm the buff. */
export const SIGNATURE_DISTANCE = 350;

/** Stats players can upgrade per character. */
export type CharacterStat = "speed" | "resistance" | "strength";
export const CHARACTER_STATS: CharacterStat[] = ["speed", "resistance", "strength"];

/** Highest level any single stat can reach. */
export const MAX_STAT_LEVEL = 5;

/** Per-stat upgrade pricing — coins and gems both reach the same max level. */
export interface StatCost {
  coins: number;
  gems: number;
}

/**
 * Coin/gem cost to bring a stat from `level` → `level + 1`.
 *
 * Coin curve is steep so grinding-only is meaningful but slow; gem curve is
 * tuned so a starter pack ($10–$30 of gems) can bankroll several upgrades on
 * a favourite character without trivialising progression.
 *
 * Both curves grow superlinearly so the last level always feels like an
 * investment. `nextLevel` is 1-indexed (i.e. 1..MAX_STAT_LEVEL).
 */
export function statUpgradeCost(nextLevel: number): StatCost {
  const lv = Math.max(1, Math.min(MAX_STAT_LEVEL, Math.floor(nextLevel)));
  // Coins: 600, 1500, 3500, 8000, 18000  (sum ≈ 31 600)
  const coinTable = [600, 1500, 3500, 8000, 18000];
  // Gems: 30, 70, 150, 320, 700           (sum ≈ 1 270)
  const gemTable = [30, 70, 150, 320, 700];
  return { coins: coinTable[lv - 1], gems: gemTable[lv - 1] };
}

/** Per-stat in-run effect amount at a given level (level 0 = no bonus). */
export const STAT_EFFECTS = {
  /** Flat addition to base run speed. */
  speedBonusPerLevel: 0.4,
  /** Extra seconds of invulnerability granted at run start. */
  resistanceInvulnPerLevel: 0.5,
  /** Multiplicative bonus to the equipped ability's scaled power. */
  strengthMultPerLevel: 0.2,
} as const;

export function speedBonusForLevel(level: number): number {
  return Math.max(0, level) * STAT_EFFECTS.speedBonusPerLevel;
}
export function resistanceInvulnForLevel(level: number): number {
  return Math.max(0, level) * STAT_EFFECTS.resistanceInvulnPerLevel;
}
export function strengthMultiplier(level: number): number {
  return 1 + Math.max(0, level) * STAT_EFFECTS.strengthMultPerLevel;
}

export interface Character {
  id: string;
  name: string;
  tagline: string;
  description: string;
  bodyColor: string;
  bodyEmissive: string;
  bodyMetalness: number;
  bodyRoughness: number;
  headColor: string;
  headRoughness: number;
  headMetalness: number;
  accent: AccentKind;
  accentColor: string;
  accentEmissive: string;
  /**
   * Minimum best-distance (m) the player must reach before this character
   * appears in the shop as available for purchase. 0 = always available.
   */
  unlockScore: number;
  /** Coin price once unlocked. 0 = free starter. */
  coinPrice: number;
  ability: CharacterAbility;
  /** Per-character signature buff earned at SIGNATURE_DISTANCE this life. */
  signature: SignatureBuff;
}

/**
 * Total number of distinct characters defined. Used to clamp ability scaling
 * so the UI can preview "max power" without needing to count entries.
 */
export const MAX_OWNED_CHARACTERS = 14;

export const CHARACTERS: Character[] = [
  {
    id: "adventurer",
    name: "Rune",
    tagline: "The Adventurer",
    description:
      "A weathered relic hunter in tan leathers and a sun-bleached fedora. Balanced, dependable, and the very first to brave the temple.",
    bodyColor: "#d4770a",
    bodyEmissive: "#3a1f00",
    bodyMetalness: 0.25,
    bodyRoughness: 0.65,
    headColor: "#e8b27a",
    headRoughness: 0.7,
    headMetalness: 0.1,
    accent: "fedora",
    accentColor: "#6b3d1a",
    accentEmissive: "#000000",
    unlockScore: 0,
    coinPrice: 0,
    ability: {
      id: "lucky-find",
      name: "Lucky Find",
      effect: "coinPickupBonus",
      scale: (o) => o * 5,
      describe: (p) => `+${p}% coins from every relic`,
    },
    signature: {
      name: "Relic Shockwave",
      blurb: "Centuries of buried treasure burst forth in a single golden detonation.",
      effect: "coinBurst",
      seconds: 0,
      amount: 250,
      icon: "💥",
    },
  },
  {
    id: "robot",
    name: "AX-9",
    tagline: "The Automaton",
    description:
      "Polished chrome plating and a single antenna. AX-9 was excavated from the temple's deepest chamber — and it remembers the way out.",
    bodyColor: "#c8d2dc",
    bodyEmissive: "#2a3a4a",
    bodyMetalness: 0.95,
    bodyRoughness: 0.2,
    headColor: "#8a98a8",
    headRoughness: 0.15,
    headMetalness: 0.95,
    accent: "antenna",
    accentColor: "#ff3344",
    accentEmissive: "#aa1122",
    unlockScore: 1500,
    coinPrice: 200,
    ability: {
      id: "reinforced-plating",
      name: "Reinforced Plating",
      effect: "startShieldAndInvuln",
      scale: (o) => o,
      describe: (p) => `Start with shield + ${p}s invulnerability`,
    },
    signature: {
      name: "Overcharge Aegis",
      blurb: "Reactor surges, snapping a fresh shield bubble into place plus iframes.",
      effect: "shieldAndInvuln",
      seconds: 4,
      amount: 0,
      icon: "🛡️",
    },
  },
  {
    id: "knight",
    name: "Sir Caedmon",
    tagline: "The Crusader",
    description:
      "Burnished steel armor topped with a crimson plume. Heavy on style, undeterred by fire pits, and looks great in slow motion.",
    bodyColor: "#5c6470",
    bodyEmissive: "#1a1f25",
    bodyMetalness: 0.85,
    bodyRoughness: 0.35,
    headColor: "#7a8290",
    headRoughness: 0.3,
    headMetalness: 0.9,
    accent: "plume",
    accentColor: "#cc2233",
    accentEmissive: "#220000",
    unlockScore: 3500,
    coinPrice: 500,
    ability: {
      id: "last-stand",
      name: "Last Stand",
      effect: "extraFreeRevive",
      // 1 free revive at 1 owned, scaling up to 3 at full roster.
      scale: (o) => Math.max(1, Math.floor((o + 2) / 3)),
      describe: (p) => `Begin every run with ${p} bonus free revive${p === 1 ? "" : "s"}`,
    },
    signature: {
      name: "Second Wind",
      blurb: "An honour-bound vow grants one extra free revive if the worst happens.",
      effect: "extraRevive",
      seconds: 0,
      amount: 1,
      icon: "✨",
    },
  },
  {
    id: "ninja",
    name: "Kage",
    tagline: "The Shadow",
    description:
      "Matte-black wraps and a glowing crimson headband. Slips through obstacles like a ghost — even when ghost mode is off.",
    bodyColor: "#1a1a22",
    bodyEmissive: "#000000",
    bodyMetalness: 0.1,
    bodyRoughness: 0.85,
    headColor: "#22222a",
    headRoughness: 0.85,
    headMetalness: 0.05,
    accent: "headband",
    accentColor: "#ff2244",
    accentEmissive: "#aa0011",
    unlockScore: 6000,
    coinPrice: 1000,
    ability: {
      id: "quick-feet",
      name: "Quick Feet",
      effect: "startSpeedBonus",
      scale: (o) => +(o * 0.3).toFixed(2),
      describe: (p) => `+${p.toFixed(1)} starting speed`,
    },
    signature: {
      name: "Phase Dash",
      blurb: "Vanishes into shadow, ghosting through everything for several seconds.",
      effect: "ghost",
      seconds: 6,
      amount: 0,
      icon: "🌫️",
    },
  },
  {
    id: "astronaut",
    name: "Nova",
    tagline: "The Star Walker",
    description:
      "Pristine white spacesuit with a glowing cyan visor. Crash-landed in the ruins, and now sprints home one relic at a time.",
    bodyColor: "#f0f2f5",
    bodyEmissive: "#1a2a3a",
    bodyMetalness: 0.15,
    bodyRoughness: 0.55,
    headColor: "#e8eaed",
    headRoughness: 0.35,
    headMetalness: 0.2,
    accent: "visor",
    accentColor: "#00d4ff",
    accentEmissive: "#0088aa",
    unlockScore: 9000,
    coinPrice: 2000,
    ability: {
      id: "solar-flare",
      name: "Solar Flare",
      effect: "startSpeedBoost",
      scale: (o) => o,
      describe: (p) => `Start with ${p}s of speed boost active`,
    },
    signature: {
      name: "Stellar Surge",
      blurb: "Thrusters ignite for a long burst of speed-boost mayhem.",
      effect: "speedBoost",
      seconds: 8,
      amount: 0,
      icon: "🚀",
    },
  },
  {
    id: "assassin",
    name: "Sable",
    tagline: "The Assassin",
    description:
      "A violet-cloaked specter who runs in absolute silence. Her hood hides everything except the flash of two amethyst eyes.",
    bodyColor: "#2a1a44",
    bodyEmissive: "#1a0a2a",
    bodyMetalness: 0.2,
    bodyRoughness: 0.7,
    headColor: "#3a2a55",
    headRoughness: 0.65,
    headMetalness: 0.15,
    accent: "hood",
    accentColor: "#7a3aff",
    accentEmissive: "#3a0aaa",
    unlockScore: 12000,
    coinPrice: 3500,
    ability: {
      id: "phantom-step",
      name: "Phantom Step",
      effect: "startInvuln",
      scale: (o) => +(o * 0.5).toFixed(2),
      describe: (p) => `+${p.toFixed(1)}s starting invulnerability`,
    },
    signature: {
      name: "Auto-Dodge",
      blurb: "Shadow-step reflexes phase the next several seconds of harm away.",
      effect: "invuln",
      seconds: 5,
      amount: 0,
      icon: "🌀",
    },
  },
  {
    id: "pirate",
    name: "Tycho",
    tagline: "The Buccaneer",
    description:
      "Tricorn hat, weather-beaten coat, and an enormous grin. Tycho is here for the loot — every relic is a doubloon to him.",
    bodyColor: "#6b3a1a",
    bodyEmissive: "#2a1a08",
    bodyMetalness: 0.25,
    bodyRoughness: 0.7,
    headColor: "#d4a06a",
    headRoughness: 0.65,
    headMetalness: 0.1,
    accent: "tricorn",
    accentColor: "#1a0a08",
    accentEmissive: "#000000",
    unlockScore: 16000,
    coinPrice: 5000,
    ability: {
      id: "doubloon-hunter",
      name: "Doubloon Hunter",
      effect: "coinPickupBonus",
      scale: (o) => o * 10,
      describe: (p) => `+${p}% coins from every relic`,
    },
    signature: {
      name: "Golden Tide",
      blurb: "A wave of magnetised coin lust drags loot from every nearby lane.",
      effect: "magnet",
      seconds: 10,
      amount: 0,
      icon: "🪙",
    },
  },
  {
    id: "mage",
    name: "Lyra",
    tagline: "The Archmage",
    description:
      "Robes that shimmer with starlight, crowned by a halo of pure golden energy. She doesn't run — she glides.",
    bodyColor: "#1a2a5a",
    bodyEmissive: "#0a103a",
    bodyMetalness: 0.35,
    bodyRoughness: 0.45,
    headColor: "#e8d8c0",
    headRoughness: 0.55,
    headMetalness: 0.1,
    accent: "halo",
    accentColor: "#ffd040",
    accentEmissive: "#aa7000",
    unlockScore: 22000,
    coinPrice: 8000,
    ability: {
      id: "arcane-pull",
      name: "Arcane Pull",
      effect: "startMagnet",
      scale: (o) => +(o * 1.5).toFixed(2),
      describe: (p) => `Start with ${p.toFixed(1)}s of magnet active`,
    },
    signature: {
      name: "Arcane Magnet Storm",
      blurb: "A spiral of arcane glyphs drags every relic in sight to her hands.",
      effect: "magnet",
      seconds: 14,
      amount: 0,
      icon: "🌠",
    },
  },
  {
    id: "druid",
    name: "Sylva",
    tagline: "The Wild-Warden",
    description:
      "Mossy green robes and a circlet of living ivy. The temple's roots whisper to her, parting just enough to keep her one step ahead.",
    bodyColor: "#2f6b3a",
    bodyEmissive: "#0a2a14",
    bodyMetalness: 0.1,
    bodyRoughness: 0.8,
    headColor: "#d8c498",
    headRoughness: 0.7,
    headMetalness: 0.05,
    accent: "halo",
    accentColor: "#7ce0a8",
    accentEmissive: "#1a6a40",
    unlockScore: 4500,
    coinPrice: 750,
    ability: {
      id: "verdant-vigil",
      name: "Verdant Vigil",
      // 1 free revive at 1 owned, climbing to 2 across the full roster.
      effect: "extraFreeRevive",
      scale: (o) => Math.max(1, Math.floor((o + 4) / 6)),
      describe: (p) => `Begin every run with ${p} bonus free revive${p === 1 ? "" : "s"}`,
    },
    signature: {
      name: "Bramble Cradle",
      blurb: "Living vines coil around her, weaving an ironbark shield in an instant.",
      effect: "shieldAndInvuln",
      seconds: 3,
      amount: 0,
      icon: "🌿",
    },
  },
  {
    id: "berserker",
    name: "Brann",
    tagline: "The Berserker",
    description:
      "All braids, scars, and a bear-fur cloak. Brann doesn't dodge obstacles so much as outrun them on pure rage.",
    bodyColor: "#7a3a1a",
    bodyEmissive: "#2a1408",
    bodyMetalness: 0.2,
    bodyRoughness: 0.85,
    headColor: "#dca47a",
    headRoughness: 0.7,
    headMetalness: 0.08,
    accent: "plume",
    accentColor: "#ff7a2a",
    accentEmissive: "#aa3000",
    unlockScore: 7500,
    coinPrice: 1500,
    ability: {
      id: "bloodroar",
      name: "Bloodroar",
      effect: "startSpeedBonus",
      scale: (o) => +(o * 0.4).toFixed(2),
      describe: (p) => `+${p.toFixed(1)} starting speed`,
    },
    signature: {
      name: "Wargasm",
      blurb: "Adrenaline overflow — sprint into a blistering surge of pure speed.",
      effect: "speedBoost",
      seconds: 7,
      amount: 0,
      icon: "🔥",
    },
  },
  {
    id: "inventor",
    name: "Brassi",
    tagline: "The Tinker",
    description:
      "Round goggles, soot-stained apron, and a brass jetpack she swears 'mostly works'. Her pre-flight ritual ends with a defensive sigh.",
    bodyColor: "#a86a2a",
    bodyEmissive: "#3a2008",
    bodyMetalness: 0.7,
    bodyRoughness: 0.4,
    headColor: "#e8c89a",
    headRoughness: 0.55,
    headMetalness: 0.2,
    accent: "antenna",
    accentColor: "#d4a04a",
    accentEmissive: "#7a5010",
    unlockScore: 10500,
    coinPrice: 2500,
    ability: {
      id: "kinetic-buffer",
      name: "Kinetic Buffer",
      effect: "startShieldAndInvuln",
      scale: (o) => +(o * 0.7).toFixed(1),
      describe: (p) => `Start with shield + ${p.toFixed(1)}s invulnerability`,
    },
    signature: {
      name: "Steam Burst",
      blurb: "A geyser of steam launches her skyward in a long aerial arc.",
      effect: "aerialBoost",
      seconds: 0,
      amount: 220,
      icon: "💨",
    },
  },
  {
    id: "huntress",
    name: "Vela",
    tagline: "The Huntress",
    description:
      "Forest-green leathers, a quiver of fletched arrows, and a charm of polished bone that pulls coins toward her like a lodestone.",
    bodyColor: "#3a5a2a",
    bodyEmissive: "#0a1f08",
    bodyMetalness: 0.15,
    bodyRoughness: 0.7,
    headColor: "#dcb89a",
    headRoughness: 0.6,
    headMetalness: 0.08,
    accent: "headband",
    accentColor: "#b0e060",
    accentEmissive: "#3a6020",
    unlockScore: 14000,
    coinPrice: 4000,
    ability: {
      id: "lodestone-charm",
      name: "Lodestone Charm",
      effect: "startMagnet",
      scale: (o) => +(o * 1.0).toFixed(2),
      describe: (p) => `Start with ${p.toFixed(1)}s of magnet active`,
    },
    signature: {
      name: "Hunter's Mark",
      blurb: "Whispers a coin-luring hex — every relic in earshot drifts to her grip.",
      effect: "magnet",
      seconds: 12,
      amount: 0,
      icon: "🏹",
    },
  },
  {
    id: "geomancer",
    name: "Terrak",
    tagline: "The Stonebound",
    description:
      "Slate-gray robes etched with running ley-lines. He reads the temple's tremors a heartbeat before they happen and steps through the safe one.",
    bodyColor: "#5a6064",
    bodyEmissive: "#1a1f24",
    bodyMetalness: 0.55,
    bodyRoughness: 0.5,
    headColor: "#b0a890",
    headRoughness: 0.5,
    headMetalness: 0.15,
    accent: "hood",
    accentColor: "#8a98a8",
    accentEmissive: "#3a4858",
    unlockScore: 19000,
    coinPrice: 6500,
    ability: {
      id: "ley-step",
      name: "Ley-Step",
      effect: "startInvuln",
      scale: (o) => +(o * 0.6).toFixed(2),
      describe: (p) => `+${p.toFixed(1)}s starting invulnerability`,
    },
    signature: {
      name: "Bedrock Phase",
      blurb: "Slips between layers of stone, ghosting through everything for several beats.",
      effect: "ghost",
      seconds: 5,
      amount: 0,
      icon: "🪨",
    },
  },
  {
    // ── LIMITED EDITION ──
    // Sold ONLY through the $199.99 "The Legend" pack — never appears in
    // the regular coin shop, the daily-reward unlock pool, or the spin
    // wheel (those paths filter `id === "legend"` explicitly). The
    // exclusivity is the entire point of the SKU.
    //
    // `unlockScore` is set to a value the player can never reach so it
    // never shows up in shop browse views even if the random-pool filters
    // were ever bypassed by a future bug.
    //
    // Ability uses `coinPickupBonus` with a flat scale of 500 — that is,
    // +500% coins from every relic, regardless of how many other
    // characters the player owns. Every other character's ability scales
    // with roster size; The Legend deliberately does not, so its value is
    // legible to a buyer at the point of purchase ("you get 500% more,
    // period"). Strength upgrades still multiply on top via the existing
    // `strengthMultiplier` pipeline, like for any other character.
    id: "legend",
    name: "The Legend",
    tagline: "Limited Edition",
    description:
      "A myth made flesh — wreathed in beaten gold, crowned by a halo of pure relic-light. Carries home five times the spoils of any mortal runner.",
    bodyColor: "#ffcf4a",
    bodyEmissive: "#a87c10",
    bodyMetalness: 0.9,
    bodyRoughness: 0.2,
    headColor: "#ffe8a8",
    headRoughness: 0.25,
    headMetalness: 0.85,
    accent: "halo",
    accentColor: "#fff3b0",
    accentEmissive: "#ffd76b",
    unlockScore: 999_999,
    coinPrice: 0,
    ability: {
      id: "legendary-fortune",
      name: "Legendary Fortune",
      effect: "coinPickupBonus",
      scale: () => 500,
      describe: (p) => `+${p}% coins from every relic`,
    },
    signature: {
      name: "Midas Cascade",
      blurb: "The Legend's touch turns the next breath into a torrent of gold.",
      effect: "coinBurst",
      seconds: 0,
      amount: 1500,
      icon: "👑",
    },
  },
];

/**
 * IDs of characters that are EXCLUSIVE to the real-money pack store and
 * must never be granted via the spin wheel or daily-streak random pool.
 * Centralised so any new limited-edition SKU only needs to be added here.
 */
export const PACK_EXCLUSIVE_CHARACTER_IDS = new Set<string>(["legend"]);

/**
 * Compute the effective ability power for a character given the current
 * roster size. Clamped to [1, MAX_OWNED_CHARACTERS] so previews can show the
 * value at full power.
 */
export function getAbilityPower(character: Character, ownedCount: number): number {
  const clamped = Math.max(1, Math.min(MAX_OWNED_CHARACTERS, ownedCount));
  return character.ability.scale(clamped);
}

const LS_CHARACTER = "relic-rush-character";
const LS_OWNED = "relic-rush-owned-characters";
const LS_COINS = "relic-rush-coins";
const LS_GEMS = "relic-rush-gems";

export function loadCharacterId(): string {
  try {
    const raw = localStorage.getItem(LS_CHARACTER);
    if (raw && CHARACTERS.some((c) => c.id === raw)) return raw;
  } catch {
    // ignore
  }
  return CHARACTERS[0].id;
}

export function saveCharacterId(id: string): void {
  try {
    localStorage.setItem(LS_CHARACTER, id);
  } catch {
    // ignore
  }
}

export function loadOwnedCharacters(): string[] {
  try {
    const raw = localStorage.getItem(LS_OWNED);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(
          (id: unknown): id is string =>
            typeof id === "string" && CHARACTERS.some((c) => c.id === id),
        );
        // Always include the free starter
        if (!valid.includes(CHARACTERS[0].id)) valid.push(CHARACTERS[0].id);
        return valid;
      }
    }
  } catch {
    // ignore
  }
  return [CHARACTERS[0].id];
}

export function saveOwnedCharacters(ids: string[]): void {
  try {
    localStorage.setItem(LS_OWNED, JSON.stringify(ids));
  } catch {
    // ignore
  }
}

function loadInt(key: string, fallback: number): number {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    const n = parseInt(raw, 10);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  } catch {
    return fallback;
  }
}

function saveInt(key: string, value: number): void {
  try {
    localStorage.setItem(key, String(Math.max(0, Math.floor(value))));
  } catch {
    // ignore
  }
}

export function loadCoins(): number {
  return loadInt(LS_COINS, 0);
}
export function saveCoins(n: number): void {
  saveInt(LS_COINS, n);
}
export function loadGems(): number {
  // Start every player with a few gems so the Continue feature is discoverable.
  return loadInt(LS_GEMS, 5);
}
export function saveGems(n: number): void {
  saveInt(LS_GEMS, n);
}

export function getCharacterById(id: string): Character {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}

// ─── per-character upgrades persistence (T09) ────────────────────────
const LS_UPGRADES = "relic-rush-character-upgrades";

export interface CharacterUpgradeLevels {
  speed: number;
  resistance: number;
  strength: number;
}

export type CharacterUpgradesMap = Record<string, CharacterUpgradeLevels>;

export function emptyUpgrades(): CharacterUpgradeLevels {
  return { speed: 0, resistance: 0, strength: 0 };
}

function clampLevel(n: unknown): number {
  if (typeof n !== "number" || !Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(MAX_STAT_LEVEL, Math.floor(n)));
}

/**
 * Load all per-character upgrade levels from localStorage. Unknown character
 * IDs are dropped (they may have come from an older build). Missing entries
 * for known characters default to all-zero so callers can index safely.
 */
export function loadCharacterUpgrades(): CharacterUpgradesMap {
  const result: CharacterUpgradesMap = {};
  for (const c of CHARACTERS) result[c.id] = emptyUpgrades();
  try {
    const raw = localStorage.getItem(LS_UPGRADES);
    if (!raw) return result;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return result;
    for (const c of CHARACTERS) {
      const entry = (parsed as Record<string, unknown>)[c.id];
      if (entry && typeof entry === "object") {
        const e = entry as Record<string, unknown>;
        result[c.id] = {
          speed: clampLevel(e.speed),
          resistance: clampLevel(e.resistance),
          strength: clampLevel(e.strength),
        };
      }
    }
  } catch {
    // ignore
  }
  return result;
}

export function saveCharacterUpgrades(map: CharacterUpgradesMap): void {
  try {
    // Strip any unknown ids before persisting.
    const out: CharacterUpgradesMap = {};
    for (const c of CHARACTERS) {
      out[c.id] = map[c.id] ?? emptyUpgrades();
    }
    localStorage.setItem(LS_UPGRADES, JSON.stringify(out));
  } catch {
    // ignore
  }
}

export function getUpgradeLevels(
  map: CharacterUpgradesMap,
  characterId: string,
): CharacterUpgradeLevels {
  return map[characterId] ?? emptyUpgrades();
}
