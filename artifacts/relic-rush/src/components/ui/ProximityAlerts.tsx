import { useMemo } from "react";
import { useGameStore } from "@/stores/gameStore";
import { getUpcomingItems } from "@/game/upcoming";
import { PROXIMITY_CATEGORY_DEFS } from "@/game/proximity";

/** How far ahead (meters) we look for upcoming items. */
const LOOKAHEAD_M = 80;
/** Coarse rounding bucket for distance — limits re-render churn. */
const BUCKET_M = 4;

/**
 * Bottom-left HUD panel that lists upcoming relics / obstacles / aerial
 * entities the player is about to encounter. Renders only while a run is
 * active and the player has opted in via the title-screen Proximity Alerts
 * settings.
 */
export default function ProximityAlerts() {
  const phase = useGameStore((s) => s.phase);
  const distance = useGameStore((s) => s.distance);
  const settings = useGameStore((s) => s.proximitySettings);

  // Bucket distance so we only recompute every ~4m of progress.
  const bucket = Math.floor(distance / BUCKET_M) * BUCKET_M;
  const items = useMemo(
    () => getUpcomingItems(bucket, LOOKAHEAD_M, settings),
    [bucket, settings],
  );

  if (phase !== "running") return null;
  if (!settings.enabled) return null;
  if (items.length === 0) return null;

  return (
    <div
      style={{
        position: "fixed",
        left: 12,
        bottom: 12,
        zIndex: 20,
        background: "rgba(8,12,18,0.78)",
        border: "1px solid rgba(124, 224, 255, 0.35)",
        borderRadius: 10,
        padding: "8px 10px",
        minWidth: 180,
        maxWidth: 240,
        color: "#cfeff7",
        fontFamily: "system-ui, sans-serif",
        boxShadow: "0 0 18px rgba(124, 224, 255, 0.18)",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          fontSize: 9,
          letterSpacing: 3,
          textTransform: "uppercase",
          color: "#7ce0ff",
          marginBottom: 6,
          fontWeight: 800,
        }}
      >
        ⚠ Incoming
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {items.slice(0, 5).map((it) => {
          const def = PROXIMITY_CATEGORY_DEFS.find((d) => d.id === it.category);
          const color = def?.color ?? "#cfeff7";
          return (
            <div
              key={it.key}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 12,
              }}
            >
              <span style={{ fontSize: 14 }}>{it.emoji}</span>
              <span style={{ color, fontWeight: 700, flex: 1 }}>{it.label}</span>
              <span
                style={{
                  fontSize: 10,
                  color: "#9ec0c8",
                  letterSpacing: 1,
                }}
              >
                L{it.lane + 1} · {Math.round(it.ahead)}m
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
