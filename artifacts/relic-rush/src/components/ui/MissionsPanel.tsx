import { useGameStore } from "@/stores/gameStore";
import {
  getMissionTemplate,
  isMissionComplete,
  type MissionState,
  type MissionReward,
} from "@/game/missions";
import { MINE_TYPES, BOOSTS } from "@/game/mines";

const ORE_ICON: Record<string, string> = {
  silver: "🥈",
  gold: "🥇",
  diamond: "💠",
};

/**
 * Daily missions panel.
 *
 * Three small progress bars sitting at the top of the title screen create
 * the goal-gradient pull: there's almost always one mission within reach,
 * which makes "one more run" feel productive instead of grindy.
 */

function rewardLabel(r: MissionReward): { icon: string; text: string; color: string } {
  switch (r.kind) {
    case "coins":
      return { icon: "🪙", text: `+${r.amount} coins`, color: "#ffd166" };
    case "gems":
      return { icon: "💎", text: `+${r.amount} gems`, color: "#7ce0ff" };
    case "ore": {
      const cfg = r.oreType ? MINE_TYPES[r.oreType] : null;
      return {
        icon: r.oreType ? ORE_ICON[r.oreType] ?? "🥇" : "🥇",
        text: `+${r.amount} ${r.oreType ?? "ore"}`,
        color: cfg?.oreColor ?? "#ffd24a",
      };
    }
    case "boost": {
      const b = r.boostId ? BOOSTS.find((x) => x.id === r.boostId) : null;
      return {
        icon: b?.icon ?? "⚡",
        text: `+${r.amount} ${b?.name ?? "boost"}`,
        color: "#ff9900",
      };
    }
  }
}

export default function MissionsPanel() {
  const dailyMissions = useGameStore((s) => s.dailyMissions);
  const claim = useGameStore((s) => s.claimMissionReward);

  return (
    <div
      style={{
        width: "100%",
        maxWidth: 900,
        margin: "0 auto",
        background: "rgba(8,16,30,0.55)",
        border: "1px solid rgba(124,224,255,0.35)",
        borderRadius: 14,
        padding: "16px 18px",
      }}
    >
      <div style={{ display: "flex", alignItems: "baseline", marginBottom: 10 }}>
        <div
          style={{
            fontSize: 11,
            letterSpacing: 3,
            color: "#7ce0ff",
            textTransform: "uppercase",
            fontWeight: 700,
          }}
        >
          Daily Missions
        </div>
        <div
          style={{
            fontSize: 10,
            color: "#888",
            marginLeft: 12,
            letterSpacing: 1,
          }}
        >
          Resets at midnight · all rewards earn-only
        </div>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
          gap: 10,
        }}
      >
        {dailyMissions.missions.map((m) => (
          <MissionCard key={m.templateId} m={m} onClaim={() => claim(m.templateId)} />
        ))}
      </div>
    </div>
  );
}

function MissionCard({ m, onClaim }: { m: MissionState; onClaim: () => void }) {
  const t = getMissionTemplate(m.templateId);
  if (!t) return null;
  const done = isMissionComplete(m);
  const pct = Math.min(100, Math.floor((m.progress / t.target) * 100));
  const reward = rewardLabel(t.reward);

  return (
    <div
      style={{
        background: m.claimed
          ? "rgba(60,60,70,0.4)"
          : done
          ? "rgba(124,224,168,0.12)"
          : "rgba(20,30,45,0.65)",
        border: `1px solid ${
          m.claimed
            ? "rgba(120,120,130,0.4)"
            : done
            ? "rgba(124,224,168,0.55)"
            : "rgba(124,224,255,0.25)"
        }`,
        borderRadius: 10,
        padding: "10px 12px",
        opacity: m.claimed ? 0.6 : 1,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          marginBottom: 6,
        }}
      >
        <div style={{ fontSize: 18 }}>{t.icon}</div>
        <div style={{ flex: 1, fontSize: 12, color: "#eaf6ff", fontWeight: 700 }}>
          {t.label}
        </div>
        <div
          style={{
            fontSize: 11,
            color: done ? "#7ce0a8" : "#cfe6ff",
            fontWeight: 700,
            whiteSpace: "nowrap",
          }}
        >
          {Math.min(m.progress, t.target).toLocaleString()}/
          {t.target.toLocaleString()}
        </div>
      </div>
      <div
        style={{
          height: 6,
          background: "rgba(0,0,0,0.5)",
          borderRadius: 3,
          overflow: "hidden",
          marginBottom: 8,
        }}
      >
        <div
          style={{
            width: `${pct}%`,
            height: "100%",
            background: done
              ? "linear-gradient(90deg, #7ce0a8, #4ad29c)"
              : "linear-gradient(90deg, #7ce0ff, #2a8aaa)",
            transition: "width 0.3s",
          }}
        />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div
          style={{
            fontSize: 11,
            color: reward.color,
            fontWeight: 700,
            flex: 1,
          }}
        >
          <span style={{ marginRight: 4 }}>{reward.icon}</span>
          {reward.text}
        </div>
        <button
          disabled={!done || m.claimed}
          onClick={onClaim}
          style={{
            background: m.claimed
              ? "rgba(60,60,70,0.5)"
              : done
              ? "linear-gradient(135deg, #4ad29c, #2a8a6a)"
              : "rgba(40,50,70,0.5)",
            color: m.claimed ? "#888" : done ? "#fff" : "#88a",
            border: `1px solid ${
              m.claimed
                ? "rgba(120,120,130,0.4)"
                : done
                ? "rgba(124,224,168,0.7)"
                : "rgba(120,140,180,0.3)"
            }`,
            borderRadius: 8,
            padding: "5px 12px",
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: 1.5,
            textTransform: "uppercase",
            cursor: done && !m.claimed ? "pointer" : "not-allowed",
          }}
        >
          {m.claimed ? "Claimed" : done ? "Claim" : "In Progress"}
        </button>
      </div>
    </div>
  );
}
