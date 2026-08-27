import { useEffect } from "react";
import { useGameStore } from "@/stores/gameStore";

/**
 * QuestToast — single-shot completion popup that appears when a quest hits
 * its target in Explore mode. Auto-dismisses after 3.4s; tappable to clear.
 */
export default function QuestToast() {
  const toast = useGameStore((s) => s.questToast);
  const isExplore = useGameStore((s) => s.selectedRunMode === "explore");
  const dismiss = useGameStore((s) => s.dismissQuestToast);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(dismiss, 3400);
    return () => window.clearTimeout(t);
  }, [toast, dismiss]);

  if (!toast || !isExplore) return null;
  return (
    <div
      onClick={dismiss}
      style={{
        position: "absolute",
        top: 90,
        left: "50%",
        transform: "translateX(-50%)",
        background: "linear-gradient(160deg, rgba(40,28,16,0.96), rgba(20,16,12,0.96))",
        border: "1.5px solid rgba(255,210,80,0.85)",
        borderRadius: 12,
        padding: "12px 22px",
        color: "#fff5d8",
        fontFamily: "'Segoe UI', sans-serif",
        boxShadow: "0 8px 30px rgba(0,0,0,0.5), 0 0 24px rgba(255,210,80,0.45)",
        zIndex: 50,
        display: "flex",
        alignItems: "center",
        gap: 12,
        animation: "questToastIn 0.4s ease-out",
        cursor: "pointer",
        pointerEvents: "auto",
        minWidth: 240,
      }}
    >
      <span style={{ fontSize: 32 }}>{toast.emoji}</span>
      <div>
        <div style={{ fontSize: 11, opacity: 0.75, letterSpacing: 2, textTransform: "uppercase", color: "#ffd980" }}>
          Quest complete
        </div>
        <div style={{ fontSize: 16, fontWeight: 700, marginTop: 2 }}>{toast.title}</div>
        <div style={{ fontSize: 12, marginTop: 3, color: "#d4ffb0" }}>
          {toast.rewardCoins > 0 && <>+{toast.rewardCoins} 🪙 </>}
          {toast.rewardGems > 0 && <>+{toast.rewardGems} 💎</>}
        </div>
      </div>
      <style>{`
        @keyframes questToastIn {
          from { opacity: 0; transform: translate(-50%, -10px); }
          to   { opacity: 1; transform: translate(-50%, 0); }
        }
      `}</style>
    </div>
  );
}
