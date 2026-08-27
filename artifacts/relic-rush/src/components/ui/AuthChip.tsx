import { Show, useUser, useClerk } from "@clerk/react";
import { useLocation } from "wouter";

/**
 * Small floating top-right auth chip. Rendered above the game UI so the
 * player can sign in / out without leaving the title screen. The game itself
 * remains fully playable while signed out — sign-in is optional and exists
 * only to back future cloud-save / leaderboard work.
 */
export default function AuthChip() {
  const [, setLocation] = useLocation();
  const { user } = useUser();
  const { signOut } = useClerk();

  const baseChipStyle: React.CSSProperties = {
    position: "fixed",
    top: 14,
    right: 14,
    zIndex: 30,
    pointerEvents: "auto",
    display: "flex",
    alignItems: "center",
    gap: 8,
    background: "rgba(0,0,0,0.6)",
    border: "1.5px solid rgba(124,224,255,0.35)",
    borderRadius: 999,
    padding: "6px 12px",
    color: "#cfeaff",
    fontFamily: "'Segoe UI', sans-serif",
    fontSize: 13,
    fontWeight: 600,
    letterSpacing: 0.5,
    boxShadow: "0 4px 16px rgba(0,0,0,0.45)",
    backdropFilter: "blur(6px)",
  };

  return (
    <>
      <Show when="signed-out">
        <button
          type="button"
          onClick={() => setLocation("/sign-in")}
          style={{
            ...baseChipStyle,
            cursor: "pointer",
            color: "#7ce0ff",
          }}
          title="Sign in with Google or email"
        >
          🔐 Sign In
        </button>
      </Show>
      <Show when="signed-in">
        <div style={baseChipStyle}>
          {user?.imageUrl && (
            <img
              src={user.imageUrl}
              alt=""
              style={{
                width: 22,
                height: 22,
                borderRadius: "50%",
                border: "1px solid rgba(124,224,255,0.5)",
              }}
            />
          )}
          <span style={{ maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {user?.firstName || user?.username || user?.primaryEmailAddress?.emailAddress || "Adventurer"}
          </span>
          <button
            type="button"
            onClick={() => signOut({ redirectUrl: import.meta.env.BASE_URL })}
            style={{
              background: "transparent",
              border: "1px solid rgba(255,255,255,0.18)",
              borderRadius: 999,
              padding: "2px 10px",
              color: "#ffb37c",
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: 1,
              cursor: "pointer",
            }}
          >
            SIGN OUT
          </button>
        </div>
      </Show>
    </>
  );
}
