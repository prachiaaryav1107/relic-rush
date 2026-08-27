/**
 * Local friends list (LOCAL STUB).
 *
 * Friends are local nicknames the player saves on their device. They populate
 * the player's team in team race modes (their displayed names show up on
 * the player's team's bot teammates). There is no real online handshake —
 * verifying that a "friend" is actually another human playing in real time
 * would require a backend (matchmaking + presence + state sync) which
 * Relic Rush does not currently have. The UI is honest about this.
 */

const LS_FRIENDS = "relic-rush-friends.v1";

export const MAX_FRIENDS = 12;

/** Cosmetic colors cycled through when a friend is created without one. */
export const FRIEND_COLORS = [
  "#7ce0ff",
  "#ff8a9c",
  "#ffd86b",
  "#a78bff",
  "#7ce0a8",
  "#ffb37c",
  "#9aa3b2",
  "#f5a3ff",
];

export interface Friend {
  /** Stable id (uuid). */
  id: string;
  /** Display name. 1–18 chars, trimmed. */
  name: string;
  /** Hex color used for podium / leaderboard rows. */
  color: string;
  /** UNIX-ms timestamp when added. */
  addedAt: number;
}

export function loadFriends(): Friend[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LS_FRIENDS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((f, i): Friend | null => {
        const name = String(f?.name ?? "").trim().slice(0, 18);
        if (!name) return null;
        const id = typeof f?.id === "string" && f.id ? f.id : `friend_${i}_${Date.now()}`;
        const color =
          typeof f?.color === "string" && f.color
            ? f.color
            : FRIEND_COLORS[i % FRIEND_COLORS.length]!;
        const addedAt = Number(f?.addedAt) || Date.now();
        return { id, name, color, addedAt };
      })
      .filter((f): f is Friend => f !== null);
  } catch {
    return [];
  }
}

export function saveFriends(friends: Friend[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LS_FRIENDS, JSON.stringify(friends));
  } catch {
    // ignore quota / private-mode errors
  }
}

/**
 * Add a friend. Returns the new list (caller persists). Trims/clamps name,
 * dedupes by case-insensitive name, enforces MAX_FRIENDS.
 */
export function addFriend(
  current: Friend[],
  rawName: string,
): { friends: Friend[]; error: string | null; added: Friend | null } {
  const name = rawName.trim().slice(0, 18);
  if (!name) return { friends: current, error: "Name can't be empty.", added: null };
  if (current.length >= MAX_FRIENDS) {
    return { friends: current, error: `Max ${MAX_FRIENDS} friends. Remove one first.`, added: null };
  }
  const lower = name.toLowerCase();
  if (current.some((f) => f.name.toLowerCase() === lower)) {
    return { friends: current, error: "You already added that friend.", added: null };
  }
  const friend: Friend = {
    id:
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `friend_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name,
    color: FRIEND_COLORS[current.length % FRIEND_COLORS.length]!,
    addedAt: Date.now(),
  };
  return { friends: [...current, friend], error: null, added: friend };
}

export function removeFriend(current: Friend[], id: string): Friend[] {
  return current.filter((f) => f.id !== id);
}
