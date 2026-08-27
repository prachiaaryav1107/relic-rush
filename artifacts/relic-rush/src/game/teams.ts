/**
 * Team race assignment + scoring.
 *
 * Two team modes are supported:
 *   - team_2v2v2 → 3 teams of 2 (6 racers total)
 *   - team_3v3   → 2 teams of 3 (6 racers total)
 *
 * The player is always on team A (index 0). The player's friends list
 * populates the OTHER slots on team A first (renaming the bots that would
 * otherwise occupy those slots so the player feels like they're racing
 * with their friends). Remaining slots on every team stay as bots.
 *
 * Final scoring sums each team's distance (clamped at RACE_FINISH_DISTANCE).
 * Ties are broken by the team's earliest aggregate finish time.
 */

import {
  type BotRacer,
  type RaceResultEntry,
  RACE_FINISH_DISTANCE,
} from "./race";
import type { Friend } from "./friends";

export type TeamMode = "team_2v2v2" | "team_3v3";

/**
 * How team A's non-player slots are filled.
 *   - "friends" → use names/colors from the player's friends list (falling
 *     back to the bot's existing identity once the friends list runs out).
 *   - "random"  → leave bots as-is (random names + team-color tint only).
 */
export type TeamFill = "friends" | "random";

export interface TeamModeDef {
  id: TeamMode;
  label: string;
  blurb: string;
  teamCount: number;
  teamSize: number;
}

export const TEAM_MODE_DEFS: Record<TeamMode, TeamModeDef> = {
  team_2v2v2: {
    id: "team_2v2v2",
    label: "2v2v2",
    blurb: "Three teams of two. Combined distance wins the cup.",
    teamCount: 3,
    teamSize: 2,
  },
  team_3v3: {
    id: "team_3v3",
    label: "3v3",
    blurb: "Two teams of three. Best aggregate run takes podium gold.",
    teamCount: 2,
    teamSize: 3,
  },
};

/** Visual identity for each team. */
export const TEAM_COLORS = ["#ffd700", "#7ce0ff", "#ff8a9c"] as const;
export const TEAM_LABELS = ["Sun", "Frost", "Ember"] as const;

/** Per-racer team membership. Keyed by racer id ("player" or `bot_X_seed`). */
export interface TeamAssignmentEntry {
  racerId: string;
  teamIndex: number;
}

export interface TeamAssignment {
  mode: TeamMode;
  /** racerId → teamIndex */
  byRacer: Record<string, number>;
  /** teamIndex → ordered racer ids (player first if applicable). */
  members: string[][];
}

/**
 * Build a team assignment for a race. Mutates the bots array (assigns
 * friend display names to the player's teammates) and returns the
 * assignment metadata. The bots array length must equal teamCount * teamSize - 1
 * (i.e. 5 — the player fills the remaining slot on team A).
 */
