/**
 * Developer mode (LOCAL ONLY).
 *
 * Toggled with the literal code "dev" in the developer login modal. While
 * active, the gameStore tops up resources and grants ownership of every
 * character / gear / boost so the player can test late-game content
 * without grinding. Persisted in localStorage so it survives reloads.
 *
 * NOTE: this is a client-only convenience flag. There is no entitlement
 * server, so the unlock has no real-world value — anyone reading the
 * source can find the code. That's fine for a dev tool.
 */

const LS_DEV_MODE = "relic-rush-dev-mode.v1";

/** The literal code the player must type to enable dev mode. */
export const DEV_CODE = "dev";

/** Resource bundle granted when dev mode is enabled. */
export const DEV_RESOURCES = {
  coins: 9_999_999,
  gems: 999_999,
  ores: { silver: 9999, gold: 9999, diamond: 9999 },
  /** Per-boost stockpile granted to every BOOSTS[i].id. */
  boostPerType: 99,
} as const;

export function loadDevMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(LS_DEV_MODE) === "1";
  } catch {
    return false;
  }
}

export function saveDevMode(active: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (active) window.localStorage.setItem(LS_DEV_MODE, "1");
    else window.localStorage.removeItem(LS_DEV_MODE);
  } catch {
    // ignore
  }
}

/** Case-insensitive code check. */
export function isDevCode(input: string): boolean {
  return input.trim().toLowerCase() === DEV_CODE;
}
