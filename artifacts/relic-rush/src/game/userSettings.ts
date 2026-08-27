/**
 * Generic per-user gameplay preferences (input feel, accessibility, mobile).
 *
 * Kept separate from `proximity.ts` so each preference category has its own
 * versioned localStorage key — that way we can evolve one without
 * invalidating the others. All defaults are conservative: input speed is
 * "normal", haptics are on (no-ops on devices that don't support them), and
 * gyro is off (opt-in, since not every device has a meaningful gyro).
 */

/**
 * Visual theme for the menu / HUD chrome. The 3D in-run scene keeps its
 * own art direction regardless (sky, biomes, lighting are baked into the
 * gameplay aesthetic) — this only affects out-of-run UI surfaces.
 */
export type ThemeMode = "dark" | "light";

export interface UserSettings {
  /**
   * Multiplier on touch/swipe sensitivity (and on the on-screen mouse-zone
   * trigger frequency). 1.0 = baseline. Range 0.5–2.0.
   *
   * Higher value → smaller swipes register, the game feels twitchier.
   */
  cursorSpeed: number;
  /** When true, on-device vibration fires on hits / pickups (mobile only). */
  hapticEnabled: boolean;
  /** When true, device tilt forward → slide, tilt back → jump (mobile). */
  gyroEnabled: boolean;
  /** Menu / HUD chrome theme. Defaults to "dark" — the historical look. */
  themeMode: ThemeMode;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  cursorSpeed: 1.0,
  hapticEnabled: true,
  gyroEnabled: false,
  themeMode: "dark",
};

export const CURSOR_SPEED_MIN = 0.5;
export const CURSOR_SPEED_MAX = 2.0;

const LS_KEY = "relicRush.userSettings.v1";

export function loadUserSettings(): UserSettings {
  if (typeof window === "undefined") return DEFAULT_USER_SETTINGS;
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    if (!raw) return DEFAULT_USER_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    const cs = typeof parsed.cursorSpeed === "number" ? parsed.cursorSpeed : 1.0;
    const theme: ThemeMode = parsed.themeMode === "light" ? "light" : "dark";
    return {
      cursorSpeed: Math.min(CURSOR_SPEED_MAX, Math.max(CURSOR_SPEED_MIN, cs)),
      hapticEnabled: parsed.hapticEnabled ?? true,
      gyroEnabled: parsed.gyroEnabled ?? false,
      themeMode: theme,
    };
  } catch {
    return DEFAULT_USER_SETTINGS;
  }
}

export function saveUserSettings(s: UserSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LS_KEY, JSON.stringify(s));
  } catch {
    // ignore
  }
}

/**
 * Fire a short device vibration if the platform supports it AND the user
 * has haptics enabled. Safe to call from any code path — no-ops elsewhere.
 *
 * @param pattern  ms duration or pattern array passed to navigator.vibrate.
 * @param enabled  current haptic-enabled flag from the store.
 */
/**
 * Reflect the current theme onto the document root so CSS can react via
 * `[data-theme="light"]` selectors. Safe to call repeatedly; no-ops in SSR.
 * Also writes a matching color-scheme so native form controls / scrollbars
 * pick the right system styling.
 */
export function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}

export function triggerHaptic(pattern: number | number[], enabled: boolean): void {
  if (!enabled) return;
  if (typeof navigator === "undefined") return;
  const nav = navigator as Navigator & { vibrate?: (p: number | number[]) => boolean };
  if (typeof nav.vibrate !== "function") return;
  try {
    nav.vibrate(pattern);
  } catch {
    // some browsers throw on user-gesture restrictions — ignore.
  }
}
