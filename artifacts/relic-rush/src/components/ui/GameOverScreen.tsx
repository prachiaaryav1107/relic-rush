import { useEffect } from "react";
import { useGameStore, continueCost } from "@/stores/gameStore";

export default function GameOverScreen() {
  const score = useGameStore((s) => s.score);
  const distance = useGameStore((s) => s.distance);
  const highScore = useGameStore((s) => s.highScore);
  const startGame = useGameStore((s) => s.startGame);
  const continueFromCheckpoint = useGameStore((s) => s.continueFromCheckpoint);
  const quitToTitle = useGameStore((s) => s.quitToTitle);
  const lastCheckpoint = useGameStore((s) => s.lastCheckpoint);
  const difficultyTier = useGameStore((s) => s.difficultyTier);
  const gems = useGameStore((s) => s.gems);
  const coins = useGameStore((s) => s.coins);

  const reviveCost = continueCost(difficultyTier);
  const canRevive = lastCheckpoint > 0 && gems >= reviveCost;
  const reviveLocked = lastCheckpoint > 0 && gems < reviveCost;

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === "KeyR" || e.code === "Enter") {
        e.preventDefault();
        startGame();
      } else if (e.code === "KeyC" && canRevive) {
        e.preventDefault();
        continueFromCheckpoint();
      } else if (e.code === "KeyQ" || e.code === "Escape") {
        e.preventDefault();
        quitToTitle();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [startGame, continueFromCheckpoint, quitToTitle, canRevive]);

  const displayScore = Math.floor(score);
  const isNewBest = displayScore >= highScore && displayScore > 0;
  // Psychology: when a player dies within striking distance of their best,
  // the "so close" framing primes a "one more run" loop (loss aversion +
  // near-miss reinforcement). We deliberately only show this above 85% so
  // it doesn't lose meaning by appearing on every run.
  const nearMiss =
    !isNewBest &&
    highScore > 0 &&
    displayScore > 0 &&
    displayScore >= Math.floor(highScore * 0.85);
  const gapToBest = Math.max(0, highScore - displayScore);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(0,0,0,0.7)",
        fontFamily: "'Segoe UI', sans-serif",
        zIndex: 10,
      }}
    >
      <div
        style={{
          textAlign: "center",
          padding: "36px 52px",
          background: "rgba(0,0,0,0.78)",
          borderRadius: 20,
          border: "2px solid rgba(193,68,14,0.5)",
          boxShadow: "0 0 40px rgba(193,68,14,0.2)",
          minWidth: 360,
          maxWidth: 440,
        }}
      >
        <h2
          style={{
            fontSize: 38,
            fontWeight: 900,
            color: "#c1440e",
            margin: "0 0 4px",
            textShadow: "0 0 20px rgba(193,68,14,0.5)",
            letterSpacing: 2,
          }}
        >
          GAME OVER
        </h2>

        {isNewBest && (
          <div
            style={{
              fontSize: 13,
              color: "#ffd700",
              marginBottom: 14,
              letterSpacing: 3,
              textTransform: "uppercase",
            }}
          >
            🏆 New Best!
          </div>
        )}

        {nearMiss && (
          <div
            style={{
              marginBottom: 14,
              padding: "8px 12px",
              borderRadius: 10,
              background:
                "linear-gradient(135deg, rgba(255,160,40,0.18), rgba(255,80,40,0.12))",
              border: "1px solid rgba(255,160,40,0.55)",
              color: "#ffd166",
              fontSize: 12,
              letterSpacing: 2,
              textTransform: "uppercase",
              fontWeight: 800,
              textShadow: "0 0 12px rgba(255,160,40,0.5)",
            }}
          >
            ⚡ So close! Only {gapToBest.toLocaleString()} from your best
          </div>
        )}

        <div style={{ marginBottom: 22 }}>
          <div style={{ fontSize: 13, color: "#aaa", letterSpacing: 2, marginBottom: 4 }}>
            SCORE
          </div>
          <div
            style={{
              fontSize: 44,
              fontWeight: 900,
              color: "#ffd700",
              lineHeight: 1.1,
            }}
          >
            {displayScore.toLocaleString()}
          </div>
          <div style={{ fontSize: 13, color: "#d4a96a", marginTop: 6 }}>
            {Math.floor(distance)}m traveled · Tier {difficultyTier + 1}
          </div>
          {highScore > 0 && !isNewBest && (
            <div style={{ fontSize: 12, color: "#888", marginTop: 4 }}>
              Best:{" "}
              <span style={{ color: "#c4955a" }}>
                {Math.floor(highScore).toLocaleString()}
              </span>
            </div>
          )}
        </div>

        {/* Currency snapshot */}
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            gap: 12,
            marginBottom: 22,
          }}
        >
          <Pill icon="🪙" label="COINS" value={coins} color="#ffd166" />
          <Pill icon="💎" label="GEMS" value={gems} color="#7ce0ff" />
        </div>

        {/* Continue (revive) */}
        {lastCheckpoint > 0 && (
          <div style={{ marginBottom: 16 }}>
            <button
              onClick={() => continueFromCheckpoint()}
              disabled={!canRevive}
              style={{
                width: "100%",
                background: canRevive
                  ? "linear-gradient(135deg, #2a8aaa, #185c77)"
                  : "rgba(60,60,70,0.6)",
                color: canRevive ? "#fff" : "#888",
                border: `2px solid ${canRevive ? "rgba(124,224,255,0.55)" : "rgba(120,120,130,0.4)"}`,
                borderRadius: 12,
                padding: "13px 24px",
                fontSize: 15,
                fontWeight: 800,
                cursor: canRevive ? "pointer" : "not-allowed",
                letterSpacing: 2,
                textTransform: "uppercase",
                boxShadow: canRevive ? "0 0 24px rgba(124,224,255,0.3)" : "none",
                transition: "transform 0.12s",
                marginBottom: 6,
              }}
              onMouseOver={(e) => {
                if (canRevive) e.currentTarget.style.transform = "scale(1.03)";
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.transform = "scale(1)";
              }}
            >
              ⚑ Continue from {lastCheckpoint}m · 💎 {reviveCost}
            </button>
            {reviveLocked && (
              <div style={{ fontSize: 11, color: "#aa6666", letterSpacing: 1 }}>
                Need {reviveCost - gems} more gem{reviveCost - gems === 1 ? "" : "s"}
              </div>
            )}
            {canRevive && (
              <div style={{ fontSize: 11, color: "#7ce0ff99", letterSpacing: 1 }}>
                Press C · keeps your score & coins, grants a free shield
              </div>
            )}
          </div>
        )}

        <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
          <button
            onClick={startGame}
            style={{
              flex: 1,
              background: "linear-gradient(135deg, #c4955a, #8a6240)",
              color: "#fff",
              border: "2px solid rgba(255,215,0,0.3)",
              borderRadius: 12,
              padding: "12px 24px",
              fontSize: 14,
              fontWeight: 700,
              cursor: "pointer",
              letterSpacing: 2,
              textTransform: "uppercase",
            }}
            onMouseOver={(e) => (e.currentTarget.style.transform = "scale(1.04)")}
            onMouseOut={(e) => (e.currentTarget.style.transform = "scale(1)")}
          >
            ↻ Restart · R
          </button>
          <button
            onClick={quitToTitle}
            style={{
              background: "transparent",
              color: "#aaa",
              border: "1px solid rgba(212,169,106,0.3)",
              borderRadius: 12,
              padding: "12px 18px",
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
              letterSpacing: 2,
              textTransform: "uppercase",
            }}
          >
            Quit · Q
          </button>
        </div>
      </div>
    </div>
  );
}

function Pill({
  icon,
  label,
  value,
  color,
}: {
  icon: string;
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        background: "rgba(0,0,0,0.45)",
        border: `1px solid ${color}55`,
        borderRadius: 10,
        padding: "8px 14px",
        color,
        fontSize: 16,
        fontWeight: 800,
      }}
    >
      <span style={{ fontSize: 18 }}>{icon}</span>
      <div style={{ display: "flex", flexDirection: "column", lineHeight: 1 }}>
        <span style={{ fontSize: 9, letterSpacing: 2, color: "#888", marginBottom: 2 }}>
          {label}
        </span>
        <span>{value.toLocaleString()}</span>
      </div>
    </div>
  );
}
