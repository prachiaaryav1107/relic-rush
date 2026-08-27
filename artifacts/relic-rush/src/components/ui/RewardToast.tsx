import { useEffect, useState } from "react";
import { useGameStore } from "@/stores/gameStore";

/**
 * Generic "+X reward earned" toast. Auto-dismisses after a few seconds.
 * Driven by `rewardToast` in the store; fired by daily-streak claims and
 * mission claims so the player gets visible confirmation when the modal
 * closes (otherwise a successful claim feels silent and broken).
 *
 * Rendered both on the title screen (where daily / mission claims happen)
 * and the in-game HUD so progress feedback is consistent everywhere.
 */
const SHOW_MS = 3400;

export default function RewardToast() {
  const toast = useGameStore((s) => s.rewardToast);
  const dismiss = useGameStore((s) => s.dismissRewardToast);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!toast) return;
    setVisible(true);
    const fadeTimer = window.setTimeout(() => setVisible(false), SHOW_MS - 350);
    const dismissTimer = window.setTimeout(() => dismiss(), SHOW_MS);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(dismissTimer);
    };
  }, [toast, dismiss]);

  if (!toast) return null;

  return (
    <div
      style={{
        position: "absolute",
        top: 24,
        left: "50%",
        transform: `translate(-50%, ${visible ? "0" : "-16px"})`,
        opacity: visible ? 1 : 0,
        transition: "opacity 0.32s ease, transform 0.32s ease",
        pointerEvents: "none",
        zIndex: 40,
        fontFamily: "'Segoe UI', sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          background:
            "linear-gradient(135deg, rgba(20,14,8,0.96), rgba(8,6,4,0.96))",
          border: `2px solid ${toast.color}`,
          borderRadius: 14,
          padding: "12px 22px",
          boxShadow: `0 0 32px ${toast.color}66, 0 8px 24px rgba(0,0,0,0.5)`,
          minWidth: 280,
        }}
      >
        <div style={{ fontSize: 30, lineHeight: 1 }}>{toast.icon}</div>
        <div style={{ flex: 1 }}>
          <div
            style={{
              fontSize: 9,
              letterSpacing: 4,
              color: toast.color,
              textTransform: "uppercase",
              marginBottom: 2,
            }}
          >
            {toast.eyebrow}
          </div>
          <div
            style={{
              fontSize: 16,
              fontWeight: 800,
              color: "#fff",
              letterSpacing: 0.5,
            }}
          >
            {toast.label}
          </div>
          {toast.sub && (
            <div
              style={{
                fontSize: 10,
                color: "#aab",
                marginTop: 2,
                letterSpacing: 1,
              }}
            >
              {toast.sub}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
