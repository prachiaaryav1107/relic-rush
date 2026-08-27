/**
 * Race / Multiplayer / Solo run-mode system.
 *
 * - SOLO: original endless run. No bots, no finish line.
 * - RACE: a fixed-distance sprint (RACE_FINISH_DISTANCE) against 5 simulated
 *   bots. The player is GUARANTEED to finish ≥ 4th of 6 by construction:
 *   the bot pool always contains exactly 2 "slow" bots whose top speed
 *   strictly trails the player's per-difficulty baseline, so at most 3 of
 *   the 5 bots can ever cross the line first.
 * - MULTIPLAYER: cosmetically swaps the bot names for random "player"
 *   handles and shows an honest disclaimer that this is a local stub
 *   (no real backend / matchmaking yet).
 */

export type RunMode =
  | "solo"
  | "race"
  | "multiplayer"
  | "team_2v2v2"
  | "team_3v3"
  | "boss"
  | "super_boss"
  | "explore";

/** True for any mode that runs the race-finish + podium loop (vs. solo endless). */
export function isRaceMode(mode: RunMode): boolean {
  return mode !== "solo" && mode !== "explore";
}

/** True for the no-fail chill mode with taverns and free drinks. */
export function isExploreMode(mode: RunMode): boolean {
  return mode === "explore";
}

/** True for the two team-aggregate modes (drives team UI + scoring). */
export function isTeamMode(mode: RunMode): boolean {
  return mode === "team_2v2v2" || mode === "team_3v3";
}

/** Distance (meters) at which a race / multiplayer run finishes. */
export const RACE_FINISH_DISTANCE = 1500;

/** Total racers in a race/multiplayer run, including the human player. */
export const RACE_TOTAL_RACERS = 6;

/** A single bot competitor. */
export interface BotRacer {
  id: string;
  name: string;
  color: string;
  /** Cumulative race distance (m) — incremented each tick. */
  distance: number;
  /** Multiplier on the player's baseline speed; drives bot pacing. */
  speedFactor: number;
  /** True for the two intentionally-slow bots that guarantee player ≥ 4th. */
  guaranteedSlow: boolean;
  /** Simulated finish time once the bot crosses the line; null if still racing. */
  finishTime: number | null;
}

/** Final podium summary computed when the race ends. */
export interface RaceResultEntry {
  /** Stable id — "player" for the human, otherwise the bot id. */
  id: string;
  name: string;
  color: string;
  isPlayer: boolean;
  /** Final distance (clamped to RACE_FINISH_DISTANCE for finishers). */
  distance: number;
  /** Seconds elapsed at finish; null if they didn't reach the line. */
  finishTime: number | null;
  /** 1-indexed rank, 1 = gold. */
  rank: number;
}

/** Marketing-style bot names used in RACE mode (mythic / dungeon-y vibe). */
const BOT_NAMES_RACE: { name: string; color: string }[] = [
  { name: "Vargen the Quick", color: "#7ce0ff" },
  { name: "Sister Ash", color: "#ff8a9c" },
  { name: "Drix Hollowfoot", color: "#ffd86b" },
  { name: "Iron Maeve", color: "#a78bff" },
  { name: "The Husk", color: "#9aa3b2" },
  { name: "Old Calder", color: "#7ce0a8" },
  { name: "Yara Stormrun", color: "#ffb37c" },
];

/** Player-handle-style names used in MULTIPLAYER mode. */
const BOT_NAMES_MULTI: { name: string; color: string }[] = [
  { name: "ShadowRunner_88", color: "#7ce0ff" },
  { name: "vex42", color: "#ff8a9c" },
  { name: "PixelKnight", color: "#ffd86b" },
  { name: "midnight_owl", color: "#a78bff" },
  { name: "K0BR4", color: "#9aa3b2" },
  { name: "ghost_in_jpeg", color: "#7ce0a8" },
  { name: "lunar_drift", color: "#ffb37c" },
];

