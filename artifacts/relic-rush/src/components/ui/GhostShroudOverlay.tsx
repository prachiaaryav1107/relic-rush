import { useGameStore } from "@/stores/gameStore";

/**
 * Vision shroud rendered when a cursed relic spawns a ghost.
 *
 * Visually: a black radial vignette that creeps in from the edges with
 * floating "smoke" specks, leaving a small clear circle around the player
 * (center-bottom of screen) so the run is hard but still survivable.
 * Includes a small countdown chip so the player knows how long they're
 * blinded.
 *
 * Mounted by GamePage when phase==="running" && ghostShroudTimer>0.
 */
export default function GhostShroudOverlay() {
  const t = useGameStore((s) => s.ghostShroudTimer);
  if (t <= 0) return null;
  // Intensity ramps in/out at the start/end so the effect feels organic.
  const intensity = Math.min(1, Math.min(t / 0.5, (5 - t) / 0.5 + 0.5));
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        zIndex: 7,
      }}
    >
      {/* Edge vignette — radial gradient with the clear circle near the
          player position (center-bottom). */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(circle at 50% 78%, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 18%, rgba(8,4,12,0.78) 55%, rgba(8,4,12,0.94) 78%)",
          opacity: intensity,
          transition: "opacity 0.2s linear",
        }}
      />
      {/* Faint purple/red haze layer for spectral mood. */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(circle at 50% 78%, rgba(120,40,180,0) 30%, rgba(160,30,40,0.18) 70%, rgba(160,30,40,0.32) 100%)",
          mixBlendMode: "screen",
          opacity: intensity,
        }}
      />
      {/* Animated smoke wisps around the periphery. */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "repeating-radial-gradient(circle at 20% 30%, rgba(180,160,200,0.04) 0px, rgba(180,160,200,0.04) 12px, transparent 12px, transparent 28px), repeating-radial-gradient(circle at 80% 65%, rgba(180,160,200,0.05) 0px, rgba(180,160,200,0.05) 18px, transparent 18px, transparent 36px)",
          animation: "rrShroudDrift 6s linear infinite",
          opacity: intensity,
        }}
      />
      {/* Countdown chip top-center — keeps the player oriented. */}
      <div
        style={{
          position: "absolute",
          top: 70,
          left: "50%",
          transform: "translateX(-50%)",
          background: "rgba(40,8,16,0.86)",
          color: "#ff9ec7",
          border: "1.5px solid rgba(255,158,199,0.7)",
          borderRadius: 16,
          padding: "6px 16px",
          fontSize: 13,
          fontWeight: 800,
          letterSpacing: 2,
          textTransform: "uppercase",
          boxShadow: "0 0 18px rgba(255,158,199,0.45)",
          fontFamily: "'Segoe UI', sans-serif",
        }}
      >
        👻 Haunted · {t.toFixed(1)}s
      </div>
      <style>{`
        @keyframes rrShroudDrift {
          from { background-position: 0px 0px, 0px 0px; }
          to   { background-position: 60px 30px, -45px 80px; }
        }
      `}</style>
    </div>
  );
}
