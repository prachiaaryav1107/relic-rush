/**
 * Daily login streak system.
 *
 * Psychology: combines variable-schedule reinforcement (each day reveals a
 * different reward) with loss aversion (the streak resets if you skip a day,
 * so coming back is more compelling than starting fresh). All rewards are
 * earnable through normal play — this is purely an engagement loop, never
 * pay-to-win.
 */

import type { Material } from "@/game/mines";

export type DailyRewardKind = "coins" | "gems" | "ore" | "boost" | "character";

export interface DailyReward {
  /** 1-indexed day in the cycle (1..DAILY_CYCLE_LENGTH). */
  day: number;
  kind: DailyRewardKind;
  amount: number;
  oreType?: Material;
  boostId?: string;
  label: string;
  icon: string;
  color: string;
}

/**
 * 7-day cycle. After day 7 the cycle wraps so streaks remain meaningful for
 * long-term players. Day 7 is intentionally a roster expansion (mystery
 * character) so players feel rewarded for committing a full week.
 */
export const DAILY_REWARDS: DailyReward[] = [
  { day: 1, kind: "coins", amount: 100, label: "+100 Coins", icon: "🪙", color: "#ffd166" },
  { day: 2, kind: "ore", oreType: "silver", amount: 6, label: "+6 Silver Ore", icon: "🥈", color: "#cfd8dc" },
  { day: 3, kind: "gems", amount: 8, label: "+8 Gems", icon: "💎", color: "#7ce0ff" },
  { day: 4, kind: "boost", boostId: "iron-lure", amount: 1, label: "+1 Iron Lure", icon: "🧲", color: "#ff9900" },
  { day: 5, kind: "ore", oreType: "gold", amount: 5, label: "+5 Gold Ore", icon: "🥇", color: "#ffd24a" },
  { day: 6, kind: "gems", amount: 20, label: "+20 Gems", icon: "💎", color: "#7ce0ff" },
  { day: 7, kind: "character", amount: 1, label: "Mystery Character!", icon: "🌟", color: "#ff9ed1" },
];

export const DAILY_CYCLE_LENGTH = DAILY_REWARDS.length;

/** Local-time day key as integer days since epoch. Stable across reloads. */
export function todayKey(): number {
  const d = new Date();
  return Math.floor(
    (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - 0) / 86400000,
  );
}

const LS_STREAK = "relic-rush-daily-streak";

export interface DailyStreakState {
  /** Current streak length, 1..N. 0 means never claimed. */
  count: number;
  /** todayKey() value of the last claim. -1 if never claimed. */
  lastClaimDay: number;
}

const DEFAULT_STATE: DailyStreakState = { count: 0, lastClaimDay: -1 };

export function loadDailyStreak(): DailyStreakState {
  try {
    const raw = localStorage.getItem(LS_STREAK);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      typeof parsed.count === "number" &&
      typeof parsed.lastClaimDay === "number"
    ) {
      return { count: parsed.count, lastClaimDay: parsed.lastClaimDay };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_STATE };
}

export function saveDailyStreak(state: DailyStreakState): void {
  try {
    localStorage.setItem(LS_STREAK, JSON.stringify(state));
  } catch {
    // ignore
  }
}

/**
 * Compute the *next* state after a claim attempt today, without persisting.
 * Returns null if today's reward has already been claimed (no-op).
 *
 * Streak rules:
 * - Same-day claim → no-op (already claimed today).
 * - Next consecutive day → streak += 1.
 * - Skipped one or more days → streak resets to 1 (loss aversion).
 */
export function computeClaim(
  state: DailyStreakState,
  today: number,
): DailyStreakState | null {
  if (state.lastClaimDay === today) return null;
  const consecutive = state.lastClaimDay === today - 1 && state.count > 0;
  const nextCount = consecutive ? state.count + 1 : 1;
  return { count: nextCount, lastClaimDay: today };
}

/**
 * Map a streak count to the reward shown for "today's slot" in the UI.
 * Wraps around the 7-day cycle so long-term players keep seeing rewards.
 */
export function rewardForStreak(streakCount: number): DailyReward {
  // streakCount is 1-indexed when set by computeClaim; treat 0 as day 1 preview.
  const safe = Math.max(1, streakCount);
  const idx = (safe - 1) % DAILY_CYCLE_LENGTH;
  return DAILY_REWARDS[idx];
}

/** True if the player has not yet claimed today's reward. */
export function canClaimToday(state: DailyStreakState): boolean {
  return state.lastClaimDay !== todayKey();
}
