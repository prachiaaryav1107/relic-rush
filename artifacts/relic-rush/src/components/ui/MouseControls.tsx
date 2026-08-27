import { SwipeActions } from "@/hooks/useSwipeControls";

interface MouseControlsProps {
  swipeRef: React.MutableRefObject<SwipeActions>;
}

type Action = "left" | "right" | "jump" | "slide";

export default function MouseControls({ swipeRef }: MouseControlsProps) {
  const trigger = (action: Action) => (e: React.MouseEvent) => {
    e.stopPropagation();
    swipeRef.current[action] = true;
  };

  const baseBtn: React.CSSProperties = {
    width: 60,
    height: 60,
    borderRadius: 14,
    background: "rgba(0,0,0,0.55)",
    border: "2px solid rgba(212,169,106,0.55)",
    color: "#ffd700",
    fontSize: 28,
    fontWeight: 800,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 4px 12px rgba(0,0,0,0.5), 0 0 18px rgba(255,215,0,0.18)",
    transition: "transform 0.08s, background 0.12s",
    pointerEvents: "auto",
    userSelect: "none",
    WebkitUserSelect: "none",
  };

  const onDown = (e: React.MouseEvent) => {
    (e.currentTarget as HTMLButtonElement).style.transform = "scale(0.92)";
    (e.currentTarget as HTMLButtonElement).style.background = "rgba(212,169,106,0.35)";
  };
  const onUp = (e: React.MouseEvent) => {
    (e.currentTarget as HTMLButtonElement).style.transform = "scale(1)";
    (e.currentTarget as HTMLButtonElement).style.background = "rgba(0,0,0,0.55)";
  };

  return (
    <div
      style={{
        position: "absolute",
        right: 24,
        bottom: 24,
        display: "grid",
        gridTemplateColumns: "60px 60px 60px",
        gridTemplateRows: "60px 60px",
        gap: 8,
        zIndex: 20,
        pointerEvents: "none",
      }}
      aria-label="Mouse controls"
    >
      {/* Top row: Jump centered */}
      <div />
      <button
        style={baseBtn}
        onMouseDown={(e) => {
          onDown(e);
          trigger("jump")(e);
        }}
        onMouseUp={onUp}
        onMouseLeave={onUp}
        title="Jump"
        aria-label="Jump"
      >
        ⬆
      </button>
      <div />

      {/* Bottom row: Left, Slide, Right */}
      <button
        style={baseBtn}
        onMouseDown={(e) => {
          onDown(e);
          trigger("left")(e);
        }}
        onMouseUp={onUp}
        onMouseLeave={onUp}
        title="Move left"
        aria-label="Move left"
      >
        ⬅
      </button>
      <button
        style={baseBtn}
        onMouseDown={(e) => {
          onDown(e);
          trigger("slide")(e);
        }}
        onMouseUp={onUp}
        onMouseLeave={onUp}
        title="Slide"
        aria-label="Slide"
      >
        ⬇
      </button>
      <button
        style={baseBtn}
        onMouseDown={(e) => {
          onDown(e);
          trigger("right")(e);
        }}
        onMouseUp={onUp}
        onMouseLeave={onUp}
        title="Move right"
        aria-label="Move right"
      >
        ➡
      </button>
    </div>
  );
}
