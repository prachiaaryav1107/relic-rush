/**
 * Proximity-alert preferences.
 *
 * Players can opt into a small HUD overlay that warns them about incoming
 * pickups, hazards, and aerial entities. Each category can be toggled
 * independently. All preferences are persisted to localStorage so they
 * survive page reloads.
 */

export type ProximityCategory = "boost" | "debuff" | "ground" | "aerial";

export interface ProximitySettings {
  /** Master switch — when false, the HUD overlay is hidden entirely. */
  enabled: boolean;
  /** Per-category opt-in flags. */
  categories: Record<ProximityCategory, boolean>;
}

export const PROXIMITY_CATEGORY_DEFS: {
  id: ProximityCategory;
  label: string;
  emoji: string;
  blurb: string;
  color: string;
}[] = [
  {
    id: "boost",
    label: "Boosts",
    emoji: "✨",
    blurb: "Speed, magnet, shield, ghost, ghost-shield pickups.",
    color: "#7ce0a8",
  },
  {
    id: "debuff",
    label: "Debuffs",
    emoji: "💀",
    blurb: "Cursed relics that haunt your vision on contact.",
    color: "#ff6b8a",
  },
  {
    id: "ground",
    label: "Ground",
    emoji: "🪨",
    blurb: "Pillars, arches, fire, and other lane obstacles.",
    color: "#ffb37c",
  },
  {
    id: "aerial",
    label: "Aerial",
    emoji: "🪂",
    blurb: "Jump pads, platforms, lifts, UFOs, airplanes.",
    color: "#7ce0ff",
  },
];

export const DEFAULT_PROXIMITY_SETTINGS: ProximitySettings = {
  enabled: false,
  categories: {
    boost: true,
    debuff: true,
    ground: false,
    aerial: false,
  },
};

const LS_KEY = "relicRush.proximity.v1";

export function loadProximitySettings(): ProximitySettings {
  if (typeof window === "undefined") return DEFAULT_PROXIMITY_SETTINGS;
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    if (!raw) return DEFAULT_PROXIMITY_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ProximitySettings>;
    const cats: Partial<Record<ProximityCategory, boolean>> =
      parsed.categories ?? {};
    return {
      enabled: typeof parsed.enabled === "boolean" ? parsed.enabled : false,
      categories: {
        boost: cats.boost ?? true,
        debuff: cats.debuff ?? true,
        ground: cats.ground ?? false,
        aerial: cats.aerial ?? false,
      },
    };
  } catch {
    return DEFAULT_PROXIMITY_SETTINGS;
  }
}

export function saveProximitySettings(s: ProximitySettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LS_KEY, JSON.stringify(s));
  } catch {
    // ignore
  }
}
