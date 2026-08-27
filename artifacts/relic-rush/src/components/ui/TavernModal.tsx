import { useEffect } from "react";
import { useGameStore } from "@/stores/gameStore";
import { TAVERN_MENU } from "@/game/taverns";

/**
 * TavernModal — full-screen ordering modal that opens when the player
 * enters a tavern in explore mode. Pauses the run while open.
 *
 * Picking any item is free, applies its mapped buff, despawns the tavern,
 * and queues the next one ~250m down the path.
 */
export default function TavernModal() {
  const open = useGameStore((s) => s.tavernMenuOpen);
  const consume = useGameStore((s) => s.consumeTavernItem);
  const close = useGameStore((s) => s.closeTavernMenu);

  // Keyboard shortcuts: Esc closes, 1–8 selects items in order. Lets
  // keyboard players blast through the chill loop without aiming at
  // tiny touch targets.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      const idx = "12345678".indexOf(e.key);
      if (idx >= 0 && idx < TAVERN_MENU.length) {
        e.preventDefault();
        consume(TAVERN_MENU[idx]!.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close, consume]);

  if (!open) return null;

  const drinks = TAVERN_MENU.filter((m) => m.category === "drink");
  const foods = TAVERN_MENU.filter((m) => m.category === "food");

  return (
    <div
      onClick={close}
      style={{
        position: "absolute",
        inset: 0,
        background: "rgba(0,0,0,0.78)",
        backdropFilter: "blur(8px)",
        zIndex: 50,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        pointerEvents: "auto",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: 720,
          width: "100%",
          maxHeight: "92vh",
          overflow: "auto",
          background: "linear-gradient(180deg, #2a1a10 0%, #1a0e08 100%)",
          border: "2px solid #d4a96a",
          borderRadius: 16,
          padding: 24,
          color: "#fff5e0",
          fontFamily: "'Segoe UI', sans-serif",
          boxShadow: "0 0 60px rgba(255,176,96,0.4)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <div>
            <div style={{ fontSize: 12, letterSpacing: 4, textTransform: "uppercase", color: "#ffb060" }}>
              🍻 The Wanderer's Rest
            </div>
            <h2 style={{ margin: "4px 0 0", fontSize: 24 }}>Pick something on the house</h2>
          </div>
          <button
            onClick={close}
            style={{
              background: "transparent",
              border: "1px solid #d4a96a",
              color: "#d4a96a",
              borderRadius: 8,
              padding: "6px 12px",
              cursor: "pointer",
              fontWeight: 600,
            }}
          >
            Walk past <span style={{ opacity: 0.7, fontSize: 11, marginLeft: 4 }}>[Esc]</span>
          </button>
        </div>

        <Section title="Drinks" items={drinks} onPick={consume} />
        <Section title="Food" items={foods} onPick={consume} />
      </div>
    </div>
  );
}

function Section({
  title,
  items,
  onPick,
}: {
  title: string;
  items: typeof TAVERN_MENU;
  onPick: (id: typeof TAVERN_MENU[number]["id"]) => void;
}) {
  return (
    <div style={{ marginTop: 16 }}>
      <div style={{ fontSize: 13, letterSpacing: 2, textTransform: "uppercase", color: "#d4a96a", marginBottom: 8 }}>
        {title}
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
          gap: 10,
        }}
      >
        {items.map((m) => {
          const globalIndex = TAVERN_MENU.findIndex((x) => x.id === m.id);
          const hotkey = globalIndex >= 0 && globalIndex < 9 ? String(globalIndex + 1) : null;
          return (
          <button
            key={m.id}
            onClick={() => onPick(m.id)}
            style={{
              background: "rgba(0,0,0,0.4)",
              border: `1.5px solid ${m.color}`,
              borderRadius: 10,
              padding: 12,
              color: "#fff5e0",
              cursor: "pointer",
              textAlign: "left",
              transition: "transform 0.1s, box-shadow 0.1s",
              boxShadow: `0 0 0 ${m.color}33`,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "translateY(-2px)";
              e.currentTarget.style.boxShadow = `0 4px 18px ${m.color}55`;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow = `0 0 0 ${m.color}33`;
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div style={{ fontSize: 28 }}>{m.emoji}</div>
              {hotkey && (
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    border: `1px solid ${m.color}`,
                    color: m.color,
                    borderRadius: 4,
                    padding: "1px 6px",
                  }}
                >
                  {hotkey}
                </div>
              )}
            </div>
            <div style={{ fontWeight: 700, marginTop: 4 }}>{m.label}</div>
            <div style={{ fontSize: 12, opacity: 0.8, marginTop: 4 }}>{m.blurb}</div>
          </button>
          );
        })}
      </div>
    </div>
  );
}
