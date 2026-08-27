import { useEffect, useState } from "react";
import { useGameStore } from "@/stores/gameStore";
import { TIME_MODE_DEFS, DIFFICULTY_DEFS, TIME_MODE_COMPLETION_BONUS } from "@/game/runConfig";

/**
 * Celebration overlay shown when the player completes a time-bounded run
 * (5 / 15 / 30 minute modes). Replaces the standard game-over screen.
 *
 * Animated confetti emojis fall behind a glassy summary card listing the
 * run's distance/coins/ores, the bonus payout for finishing cleanly, and
 * a "Continue" button that returns to the title screen.
 */

const CONFETTI = ["🪙", "💎", "✨", "🎉", "⭐", "🏆", "🌟"];

export default function ModeCompleteOverlay() {
  const distance = useGameStore((s) => s.distance);
  const score = useGameStore((s) => s.score);
  const runTimeMode = useGameStore((s) => s.runTimeMode);
  const runDifficulty = useGameStore((s) => s.runDifficulty);
  const lastRunCoins = useGameStore((s) => s.lastRunCoins);
  const lastRunOres = useGameStore((s) => s.lastRunOres);
  const lastRunBonusCoins = useGameStore((s) => s.lastRunBonusCoins);
  const lastRunBonusGems = useGameStore((s) => s.lastRunBonusGems);
  const quitToTitle = useGameStore((s) => s.quitToTitle);

  const [appear, setAppear] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setAppear(true), 30);
    return () => window.clearTimeout(t);
  }, []);

  const timeDef = TIME_MODE_DEFS[runTimeMode];
  const diffDef = DIFFICULTY_DEFS[runDifficulty];

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "radial-gradient(ellipse at 50% 30%, rgba(40,30,10,0.78) 0%, rgba(0,0,0,0.92) 70%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Segoe UI', sans-serif",
        zIndex: 30,
        overflow: "hidden",
      }}
    >
      {/* Falling confetti */}
      <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
        {Array.from({ length: 36 }).map((_, i) => {
          const left = (i * 137) % 100;
          const delay = (i * 173) % 2000;
          const dur = 3000 + ((i * 311) % 2400);
          const emoji = CONFETTI[i % CONFETTI.length];
          return (
            <span
              key={i}
              style={{
                position: "absolute",
                top: -40,
                left: `${left}%`,
                fontSize: 18 + (i % 5) * 4,
                animation: `rrConfettiFall ${dur}ms linear ${delay}ms infinite`,
                opacity: 0.85,
              }}
            >
              {emoji}
            </span>
          );
        })}
      </div>

      <div
        style={{
          position: "relative",
          background: "linear-gradient(180deg, rgba(40,28,8,0.95) 0%, rgba(20,12,4,0.97) 100%)",
          border: "3px solid #ffd700",
          borderRadius: 22,
          padding: "36px 48px 28px",
          textAlign: "center",
          boxShadow: "0 0 80px rgba(255,215,0,0.45), 0 12px 40px rgba(0,0,0,0.7)",
          minWidth: 360,
          maxWidth: 540,
          transform: appear ? "scale(1)" : "scale(0.85)",
          opacity: appear ? 1 : 0,
          transition: "transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.4s ease",
        }}
      >
        <div
          style={{
            fontSize: 12,
            letterSpacing: 6,
            color: "#d4a96a",
            textTransform: "uppercase",
            marginBottom: 6,
          }}
        >
          🏆 Run Complete
        </div>
        <div
          style={{
            fontSize: 38,
            fontWeight: 900,
            color: "#ffd700",
            letterSpacing: 3,
            textShadow: "0 0 24px rgba(255,215,0,0.7)",
            marginBottom: 8,
          }}
        >
          {timeDef.label.toUpperCase()} CLEARED
        </div>
        <div style={{ fontSize: 13, color: "#aaa", marginBottom: 22, letterSpacing: 1 }}>
          <span style={{ color: diffDef.color }}>{diffDef.icon} {diffDef.label}</span>
          {" · "}
          {Math.floor(distance).toLocaleString()}m · score {Math.floor(score).toLocaleString()}
        </div>

        <div style={{ display: "grid", gap: 10, marginBottom: 22 }}>
          <RewardRow icon="🪙" label="Coins this run" value={lastRunCoins} color="#ffd166" />
          {lastRunOres.silver > 0 && (
            <RewardRow icon="🪨" label="Silver ore" value={lastRunOres.silver} color="#dde6ee" />
          )}
          {lastRunOres.gold > 0 && (
            <RewardRow icon="🟨" label="Gold ore" value={lastRunOres.gold} color="#ffdc66" />
          )}
          {lastRunOres.diamond > 0 && (
            <RewardRow icon="💎" label="Diamond ore" value={lastRunOres.diamond} color="#cffaff" />
          )}
        </div>

        <div
          style={{
            background: "rgba(124,224,255,0.12)",
            border: "1px solid rgba(124,224,255,0.5)",
            borderRadius: 12,
            padding: "12px 16px",
            marginBottom: 22,
            color: "#7ce0ff",
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: 1,
          }}
        >
          ✨ COMPLETION BONUS · +{Math.round(TIME_MODE_COMPLETION_BONUS * 100)}%
          <div style={{ display: "flex", gap: 16, justifyContent: "center", marginTop: 8, color: "#fff" }}>
            <span>+{lastRunBonusCoins} 🪙</span>
            {lastRunBonusGems > 0 && <span>+{lastRunBonusGems} 💎</span>}
          </div>
        </div>

        <button
          onClick={quitToTitle}
          style={{
            background: "linear-gradient(135deg, #ffd700, #d4a96a)",
            color: "#1a0e08",
            border: "none",
            borderRadius: 14,
            padding: "16px 36px",
            fontSize: 18,
            fontWeight: 900,
            letterSpacing: 3,
            textTransform: "uppercase",
            cursor: "pointer",
            boxShadow: "0 0 24px rgba(255,215,0,0.6)",
          }}
        >
          ▶ Continue
        </button>
      </div>

      <style>{`
        @keyframes rrConfettiFall {
          from { transform: translateY(-40px) rotate(0deg); }
          to { transform: translateY(110vh) rotate(720deg); }
        }
      `}</style>
    </div>
  );
}

function RewardRow({ icon, label, value, color }: { icon: string; label: string; value: number; color: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        background: "rgba(0,0,0,0.45)",
        border: `1px solid ${color}55`,
        borderRadius: 10,
        padding: "10px 16px",
      }}
    >
      <span style={{ color: "#aaa", fontSize: 13, letterSpacing: 1 }}>{icon} {label}</span>
      <span style={{ color, fontSize: 18, fontWeight: 800 }}>+{value}</span>
    </div>
  );
}
