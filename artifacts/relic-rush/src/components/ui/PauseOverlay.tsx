import { useEffect, useState } from "react";
import { useGameStore } from "@/stores/gameStore";
import {
  UserSettingsPanel,
  ProximitySettingsPanel,
} from "@/components/ui/TitleScreen";

export default function PauseOverlay() {
  const resume = useGameStore((s) => s.resume);
  const startGame = useGameStore((s) => s.startGame);
  const quitToTitle = useGameStore((s) => s.quitToTitle);
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        if (showSettings) setShowSettings(false);
        else resume();
      }
      if (e.code === "Escape" && showSettings) {
        e.preventDefault();
        setShowSettings(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [resume, showSettings]);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(0,0,0,0.65)",
        backdropFilter: "blur(2px)",
        zIndex: 20,
        fontFamily: "'Segoe UI', sans-serif",
        overflowY: "auto",
        padding: "24px 12px",
      }}
    >
      <div
        style={{
          textAlign: "center",
          padding: "32px 48px",
          background: "rgba(0,0,0,0.85)",
          borderRadius: 18,
          border: "2px solid rgba(212,169,106,0.5)",
          boxShadow: "0 0 40px rgba(212,169,106,0.25)",
          minWidth: 280,
          maxWidth: showSettings ? 760 : 360,
          width: "100%",
          maxHeight: "calc(100vh - 48px)",
          overflowY: "auto",
        }}
      >
        <div
          style={{
            fontSize: 12,
            letterSpacing: 6,
            color: "#c4955a",
            textTransform: "uppercase",
            marginBottom: 8,
          }}
        >
          {showSettings ? "Pause · Settings" : "Game Paused"}
        </div>
        <h2
          style={{
            fontSize: 36,
            fontWeight: 900,
            color: "#ffd700",
            margin: "0 0 24px",
            letterSpacing: 3,
            textShadow: "0 0 16px rgba(255,215,0,0.4)",
          }}
        >
          {showSettings ? "⚙ SETTINGS" : "⏸ PAUSED"}
        </h2>

        {!showSettings && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <button
              onClick={resume}
              style={btnStyle("linear-gradient(135deg, #c4955a, #8a6240)", "#fff")}
            >
              Resume
            </button>
            <button
              onClick={() => setShowSettings(true)}
              style={btnStyle("rgba(124,224,255,0.15)", "#7ce0ff")}
            >
              ⚙ Settings
            </button>
            <button
              onClick={startGame}
              style={btnStyle("rgba(212,169,106,0.15)", "#d4a96a")}
            >
              Restart
            </button>
            <button
              onClick={quitToTitle}
              style={btnStyle("rgba(180,60,60,0.18)", "#d49090")}
            >
              Quit to Title
            </button>
          </div>
        )}

        {showSettings && (
          <div style={{ textAlign: "left" }}>
            {/* Reuse the same settings panels rendered on the title
                screen so changes during a paused run apply identically
                to the lobby — single source of truth, no drift. The
                panels write through to localStorage on every change. */}
            <UserSettingsPanel />
            <ProximitySettingsPanel />
            <button
              onClick={() => setShowSettings(false)}
              style={{
                ...btnStyle("linear-gradient(135deg, #c4955a, #8a6240)", "#fff"),
                marginTop: 18,
                width: "100%",
              }}
            >
              ← Back to Pause
            </button>
          </div>
        )}

        <div
          style={{
            fontSize: 11,
            color: "#888",
            marginTop: 18,
            letterSpacing: 1,
          }}
        >
          {showSettings
            ? "Press ESC to close settings"
            : "Press ESC or SPACE to resume"}
        </div>
      </div>
    </div>
  );
}

function btnStyle(bg: string, color: string): React.CSSProperties {
  return {
    background: bg,
    color,
    border: "1px solid rgba(255,215,0,0.25)",
    borderRadius: 10,
    padding: "12px 28px",
    fontSize: 15,
    fontWeight: 700,
    cursor: "pointer",
    letterSpacing: 2,
    textTransform: "uppercase",
    transition: "transform 0.1s",
  };
}
