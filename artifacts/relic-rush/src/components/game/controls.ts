/**
 * Keyboard control bindings for the player.
 *
 * Lives in its own module so Vite's React Fast Refresh can keep working on
 * `Player.tsx` (Fast Refresh requires every export of a component file to
 * itself be a component). Both `Player` and `GameScene` import this enum.
 */
export enum Controls {
  left = "left",
  right = "right",
  jump = "jump",
  slide = "slide",
  greet = "greet",
}
