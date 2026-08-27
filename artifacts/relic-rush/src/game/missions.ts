/**
 * Daily missions system.
 *
 * Psychology: short, visible progress bars exploit the goal-gradient effect —
 * players push harder as they near completion. Three missions per day means
 * one is almost always close to done, so there's a constant "one more run"
 * incentive. All rewards are also earnable through normal play.
 */

import type { Material } from "@/game/mines";
import { todayKey } from "@/game/dailyRewards";

export type MissionGoal =
  | "distance" // total meters across all runs today
  | "coins" // coins picked up today
  | "aerialCatches" // UFOs / airplanes consumed today
  | "oresCollected" // ores mined today
  | "runsCompleted"; // runs that ended (death) today

export interface MissionReward {
  kind: "coins" | "gems" | "ore" | "boost";
  amount: number;
  oreType?: Material;
  boostId?: string;
}

export interface MissionTemplate {
  id: string;
  goal: MissionGoal;
  target: number;
  label: string;
  icon: string;
  reward: MissionReward;
}

/**
 * Mission pool. Targets are tuned so a moderately-skilled player can finish
 * 1–2 of three daily missions in a single 5–10 minute session. The reward
 * mix leans on currencies / stackable boosts (no exclusive power).
 */
export const MISSION_POOL: MissionTemplate[] = [
  {
    id: "dist-1500",
    goal: "distance",
    target: 1500,
    label: "Run 1,500 m today",
    icon: "🏃",
    reward: { kind: "coins", amount: 200 },
  },
  {
    id: "dist-3500",
    goal: "distance",
    target: 3500,
    label: "Run 3,500 m today",
    icon: "🏃",
    reward: { kind: "gems", amount: 6 },
  },
  {
    id: "coin-150",
    goal: "coins",
    target: 150,
    label: "Collect 150 coins",
    icon: "🪙",
    reward: { kind: "ore", oreType: "silver", amount: 5 },
  },
  {
    id: "coin-400",
    goal: "coins",
    target: 400,
    label: "Collect 400 coins",
    icon: "🪙",
    reward: { kind: "gems", amount: 10 },
  },
  {
    id: "aerial-3",
    goal: "aerialCatches",
    target: 3,
    label: "Catch 3 UFOs or planes",
    icon: "🛸",
    reward: { kind: "gems", amount: 8 },
  },
  {
    id: "ore-6",
    goal: "oresCollected",
    target: 6,
    label: "Collect 6 ores",
    icon: "🥇",
    reward: { kind: "gems", amount: 5 },
  },
  {
    id: "runs-3",
    goal: "runsCompleted",
    target: 3,
    label: "Complete 3 runs",
    icon: "🏁",
    reward: { kind: "boost", boostId: "iron-lure", amount: 1 },
  },
  {
    id: "runs-5",
    goal: "runsCompleted",
    target: 5,
    label: "Complete 5 runs",
    icon: "🏁",
    reward: { kind: "ore", oreType: "gold", amount: 3 },
  },
];

export interface MissionState {
  templateId: string;
  progress: number;
  claimed: boolean;
}

export interface DailyMissionsState {
  rolledForDay: number; // todayKey()
  missions: MissionState[]; // exactly 3
}

const LS_MISSIONS = "relic-rush-daily-missions";
const MISSIONS_PER_DAY = 3;

/** Tiny deterministic RNG so the same `seed` always picks the same missions. */
function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = t;
    r = Math.imul(r ^ (r >>> 15), r | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Roll exactly 3 distinct missions for the given day. Deterministic — the same
 * `dayKey` always yields the same trio so the UI is stable across reloads, and
 * we try to spread missions across distinct goals for variety.
 */
export function rollMissionsForDay(dayKey: number): MissionState[] {
  const rng = mulberry32(dayKey + 1);
  const pool = [...MISSION_POOL];
  // Fisher–Yates with seeded RNG.
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  // Greedy distinct-goal pick where possible.
  const picked: MissionTemplate[] = [];
  const seenGoals = new Set<MissionGoal>();
  for (const m of pool) {
    if (picked.length >= MISSIONS_PER_DAY) break;
    if (!seenGoals.has(m.goal)) {
      picked.push(m);
      seenGoals.add(m.goal);
    }
  }
  // Fall back to fill from remaining (in case fewer goals than slots).
  for (const m of pool) {
    if (picked.length >= MISSIONS_PER_DAY) break;
    if (!picked.includes(m)) picked.push(m);
  }
  return picked.map((m) => ({ templateId: m.id, progress: 0, claimed: false }));
}

export function loadMissions(): DailyMissionsState {
  try {
    const raw = localStorage.getItem(LS_MISSIONS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed.rolledForDay === "number" &&
        Array.isArray(parsed.missions)
      ) {
        const missions: MissionState[] = parsed.missions
          .filter(
            (m: unknown): m is MissionState =>
              !!m &&
              typeof (m as MissionState).templateId === "string" &&
              typeof (m as MissionState).progress === "number" &&
              typeof (m as MissionState).claimed === "boolean",
          )
          .filter((m: MissionState) =>
            MISSION_POOL.some((t) => t.id === m.templateId),
          );
        if (missions.length === MISSIONS_PER_DAY) {
          return { rolledForDay: parsed.rolledForDay, missions };
        }
      }
    }
  } catch {
    // ignore
  }
  const today = todayKey();
  return { rolledForDay: today, missions: rollMissionsForDay(today) };
}

export function saveMissions(state: DailyMissionsState): void {
  try {
    localStorage.setItem(LS_MISSIONS, JSON.stringify(state));
  } catch {
    // ignore
  }
}

/** Look up the template for a given mission state entry. */
export function getMissionTemplate(id: string): MissionTemplate | undefined {
  return MISSION_POOL.find((m) => m.id === id);
}

export function isMissionComplete(m: MissionState): boolean {
  const t = getMissionTemplate(m.templateId);
  if (!t) return false;
  return m.progress >= t.target;
}
