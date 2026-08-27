import { useGameStore } from "@/stores/gameStore";
import { RACE_FINISH_DISTANCE } from "@/game/race";

/**
 * Race-mode HUD: a compact top-center progress bar showing the player and
 * every bot's position toward the finish line, plus a small charge-count
 * chip for ghost-shield charges. Mounted by HUD only when runMode != solo.
 *
 * Design notes:
 * - We render markers by progress %, not absolute distance, so the bar reads
 *   identically regardless of how long the race actually is.
 * - The player marker is a bright cyan diamond; bots are smaller dots in
 *   their bot color. Tiny labels below the bar show "Lap" (player) and
 *   "Top bot" gap so the player gets quick feedback without an open
 *   leaderboard.
 * - We deliberately skip a giant leaderboard panel mid-run — it competes
 *   for screen space with the player. The full standings show on the
 *   podium overlay at finish.
 */
export default function RaceHUD() {
  const runMode = useGameStore((s) => s.runMode);
  const distance = useGameStore((s) => s.distance);
  const bots = useGameStore((s) => s.bots);
  const ghostShieldCharges = useGameStore((s) => s.ghostShieldCharges);
  if (runMode === "solo") return null;

  const playerPct = Math.min(100, (distance / RACE_FINISH_DISTANCE) * 100);
  // Compute a quick "rank" by counting bots strictly ahead of the player.
  const aheadCount = bots.filter((b) => b.distance > distance).length;
  const rank = aheadCount + 1;
  // Find the leader to compute "gap to leader" callout.
  const sortedDistances = [distance, ...bots.map((b) => b.distance)].sort((a, b) => b - a);
  const leaderDistance = sortedDistances[0];
  const gapToLeader = leaderDistance - distance;

  const modeLabel = runMode === "multiplayer" ? "Multiplayer" : "Race";
  const rankColor =
    rank === 1 ? "#ffd700" : rank === 2 ? "#d8d8d8" : rank === 3 ? "#cd7f32" : "#7ce0ff";

  return (
    <div
      style={{
        position: "absolute",
        top: 60,
        left: "50%",
        transform: "translateX(-50%)",
        background: "rgba(0,0,0,0.6)",
        border: "1.5px solid rgba(124,224,255,0.35)",
        borderRadius: 12,
        padding: "8px 14px",
        minWidth: 320,
        maxWidth: 420,
        fontFamily: "'Segoe UI', sans-serif",
        zIndex: 6,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 6,
          fontSize: 10,
          letterSpacing: 2.5,
          textTransform: "uppercase",
        }}
      >
        <span style={{ color: "#9ec0c8" }}>{modeLabel}</span>
        <span style={{ color: rankColor, fontWeight: 800 }}>
          #{rank} / {bots.length + 1}
        </span>
        <span style={{ color: "#9ec0c8" }}>
          {Math.floor(distance)} / {RACE_FINISH_DISTANCE}m
        </span>
      </div>
      {/* Progress bar with all racers as markers */}
      <div
        style={{
          position: "relative",
          height: 14,
          background: "rgba(255,255,255,0.07)",
          borderRadius: 7,
          overflow: "visible",
          border: "1px solid rgba(255,255,255,0.12)",
        }}
      >
        {/* Player progress fill */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            width: `${playerPct}%`,
            background: "linear-gradient(90deg, #1a4d6b, #7ce0ff)",
            borderRadius: 7,
            transition: "width 0.15s linear",
          }}
        />
        {/* Bot markers */}
        {bots.map((b) => {
          const pct = Math.min(100, (b.distance / RACE_FINISH_DISTANCE) * 100);
          return (
            <div
              key={b.id}
              title={b.name}
              style={{
                position: "absolute",
                top: -3,
                left: `${pct}%`,
                transform: "translateX(-50%)",
                width: 8,
                height: 20,
                background: b.color,
                borderRadius: 2,
                opacity: 0.85,
                boxShadow: `0 0 6px ${b.color}88`,
              }}
            />
          );
        })}
        {/* Player marker — drawn last so it sits on top */}
        <div
          style={{
            position: "absolute",
            top: -5,
            left: `${playerPct}%`,
            transform: "translateX(-50%) rotate(45deg)",
            width: 14,
            height: 14,
            background: "#7ce0ff",
            border: "2px solid #fff",
            boxShadow: "0 0 10px #7ce0ff",
          }}
        />
        {/* Finish line tick */}
        <div
          style={{
            position: "absolute",
            right: -1,
            top: -4,
            width: 3,
            height: 22,
            background: "#ffd700",
          }}
        />
      </div>
      <div
        style={{
          marginTop: 6,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: 11,
          color: "#cfe6ff",
        }}
      >
        <span>
          {gapToLeader > 0
            ? `${Math.ceil(gapToLeader)}m to leader`
            : "🏁 Leading the race"}
        </span>
        {ghostShieldCharges > 0 && (
          <span
            style={{
              color: "#7ce0ff",
              fontWeight: 700,
              background: "rgba(124,224,255,0.15)",
              padding: "2px 8px",
              borderRadius: 8,
            }}
          >
            👻 {ghostShieldCharges}
          </span>
        )}
      </div>
    </div>
  );
}
