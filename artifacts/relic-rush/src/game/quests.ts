/**
 * Quest system — sandbox-style objectives layered onto Explore mode.
 *
 * Explore mode is the chill, no-fail "wander the world" mode. Quests give it
 * the Minecraft-style "things to do" loop: persistent counters that survive
 * runs, auto-grant rewards on completion, and a journal UI.
 *
 * Design:
 * - Lifetime counters (`QuestProgress`) survive all runs.
 * - Per-run counters (`runCounters`) reset on each Explore run start (used
 *   for "all biomes in one run" style quests).
 * - Each `QuestDef` declares its kind, target, and reward. On reaching
 *   target, the quest auto-completes (no manual claim) — keeps the loop
 *   tight and "minecraft achievement-y".
 * - Progress hooks fire from existing gameStore actions (tavern visit, ore
 *   collect, creature greet, etc.) — see `progressQuests` calls in store.
 * - Quests only progress while `selectedRunMode === "explore"` — they're an
 *   Explore-mode feature, not a global achievement system.
 */

export type QuestKind =
  | "visitTaverns"        // visit (open menu of) N taverns lifetime
  | "tryBrews"            // order N unique tavern items (lifetime)
  | "collectOres"         // collect N ores lifetime (any type)
  | "greetCreatures"      // greet N creatures (any kind)
  | "discoverBiomes"      // see N distinct biomes in one run
  | "wander"              // travel N meters lifetime in explore mode
  | "collectRelics";      // collect N relics in explore mode (lifetime)

export interface QuestDef {
  id: string;
  kind: QuestKind;
  emoji: string;
  title: string;
  blurb: string;
  /** Numeric target (taverns, ores, biomes, meters, etc.). */
  target: number;
  rewardCoins: number;
  rewardGems: number;
  /** Visual tier — purely for the journal card border / glow. */
  tier: "bronze" | "silver" | "gold";
}

/**
 * Master quest list. Ordered roughly by difficulty within each kind so the
 * journal reads as a natural ladder.
 */
export const QUESTS: QuestDef[] = [
  // ── Tavern crawler ──────────────────────────────────────────────────
  {
    id: "tavern_first",
    kind: "visitTaverns",
    emoji: "🍻",
    title: "First Round",
    blurb: "Visit your first tavern.",
    target: 1,
    rewardCoins: 50,
    rewardGems: 0,
    tier: "bronze",
  },
  {
    id: "tavern_regular",
    kind: "visitTaverns",
    emoji: "🍺",
    title: "Tavern Regular",
    blurb: "Visit 5 taverns across your travels.",
    target: 5,
    rewardCoins: 200,
    rewardGems: 1,
    tier: "silver",
  },
  {
    id: "tavern_legend",
    kind: "visitTaverns",
    emoji: "🏛",
    title: "Tavern Legend",
    blurb: "Visit 20 taverns. They know your name.",
    target: 20,
    rewardCoins: 800,
    rewardGems: 4,
    tier: "gold",
  },
  // ── Sommelier ───────────────────────────────────────────────────────
  {
    id: "brews_taste",
    kind: "tryBrews",
    emoji: "🍷",
    title: "Just A Taste",
    blurb: "Order 3 different things from the menu.",
    target: 3,
    rewardCoins: 100,
    rewardGems: 0,
    tier: "bronze",
  },
  {
    id: "brews_connoisseur",
    kind: "tryBrews",
    emoji: "🥧",
    title: "Connoisseur",
    blurb: "Sample every item on the tavern menu.",
    target: 8,
    rewardCoins: 500,
    rewardGems: 2,
    tier: "gold",
  },
  // ── Mining ──────────────────────────────────────────────────────────
  {
    id: "ore_pebble",
    kind: "collectOres",
    emoji: "⛏",
    title: "Pebble Picker",
    blurb: "Collect 10 ores while exploring.",
    target: 10,
    rewardCoins: 80,
    rewardGems: 0,
    tier: "bronze",
  },
  {
    id: "ore_haul",
    kind: "collectOres",
    emoji: "💎",
    title: "Steady Haul",
    blurb: "Collect 50 ores across your journeys.",
    target: 50,
    rewardCoins: 300,
    rewardGems: 1,
    tier: "silver",
  },
  {
    id: "ore_lode",
    kind: "collectOres",
    emoji: "🏔",
    title: "Mother Lode",
    blurb: "Collect 200 ores. The mountain knows you.",
    target: 200,
    rewardCoins: 1200,
    rewardGems: 5,
    tier: "gold",
  },
  // ── Naturalist ──────────────────────────────────────────────────────
  {
    id: "greet_first",
    kind: "greetCreatures",
    emoji: "👋",
    title: "Friendly Hello",
    blurb: "Greet your first wild creature.",
    target: 1,
    rewardCoins: 40,
    rewardGems: 0,
    tier: "bronze",
  },
  {
    id: "greet_kindred",
    kind: "greetCreatures",
    emoji: "🦅",
    title: "Of The Wild",
    blurb: "Greet 15 creatures on the road.",
    target: 15,
    rewardCoins: 250,
    rewardGems: 1,
    tier: "silver",
  },
  // ── Cartographer ───────────────────────────────────────────────────
  {
    id: "biomes_three",
    kind: "discoverBiomes",
    emoji: "🗺",
    title: "Wanderer",
    blurb: "Pass through 3 different biomes in one run.",
    target: 3,
    rewardCoins: 150,
    rewardGems: 0,
    tier: "silver",
  },
  {
    id: "biomes_five",
    kind: "discoverBiomes",
    emoji: "🌍",
    title: "Cartographer",
    blurb: "See 5 different biomes in a single run.",
    target: 5,
    rewardCoins: 600,
    rewardGems: 3,
    tier: "gold",
  },
  // ── Distance ───────────────────────────────────────────────────────
  {
    id: "wander_short",
    kind: "wander",
    emoji: "🥾",
    title: "Stretch The Legs",
    blurb: "Wander 1,000m in explore mode.",
    target: 1000,
    rewardCoins: 60,
    rewardGems: 0,
    tier: "bronze",
  },
  {
    id: "wander_long",
    kind: "wander",
    emoji: "🛤",
    title: "Long Road",
    blurb: "Wander 10,000m total in explore mode.",
    target: 10_000,
    rewardCoins: 400,
    rewardGems: 2,
    tier: "silver",
  },
  {
    id: "wander_pilgrim",
    kind: "wander",
    emoji: "🌄",
    title: "Pilgrim",
    blurb: "Wander 50,000m. The road is yours.",
    target: 50_000,
    rewardCoins: 1500,
    rewardGems: 6,
    tier: "gold",
  },
  // ── Relic hunter (in explore mode) ─────────────────────────────────
  {
    id: "relics_explore",
    kind: "collectRelics",
    emoji: "🏺",
    title: "Roadside Finds",
    blurb: "Collect 25 relics while exploring.",
    target: 25,
    rewardCoins: 150,
    rewardGems: 1,
    tier: "silver",
  },
];

