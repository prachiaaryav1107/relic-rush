import { useEffect, useState } from "react";
import { useGameStore } from "@/stores/gameStore";

/**
 * EmoteChat — quick-chat panel for race / multiplayer modes.
 *
 * Two side-by-side rows of one-tap buttons:
 *   - emoji reactions (👍 😂 🔥 😱 🐂 🏆 💀 👋)
 *   - canned phrases ("GG!", "Eat dust!", "Nice run", "Watch out!", "On your tail!", "Sorry!")
 *
 * Sending an emote pushes a chat-bubble into the shared store. Bots
 * occasionally fire their own random emotes for liveliness. The bubble feed
 * renders in the top-right and auto-fades after a few seconds.
 *
 * Only mounts when runMode != solo (no point chatting with yourself).
 */

const EMOJIS = ["👍", "😂", "🔥", "😱", "🐂", "🏆", "💀", "👋"] as const;
const PHRASES = [
  "GG!",
  "Eat dust!",
  "Nice run",
  "Watch out!",
  "On your tail!",
  "Sorry!",
] as const;

const COOLDOWN_MS = 1500; // anti-spam on the player's send button

export default function EmoteChat() {
  const runMode = useGameStore((s) => s.runMode);
  const phase = useGameStore((s) => s.phase);
  const sendEmote = useGameStore((s) => s.sendEmote);
  const bots = useGameStore((s) => s.bots);
  const messages = useGameStore((s) => s.emoteMessages);

  const [lastSentAt, setLastSentAt] = useState(0);
  const [open, setOpen] = useState(false);

  // Bot auto-chatter: each bot has a small chance per second to drop an emote.
  // Quick & cheap — we don't bother with elaborate triggers, the goal is just
  // a lively race feed, not bot AI.
  useEffect(() => {
    if (runMode === "solo" || phase !== "running" || bots.length === 0) return;
    const t = setInterval(() => {
      // ~30% chance per second that *some* bot says something.
      if (Math.random() < 0.7) return;
      const bot = bots[Math.floor(Math.random() * bots.length)];
      if (!bot) return;
      const useEmoji = Math.random() < 0.6;
      const text = useEmoji
        ? EMOJIS[Math.floor(Math.random() * EMOJIS.length)]
        : PHRASES[Math.floor(Math.random() * PHRASES.length)];
      sendEmote({ senderId: bot.id, senderName: bot.name, color: bot.color, text });
    }, 1000);
    return () => clearInterval(t);
  }, [runMode, phase, bots, sendEmote]);

  if (runMode === "solo") return null;
  if (phase !== "running") return null;

  const send = (text: string) => {
    const now = Date.now();
    if (now - lastSentAt < COOLDOWN_MS) return;
    setLastSentAt(now);
    sendEmote({ senderId: "you", senderName: "You", color: "#7ce0ff", text });
  };

  return (
    <>
      {/* Floating message feed — top-right, fades out as messages expire. */}
      <div
        style={{
          position: "absolute",
          top: 70,
          right: 16,
          display: "flex",
          flexDirection: "column",
          gap: 6,
          maxWidth: 240,
          pointerEvents: "none",
          zIndex: 6,
        }}
      >
        {messages.slice(-5).map((m) => (
          <div
            key={m.id}
            style={{
              background: "rgba(0,0,0,0.65)",
              border: `1.5px solid ${m.color}66`,
              borderRadius: 10,
              padding: "5px 10px",
              fontFamily: "'Segoe UI', sans-serif",
              fontSize: 13,
              color: "#fff",
              animation: "rrEmoteIn 0.25s ease-out",
            }}
          >
            <span style={{ color: m.color, fontWeight: 700, marginRight: 6 }}>
              {m.senderName}:
            </span>
            <span>{m.text}</span>
          </div>
        ))}
      </div>

      {/* Quick-chat dock — bottom-center, expands on tap. */}
      <div
        style={{
          position: "absolute",
          bottom: 90,
          left: "50%",
          transform: "translateX(-50%)",
          pointerEvents: "auto",
          zIndex: 7,
          fontFamily: "'Segoe UI', sans-serif",
        }}
      >
        {!open && (
          <button
            onClick={() => setOpen(true)}
            style={{
              background: "rgba(0,0,0,0.65)",
              border: "1.5px solid rgba(124,224,255,0.45)",
              borderRadius: 24,
              padding: "8px 16px",
              color: "#7ce0ff",
              fontSize: 18,
              cursor: "pointer",
            }}
            aria-label="Open quick chat"
          >
            💬
          </button>
        )}
        {open && (
          <div
            style={{
              background: "rgba(0,0,0,0.78)",
              border: "1.5px solid rgba(124,224,255,0.45)",
              borderRadius: 14,
              padding: 10,
              display: "flex",
              flexDirection: "column",
              gap: 8,
              minWidth: 320,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ color: "#9ec0c8", fontSize: 11, letterSpacing: 2, textTransform: "uppercase" }}>
                Quick chat
              </span>
              <button
                onClick={() => setOpen(false)}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#9ec0c8",
                  fontSize: 16,
                  cursor: "pointer",
                  padding: 0,
                }}
                aria-label="Close quick chat"
              >
                ✕
              </button>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {EMOJIS.map((e) => (
                <button
                  key={e}
                  onClick={() => send(e)}
                  style={{
                    background: "rgba(124,224,255,0.12)",
                    border: "1px solid rgba(124,224,255,0.35)",
                    borderRadius: 8,
                    width: 38,
                    height: 38,
                    fontSize: 20,
                    cursor: "pointer",
                  }}
                >
                  {e}
                </button>
              ))}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {PHRASES.map((p) => (
                <button
                  key={p}
                  onClick={() => send(p)}
                  style={{
                    background: "rgba(255,215,0,0.12)",
                    border: "1px solid rgba(255,215,0,0.35)",
                    borderRadius: 8,
                    padding: "6px 10px",
                    fontSize: 13,
                    color: "#ffd700",
                    cursor: "pointer",
                  }}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes rrEmoteIn {
          from { opacity: 0; transform: translateX(20px); }
          to   { opacity: 1; transform: translateX(0); }
        }
      `}</style>
    </>
  );
}
