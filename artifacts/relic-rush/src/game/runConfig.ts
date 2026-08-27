/**
 * Run configuration: difficulty + time mode.
 *
 * The player picks these on the title screen. Selections are persisted to
 * localStorage so they stick across sessions, and snapshotted into the
 * active-run state on `startGame` so a mid-run change to the menu can never
 * affect a run already in flight.
 */

export type Difficulty = "easy" | "medium" | "hard";
export type TimeMode = "5" | "15" | "30" | "unlimited";

export const DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard"];
export const TIME_MODES: TimeMode[] = ["5", "15", "30", "unlimited"];

export interface DifficultyDef {
  id: Difficulty;
  label: string;
  blurb: string;
  /** Multiplier applied to per-frame `baseSpeed` (faster = less reaction time). */
  speedMult: number;
  /** Multiplier applied to in-run coin/gem rewards. */
  rewardMult: number;
  /** True for hard mode — enables the periodic sniper. */
  sniperEnabled: boolean;
  /** UI accent color. */
  color: string;
  icon: string;
}

export const DIFFICULTY_DEFS: Record<Difficulty, DifficultyDef> = {
  easy: {
    id: "easy",
    // Renamed from "Easy" → "Normal" so the lowest tier reads as the
    // default experience rather than a beginner crutch. Internal id is
    // preserved as "easy" so existing localStorage selections still load.
    label: "Normal",
    blurb: "Steady pace, balanced payouts. The default Relic Rush feel.",
    speedMult: 0.85,
    rewardMult: 0.8,
    sniperEnabled: false,
    color: "#7be07b",
    icon: "🌱",
  },
  medium: {
    id: "medium",
    label: "Medium",
    blurb: "The classic Relic Rush experience.",
    speedMult: 1.0,
    rewardMult: 1.0,
    sniperEnabled: false,
    color: "#ffd166",
    icon: "⚖️",
  },
  hard: {
    id: "hard",
    label: "Hard · Sniper",
    blurb:
      "Faster pace, accelerated payouts, and a periodic sniper that locks onto your lane — dodge or die.",
    speedMult: 1.18,
    rewardMult: 1.7,
    sniperEnabled: true,
    color: "#ff6a8e",
    icon: "🎯",
  },
};

export interface TimeModeDef {
  id: TimeMode;
  label: string;
  /** Run length in seconds; null = unlimited (no timer). */
  durationSeconds: number | null;
  blurb: string;
  color: string;
}

export const TIME_MODE_DEFS: Record<TimeMode, TimeModeDef> = {
  "5":   { id: "5",   label: "5 min",  durationSeconds: 5  * 60, blurb: "Sprint mode.", color: "#ff9f6a" },
  "15":  { id: "15",  label: "15 min", durationSeconds: 15 * 60, blurb: "Standard.",     color: "#ffd166" },
  "30":  { id: "30",  label: "30 min", durationSeconds: 30 * 60, blurb: "Endurance.",    color: "#7ce0ff" },
  unlimited: {
    id: "unlimited",
    label: "Unlimited",
    durationSeconds: null,
    blurb: "Run until you fall.",
    color: "#c8a2ff",
  },
};

/** Reward multiplier on a clean time-mode completion (encourages finishing). */
export const TIME_MODE_COMPLETION_BONUS = 0.25;

// ─────────────────── persistence ───────────────────

const LS_DIFF = "relic-rush-selected-difficulty";
const LS_TIME = "relic-rush-selected-time-mode";
const LS_CAM  = "relic-rush-camera-mode";
const LS_GEAR_LEVELS = "relic-rush-gear-levels";

export type CameraMode = "tpv" | "fpv";

export function loadSelectedDifficulty(): Difficulty {
  try {
    const raw = localStorage.getItem(LS_DIFF);
    if (raw === "easy" || raw === "medium" || raw === "hard") return raw;
  } catch { /* ignore */ }
  return "medium";
}
export function saveSelectedDifficulty(d: Difficulty): void {
  try { localStorage.setItem(LS_DIFF, d); } catch { /* ignore */ }
}

export function loadSelectedTimeMode(): TimeMode {
  try {
    const raw = localStorage.getItem(LS_TIME);
    if (raw === "5" || raw === "15" || raw === "30" || raw === "unlimited") return raw;
  } catch { /* ignore */ }
  return "unlimited";
}
export function saveSelectedTimeMode(t: TimeMode): void {
  try { localStorage.setItem(LS_TIME, t); } catch { /* ignore */ }
}

export function loadCameraMode(): CameraMode {
  try {
    const raw = localStorage.getItem(LS_CAM);
    if (raw === "fpv" || raw === "tpv") return raw;
  } catch { /* ignore */ }
  return "tpv";
}
export function saveCameraMode(c: CameraMode): void {
  try { localStorage.setItem(LS_CAM, c); } catch { /* ignore */ }
}

/** Per-gear refinement level (0..MAX_GEAR_LEVEL). */
export const MAX_GEAR_LEVEL = 3;

/** Multiplier applied to a gear's `effectAmount` for a given level. */
export function gearLevelMult(level: number): number {
  return 1 + 0.25 * Math.max(0, Math.min(MAX_GEAR_LEVEL, level));
}

/**
 * Ore cost to refine a gear from `level` → `level + 1`. Scales linearly with
 * the next level so higher tiers feel weighty without being insurmountable.
 */
export function gearRefineCost(
  baseCost: { silver?: number; gold?: number; diamond?: number },
  nextLevel: number,
): { silver: number; gold: number; diamond: number } {
  const k = 0.6 * nextLevel; // 0.6, 1.2, 1.8 of base for L1/L2/L3
  return {
    silver: Math.max(1, Math.ceil((baseCost.silver ?? 0) * k)),
    gold:   Math.max(0, Math.ceil((baseCost.gold ?? 0) * k)),
    diamond:Math.max(0, Math.ceil((baseCost.diamond ?? 0) * k)),
  };
}

export function loadGearLevels(): Record<string, number> {
  try {
    const raw = localStorage.getItem(LS_GEAR_LEVELS);
    if (!raw) return {};
    const p = JSON.parse(raw);
    if (p && typeof p === "object" && !Array.isArray(p)) {
      const out: Record<string, number> = {};
      for (const [k, v] of Object.entries(p)) {
        const n = Math.max(0, Math.min(MAX_GEAR_LEVEL, Math.floor(Number(v) || 0)));
        if (n > 0) out[k] = n;
      }
      return out;
    }
  } catch { /* ignore */ }
  return {};
}
export function saveGearLevels(levels: Record<string, number>): void {
  try { localStorage.setItem(LS_GEAR_LEVELS, JSON.stringify(levels)); } catch { /* ignore */ }
}