export function assignTeams(
  mode: TeamMode,
  bots: BotRacer[],
  friends: Friend[],
  fill: TeamFill = "friends",
): { bots: BotRacer[]; assignment: TeamAssignment } {
  const def = TEAM_MODE_DEFS[mode];
  const totalSlots = def.teamCount * def.teamSize;
  if (bots.length !== totalSlots - 1) {
    // Defensive: caller is expected to pass exactly 5 bots, but we don't
    // crash the run if the contract drifts.
    // eslint-disable-next-line no-console
    console.warn(
      `assignTeams: expected ${totalSlots - 1} bots, got ${bots.length}`,
    );
  }

  // Build the racer order: player first, then bots in their existing order.
  const racerIds = ["player", ...bots.map((b) => b.id)];

  // Round-robin assign: team A gets slot 0, team B slot 1, team C slot 2,
  // then team A's second slot, etc. This keeps the player on team A while
  // distributing bots evenly across teams.
  const byRacer: Record<string, number> = {};
  const members: string[][] = Array.from({ length: def.teamCount }, () => []);
  racerIds.forEach((id, i) => {
    const teamIndex = i % def.teamCount;
    byRacer[id] = teamIndex;
    members[teamIndex]!.push(id);
  });

  // Rename bots that share team A with the player using the player's friend
  // list (so it feels like the player is racing with their friends). Also
  // re-color those bots with the player's team color so they read as "us".
  const playerTeamColor = TEAM_COLORS[0]!;
  const friendsToUse =
    fill === "friends" ? friends.slice(0, def.teamSize - 1) : [];
  let friendCursor = 0;
  const renamedBots: BotRacer[] = bots.map((b) => {
    if (byRacer[b.id] === 0) {
      const friend = friendsToUse[friendCursor++];
      if (friend) {
        return { ...b, name: friend.name, color: friend.color };
      }
      return { ...b, color: playerTeamColor };
    }
    // Re-tint other-team bots with their team's color so the leaderboard
    // visually pops by team affiliation.
    const teamColor = TEAM_COLORS[byRacer[b.id] ?? 0] ?? b.color;
    return { ...b, color: teamColor };
  });

  return {
    bots: renamedBots,
    assignment: { mode, byRacer, members },
  };
}

export interface TeamResultEntry {
  teamIndex: number;
  label: string;
  color: string;
  /** Sum of member distances (clamped to RACE_FINISH_DISTANCE per member). */
  totalDistance: number;
  /** Sum of finish times for finishers; null if no member finished. */
  totalFinishTime: number | null;
  /** Members in podium-rank order (best individual rank first). */
  members: RaceResultEntry[];
  /** True if the player is on this team. */
  containsPlayer: boolean;
  /** 1-indexed team rank (1 = winning team). */
  rank: number;
}

/**
 * Sum each team's distance + finish time and rank. Lower aggregate finish
 * time wins; teams with no finishers are ranked by total distance.
 */
export function computeTeamResult(
  raceResult: RaceResultEntry[],
  assignment: TeamAssignment,
): TeamResultEntry[] {
  const def = TEAM_MODE_DEFS[assignment.mode];
  const teams: Omit<TeamResultEntry, "rank">[] = Array.from(
    { length: def.teamCount },
    (_, teamIndex) => {
      const memberIds = assignment.members[teamIndex] ?? [];
      const memberEntries = memberIds
        .map((id) => raceResult.find((r) => r.id === id))
        .filter((e): e is RaceResultEntry => e !== undefined);
      const totalDistance = memberEntries.reduce(
        (acc, m) => acc + Math.min(m.distance, RACE_FINISH_DISTANCE),
        0,
      );
      const finishTimes = memberEntries
        .map((m) => m.finishTime)
        .filter((t): t is number => t != null);
      const allFinished = finishTimes.length === memberEntries.length;
      const totalFinishTime = allFinished
        ? finishTimes.reduce((a, b) => a + b, 0)
        : null;
      const containsPlayer = memberEntries.some((m) => m.isPlayer);
      // Sort members by their individual race rank for tidy display.
      const sortedMembers = [...memberEntries].sort((a, b) => a.rank - b.rank);
      return {
        teamIndex,
        label: TEAM_LABELS[teamIndex] ?? `Team ${teamIndex + 1}`,
        color: TEAM_COLORS[teamIndex] ?? "#ffffff",
        totalDistance,
        totalFinishTime,
        members: sortedMembers,
        containsPlayer,
      };
    },
  );

  // Rank: teams with everyone finished come first (sorted by aggregate
  // finish time ascending). Then partial finishes / no finishes by total
  // distance descending.
  teams.sort((a, b) => {
    if (a.totalFinishTime != null && b.totalFinishTime != null) {
      return a.totalFinishTime - b.totalFinishTime;
    }
    if (a.totalFinishTime != null) return -1;
    if (b.totalFinishTime != null) return 1;
    return b.totalDistance - a.totalDistance;
  });

  return teams.map((t, i) => ({ ...t, rank: i + 1 }));
}