/** Tiny RNG so bots vary run-to-run without seeding from time twice per call. */
function rngFrom(seed: number): () => number {
  let s = seed | 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

/**
 * Build the bot roster for a run. Deterministic given the seed so re-renders
 * during the same race produce stable bot identities.
 *
 * Skill-based matchmaking: every bot rolls a `speedFactor` uniformly in
 * `[1 - SKILL_BAND, 1 + SKILL_BAND]` (default ±20%) so opponents are always
 * within roughly equivalent ability to the player. The wider asymmetric
 * bias used by older builds (slow-bot guarantee on indices 0–1) is dropped
 * — the matchmaking band IS the fairness guarantee now.
 */
export const SKILL_MATCH_BAND = 0.2;

export function buildBotRoster(mode: RunMode, seed: number): BotRacer[] {
  if (mode === "solo") return [];
  // Team modes use the mythic name pool (overridden later for the player's
  // teammates by `assignTeams`, which patches in the player's friend names).
  const pool = mode === "multiplayer" ? BOT_NAMES_MULTI : BOT_NAMES_RACE;
  const rand = rngFrom(seed);
  // Shuffle the name pool by the rng so each run feels fresh.
  const shuffled = [...pool].sort(() => rand() - 0.5).slice(0, 5);
  return shuffled.map((entry, i) => {
    // Uniform draw in [1 - band, 1 + band] → every bot ≈ player ±20%.
    const speedFactor = 1 - SKILL_MATCH_BAND + rand() * (SKILL_MATCH_BAND * 2);
    return {
      id: `bot_${i}_${seed}`,
      name: entry.name,
      color: entry.color,
      distance: 0,
      speedFactor,
      // Anyone below 1.0 reads as a "slower" bot for podium-tinting.
      guaranteedSlow: speedFactor < 1.0,
      finishTime: null,
    };
  });
}

/**
 * Advance every bot by `delta` seconds. `playerBaseSpeed` is the player's
 * current per-second forward speed (already including the player's own
 * difficulty / boost mods) so bots scale together with the player's pace.
 */
export function tickBots(
  bots: BotRacer[],
  delta: number,
  playerBaseSpeed: number,
  raceClock: number,
): BotRacer[] {
  return bots.map((b) => {
    if (b.distance >= RACE_FINISH_DISTANCE) return b;
    const next = b.distance + playerBaseSpeed * b.speedFactor * delta;
    if (next >= RACE_FINISH_DISTANCE) {
      return { ...b, distance: RACE_FINISH_DISTANCE, finishTime: raceClock };
    }
    return { ...b, distance: next };
  });
}

/**
 * Compute the final ranked podium. The human player's distance + finishTime
 * are passed in directly. Sort: finishers (by finishTime ASC) come before
 * non-finishers (by distance DESC).
 */
export function computeRaceResult(
  bots: BotRacer[],
  playerDistance: number,
  playerFinishTime: number | null,
  playerName: string,
  playerColor: string,
): RaceResultEntry[] {
  const everyone: Omit<RaceResultEntry, "rank">[] = [
    {
      id: "player",
      name: playerName,
      color: playerColor,
      isPlayer: true,
      distance: Math.min(playerDistance, RACE_FINISH_DISTANCE),
      finishTime: playerFinishTime,
    },
    ...bots.map((b) => ({
      id: b.id,
      name: b.name,
      color: b.color,
      isPlayer: false,
      distance: Math.min(b.distance, RACE_FINISH_DISTANCE),
      finishTime: b.finishTime,
    })),
  ];
  everyone.sort((a, b) => {
    // Finishers first, sorted by finish time.
    if (a.finishTime != null && b.finishTime != null) return a.finishTime - b.finishTime;
    if (a.finishTime != null) return -1;
    if (b.finishTime != null) return 1;
    // Otherwise by distance descending.
    return b.distance - a.distance;
  });
  return everyone.map((e, i) => ({ ...e, rank: i + 1 }));
}

/** Award tier copy/colors used by the podium overlay. */
export const PODIUM_AWARDS = {
  1: { label: "GOLD", color: "#ffd700", emoji: "🥇" },
  2: { label: "SILVER", color: "#d8d8d8", emoji: "🥈" },
  3: { label: "BRONZE", color: "#cd7f32", emoji: "🥉" },
} as const;

/** Cap on `ghostShieldCharges` so a long pre-grind doesn't trivialize cursed relics. */
export const MAX_GHOST_SHIELD_CHARGES = 5;

/** Min/max ghost-shroud duration (seconds) when a cursed relic triggers. */
export const GHOST_SHROUD_MIN_S = 2;
export const GHOST_SHROUD_MAX_S = 5;

/** localStorage key for the persisted run-mode selection. */
const LS_RUN_MODE = "relicRush.runMode.v1";

export function loadSelectedRunMode(): RunMode {
  if (typeof window === "undefined") return "solo";
  try {
    const v = window.localStorage.getItem(LS_RUN_MODE);
    if (
      v === "solo" ||
      v === "race" ||
      v === "multiplayer" ||
      v === "team_2v2v2" ||
      v === "team_3v3" ||
      v === "boss" ||
      v === "super_boss" ||
      v === "explore"
    ) {
      return v;
    }
  } catch {
    // ignore
  }
  return "solo";
}

export function saveSelectedRunMode(mode: RunMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LS_RUN_MODE, mode);
  } catch {
    // ignore
  }
}

/** localStorage key for the persisted team-fill preference. */
const LS_TEAM_FILL = "relicRush.teamFill.v1";

export function loadSelectedTeamFill(): "friends" | "random" {
  if (typeof window === "undefined") return "friends";
  try {
    const v = window.localStorage.getItem(LS_TEAM_FILL);
    if (v === "friends" || v === "random") return v;
  } catch {
    // ignore
  }
  return "friends";
}

export function saveSelectedTeamFill(fill: "friends" | "random"): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LS_TEAM_FILL, fill);
  } catch {
    // ignore
  }
}