/** Lifetime counters keyed by quest kind (per-run kinds reset on run start). */
export interface QuestProgress {
  visitTaverns: number;
  /** Set of unique tavern item ids ordered (lifetime). */
  brewsTried: string[];
  collectOres: number;
  greetCreatures: number;
  wander: number;
  collectRelics: number;
  /** Set of completed quest ids — used to gate auto-grant from firing twice. */
  completedQuestIds: string[];
}

/** Per-run counters (reset every Explore run start). */
export interface QuestRunCounters {
  /** Set of biome ids visited this run. */
  biomesThisRun: string[];
}

const LS_QUEST_PROGRESS = "relic-rush-quest-progress-v1";

const EMPTY_PROGRESS: QuestProgress = {
  visitTaverns: 0,
  brewsTried: [],
  collectOres: 0,
  greetCreatures: 0,
  wander: 0,
  collectRelics: 0,
  completedQuestIds: [],
};

export function emptyQuestProgress(): QuestProgress {
  return {
    visitTaverns: 0,
    brewsTried: [],
    collectOres: 0,
    greetCreatures: 0,
    wander: 0,
    collectRelics: 0,
    completedQuestIds: [],
  };
}

export function emptyQuestRunCounters(): QuestRunCounters {
  return { biomesThisRun: [] };
}

export function loadQuestProgress(): QuestProgress {
  if (typeof window === "undefined") return emptyQuestProgress();
  try {
    const raw = window.localStorage.getItem(LS_QUEST_PROGRESS);
    if (!raw) return emptyQuestProgress();
    const parsed = JSON.parse(raw);
    return {
      ...EMPTY_PROGRESS,
      ...parsed,
      brewsTried: Array.isArray(parsed.brewsTried) ? parsed.brewsTried : [],
      completedQuestIds: Array.isArray(parsed.completedQuestIds)
        ? parsed.completedQuestIds
        : [],
    };
  } catch {
    return emptyQuestProgress();
  }
}

export function saveQuestProgress(p: QuestProgress): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LS_QUEST_PROGRESS, JSON.stringify(p));
  } catch {
    // ignore quota / disabled storage
  }
}

/**
 * Compute current progress value (0..target) for a given quest, given the
 * persisted lifetime counters and the per-run counters.
 */
export function questValue(
  q: QuestDef,
  progress: QuestProgress,
  run: QuestRunCounters,
): number {
  switch (q.kind) {
    case "visitTaverns":   return progress.visitTaverns;
    case "tryBrews":       return progress.brewsTried.length;
    case "collectOres":    return progress.collectOres;
    case "greetCreatures": return progress.greetCreatures;
    case "wander":         return progress.wander;
    case "collectRelics":  return progress.collectRelics;
    case "discoverBiomes": return run.biomesThisRun.length;
  }
}

export function isQuestComplete(
  q: QuestDef,
  progress: QuestProgress,
  run: QuestRunCounters,
): boolean {
  return questValue(q, progress, run) >= q.target;
}

/**
 * After mutating a counter, scan all quests and return the list of newly-
 * completed quest ids (those that just crossed their target this update).
 * Caller is responsible for granting rewards + appending to `completedQuestIds`.
 */
export function findNewlyCompleted(
  progress: QuestProgress,
  run: QuestRunCounters,
): QuestDef[] {
  const already = new Set(progress.completedQuestIds);
  return QUESTS.filter(
    (q) => !already.has(q.id) && isQuestComplete(q, progress, run),
  );
}

/** Count of completed lifetime quests (for HUD badge). */
export function completedCount(progress: QuestProgress): number {
  return progress.completedQuestIds.length;
}

/** Last quest completion event — used to show a one-shot toast. */
export interface QuestCompletionToast {
  id: number;
  questId: string;
  title: string;
  emoji: string;
  rewardCoins: number;
  rewardGems: number;
}
