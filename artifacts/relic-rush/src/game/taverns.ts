/**
 * Taverns — chill-mode rest stops with free drinks and food.
 *
 * Taverns are exclusive to "explore" run mode. They spawn periodically as
 * free-floating world entities (rendered in their own component, not via
 * the segment system) and offer a small menu of feel-good buffs the player
 * can pick from. Everything is free — explore mode is about vibes, not
 * economy pressure.
 *
 * Each menu item maps to one of the existing buff systems so we don't need
 * new state machines: shield, magnet, speed boost, ghost, coins/gems
 * trickle, score nudge, etc.
 */

export type TavernItemKind =
  | "ale"
  | "wine"
  | "cider"
  | "stew"
  | "pie"
  | "feast"
  | "tea"
  | "cheese";

export interface TavernItem {
  id: TavernItemKind;
  emoji: string;
  label: string;
  category: "drink" | "food";
  blurb: string;
  /** Pretty hex used for the menu card border + glow. */
  color: string;
}

export const TAVERN_MENU: TavernItem[] = [
  {
    id: "ale",
    emoji: "🍺",
    label: "Frothy Ale",
    category: "drink",
    blurb: "8s shield. Liquid courage.",
    color: "#d4a96a",
  },
  {
    id: "wine",
    emoji: "🍷",
    label: "Spiced Wine",
    category: "drink",
    blurb: "8s magnet. Pulls every coin in sight.",
    color: "#a8324c",
  },
  {
    id: "cider",
    emoji: "🥂",
    label: "Sparkling Cider",
    category: "drink",
    blurb: "5s speed boost. Fizzes through your boots.",
    color: "#ffd700",
  },
  {
    id: "tea",
    emoji: "🍵",
    label: "Mountain Tea",
    category: "drink",
    blurb: "6s ghost. Walk through trouble.",
    color: "#7ce0a8",
  },
  {
    id: "stew",
    emoji: "🍲",
    label: "Hearty Stew",
    category: "food",
    blurb: "+150 coins. Sticks to your ribs.",
    color: "#c08a3a",
  },
  {
    id: "pie",
    emoji: "🥧",
    label: "Honey Pie",
    category: "food",
    blurb: "+1 gem. A rare treat.",
    color: "#ff7aa8",
  },
  {
    id: "feast",
    emoji: "🍗",
    label: "Roasted Feast",
    category: "food",
    blurb: "+500 score. The chef's pride.",
    color: "#ff8855",
  },
  {
    id: "cheese",
    emoji: "🧀",
    label: "Aged Cheese",
    category: "food",
    blurb: "+1 venom charge. Surprisingly potent.",
    color: "#ffe26b",
  },
];

/** Distance (m) between consecutive tavern spawns in explore mode. */
export const TAVERN_SPACING_M = 250;
