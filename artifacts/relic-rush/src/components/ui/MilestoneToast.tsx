import { useEffect, useState } from "react";
import { useGameStore } from "@/stores/gameStore";

const SHOW_MS = 3200;

export default function MilestoneToast() {
  const milestone = useGameStore((s) => s.milestone);
  const dismissMilestone = useGameStore((s) => s.dismissMilestone);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!milestone) return;
    setVisible(true);
    const fadeTimer = window.setTimeout(() => setVisible(false), SHOW_MS - 350);
    const dismissTimer = window.setTimeout(() => dismissMilestone(), SHOW_MS);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(dismissTimer);
    };
  }, [milestone, dismissMilestone]);

  if (!milestone) return null;

  return (
    <div
      style={{
        position: "absolute",
        top: "28%",
        left: "50%",
        transform: `translate(-50%, ${visible ? "0" : "-20px"})`,
        opacity: visible ? 1 : 0,
        transition: "opacity 0.32s ease, transform 0.32s ease",
        pointerEvents: "none",
        zIndex: 20,
        fontFamily: "'Segoe UI', sans-serif",
      }}
    >
      <div
        style={{
          background:
            "linear-gradient(180deg, rgba(40,28,8,0.96) 0%, rgba(20,12,4,0.96) 100%)",
          border: "2px solid #ffd700",
          borderRadius: 16,
          padding: "20px 36px",
          textAlign: "center",
          boxShadow:
            "0 0 60px rgba(255,215,0,0.45), 0 8px 24px rgba(0,0,0,0.6)",
          minWidth: 280,
        }}
      >
        <div
          style={{
            fontSize: 11,
            letterSpacing: 5,
            color: "#d4a96a",
            textTransform: "uppercase",
            marginBottom: 4,
          }}
        >
          ⚑ Checkpoint Reached
        </div>
        <div
          style={{
            fontSize: 28,
            fontWeight: 900,
            color: "#ffd700",
            letterSpacing: 2,
            textShadow: "0 0 18px rgba(255,215,0,0.7)",
            marginBottom: 6,
          }}
        >
          TIER {milestone.tier} CLEARED
        </div>
        <div style={{ fontSize: 12, color: "#aaa", marginBottom: 14 }}>
          {milestone.distance.toLocaleString()}m · difficulty up
        </div>
        <div style={{ display: "flex", gap: 14, justifyContent: "center" }}>
          <RewardChip icon="🪙" amount={milestone.coins} color="#ffd166" />
          {milestone.gems > 0 && (
            <RewardChip icon="💎" amount={milestone.gems} color="#7ce0ff" />
          )}
        </div>
      </div>
    </div>
  );
}

function RewardChip({
  icon,
  amount,
  color,
}: {
  icon: string;
  amount: number;
  color: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        background: "rgba(0,0,0,0.5)",
        border: `1px solid ${color}`,
        borderRadius: 24,
        padding: "8px 18px",
        color,
        fontSize: 18,
        fontWeight: 800,
        letterSpacing: 1,
        boxShadow: `0 0 16px ${color}55`,
      }}
    >
      <span style={{ fontSize: 20 }}>{icon}</span>
      <span>+{amount}</span>
    </div>
  );
}
