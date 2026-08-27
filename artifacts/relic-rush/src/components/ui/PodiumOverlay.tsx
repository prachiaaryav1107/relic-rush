import { useEffect, useMemo } from "react";
import { useGameStore } from "@/stores/gameStore";
import { PODIUM_AWARDS } from "@/game/race";

/**
 * Race / Multiplayer podium ceremony.
 *
 * Mounted by GamePage when `phase === "raceComplete"`. Renders a 3-stair
 * podium with bronze / silver / gold pedestals, the player's rank callout,
 * a confetti burst, and a Continue button that routes back to the title
 * screen. Player rank is ≥ 4 of 6 by construction (see race.ts), so we
 * always have something nice to say.
 */
export default function PodiumOverlay() {
  const result = useGameStore((s) => s.raceResult);
  const teamResult = useGameStore((s) => s.teamResult);
  const dismissRaceComplete = useGameStore((s) => s.dismissRaceComplete);

  // Top 3 spots for the podium pedestals (plus any "also-rans" listed below).
  const top3 = useMemo(() => (result ? result.slice(0, 3) : []), [result]);
  const rest = useMemo(() => (result ? result.slice(3) : []), [result]);
  const player = useMemo(
    () => (result ? result.find((r) => r.isPlayer) ?? null : null),
    [result],
  );

  // 100 confetti dots, randomized once per mount.
  const confetti = useMemo(
    () =>
      Array.from({ length: 100 }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        delay: Math.random() * 1.4,
        dur: 2.4 + Math.random() * 2.4,
        color: ["#ffd700", "#ff8a9c", "#7ce0ff", "#a78bff", "#7ce0a8", "#ffb37c"][i % 6],
        size: 6 + Math.random() * 8,
      })),
    [],
  );

  // Esc / Enter dismiss for desktop convenience.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape" || e.code === "Enter" || e.code === "Space") {
        e.preventDefault();
        dismissRaceComplete();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dismissRaceComplete]);

  if (!result || result.length === 0 || !player) return null;

  // Pedestal heights — gold tallest in the middle, silver left, bronze right.
  const pedestals = [
    { entry: top3[1] ?? null, height: 130, side: "left", award: PODIUM_AWARDS[2] },
    { entry: top3[0] ?? null, height: 180, side: "center", award: PODIUM_AWARDS[1] },
    { entry: top3[2] ?? null, height: 100, side: "right", award: PODIUM_AWARDS[3] },
  ];

  // Player headline copy by rank.
  const headline = (() => {
    if (player.rank === 1) return "🏆 CHAMPION!";
    if (player.rank === 2) return "🥈 So close — silver!";
    if (player.rank === 3) return "🥉 Bronze on the board!";
    if (player.rank === 4) return "Top half — solid run.";
    return `Finished #${player.rank} — keep grinding!`;
  })();

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background:
          "radial-gradient(circle at 50% 35%, rgba(40,28,80,0.92), rgba(8,4,18,0.96))",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "32px 16px 20px",
        color: "#fff",
        fontFamily: "'Segoe UI', sans-serif",
        zIndex: 30,
        overflow: "auto",
      }}
    >
      {/* Confetti — rendered behind the content so the podium reads first. */}
      <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
        {confetti.map((c) => (
          <span
            key={c.id}
            style={{
              position: "absolute",
              top: -20,
              left: `${c.left}%`,
              width: c.size,
              height: c.size * 0.4,
              background: c.color,
              borderRadius: 2,
              animation: `rrConfettiFall ${c.dur}s linear ${c.delay}s infinite`,
            }}
          />
        ))}
      </div>

      <div
        style={{
          fontSize: 12,
          letterSpacing: 6,
          color: "#cfa9ff",
          textTransform: "uppercase",
          marginBottom: 4,
        }}
      >
        Race Complete
      </div>
      <div
        style={{
          fontSize: 36,
          fontWeight: 900,
          letterSpacing: 1,
          textAlign: "center",
          textShadow: "0 0 20px rgba(255,215,0,0.55)",
          marginBottom: 8,
        }}
      >
        {headline}
      </div>
      <div style={{ fontSize: 14, color: "#bba9d4", marginBottom: 24 }}>
        You finished <strong style={{ color: "#fff" }}>#{player.rank}</strong> of {result.length}
        {player.finishTime != null ? ` · ${player.finishTime.toFixed(1)}s` : " · DNF"}
      </div>

      {/* Team standings — only in team race modes. */}
      {teamResult && teamResult.length > 0 && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
            background: "rgba(0,0,0,0.5)",
            border: "1px solid rgba(255,255,255,0.15)",
            borderRadius: 12,
            padding: "12px 16px",
            minWidth: 320,
            maxWidth: 480,
            width: "100%",
            marginBottom: 24,
          }}
        >
          <div
            style={{
              fontSize: 11,
              letterSpacing: 4,
              color: "#cfa9ff",
              textTransform: "uppercase",
              textAlign: "center",
              marginBottom: 4,
            }}
          >
            🛡 Team Standings
          </div>
          {teamResult.map((t) => (
            <div
              key={t.teamIndex}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "8px 10px",
                background: t.containsPlayer
                  ? `${t.color}22`
                  : "rgba(0,0,0,0.35)",
                border: `1px solid ${t.color}${t.containsPlayer ? "aa" : "55"}`,
                borderRadius: 8,
              }}
            >
              <div
                style={{
                  fontSize: 18,
                  fontWeight: 900,
                  color: t.color,
                  width: 28,
                  textAlign: "center",
                }}
              >
                #{t.rank}
              </div>
              <div style={{ flex: 1 }}>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 800,
                    color: t.color,
                    letterSpacing: 1,
                  }}
                >
                  {t.label.toUpperCase()}{" "}
                  {t.containsPlayer && (
                    <span style={{ fontSize: 10, color: "#7ce0ff", letterSpacing: 2 }}>
                      ★ YOUR TEAM
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 11, color: "#bbb", marginTop: 2 }}>
                  {t.members.map((m) => (m.isPlayer ? "You" : m.name)).join(" · ")}
                </div>
              </div>
              <div style={{ textAlign: "right", fontSize: 11, color: "#aaa" }}>
                <div style={{ fontWeight: 800, color: "#fff" }}>
                  {Math.floor(t.totalDistance)}m
                </div>
                {t.totalFinishTime != null && (
                  <div>{t.totalFinishTime.toFixed(1)}s total</div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Podium pedestals */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          gap: 16,
          marginBottom: 28,
          minHeight: 240,
        }}
      >
        {pedestals.map((p, i) => {
          if (!p.entry) return <div key={i} style={{ width: 120 }} />;
          const isPlayer = p.entry.isPlayer;
          return (
            <div
              key={i}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                width: 130,
              }}
            >
              <div style={{ fontSize: 36, marginBottom: 4 }}>{p.award.emoji}</div>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 800,
                  color: isPlayer ? "#7ce0ff" : "#fff",
                  textAlign: "center",
                  marginBottom: 2,
                  maxWidth: 130,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {isPlayer ? "★ YOU" : p.entry.name}
              </div>
              <div style={{ fontSize: 10, color: p.award.color, letterSpacing: 2, marginBottom: 6 }}>
                {p.award.label}
              </div>
              <div
                style={{
                  width: "100%",
                  height: p.height,
                  background: `linear-gradient(180deg, ${p.award.color}, ${p.award.color}55)`,
                  border: `2px solid ${p.award.color}`,
                  borderRadius: "8px 8px 4px 4px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 38,
                  fontWeight: 900,
                  color: "#0a0a14",
                  boxShadow: `0 0 18px ${p.award.color}77`,
                }}
              >
                #{p.entry.rank}
              </div>
            </div>
          );
        })}
      </div>

      {/* Also-ran list (4th–6th). */}
      {rest.length > 0 && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 6,
            background: "rgba(0,0,0,0.45)",
            border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: 10,
            padding: "10px 14px",
            minWidth: 280,
            marginBottom: 24,
          }}
        >
          {rest.map((r) => (
            <div
              key={r.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
                fontSize: 13,
                color: r.isPlayer ? "#7ce0ff" : "#bbb",
                fontWeight: r.isPlayer ? 800 : 500,
              }}
            >
              <span>
                #{r.rank} {r.isPlayer ? "★ YOU" : r.name}
              </span>
              <span style={{ color: "#888", fontSize: 12 }}>
                {r.finishTime != null ? `${r.finishTime.toFixed(1)}s` : `${Math.floor(r.distance)}m`}
              </span>
            </div>
          ))}
        </div>
      )}

      <button
        onClick={() => dismissRaceComplete()}
        style={{
          background: "linear-gradient(135deg, #ffd700, #d4a96a)",
          color: "#1a0e08",
          border: "none",
          borderRadius: 10,
          padding: "12px 28px",
          fontSize: 14,
          fontWeight: 900,
          letterSpacing: 3,
          cursor: "pointer",
          textTransform: "uppercase",
          boxShadow: "0 0 22px rgba(255,215,0,0.5)",
          marginBottom: 8,
        }}
      >
        Continue
      </button>
      <div style={{ fontSize: 10, color: "#7e6f9a", letterSpacing: 1 }}>
        Press ENTER / ESC to continue
      </div>
      <style>{`
        @keyframes rrConfettiFall {
          0%   { transform: translateY(-30px) rotate(0deg); opacity: 0.95; }
          100% { transform: translateY(110vh) rotate(540deg); opacity: 0.4; }
        }
      `}</style>
    </div>
  );
}
