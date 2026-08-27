import { useEffect, useMemo, useRef, useState } from "react";
import { useGameStore } from "@/stores/gameStore";
import { SPIN_SEGMENTS } from "@/game/spin";

const SIZE = 320;
const RADIUS = SIZE / 2;
const SPIN_DURATION_MS = 2800;

export default function SpinWheel({ onClose }: { onClose: () => void }) {
  const pendingSpin = useGameStore((s) => s.pendingSpin);
  const spinQueue = useGameStore((s) => s.spinQueue);
  const finishSpin = useGameStore((s) => s.finishSpin);
  const clearSpinQueue = useGameStore((s) => s.clearSpinQueue);

  const [rotation, setRotation] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [showReward, setShowReward] = useState(false);
  const lastSpinIdRef = useRef<number | null>(null);

  const segArc = 360 / SPIN_SEGMENTS.length;

  // Whenever a new pendingSpin lands, animate the wheel to the target segment.
  useEffect(() => {
    if (!pendingSpin) return;
    if (lastSpinIdRef.current === pendingSpin.id) return;
    lastSpinIdRef.current = pendingSpin.id;
    setShowReward(false);
    setAnimating(true);
    // Target: bring chosen segment's CENTER under the top pointer (12 o'clock).
    // Wedge rendering places segment i's center at angle (i*segArc - 90) in
    // screen space (0° = right, 90° = down). The pointer points at -90°.
    // For the center to land at -90° after rotation R: R ≡ -i*segArc (mod 360).
    const targetCenterDeg = pendingSpin.segmentIndex * segArc;
    const baseTurns = 5; // 5 full spins for drama
    const settle = ((360 - targetCenterDeg) % 360 + 360) % 360;
    // Always advance the visual rotation by at least baseTurns full rotations
    // beyond the current value so the wheel always spins forward.
    setRotation((prev) => {
      const currentMod = ((prev % 360) + 360) % 360;
      const delta = ((settle - currentMod) + 360) % 360;
      return prev + baseTurns * 360 + delta;
    });
    const t = window.setTimeout(() => {
      setAnimating(false);
      setShowReward(true);
    }, SPIN_DURATION_MS);
    return () => window.clearTimeout(t);
  }, [pendingSpin, segArc]);

  if (!pendingSpin) return null;

  const reward = pendingSpin.reward;
  const remainingInQueue = spinQueue.length;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.85)",
        zIndex: 50,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !animating && !showReward) onClose();
      }}
    >
      <div
        style={{
          background: "linear-gradient(180deg, rgba(40,28,18,0.98), rgba(20,14,8,0.98))",
          border: "2px solid rgba(255,215,0,0.45)",
          borderRadius: 18,
          padding: "26px 28px 22px",
          width: "min(420px, 100%)",
          boxShadow: "0 20px 60px rgba(0,0,0,0.7), 0 0 80px rgba(255,215,0,0.15)",
          textAlign: "center",
          color: "#eee",
          position: "relative",
        }}
      >
        <div
          style={{
            fontSize: 11,
            letterSpacing: 5,
            color: "#c4955a",
            textTransform: "uppercase",
            marginBottom: 4,
          }}
        >
          {pendingSpin.source === "free" ? "Daily Free Spin" : pendingSpin.source === "bulk" ? `Bulk Spin · ${SPIN_SEGMENTS.length > 0 ? remainingInQueue + 1 : 0} left` : "Gem Spin"}
        </div>
        <div
          style={{
            fontSize: 26,
            fontWeight: 900,
            color: "#ffd700",
            letterSpacing: 3,
            marginBottom: 18,
            textShadow: "0 0 20px rgba(255,215,0,0.4)",
          }}
        >
          WHEEL OF RELICS
        </div>

        {/* Wheel */}
        <div
          style={{
            position: "relative",
            width: SIZE,
            height: SIZE,
            margin: "0 auto 18px",
          }}
        >
          {/* Pointer */}
          <div
            style={{
              position: "absolute",
              top: -12,
              left: "50%",
              transform: "translateX(-50%)",
              width: 0,
              height: 0,
              borderLeft: "14px solid transparent",
              borderRight: "14px solid transparent",
              borderTop: "26px solid #ffd700",
              filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.6))",
              zIndex: 3,
            }}
          />
          {/* Outer rim */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(255,215,0,0.25), rgba(255,215,0,0) 70%)",
            }}
          />
          {/* Wheel itself */}
          <svg
            width={SIZE}
            height={SIZE}
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            style={{
              position: "absolute",
              inset: 0,
              transform: `rotate(${rotation}deg)`,
              transition: animating
                ? `transform ${SPIN_DURATION_MS}ms cubic-bezier(0.17, 0.67, 0.18, 1)`
                : "none",
              filter: "drop-shadow(0 8px 24px rgba(0,0,0,0.6))",
            }}
          >
            {SPIN_SEGMENTS.map((seg, i) => {
              const startA = i * segArc - 90 - segArc / 2;
              const endA = startA + segArc;
              const path = wedgePath(RADIUS, RADIUS, RADIUS - 6, startA, endA);
              // Label placement at mid-radius, mid-arc.
              const midA = ((startA + endA) / 2) * (Math.PI / 180);
              const lr = RADIUS * 0.62;
              const lx = RADIUS + Math.cos(midA) * lr;
              const ly = RADIUS + Math.sin(midA) * lr;
              const labelRotate = (startA + endA) / 2 + 90;
              return (
                <g key={seg.id}>
                  <path
                    d={path}
                    fill={seg.color}
                    fillOpacity={i % 2 === 0 ? 0.95 : 0.78}
                    stroke="rgba(0,0,0,0.45)"
                    strokeWidth={1}
                  />
                  <g transform={`translate(${lx} ${ly}) rotate(${labelRotate})`}>
                    <text
                      x={0}
                      y={-2}
                      textAnchor="middle"
                      fontSize={24}
                      style={{ pointerEvents: "none" }}
                    >
                      {seg.icon}
                    </text>
                    <text
                      x={0}
                      y={16}
                      textAnchor="middle"
                      fontSize={10}
                      fontWeight={800}
                      fill="#1a1208"
                      letterSpacing={0.5}
                      style={{ pointerEvents: "none" }}
                    >
                      {seg.label}
                    </text>
                  </g>
                </g>
              );
            })}
            <circle cx={RADIUS} cy={RADIUS} r={28} fill="#1a1208" stroke="#ffd700" strokeWidth={3} />
            <text
              x={RADIUS}
              y={RADIUS + 6}
              textAnchor="middle"
              fontSize={20}
              style={{ pointerEvents: "none" }}
            >
              🎰
            </text>
          </svg>
        </div>

        {/* Reward reveal */}
        {showReward ? (
          <div
            style={{
              padding: "14px 16px",
              borderRadius: 12,
              background: `linear-gradient(135deg, ${reward.color}33, ${reward.color}11)`,
              border: `1px solid ${reward.color}99`,
              marginBottom: 14,
              animation: "rrPop 0.35s ease-out",
            }}
          >
            <div style={{ fontSize: 38, marginBottom: 4 }}>{reward.icon}</div>
            <div
              style={{
                fontSize: 11,
                letterSpacing: 3,
                color: "#bbb",
                textTransform: "uppercase",
                marginBottom: 4,
              }}
            >
              {reward.rarity} Reward
            </div>
            <div style={{ fontSize: 18, fontWeight: 800, color: reward.color }}>
              {reward.label}
            </div>
          </div>
        ) : (
          <div style={{ minHeight: 110, display: "flex", alignItems: "center", justifyContent: "center", color: "#888", letterSpacing: 2, fontSize: 12 }}>
            {animating ? "SPINNING..." : "GET READY..."}
          </div>
        )}
        <style>{`@keyframes rrPop { 0% { transform: scale(0.7); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }`}</style>

        {/* Action buttons */}
        <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
          {showReward ? (
            <>
              <button
                onClick={finishSpin}
                style={primaryBtn(reward.color)}
              >
                {remainingInQueue > 0 ? `Next Spin (${remainingInQueue} left)` : "Claim Reward"}
              </button>
              {remainingInQueue > 0 && (
                <button
                  onClick={() => {
                    // Auto-claim all queued spins at once, then close.
                    finishSpin();
                    // Subsequent items pop into pendingSpin via finishSpin;
                    // drain them by calling clearSpinQueue+onClose isn't enough,
                    // so we simply let user keep clicking. This button skips.
                    while (useGameStore.getState().pendingSpin) {
                      useGameStore.getState().finishSpin();
                    }
                    clearSpinQueue();
                    onClose();
                  }}
                  style={secondaryBtn}
                >
                  Skip All
                </button>
              )}
            </>
          ) : null}
          {!animating && !showReward && (
            <button onClick={onClose} style={secondaryBtn}>
              Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function primaryBtn(color: string): React.CSSProperties {
  return {
    padding: "10px 22px",
    fontSize: 13,
    fontWeight: 800,
    letterSpacing: 2,
    textTransform: "uppercase",
    background: `linear-gradient(135deg, ${color}, #8a6240)`,
    color: "#1a1208",
    border: `1px solid ${color}`,
    borderRadius: 8,
    cursor: "pointer",
    boxShadow: `0 4px 14px ${color}55`,
  };
}

const secondaryBtn: React.CSSProperties = {
  padding: "10px 18px",
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: 2,
  textTransform: "uppercase",
  background: "rgba(255,255,255,0.06)",
  color: "#aaa",
  border: "1px solid rgba(255,255,255,0.15)",
  borderRadius: 8,
  cursor: "pointer",
};

/** SVG path for a pie wedge centered at (cx,cy), outer radius `r`, between angles in degrees. */
function wedgePath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const start = polar(cx, cy, r, startDeg);
  const end = polar(cx, cy, r, endDeg);
  const largeArc = endDeg - startDeg <= 180 ? 0 : 1;
  return [
    `M ${cx} ${cy}`,
    `L ${start.x} ${start.y}`,
    `A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y}`,
    "Z",
  ].join(" ");
}

function polar(cx: number, cy: number, r: number, deg: number): { x: number; y: number } {
  const rad = (deg * Math.PI) / 180;
  return { x: cx + Math.cos(rad) * r, y: cy + Math.sin(rad) * r };
}

// Suppress unused-import warning when memo not needed.
void useMemo;
