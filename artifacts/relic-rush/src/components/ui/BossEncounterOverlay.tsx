import { useEffect } from "react";
import { useGameStore } from "@/stores/gameStore";
import {
  getMonsterDef,
  getWeaponDef,
  PLAYER_ENCOUNTER_HP,
  DODGE_WINDOW_SECONDS,
} from "@/game/bossEncounter";

/**
 * Full-screen overlay for super-boss encounters.
 *
 * Activates whenever `bossEncounter` is non-null. Renders the monster art,
 * both HP bars, and the Attack / Dodge buttons. The combat tick itself runs
 * in the gameStore (via `tickBossEncounter`) so timing logic stays in one
 * place; this component only drives input + visuals and pumps the tick from
 * a 60fps interval.
 *
 * Mounted unconditionally in GamePage; renders nothing when no encounter is
 * active (super-boss runs only).
 */
export default function BossEncounterOverlay() {
  const enc = useGameStore((s) => s.bossEncounter);
  const weaponId = useGameStore((s) => s.selectedWeaponId);
  const attackBoss = useGameStore((s) => s.attackBoss);
  const dodgeBossAttack = useGameStore((s) => s.dodgeBossAttack);
  const tickBossEncounter = useGameStore((s) => s.tickBossEncounter);

  // Drive the combat tick at ~60Hz while the overlay is mounted. We run a
  // separate interval (instead of the main tick loop) because the main loop
  // early-exits when `bossEncounter` is active — the overlay is the sole
  // authority on encounter timing.
  useEffect(() => {
    if (!enc) return;
    const interval = window.setInterval(() => tickBossEncounter(1 / 60), 1000 / 60);
    return () => window.clearInterval(interval);
  }, [enc, tickBossEncounter]);

  // Keyboard shortcuts: Space/J = attack, K/Shift = dodge. Mirrors the kind
  // of bindings veteran runner players expect for combat encounters.
  useEffect(() => {
    if (!enc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === " " || k === "j") {
        e.preventDefault();
        attackBoss();
      } else if (k === "k" || k === "shift") {
        e.preventDefault();
        dodgeBossAttack();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enc, attackBoss, dodgeBossAttack]);

  if (!enc) return null;

  const monster = getMonsterDef(enc.monster);
  const weapon = getWeaponDef(weaponId);
  const monsterHpPct = Math.max(0, enc.monsterHp / monster.maxHp);
  const playerHpPct = Math.max(0, enc.playerHp / PLAYER_ENCOUNTER_HP);
  const inDodgeWindow =
    enc.monsterAttackTimer <= DODGE_WINDOW_SECONDS && !enc.dodgedThisCycle && enc.monsterHp > 0;
  const attackReady = enc.weaponCooldown <= 0 && enc.monsterHp > 0;
  const victory = enc.monsterHp <= 0;
  // Telegraph fill: 1.0 at start of cycle → 0 at strike. Reverse so the bar
  // fills *toward* the danger threshold, which reads more naturally.
  const telegraphFill = 1 - enc.monsterAttackTimer / monster.attackCycleSeconds;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        background: `radial-gradient(ellipse at center, ${monster.color}22 0%, rgba(0,0,0,0.92) 70%)`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "max(24px, env(safe-area-inset-top)) 16px max(24px, env(safe-area-inset-bottom))",
        color: "#fff",
        fontFamily: "system-ui, sans-serif",
        userSelect: "none",
      }}
    >
      {/* TOP: monster identity + HP bar */}
      <div style={{ width: "100%", maxWidth: 720, textAlign: "center" }}>
        <div
          style={{
            fontSize: 14,
            letterSpacing: 4,
            color: "#ff80a0",
            fontWeight: 800,
            textTransform: "uppercase",
          }}
        >
          ⚔ Encounter #{enc.encounterIndex} · Super Boss
        </div>
        <div
          style={{
            fontSize: 28,
            fontWeight: 900,
            marginTop: 4,
            textShadow: `0 0 18px ${monster.color}88`,
          }}
        >
          {monster.name}
        </div>
        <div style={{ fontSize: 13, opacity: 0.75, marginTop: 2 }}>{monster.blurb}</div>
        <HpBar
          pct={monsterHpPct}
          color={monster.color}
          label={`${Math.max(0, enc.monsterHp)} / ${monster.maxHp} HP`}
        />
      </div>

      {/* MIDDLE: monster sprite + telegraph + hit flash */}
      <div
        style={{
          position: "relative",
          width: "min(70vw, 380px)",
          height: "min(70vw, 380px)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "50%",
            background: `radial-gradient(circle, ${monster.color}44 0%, transparent 65%)`,
            filter: enc.hitFlashTimer > 0 ? "brightness(2.4)" : "none",
            transition: "filter 80ms linear",
          }}
        />
        <div
          style={{
            fontSize: "min(40vw, 220px)",
            lineHeight: 1,
            transform: victory
              ? "scale(0.6) rotate(20deg)"
              : enc.hitFlashTimer > 0
              ? "scale(1.12)"
              : "scale(1)",
            opacity: victory ? 0.4 : 1,
            transition: "transform 120ms ease-out, opacity 250ms",
            filter: `drop-shadow(0 0 24px ${monster.color}cc)`,
          }}
        >
          {monster.emoji}
        </div>
        {/* Telegraph ring — fills as the monster winds up to strike. */}
        {!victory && (
          <div
            style={{
              position: "absolute",
              bottom: -8,
              left: "10%",
              right: "10%",
              height: 8,
              borderRadius: 4,
              background: "rgba(255,255,255,0.12)",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${Math.min(100, telegraphFill * 100)}%`,
                height: "100%",
                background: inDodgeWindow ? "#ff2244" : "#ffd86b",
                boxShadow: inDodgeWindow ? "0 0 14px #ff2244" : "none",
                transition: "background 120ms",
              }}
            />
          </div>
        )}
        {inDodgeWindow && (
          <div
            style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              fontSize: 36,
              fontWeight: 900,
              color: "#ff2244",
              textShadow: "0 0 18px #ff2244",
              pointerEvents: "none",
              animation: "rrDodgeFlash 0.25s ease-in-out infinite alternate",
            }}
          >
            DODGE!
          </div>
        )}
        {victory && (
          <div
            style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              fontSize: 44,
              fontWeight: 900,
              color: "#7ce0a8",
              textShadow: "0 0 18px #7ce0a8",
            }}
          >
            DEFEATED!
          </div>
        )}
      </div>

      {/* BOTTOM: player HP, weapon, action buttons */}
      <div style={{ width: "100%", maxWidth: 720 }}>
        <div style={{ textAlign: "center", marginBottom: 10 }}>
          <div style={{ fontSize: 13, opacity: 0.85 }}>
            {weapon.emoji} {weapon.name} · {weapon.damage} dmg / {weapon.cooldownSeconds.toFixed(2)}s
          </div>
          <HpBar
            pct={playerHpPct}
            color="#7ce0a8"
            label={`You · ${enc.playerHp} / ${PLAYER_ENCOUNTER_HP} HP`}
          />
        </div>
        <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
          <ActionButton
            label="ATTACK"
            sub={attackReady ? "Tap" : `${enc.weaponCooldown.toFixed(2)}s`}
            color="#ffb020"
            disabled={!attackReady}
            onClick={attackBoss}
          />
          <ActionButton
            label="DODGE"
            sub={inDodgeWindow ? "NOW!" : "Wait…"}
            color={inDodgeWindow ? "#ff2244" : "#5566aa"}
            disabled={victory}
            onClick={dodgeBossAttack}
            pulse={inDodgeWindow}
          />
        </div>
        <div style={{ textAlign: "center", marginTop: 10, fontSize: 12, opacity: 0.55 }}>
          Keys: SPACE/J = attack · K/SHIFT = dodge
        </div>
      </div>

      <style>{`
        @keyframes rrDodgeFlash { 0%{opacity:1;} 100%{opacity:0.5;} }
        @keyframes rrPulse { 0%,100%{transform:scale(1);} 50%{transform:scale(1.06);} }
      `}</style>
    </div>
  );
}

function HpBar({ pct, color, label }: { pct: number; color: string; label: string }) {
  return (
    <div style={{ width: "100%", marginTop: 6 }}>
      <div
        style={{
          height: 14,
          background: "rgba(0,0,0,0.55)",
          border: "1px solid rgba(255,255,255,0.15)",
          borderRadius: 7,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${Math.max(0, Math.min(100, pct * 100))}%`,
            height: "100%",
            background: color,
            boxShadow: `0 0 12px ${color}`,
            transition: "width 180ms ease-out",
          }}
        />
      </div>
      <div style={{ fontSize: 12, opacity: 0.8, marginTop: 4, textAlign: "center" }}>
        {label}
      </div>
    </div>
  );
}

function ActionButton({
  label,
  sub,
  color,
  disabled,
  onClick,
  pulse,
}: {
  label: string;
  sub: string;
  color: string;
  disabled?: boolean;
  onClick: () => void;
  pulse?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        flex: 1,
        maxWidth: 220,
        padding: "16px 12px",
        background: disabled ? "rgba(40,40,55,0.7)" : color,
        color: disabled ? "rgba(255,255,255,0.4)" : "#0b0b14",
        border: "none",
        borderRadius: 14,
        fontSize: 22,
        fontWeight: 900,
        letterSpacing: 2,
        cursor: disabled ? "not-allowed" : "pointer",
        boxShadow: disabled ? "none" : `0 4px 18px ${color}77`,
        animation: pulse ? "rrPulse 0.5s ease-in-out infinite" : "none",
      }}
    >
      {label}
      <div style={{ fontSize: 11, fontWeight: 700, opacity: 0.7, marginTop: 2 }}>{sub}</div>
    </button>
  );
}
