import { useEffect } from "react";
import { useGameStore } from "@/stores/gameStore";
import {
  DAILY_REWARDS,
  DAILY_CYCLE_LENGTH,
  rewardForStreak,
  todayKey,
} from "@/game/dailyRewards";

/**
 * Daily-rewards calendar modal.
 *
 * Auto-opens on the player's first title-screen visit each calendar day. The
 * 7-day calendar exploits two behaviors at once:
 *  - Variable-schedule reinforcement (each tile reveals a different reward).
 *  - Loss aversion (the streak resets if you skip a day, so coming back is
 *    more compelling than starting fresh).
 *
 * The "Claim" button is the only required interaction; "Maybe later" closes
 * without losing the day so a player who isn't ready can come back.
 */

export default function DailyRewardsModal() {
  const open = useGameStore((s) => s.dailyModalOpen);
  const close = useGameStore((s) => s.closeDailyModal);
  const claim = useGameStore((s) => s.claimDailyReward);
  const streak = useGameStore((s) => s.dailyStreak);
  const today = todayKey();
  const alreadyClaimed = streak.lastClaimDay === today;

  // Today's slot in the cycle. If already claimed, that's `streak.count`;
  // otherwise the next claim would be `streak.count + 1` (or reset to 1).
  const todaySlot = (() => {
    if (alreadyClaimed) {
      const idx = ((streak.count - 1) % DAILY_CYCLE_LENGTH) + 1;
      return idx;
    }
    const consecutive = streak.lastClaimDay === today - 1 && streak.count > 0;
    const next = consecutive ? streak.count + 1 : 1;
    return ((next - 1) % DAILY_CYCLE_LENGTH) + 1;
  })();

  const todaysReward = rewardForStreak(
    alreadyClaimed ? streak.count : todaySlot,
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
      } else if (e.code === "Enter" && !alreadyClaimed) {
        // Prevent the title-screen Enter handler from also firing startGame.
        e.preventDefault();
        e.stopImmediatePropagation();
        claim();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close, claim, alreadyClaimed]);

  if (!open) return null;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "rgba(0,0,0,0.78)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 30,
        padding: 20,
      }}
      onClick={close}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 560,
          background: "linear-gradient(180deg, #1a0e08 0%, #0f0a06 100%)",
          border: "2px solid rgba(255,215,0,0.45)",
          borderRadius: 18,
          padding: "26px 28px 22px",
          color: "#eee",
          fontFamily: "'Segoe UI', sans-serif",
          boxShadow: "0 0 60px rgba(255,215,0,0.2)",
        }}
      >
        <div
          style={{
            fontSize: 11,
            letterSpacing: 4,
            color: "#c4955a",
            textTransform: "uppercase",
            textAlign: "center",
            marginBottom: 4,
          }}
        >
          Daily Reward
        </div>
        <h2
          style={{
            fontSize: 28,
            fontWeight: 900,
            color: "#ffd700",
            margin: "0 0 4px",
            textAlign: "center",
            textShadow: "0 0 22px rgba(255,215,0,0.55)",
          }}
        >
          Streak · Day {alreadyClaimed ? streak.count : todaySlot}
        </h2>
        <div
          style={{
            fontSize: 13,
            color: "#d4a96a",
            marginBottom: 18,
            textAlign: "center",
            letterSpacing: 1,
          }}
        >
          {alreadyClaimed
            ? "Already claimed today — come back tomorrow to keep your streak alive!"
            : "Claim today to keep your streak going. Skip a day and it resets."}
        </div>

        {/* 7-tile calendar */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${DAILY_CYCLE_LENGTH}, 1fr)`,
            gap: 8,
            marginBottom: 18,
          }}
        >
          {DAILY_REWARDS.map((r) => {
            const slot = r.day;
            const isToday = slot === todaySlot;
            const isClaimedSlot =
              alreadyClaimed
                ? slot <= todaySlot
                : slot < todaySlot;
            return (
              <div
                key={slot}
                style={{
                  position: "relative",
                  background: isToday
                    ? "linear-gradient(135deg, rgba(255,215,0,0.25), rgba(255,160,40,0.12))"
                    : isClaimedSlot
                    ? "rgba(124,224,168,0.12)"
                    : "rgba(40,30,20,0.55)",
                  border: `2px solid ${
                    isToday
                      ? "rgba(255,215,0,0.85)"
                      : isClaimedSlot
                      ? "rgba(124,224,168,0.55)"
                      : "rgba(120,90,60,0.4)"
                  }`,
                  borderRadius: 10,
                  padding: "10px 4px 8px",
                  textAlign: "center",
                  boxShadow: isToday ? "0 0 18px rgba(255,215,0,0.4)" : "none",
                }}
              >
                <div
                  style={{
                    fontSize: 9,
                    letterSpacing: 2,
                    color: isToday ? "#ffd700" : "#888",
                    textTransform: "uppercase",
                    marginBottom: 2,
                  }}
                >
                  Day {slot}
                </div>
                <div style={{ fontSize: 22, lineHeight: 1 }}>{r.icon}</div>
                <div
                  style={{
                    fontSize: 9,
                    color: isToday ? "#ffd166" : "#aaa",
                    marginTop: 4,
                    minHeight: 22,
                    lineHeight: 1.15,
                  }}
                >
                  {r.label.replace(/^[+]/, "")}
                </div>
                {isClaimedSlot && (
                  <div
                    style={{
                      position: "absolute",
                      top: 4,
                      right: 6,
                      fontSize: 10,
                      color: "#7ce0a8",
                      fontWeight: 800,
                    }}
                  >
                    ✓
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Today highlight */}
        <div
          style={{
            background: "rgba(255,215,0,0.08)",
            border: "1px solid rgba(255,215,0,0.4)",
            borderRadius: 12,
            padding: "12px 14px",
            display: "flex",
            alignItems: "center",
            gap: 14,
            marginBottom: 16,
          }}
        >
          <div style={{ fontSize: 32 }}>{todaysReward.icon}</div>
          <div style={{ flex: 1 }}>
            <div
              style={{
                fontSize: 10,
                letterSpacing: 3,
                color: "#c4955a",
                textTransform: "uppercase",
              }}
            >
              Today's reward
            </div>
            <div
              style={{
                fontSize: 18,
                fontWeight: 800,
                color: todaysReward.color,
              }}
            >
              {todaysReward.label}
            </div>
          </div>
          <div
            style={{
              fontSize: 11,
              color: "#7ce0a8",
              textTransform: "uppercase",
              letterSpacing: 2,
              textAlign: "right",
            }}
          >
            Streak<br />
            <span style={{ fontSize: 22, color: "#ffd700", fontWeight: 900 }}>
              {alreadyClaimed
                ? streak.count
                : (() => {
                    // Pre-claim: show what the streak WILL be after claiming
                    // today, so the player understands the carrot. The old UI
                    // showed `0` for new players which made the modal feel
                    // broken on first visit.
                    const consecutive =
                      streak.lastClaimDay === today - 1 && streak.count > 0;
                    return consecutive ? streak.count + 1 : 1;
                  })()}
            </span>
            {!alreadyClaimed && (
              <div style={{ fontSize: 8, color: "#aab", marginTop: 2 }}>
                after claim
              </div>
            )}
          </div>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <button
            onClick={() => {
              if (!alreadyClaimed) claim();
              else close();
            }}
            style={{
              flex: 1,
              background: alreadyClaimed
                ? "rgba(60,60,70,0.6)"
                : "linear-gradient(135deg, #d4a96a, #8a6240)",
              color: alreadyClaimed ? "#aaa" : "#fff",
              border: `2px solid ${alreadyClaimed ? "rgba(120,120,130,0.4)" : "rgba(255,215,0,0.55)"}`,
              borderRadius: 12,
              padding: "13px 24px",
              fontSize: 14,
              fontWeight: 800,
              letterSpacing: 2,
              textTransform: "uppercase",
              cursor: "pointer",
              boxShadow: alreadyClaimed
                ? "none"
                : "0 0 24px rgba(255,215,0,0.3)",
            }}
          >
            {alreadyClaimed ? "Close" : "🎁 Claim · Enter"}
          </button>
          {!alreadyClaimed && (
            <button
              onClick={close}
              style={{
                background: "transparent",
                color: "#aaa",
                border: "1px solid rgba(212,169,106,0.3)",
                borderRadius: 12,
                padding: "13px 18px",
                fontSize: 12,
                fontWeight: 600,
                letterSpacing: 2,
                textTransform: "uppercase",
                cursor: "pointer",
              }}
            >
              Maybe later
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
