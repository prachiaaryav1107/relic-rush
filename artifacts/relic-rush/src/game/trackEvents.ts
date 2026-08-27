/**
 * Track set-pieces — dramatic visual events that periodically appear
 * along the track to break up the kilometres.
 *
 * Each event is a single world entity (one-at-a-time) spawned by the
 * game-store tick on a distance interval, then derived-positioned (z =
 * spawnZ + traveled) by its renderer until it scrolls past. This keeps
 * them collision-free — purely cinematic flourishes — and avoids any
 * coupling with the segment/obstacle pipeline.
 */

export type TrackEventKind = "ropebridge" | "uphill" | "volcano";

export interface TrackEventDef {
  kind: TrackEventKind;
  /** Total length (m) the event occupies along the path. */
  length: number;
  /** Friendly label (used by HUD toast). */
  label: string;
  /** Emoji shown in the toast. */
  emoji: string;
}

export const TRACK_EVENTS: Record<TrackEventKind, TrackEventDef> = {
  ropebridge: {
    kind: "ropebridge",
    length: 30,
    label: "Rope Bridge",
    emoji: "🪢",
  },
  uphill: {
    kind: "uphill",
    length: 35,
    label: "Steep Climb",
    emoji: "⛰",
  },
  volcano: {
    kind: "volcano",
    length: 40,
    label: "Volcano",
    emoji: "🌋",
  },
};

/** Distance (m) between consecutive set-piece spawns. */
export const TRACK_EVENT_SPACING_M = 400;

/** Cycle through kinds in this order so every run feels varied. */
export const TRACK_EVENT_ORDER: TrackEventKind[] = ["ropebridge", "uphill", "volcano"];
