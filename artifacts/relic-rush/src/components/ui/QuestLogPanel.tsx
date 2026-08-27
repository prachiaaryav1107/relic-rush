import { useGameStore } from "@/stores/gameStore";
import { QUESTS, questValue, isQuestComplete, type QuestDef } from "@/game/quests";

/**
 * QuestLogPanel — sandbox-style journal of all explore-mode quests.
 * Opens via the HUD compass button (explore mode only) or from the title
 * screen. Pauses the game while open so the player can read.
 *
 * Layout: full-screen translucent backdrop + a single scrollable card with
 * three sections (Active / Complete) sorted by tier, plus a totals strip.
 */
const TIER_BORDER: Record<QuestDef["tier"], string> = {
  bronze: "rgba(196,124,72,0.65)",
  silver: "rgba(190,200,215,0.7)",
  gold:   "rgba(255,210,80,0.85)",
};
const TIER_GLOW: Record<QuestDef["tier"], string> = {
  bronze: "0 0 14px rgba(196,124,72,0.35)",
  silver: "0 0 16px rgba(190,200,215,0.4)",
  gold:   "0 0 22px rgba(255,210,80,0.55)",
};

export default function QuestLogPanel() {
  const open = useGameStore((s) => s.questLogOpen);
  const isExplore = useGameStore((s) => s.selectedRunMode === "explore");
  const close = useGameStore((s) => s.closeQuestLog);
  const progress = useGameStore((s) => s.questProgress);
  const run = useGameStore((s) => s.questRunCounters);
  // Defense-in-depth: panel is mounted globally in GamePage but is an
  // Explore-only feature. Render nothing in other modes even if state lies.
  if (!open || !isExplore) return null;

  const active: QuestDef[] = [];
  const complete: QuestDef[] = [];
  for (const q of QUESTS) {
    if (progress.completedQuestIds.includes(q.id)) complete.push(q);
    else active.push(q);
  }
  const totalCoins = complete.reduce((a, q) => a + q.rewardCoins, 0);
  const totalGems = complete.reduce((a, q) => a + q.rewardGems, 0);

  return (
    <div
      role="dialog"
      aria-label="Quest journal"
      onClick={close}
      style={{
        position: "absolute",
        inset: 0,
        background: "rgba(8,10,18,0.78)",
        backdropFilter: "blur(6px)",
        zIndex: 60,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        fontFamily: "'Segoe UI', sans-serif",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(680px, 100%)",
          maxHeight: "88vh",
          background: "linear-gradient(160deg, rgba(28,22,18,0.95), rgba(18,14,12,0.97))",
          border: "1.5px solid rgba(255,210,120,0.45)",
          borderRadius: 16,
          boxShadow: "0 14px 60px rgba(0,0,0,0.6), 0 0 30px rgba(255,180,80,0.25)",
          color: "#f3ead8",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "16px 22px",
            borderBottom: "1px solid rgba(255,210,120,0.25)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: 1.2, color: "#ffd980" }}>
              📜 Explorer's Journal
            </div>
            <div style={{ fontSize: 12, opacity: 0.75, marginTop: 2 }}>
              {complete.length} / {QUESTS.length} complete · {totalCoins} 🪙 · {totalGems} 💎 earned
            </div>
          </div>
          <button
            onClick={close}
            style={{
              background: "rgba(255,210,120,0.15)",
              border: "1px solid rgba(255,210,120,0.5)",
              color: "#ffd980",
              padding: "8px 16px",
              borderRadius: 8,
              fontWeight: 700,
              cursor: "pointer",
              fontSize: 14,
            }}
          >
            Close
          </button>
        </div>

        {/* Body */}
        <div style={{ overflow: "auto", padding: "14px 22px 22px", display: "flex", flexDirection: "column", gap: 14 }}>
          {active.length > 0 && (
            <Section title={`Active (${active.length})`} dim={false}>
              {active.map((q) => (
                <QuestRow key={q.id} q={q} value={questValue(q, progress, run)} done={false} />
              ))}
            </Section>
          )}
          {complete.length > 0 && (
            <Section title={`Completed (${complete.length})`} dim>
              {complete.map((q) => (
                <QuestRow key={q.id} q={q} value={q.target} done />
              ))}
            </Section>
          )}
        </div>
      </div>
    </div>
  );

  function Section({
    title,
    dim,
    children,
  }: {
    title: string;
    dim: boolean;
    children: React.ReactNode;
  }) {
    return (
      <div>
        <div
          style={{
            fontSize: 11,
            letterSpacing: 2,
            textTransform: "uppercase",
            color: dim ? "#9c8a70" : "#ffd980",
            marginBottom: 8,
            fontWeight: 700,
          }}
        >
          {title}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>{children}</div>
      </div>
    );
  }

  function QuestRow({
    q,
    value,
    done,
  }: {
    q: QuestDef;
    value: number;
    done: boolean;
  }) {
    const pct = Math.min(1, value / q.target);
    const justDone = done || isQuestComplete(q, progress, run);
    return (
      <div
        style={{
          padding: "10px 12px",
          background: justDone
            ? "linear-gradient(90deg, rgba(60,90,40,0.55), rgba(40,70,30,0.35))"
            : "rgba(40,30,22,0.55)",
          border: `1px solid ${TIER_BORDER[q.tier]}`,
          borderRadius: 10,
          boxShadow: justDone ? "none" : TIER_GLOW[q.tier],
          opacity: done ? 0.78 : 1,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <span style={{ fontSize: 22 }}>{q.emoji}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: justDone ? "#d4ffb0" : "#fff5d8" }}>
              {q.title} {justDone && "✓"}
            </div>
            <div style={{ fontSize: 12, opacity: 0.78, marginTop: 1 }}>{q.blurb}</div>
          </div>
          <div style={{ textAlign: "right", fontSize: 11, lineHeight: 1.3, color: "#ffd980" }}>
            {q.rewardCoins > 0 && <div>+{q.rewardCoins} 🪙</div>}
            {q.rewardGems > 0 && <div>+{q.rewardGems} 💎</div>}
          </div>
        </div>
        <div
          style={{
            position: "relative",
            height: 6,
            background: "rgba(0,0,0,0.45)",
            borderRadius: 3,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              width: `${pct * 100}%`,
              background: justDone
                ? "linear-gradient(90deg, #6cd34a, #b6ff7a)"
                : "linear-gradient(90deg, #c47c48, #ffd980)",
              transition: "width 0.3s ease",
            }}
          />
        </div>
        <div style={{ fontSize: 10, opacity: 0.7, marginTop: 3, textAlign: "right" }}>
          {Math.min(value, q.target).toLocaleString()} / {q.target.toLocaleString()}
        </div>
      </div>
    );
  }
}
