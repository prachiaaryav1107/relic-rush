import { useEffect, useState } from "react";
import { useGameStore } from "@/stores/gameStore";

/**
 * Developer login modal.
 *
 * Activated from the small "Developer" link in the title-screen footer.
 * Submitting the literal code "dev" enables developer mode (max coins/gems/
 * ores, every character/gear owned, every boost stockpiled). Persists across
 * reloads. While active, the modal shows a "Disable" button instead of the
 * code form.
 */
export default function DeveloperModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const developerMode = useGameStore((s) => s.developerMode);
  const tryDevCode = useGameStore((s) => s.tryDevCode);
  const disableDevMode = useGameStore((s) => s.disableDevMode);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Reset transient UI when reopened.
  useEffect(() => {
    if (open) {
      setCode("");
      setError(null);
      setSuccess(false);
    }
  }, [open]);

  // Close on Escape for keyboard users.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const submit = () => {
    setError(null);
    const ok = tryDevCode(code);
    if (ok) {
      setSuccess(true);
    } else {
      setError("Invalid developer code.");
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(4, 6, 12, 0.78)",
        backdropFilter: "blur(8px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 200,
        padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(420px, 100%)",
          background: "linear-gradient(180deg, #131826, #0b0f1a)",
          border: "1px solid rgba(124, 224, 255, 0.35)",
          borderRadius: 14,
          padding: 24,
          color: "#dde6f0",
          fontFamily: "'Segoe UI', sans-serif",
          boxShadow: "0 0 40px rgba(124, 224, 255, 0.15)",
        }}
      >
        <div
          style={{
            fontSize: 11,
            letterSpacing: 5,
            color: "#7ce0ff",
            textTransform: "uppercase",
            marginBottom: 6,
          }}
        >
          🛠 Developer Login
        </div>
        <div
          style={{
            fontSize: 22,
            fontWeight: 900,
            letterSpacing: 1,
            color: "#fff",
            marginBottom: 8,
          }}
        >
          Restricted access
        </div>
        <div style={{ fontSize: 12, color: "#9ec0c8", lineHeight: 1.5, marginBottom: 16 }}>
          Internal build tool. Enter the developer code to unlock every character,
          gear, and boost for testing — no real-world entitlement granted.
        </div>

        {developerMode ? (
          <>
            <div
              style={{
                background: "rgba(124,224,168,0.12)",
                border: "1px solid rgba(124,224,168,0.4)",
                borderRadius: 8,
                padding: "10px 12px",
                fontSize: 13,
                color: "#7ce0a8",
                marginBottom: 16,
                fontWeight: 700,
                letterSpacing: 1,
              }}
            >
              ✓ Developer mode is ACTIVE
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button
                onClick={() => {
                  disableDevMode();
                  onClose();
                }}
                style={btnStyle("#ff8a9c")}
              >
                Disable Dev Mode
              </button>
              <button onClick={onClose} style={btnStyle("#7ce0ff")}>
                Close
              </button>
            </div>
          </>
        ) : success ? (
          <>
            <div
              style={{
                background: "rgba(124,224,168,0.12)",
                border: "1px solid rgba(124,224,168,0.4)",
                borderRadius: 8,
                padding: "10px 12px",
                fontSize: 13,
                color: "#7ce0a8",
                marginBottom: 16,
                fontWeight: 700,
              }}
            >
              ✓ Unlocked. Coins, gems, ores, characters, gear, and boosts all
              maxed for testing.
            </div>
            <button onClick={onClose} style={btnStyle("#7ce0ff")}>
              Close
            </button>
          </>
        ) : (
          <>
            <input
              type="password"
              value={code}
              autoFocus
              placeholder="developer code"
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
              }}
              style={{
                width: "100%",
                padding: "10px 12px",
                background: "rgba(0,0,0,0.45)",
                border: "1px solid rgba(124,224,255,0.3)",
                borderRadius: 8,
                color: "#fff",
                fontSize: 14,
                letterSpacing: 2,
                marginBottom: 10,
                boxSizing: "border-box",
              }}
            />
            {error && (
              <div
                style={{
                  fontSize: 12,
                  color: "#ff8a9c",
                  marginBottom: 10,
                }}
              >
                {error}
              </div>
            )}
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={submit} style={btnStyle("#7ce0ff")}>
                Unlock
              </button>
              <button onClick={onClose} style={btnStyle("#9aa3b2")}>
                Cancel
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function btnStyle(color: string): React.CSSProperties {
  return {
    flex: 1,
    padding: "10px 14px",
    background: `${color}22`,
    border: `1px solid ${color}88`,
    borderRadius: 8,
    color,
    fontSize: 13,
    fontWeight: 800,
    letterSpacing: 2,
    textTransform: "uppercase",
    cursor: "pointer",
  };
}
