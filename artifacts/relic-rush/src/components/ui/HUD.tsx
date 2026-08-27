import { useEffect } from "react";
import { useGameStore } from "@/stores/gameStore";
import RaceHUD from "@/components/ui/RaceHUD";
import EmoteChat from "@/components/ui/EmoteChat";
import { lazy, Suspense } from "react";
// TavernModal only opens in explore mode when the player chooses to
// enter a tavern — lazy-load it so the menu items + 3D-adjacent code
// don't sit in the initial HUD bundle.
const TavernModal = lazy(() => import("@/components/ui/TavernModal"));
import { TRACK_EVENTS } from "@/game/trackEvents";

/**
 * TrackEventBanner — small toast that pops at the top of the HUD when a
 * dramatic set-piece (rope bridge / uphill climb / volcano) is on screen.
 * Auto-fades; purely informational so newcomers know that the world
 * geometry is intentional, not a bug.
 */
function TrackEventBanner() {
  const kind = useGameStore((s) => s.trackEventKind);
  if (!kind) return null;
  const def = TRACK_EVENTS[kind];
  return (
    <div
      style={{
        position: "absolute",
        top: 64,
        left: "50%",
        transform: "translateX(-50%)",
        background: "rgba(0,0,0,0.6)",
        border: "1.5px solid rgba(255,176,96,0.55)",
        borderRadius: 10,
        padding: "5px 14px",
        color: "#fff5e0",
        fontFamily: "'Segoe UI', sans-serif",
        fontSize: 12,
        fontWeight: 700,
        letterSpacing: 2,
        textTransform: "uppercase",
        zIndex: 6,
        pointerEvents: "none",
        boxShadow: "0 0 18px rgba(255,176,96,0.3)",
        animation: "trackEventFade 0.4s ease-out",
      }}
    >
      {def.emoji} {def.label}
      <style>{`
        @keyframes trackEventFade {
          from { opacity: 0; transform: translate(-50%, -8px); }
          to { opacity: 1; transform: translate(-50%, 0); }
        }
      `}</style>
    </div>
  );
}

/**
 * TavernPrompt — bottom-center "Enter Tavern" button shown while the
 * player is within ~3.5m of the active tavern in explore mode. Click /
 * tap opens the menu modal.
 */
function TavernPrompt() {
  const lane = useGameStore((s) => s.tavernLane);
  const spawnDistance = useGameStore((s) => s.tavernSpawnDistance);
  const distance = useGameStore((s) => s.distance);
  const menuOpen = useGameStore((s) => s.tavernMenuOpen);
  const openTavernMenu = useGameStore((s) => s.openTavernMenu);
  const z = -25 + (distance - spawnDistance);
  const inRange = lane >= 0 && !menuOpen && z >= -6 && z <= 3;
  // Keyboard shortcut: E or Enter opens the tavern when in range. Mirrors
  // the on-screen tap target so keyboard players never need to touch the
  // mouse for chill-mode exploration.
  useEffect(() => {
    if (!inRange) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "KeyE" || e.code === "Enter") {
        e.preventDefault();
        openTavernMenu();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inRange, openTavernMenu]);
  if (!inRange) return null;
  return (
    <button
      onClick={openTavernMenu}
      style={{
        position: "absolute",
        bottom: 96,
        left: "50%",
        transform: "translateX(-50%)",
        background: "linear-gradient(180deg, #4a2a14 0%, #2a1608 100%)",
        border: "2px solid #d4a96a",
        borderRadius: 12,
        padding: "10px 22px",
        color: "#fff5e0",
        fontFamily: "'Segoe UI', sans-serif",
        fontWeight: 700,
        fontSize: 15,
        letterSpacing: 1,
        cursor: "pointer",
        boxShadow: "0 4px 24px rgba(255,176,96,0.5)",
        zIndex: 7,
        pointerEvents: "auto",
        animation: "tavernPulse 1.4s ease-in-out infinite",
      }}
    >
      🍻 Enter The Wanderer's Rest <span style={{ opacity: 0.7, fontSize: 11, marginLeft: 6 }}>[E]</span>
      <style>{`
        @keyframes tavernPulse {
          0%, 100% { box-shadow: 0 4px 24px rgba(255,176,96,0.4); }
          50% { box-shadow: 0 4px 36px rgba(255,176,96,0.8); }
        }
      `}</style>
    </button>
  );
}

/**
 * DarkStretchOverlay — full-screen radial-vignette darkening that sells the
 * "dark stretch" lighting effect. The 3D scene mounts a forward-facing
 * torch spot light separately; this overlay is what makes the rest of the
 * frame read as actually dark instead of just "lower lit". Pointer-events
 * disabled so it never intercepts taps.
 */
function DarkStretchOverlay() {
  const active = useGameStore((s) => s.darkStretchActive);
  const startedAt = useGameStore((s) => s.darkStretchStartedAt);
  const distance = useGameStore((s) => s.distance);
  if (!active) return null;
  const traveled = Math.max(0, Math.min(250, distance - startedAt));
  return (
    <>
      <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background:
            "radial-gradient(ellipse 36% 50% at 50% 60%, rgba(0,0,0,0) 0%, rgba(0,0,0,0.55) 55%, rgba(0,0,0,0.92) 100%)",
          transition: "opacity 400ms ease",
          zIndex: 5,
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 16,
          left: "50%",
          transform: "translateX(-50%)",
          padding: "6px 14px",
          background: "rgba(20, 10, 0, 0.8)",
          border: "1px solid #ffaa55",
          borderRadius: 14,
          color: "#ffcc88",
          fontSize: 12,
          fontWeight: 600,
          letterSpacing: 1.2,
          textTransform: "uppercase",
          zIndex: 6,
          pointerEvents: "none",
          display: "flex",
          gap: 8,
          alignItems: "center",
        }}
      >
        🔦 Dark Stretch · {Math.round(traveled)}/250m
      </div>
    </>
  );
}

/**
 * DynamiteBlastFlash — short orange radial pulse over the whole HUD when
 * the player gets caught by a dynamite explosion. Decays automatically as
 * the store's `dynamiteFlashTimer` ticks down. Pointer-events disabled so
 * it never intercepts taps mid-recovery.
 */
function DynamiteBlastFlash() {
  const t = useGameStore((s) => s.dynamiteFlashTimer);
  if (t <= 0) return null;
  // Map remaining seconds (0..0.45) → opacity that starts strong and decays.
  const intensity = Math.min(1, t / 0.45);
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        background:
          "radial-gradient(circle at 50% 60%, rgba(255,180,40,0.55) 0%, rgba(255,90,20,0.35) 30%, rgba(0,0,0,0) 70%)",
        opacity: intensity,
        zIndex: 8,
        transition: "opacity 80ms linear",
        mixBlendMode: "screen",
      }}
    />
  );
}

/**
 * BreatherBanner — soft warm-tint banner that pops in for the 200m breather
 * stretch. Shows progress so the player knows when the calm window ends.
 * Pure UI, reads breather state directly from the store.
 */
function BreatherBanner() {
  const active = useGameStore((s) => s.breatherActive);
  const startedAt = useGameStore((s) => s.breatherStartedAt);
  const distance = useGameStore((s) => s.distance);
  if (!active) return null;
  const traveled = Math.max(0, Math.min(200, distance - startedAt));
  return (
    <div
      style={{
        position: "absolute",
        top: 16,
        left: "50%",
        transform: "translateX(-50%)",
        background: "linear-gradient(90deg, rgba(255,176,112,0.25), rgba(255,208,137,0.35), rgba(255,176,112,0.25))",
        border: "1.5px solid rgba(255,208,137,0.55)",
        borderRadius: 12,
        padding: "6px 16px",
        color: "#fff5e0",
        fontFamily: "'Segoe UI', sans-serif",
        fontSize: 13,
        fontWeight: 600,
        letterSpacing: 1,
        boxShadow: "0 0 24px rgba(255,176,112,0.35)",
        zIndex: 6,
        pointerEvents: "none",
        textAlign: "center",
        minWidth: 220,
      }}
    >
      <div style={{ fontSize: 11, letterSpacing: 3, textTransform: "uppercase", color: "#ffd089" }}>
        ☀ Breather
      </div>
      <div style={{ marginTop: 2 }}>{Math.floor(traveled)} / 200 m — relax</div>
      <div
        style={{
          marginTop: 4,
          height: 3,
          background: "rgba(255,255,255,0.18)",
          borderRadius: 2,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${(traveled / 200) * 100}%`,
            background: "#ffd089",
            transition: "width 0.2s linear",
          }}
        />
      </div>
    </div>
  );
}
import ProximityAlerts from "@/components/ui/ProximityAlerts";
import { BIOMES } from "@/game/biomes";
import { MINE_TYPES, Material } from "@/game/mines";
import { TIME_MODE_DEFS } from "@/game/runConfig";
import { useState } from "react";
import { getCharacterById, SIGNATURE_DISTANCE } from "@/game/characters";
import { ABILITY_COOLDOWN_MAX } from "@/stores/gameStore";
import { getWeaponDef } from "@/game/bossEncounter";

/** One-glance icon per ability effect, used on the gameplay button. */
const ABILITY_ICON: Record<string, string> = {
  coinPickupBonus: "🍀",
  startShieldAndInvuln: "🛡",
  extraFreeRevive: "🪶",
  startSpeedBonus: "💨",
  startSpeedBoost: "🔥",
  startInvuln: "✨",
  startMagnet: "🧲",
};

/**
 * WeaponAttackButton — bottom-right HUD button that fires the player's
 * equipped weapon at incoming monster creatures.
 * Hidden during mine runs, super-boss combat (boss overlay owns that
 * button), and while the game isn't running.
 */
function WeaponAttackButton() {
  const phase = useGameStore((s) => s.phase);
  const mineRunActive = useGameStore((s) => s.mineRunActive);
  const isSuperBossRun = useGameStore((s) => s.isSuperBossRun);
  const bossEncounter = useGameStore((s) => s.bossEncounter);
  const weaponCooldownTimer = useGameStore((s) => s.weaponCooldownTimer);
  const selectedWeaponId = useGameStore((s) => s.selectedWeaponId);
  const weaponLevels = useGameStore((s) => s.weaponLevels);
  const requestWeaponAttack = useGameStore((s) => s.requestWeaponAttack);

  if (phase !== "running" || mineRunActive || (isSuperBossRun && bossEncounter !== null)) {
    return null;
  }

  const weapon = getWeaponDef(selectedWeaponId);
  const level = weaponLevels[selectedWeaponId] ?? 0;
  const ready = weaponCooldownTimer <= 0;
  // Cooldown ring: fraction of total cooldown elapsed (0 = full ring, 1 = none).
  const cooldownMax = Math.max(0.1, weapon.cooldownSeconds - level * 0.05);
  const cooldownPct = ready ? 1 : Math.max(0, 1 - weaponCooldownTimer / cooldownMax);

  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        requestWeaponAttack();
      }}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      aria-label={`Attack with ${weapon.name}${ready ? "" : ` (cooldown ${Math.ceil(weaponCooldownTimer)}s)`}`}
      title={`${weapon.emoji} ${weapon.name} — ${ready ? "READY" : `${Math.ceil(weaponCooldownTimer)}s`}`}
      style={{
        position: "absolute",
        bottom: 28,
        right: 28,
        width: 84,
        height: 84,
        borderRadius: "50%",
        pointerEvents: "auto",
        cursor: ready ? "pointer" : "not-allowed",
        border: `3px solid ${ready ? "#ff7744" : "rgba(160,120,100,0.5)"}`,
        background: ready
          ? "radial-gradient(circle, rgba(255,100,40,0.85) 0%, rgba(0,0,0,0.78) 70%)"
          : `conic-gradient(rgba(40,25,20,0.85) 0deg ${cooldownPct * 360}deg, rgba(0,0,0,0.85) ${cooldownPct * 360}deg 360deg)`,
        color: ready ? "#fff" : "rgba(220,180,160,0.85)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
        fontWeight: 800,
        letterSpacing: 1,
        boxShadow: ready
          ? "0 0 22px rgba(255,100,40,0.9), 0 0 42px rgba(255,100,40,0.55), inset 0 0 14px rgba(255,120,60,0.6)"
          : "0 4px 14px rgba(0,0,0,0.55), inset 0 0 8px rgba(0,0,0,0.6)",
        transition: "box-shadow 0.2s ease, border-color 0.2s ease",
        animation: ready ? "rrWeaponPulse 1.8s ease-in-out infinite" : undefined,
        padding: 0,
        fontFamily: "inherit",
        opacity: 1,
      }}
    >
      <span style={{ fontSize: 28, lineHeight: 1 }}>{weapon.emoji}</span>
      <span style={{ fontSize: 9, letterSpacing: 1.5, opacity: 0.95 }}>
        {ready ? "ATTACK" : `${Math.ceil(weaponCooldownTimer)}s`}
      </span>
      <style>{`@keyframes rrWeaponPulse {
        0%,100% { transform: scale(1); }
        50%      { transform: scale(1.07); }
      }`}</style>
    </button>
  );
}

/** mm:ss display for the time-mode HUD timer. */
function fmtMMSS(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const ss = s % 60;
  return `${m}:${ss.toString().padStart(2, "0")}`;
}

const ORE_ICONS: Record<Material, string> = {
  silver: "🥈",
  gold: "🥇",
  diamond: "💎",
};

export default function HUD() {
  const score = useGameStore((s) => s.score);
  const distance = useGameStore((s) => s.distance);
  const biomeIndex = useGameStore((s) => s.biomeIndex);
  const biome = BIOMES[biomeIndex];
  const togglePause = useGameStore((s) => s.togglePause);
  const selectedRunMode = useGameStore((s) => s.selectedRunMode);
  const openQuestLog = useGameStore((s) => s.openQuestLog);
  const questCompleteCount = useGameStore((s) => s.questProgress.completedQuestIds.length);
  const ghostActive = useGameStore((s) => s.ghostActive);
  const ghostTimer = useGameStore((s) => s.ghostTimer);
  const speedBoostActive = useGameStore((s) => s.speedBoostActive);
  const speedBoostTimer = useGameStore((s) => s.speedBoostTimer);
  const magnetActive = useGameStore((s) => s.magnetActive);
  const magnetTimer = useGameStore((s) => s.magnetTimer);
  const shieldActive = useGameStore((s) => s.shieldActive);
  const coins = useGameStore((s) => s.coins);
  const gems = useGameStore((s) => s.gems);
  const difficultyTier = useGameStore((s) => s.difficultyTier);
  const lastCheckpoint = useGameStore((s) => s.lastCheckpoint);
  const mineRunActive = useGameStore((s) => s.mineRunActive);
  const mineRunType = useGameStore((s) => s.mineRunType);
  const mineEnterDistance = useGameStore((s) => s.mineEnterDistance);
  const mineExitDistance = useGameStore((s) => s.mineExitDistance);
  const ores = useGameStore((s) => s.ores);
  const oreToast = useGameStore((s) => s.oreToast);
  const dismissOreToast = useGameStore((s) => s.dismissOreToast);
  const freeRevives = useGameStore((s) => s.freeRevives);
  const aerialBoostActive = useGameStore((s) => s.aerialBoostActive);
  const aerialBoostRemaining = useGameStore((s) => s.aerialBoostRemaining);
  const venomCharges = useGameStore((s) => s.venomCharges);
  const reflexSlowActive = useGameStore((s) => s.reflexSlowActive);
  const reflexSlowTimer = useGameStore((s) => s.reflexSlowTimer);
  const nearbyCreatureKind = useGameStore((s) => s.nearbyCreatureKind);
  // T02 / T03 / T04
  const cameraMode = useGameStore((s) => s.cameraMode);
  const toggleCameraMode = useGameStore((s) => s.toggleCameraMode);
  const runTimeMode = useGameStore((s) => s.runTimeMode);
  const runTimeRemaining = useGameStore((s) => s.runTimeRemaining);
  const runDifficulty = useGameStore((s) => s.runDifficulty);
  const sniperLane = useGameStore((s) => s.sniperLane);
  const sniperWarningTimer = useGameStore((s) => s.sniperWarningTimer);
  // Boss / super-boss extra snipers — surfaced in the warning banner so the
  // player isn't blindsided by an off-screen second/third beam.
  const isBossRun = useGameStore((s) => s.isBossRun);
  const isSuperBossRun = useGameStore((s) => s.isSuperBossRun);
  const sniperLaneB = useGameStore((s) => s.sniperLaneB);
  const sniperWarningTimerB = useGameStore((s) => s.sniperWarningTimerB);
  const sniperLaneC = useGameStore((s) => s.sniperLaneC);
  const sniperWarningTimerC = useGameStore((s) => s.sniperWarningTimerC);
  // Manual character ability (HUD button + cooldown radial)
  const characterId = useGameStore((s) => s.characterId);
  const abilityCooldown = useGameStore((s) => s.abilityCooldown);
  const activateAbility = useGameStore((s) => s.activateAbility);
  const character = getCharacterById(characterId);
  const abilityReady = abilityCooldown <= 0;
  const cooldownPct = Math.min(1, Math.max(0, abilityCooldown / ABILITY_COOLDOWN_MAX));

  // T09: signature buff meter + arming toast
  const signatureLifeDistance = useGameStore((s) => s.signatureLifeDistance);
  const signatureArmed = useGameStore((s) => s.signatureArmed);
  const signatureFiredId = useGameStore((s) => s.signatureFiredId);
  const signatureLastFired = useGameStore((s) => s.signatureLastFired);
  const sigPct = Math.min(1, signatureLifeDistance / SIGNATURE_DISTANCE);
  const sigRemaining = Math.max(0, Math.ceil(SIGNATURE_DISTANCE - signatureLifeDistance));
  const [toastFiredId, setToastFiredId] = useState(0);
  useEffect(() => {
    if (signatureFiredId > 0 && signatureFiredId !== toastFiredId) {
      setToastFiredId(signatureFiredId);
      const t = window.setTimeout(() => setToastFiredId((id) => (id === signatureFiredId ? -signatureFiredId : id)), 2400);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [signatureFiredId, toastFiredId]);
  const showToast = toastFiredId > 0 && toastFiredId === signatureFiredId && !!signatureLastFired;
  const abilityIcon = ABILITY_ICON[character.ability.effect] ?? "✦";

  const isTimed = runTimeMode !== "unlimited" && Number.isFinite(runTimeRemaining);
  const timeUrgent = isTimed && runTimeRemaining <= 30;
  // Aggregate banner state for boss / super-boss: count active threats and
  // pick the most-imminent one (smallest warningTimer) to drive the lane
  // label. Fall back to the primary sniper for non-boss runs.
  const activeSnipers: { lane: number; warn: number; tag: string }[] = [];
  if (sniperLane >= 0) activeSnipers.push({ lane: sniperLane, warn: sniperWarningTimer, tag: "A" });
  if (isBossRun && sniperLaneB >= 0)
    activeSnipers.push({ lane: sniperLaneB, warn: sniperWarningTimerB, tag: "B" });
  if (isSuperBossRun && sniperLaneC >= 0)
    activeSnipers.push({ lane: sniperLaneC, warn: sniperWarningTimerC, tag: "C" });
  // Most imminent = smallest remaining warning time.
  const mostImminent = activeSnipers.length
    ? activeSnipers.reduce((a, b) => (a.warn <= b.warn ? a : b))
    : null;
  const sniperBannerOn = runDifficulty === "hard" && mostImminent !== null;

  useEffect(() => {
    if (!oreToast) return;
    const t = setTimeout(() => dismissOreToast(), 1200);
    return () => clearTimeout(t);
  }, [oreToast, dismissOreToast]);

  const mine = mineRunActive && mineRunType ? MINE_TYPES[mineRunType] : null;
  const mineProgress = mine
    ? Math.min(
        1,
        Math.max(
          0,
          (distance - mineEnterDistance) /
            Math.max(1, mineExitDistance - mineEnterDistance),
        ),
      )
    : 0;

  const activePowerUps = [
    ghostActive && { key: "ghost", label: "GHOST RELIC", timer: ghostTimer, color: "#00ffee", bg: "rgba(0,80,80,0.75)", border: "#00ffee", shadow: "#00ffee88", icon: "⚡" },
    speedBoostActive && { key: "speed", label: "SPEED BOOST", timer: speedBoostTimer, color: "#ffee00", bg: "rgba(80,70,0,0.75)", border: "#ffee00", shadow: "#ffee0088", icon: "🔥" },
    magnetActive && { key: "magnet", label: "COIN MAGNET", timer: magnetTimer, color: "#ff9900", bg: "rgba(80,40,0,0.75)", border: "#ff9900", shadow: "#ff990088", icon: "🧲" },
    shieldActive && { key: "shield", label: "SHIELD", timer: null, color: "#66bbff", bg: "rgba(0,30,80,0.75)", border: "#3399ff", shadow: "#3399ff88", icon: "🛡" },
    aerialBoostActive && { key: "aerial", label: `AERIAL BOOST · ${Math.ceil(aerialBoostRemaining)}m`, timer: null, color: "#22f0c8", bg: "rgba(0,60,55,0.78)", border: "#22f0c8", shadow: "#22f0c888", icon: "🚀" },
    venomCharges > 0 && { key: "venom", label: `VENOM × ${venomCharges}`, timer: null, color: "#a4ff6a", bg: "rgba(20,55,15,0.78)", border: "#a4ff6a", shadow: "#a4ff6a88", icon: "🐍" },
    reflexSlowActive && { key: "reflex", label: `DAZED`, timer: reflexSlowTimer, color: "#ff6a8e", bg: "rgba(70,10,25,0.82)", border: "#ff6a8e", shadow: "#ff6a8e88", icon: "💢" },
  ].filter(Boolean) as Array<{ key: string; label: string; timer: number | null; color: string; bg: string; border: string; shadow: string; icon: string }>;

  const creaturePromptMeta: Record<string, { emoji: string; label: string; color: string }> = {
    frog:  { emoji: "🐸", label: "GREET THE FROG",  color: "#a4ff6a" },
    eagle: { emoji: "🦅", label: "GREET THE EAGLE", color: "#f0c860" },
    snake: { emoji: "🐍", label: "GREET THE SNAKE", color: "#a4ff6a" },
  };
  const creaturePrompt = nearbyCreatureKind ? creaturePromptMeta[nearbyCreatureKind] : null;

  // Distance to next milestone (every 2100m)
  const nextMilestone = (difficultyTier + 1) * 2100;
  const milestoneProgress = Math.min(1, Math.max(0, (distance - difficultyTier * 2100) / 2100));

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        fontFamily: "'Segoe UI', sans-serif",
      }}
    >
      <ProximityAlerts />
      {/* RACE / MULTIPLAYER progress bar (no-op in solo). */}
      <RaceHUD />
      <EmoteChat />
      <BreatherBanner />
      <DarkStretchOverlay />
      <DynamiteBlastFlash />
      <TrackEventBanner />
      <TavernPrompt />
      <Suspense fallback={null}>
        <TavernModal />
      </Suspense>
      {/* TOP-LEFT: SCORE + currency stack */}
      <div style={{ position: "absolute", top: 16, left: 16, display: "flex", flexDirection: "column", gap: 8 }}>
        <div
          style={{
            background: "rgba(0,0,0,0.55)",
            borderRadius: 10,
            padding: "8px 16px",
            color: "#ffd700",
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: 1,
            border: "1px solid rgba(255,215,0,0.3)",
          }}
        >
          <span style={{ color: "#aaa", fontSize: 12, display: "block", marginBottom: 2 }}>SCORE</span>
          {Math.floor(score).toLocaleString()}
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <CurrencyChip icon="🪙" value={coins} color="#ffd166" />
          <CurrencyChip icon="💎" value={gems} color="#7ce0ff" />
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <CurrencyChip icon={ORE_ICONS.silver} value={ores.silver} color="#cfd8e0" />
          <CurrencyChip icon={ORE_ICONS.gold} value={ores.gold} color="#ffd24a" />
          <CurrencyChip icon={ORE_ICONS.diamond} value={ores.diamond} color="#b8f4ff" />
        </div>
        {freeRevives > 0 && (
          <div
            style={{
              background: "rgba(60,10,40,0.7)",
              borderRadius: 8,
              padding: "5px 10px",
              color: "#ff9ed1",
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: 2,
              border: "1px solid rgba(255,158,209,0.5)",
              textAlign: "center",
            }}
          >
            🪶 PHOENIX × {freeRevives}
          </div>
        )}
      </div>

      {/* BOTTOM-CENTER: greet prompt when a friendly creature is in range */}
      {creaturePrompt && (
        <div
          style={{
            position: "absolute",
            bottom: 96,
            left: "50%",
            transform: "translateX(-50%)",
            background: "rgba(0,0,0,0.72)",
            border: `2px solid ${creaturePrompt.color}`,
            borderRadius: 12,
            padding: "10px 22px",
            color: creaturePrompt.color,
            fontSize: 18,
            fontWeight: 800,
            letterSpacing: 2,
            display: "flex",
            alignItems: "center",
            gap: 12,
            boxShadow: `0 0 24px ${creaturePrompt.color}55`,
            animation: "rrGreetPulse 1.1s ease-in-out infinite",
          }}
        >
          <span style={{ fontSize: 28 }}>{creaturePrompt.emoji}</span>
          <span>
            PRESS <kbd style={{
              background: "rgba(255,255,255,0.15)",
              border: `1px solid ${creaturePrompt.color}`,
              padding: "2px 8px",
              borderRadius: 4,
              fontFamily: "monospace",
              fontSize: 16,
              margin: "0 4px",
            }}>G</kbd> · {creaturePrompt.label}
          </span>
          <style>{`@keyframes rrGreetPulse { 0%,100% { transform: translateX(-50%) scale(1); } 50% { transform: translateX(-50%) scale(1.05); } }`}</style>
        </div>
      )}

      {/* TOP-RIGHT: distance + tier + pause */}
      <div
        style={{
          position: "absolute",
          top: 16,
          right: 16,
          display: "flex",
          gap: 10,
          alignItems: "stretch",
        }}
      >
        {selectedRunMode === "explore" && (
          <button
            onClick={openQuestLog}
            title="Explorer's Journal"
            aria-label="Open quest journal"
            style={{
              background: "rgba(0,0,0,0.55)",
              border: "1px solid rgba(255,210,120,0.5)",
              borderRadius: 10,
              padding: "0 14px",
              color: "#ffd980",
              fontSize: 22,
              fontWeight: 700,
              cursor: "pointer",
              pointerEvents: "auto",
              display: "flex",
              alignItems: "center",
              gap: 6,
              boxShadow: "0 0 14px rgba(255,210,120,0.18)",
            }}
          >
            📜
            <span style={{ fontSize: 12, color: "#fff5d8", opacity: 0.85 }}>
              {questCompleteCount}
            </span>
          </button>
        )}
        <div
          style={{
            background: "rgba(0,0,0,0.55)",
            borderRadius: 10,
            padding: "8px 16px",
            color: "#d4a96a",
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: 1,
            border: "1px solid rgba(212,169,106,0.3)",
            textAlign: "right",
            minWidth: 130,
          }}
        >
          <span style={{ color: "#aaa", fontSize: 12, display: "block", marginBottom: 2 }}>
            DISTANCE
          </span>
          {Math.floor(distance)}m
          <div
            style={{
              fontSize: 10,
              color: "#888",
              marginTop: 4,
              letterSpacing: 1,
              fontWeight: 500,
            }}
          >
            TIER {difficultyTier + 1} · NEXT {nextMilestone}m
          </div>
          {/* Tier progress bar */}
          <div
            style={{
              marginTop: 5,
              height: 4,
              background: "rgba(255,255,255,0.08)",
              borderRadius: 2,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: "100%",
                width: `${milestoneProgress * 100}%`,
                background: "linear-gradient(90deg, #d4a96a, #ffd700)",
                transition: "width 0.2s",
              }}
            />
          </div>
        </div>
        <button
          onClick={toggleCameraMode}
          aria-label="Toggle camera (FPV/TPV)"
          title="Toggle camera (V)"
          style={{
            pointerEvents: "auto",
            background: cameraMode === "fpv" ? "rgba(124,224,255,0.18)" : "rgba(0,0,0,0.55)",
            border: `1px solid ${cameraMode === "fpv" ? "#7ce0ff" : "rgba(212,169,106,0.3)"}`,
            borderRadius: 10,
            color: cameraMode === "fpv" ? "#7ce0ff" : "#d4a96a",
            fontSize: 11,
            cursor: "pointer",
            padding: "0 12px",
            fontWeight: 800,
            lineHeight: 1,
            minWidth: 52,
            letterSpacing: 1.5,
          }}
          onMouseDown={(e) => e.stopPropagation()}
        >
          {cameraMode === "fpv" ? "👁 FPV" : "🎥 TPV"}
        </button>
        <button
          onClick={togglePause}
          aria-label="Pause"
          style={{
            pointerEvents: "auto",
            background: "rgba(0,0,0,0.55)",
            border: "1px solid rgba(212,169,106,0.3)",
            borderRadius: 10,
            color: "#d4a96a",
            fontSize: 22,
            cursor: "pointer",
            padding: "0 14px",
            fontWeight: 700,
            lineHeight: 1,
            minWidth: 52,
          }}
          onMouseDown={(e) => e.stopPropagation()}
        >
          ⏸
        </button>
      </div>

      {/* T04: bounded-mode countdown — beneath biome chip, top center */}
      {isTimed && (
        <div
          style={{
            position: "absolute",
            top: 56,
            left: "50%",
            transform: "translateX(-50%)",
            background: timeUrgent ? "rgba(80,10,20,0.85)" : "rgba(0,0,0,0.6)",
            border: `1.5px solid ${timeUrgent ? "#ff6a8e" : "rgba(212,169,106,0.45)"}`,
            borderRadius: 14,
            padding: "5px 18px",
            color: timeUrgent ? "#ff9eb1" : "#ffd700",
            fontSize: 18,
            fontWeight: 900,
            letterSpacing: 3,
            fontFamily: "monospace",
            boxShadow: timeUrgent ? "0 0 20px rgba(255,106,142,0.6)" : "none",
            animation: timeUrgent ? "rrTimerPulse 1s ease-in-out infinite" : undefined,
          }}
        >
          ⏱ {fmtMMSS(runTimeRemaining)} · {TIME_MODE_DEFS[runTimeMode].label.toUpperCase()}
          <style>{`@keyframes rrTimerPulse { 0%,100%{transform:translateX(-50%) scale(1);} 50%{transform:translateX(-50%) scale(1.06);} }`}</style>
        </div>
      )}

      {/* T03: sniper warning — flashes top-center when a lane is sighted */}
      {sniperBannerOn && (
        <div
          style={{
            position: "absolute",
            top: "32%",
            left: "50%",
            transform: "translateX(-50%)",
            background: "rgba(70,5,15,0.88)",
            border: "2px solid #ff2244",
            borderRadius: 14,
            padding: "10px 24px",
            color: "#ffe0e6",
            fontSize: 18,
            fontWeight: 900,
            letterSpacing: 4,
            boxShadow: "0 0 30px rgba(255,34,68,0.7)",
            animation: "rrSniperFlash 0.4s ease-in-out infinite",
            pointerEvents: "none",
          }}
        >
          ⚠ SNIPER{activeSnipers.length > 1 ? ` ×${activeSnipers.length}` : ""} · LANE {mostImminent!.lane === 0 ? "LEFT" : mostImminent!.lane === 1 ? "CENTER" : "RIGHT"}
          {" · "}{mostImminent!.warn.toFixed(1)}s
          <style>{`@keyframes rrSniperFlash { 0%,100%{opacity:1;} 50%{opacity:0.55;} }`}</style>
        </div>
      )}

      {/* TOP CENTER: biome name + checkpoint indicator */}
      <div
        style={{
          position: "absolute",
          top: 16,
          left: "50%",
          transform: "translateX(-50%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 6,
        }}
      >
        <div
          style={{
            background: "rgba(0,0,0,0.55)",
            borderRadius: 20,
            padding: "6px 18px",
            color: "#e8d8a8",
            fontSize: 13,
            fontWeight: 600,
            letterSpacing: 2,
            textTransform: "uppercase",
            border: "1px solid rgba(232,216,168,0.35)",
            whiteSpace: "nowrap",
          }}
        >
          {biome.name}
        </div>
        {lastCheckpoint > 0 && (
          <div
            style={{
              background: "rgba(20,40,30,0.7)",
              borderRadius: 14,
              padding: "3px 12px",
              color: "#7ce0a8",
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: 2,
              border: "1px solid rgba(124,224,168,0.4)",
              whiteSpace: "nowrap",
            }}
          >
            ⚑ CHECKPOINT {lastCheckpoint}m
          </div>
        )}
      </div>

      {/* Mine-run banner */}
      {mine && (
        <div
          style={{
            position: "absolute",
            top: 76,
            left: "50%",
            transform: "translateX(-50%)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 4,
            minWidth: 240,
          }}
        >
          <div
            style={{
              background: "rgba(0,0,0,0.7)",
              borderRadius: 18,
              padding: "6px 22px",
              color: mine.veinColor,
              fontSize: 13,
              fontWeight: 800,
              letterSpacing: 3,
              textTransform: "uppercase",
              border: `2px solid ${mine.veinColor}`,
              boxShadow: `0 0 18px ${mine.oreEmissive}`,
              whiteSpace: "nowrap",
            }}
          >
            ⛏ {mine.name}
          </div>
          <div
            style={{
              width: 220,
              height: 6,
              background: "rgba(255,255,255,0.1)",
              borderRadius: 3,
              overflow: "hidden",
              border: `1px solid ${mine.veinColor}55`,
            }}
          >
            <div
              style={{
                height: "100%",
                width: `${mineProgress * 100}%`,
                background: `linear-gradient(90deg, ${mine.oreEmissive}, ${mine.veinColor})`,
                transition: "width 0.15s linear",
              }}
            />
          </div>
          <div style={{ fontSize: 10, letterSpacing: 2, color: "#aaa" }}>
            REJOINING MAIN PATH IN {Math.max(0, Math.ceil(mineExitDistance - distance))}m
          </div>
        </div>
      )}

      {/* Ore-collected toast */}
      {oreToast && (
        <div
          key={oreToast.id}
          style={{
            position: "absolute",
            bottom: 90,
            left: "50%",
            transform: "translateX(-50%)",
            background: "rgba(0,0,0,0.78)",
            borderRadius: 14,
            padding: "8px 18px",
            color: oreToast.type === "diamond" ? "#cffaff" : oreToast.type === "gold" ? "#ffdc66" : "#dde6ee",
            fontSize: 14,
            fontWeight: 700,
            letterSpacing: 2,
            border: `1px solid ${oreToast.type === "diamond" ? "#9ee6ff" : oreToast.type === "gold" ? "#ffcc55" : "#cfd8e0"}aa`,
            animation: "rrFadeUp 1.2s ease-out forwards",
            pointerEvents: "none",
          }}
        >
          +{oreToast.amount} {ORE_ICONS[oreToast.type]} {oreToast.type.toUpperCase()}
        </div>
      )}
      <style>{`@keyframes rrFadeUp { 0% { opacity: 0; transform: translate(-50%, 8px); } 20% { opacity: 1; transform: translate(-50%, 0); } 100% { opacity: 0; transform: translate(-50%, -16px); } }`}</style>

      {/* T09: Signature buff meter — life-distance progress to 350m. */}
      <div
        style={{
          position: "absolute",
          top: 76,
          right: 16,
          width: 220,
          background: signatureArmed ? "rgba(40,10,55,0.85)" : "rgba(0,0,0,0.55)",
          border: `1px solid ${signatureArmed ? character.accentColor : "rgba(160,120,220,0.35)"}`,
          borderRadius: 10,
          padding: "6px 10px",
          color: signatureArmed ? character.accentColor : "#cdb4f2",
          boxShadow: signatureArmed ? `0 0 18px ${character.accentColor}66` : "none",
          fontSize: 10,
          letterSpacing: 1.2,
          fontWeight: 700,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            <span style={{ fontSize: 14 }}>{character.signature.icon}</span>
            {character.signature.name.toUpperCase()}
          </span>
          <span style={{ color: signatureArmed ? "#fff" : "#9d8ac6", fontSize: 10 }}>
            {signatureArmed ? "ARMED" : `${sigRemaining}m`}
          </span>
        </div>
        <div
          style={{
            marginTop: 4,
            height: 5,
            background: "rgba(255,255,255,0.08)",
            borderRadius: 3,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${sigPct * 100}%`,
              background: signatureArmed
                ? `linear-gradient(90deg, ${character.accentColor}, #fff)`
                : `linear-gradient(90deg, #6b46c1, ${character.accentColor})`,
              transition: "width 0.15s",
            }}
          />
        </div>
      </div>

      {/* T09: Signature buff arming toast — flashes briefly when buff fires. */}
      {showToast && signatureLastFired && (
        <div
          style={{
            position: "absolute",
            top: "38%",
            left: "50%",
            transform: "translateX(-50%)",
            background: "rgba(20,10,35,0.92)",
            border: `2.5px solid ${character.accentColor}`,
            borderRadius: 16,
            padding: "12px 26px",
            color: "#fff",
            fontSize: 18,
            fontWeight: 900,
            letterSpacing: 3,
            boxShadow: `0 0 36px ${character.accentColor}aa`,
            animation: "rrSigArm 2.4s ease-out forwards",
            pointerEvents: "none",
            display: "flex",
            alignItems: "center",
            gap: 12,
          }}
        >
          <span style={{ fontSize: 28 }}>{signatureLastFired.icon}</span>
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <span style={{ fontSize: 11, opacity: 0.7, letterSpacing: 2 }}>SIGNATURE BUFF</span>
            <span style={{ color: character.accentColor }}>{signatureLastFired.name.toUpperCase()}</span>
          </div>
          <style>{`@keyframes rrSigArm { 0%{opacity:0;transform:translate(-50%,-12px) scale(0.85);} 12%{opacity:1;transform:translate(-50%,0) scale(1.06);} 24%{transform:translate(-50%,0) scale(1);} 88%{opacity:1;} 100%{opacity:0;transform:translate(-50%,-8px) scale(0.95);} }`}</style>
        </div>
      )}

      {activePowerUps.length > 0 && (
        <div
          style={{
            position: "absolute",
            top: 110,
            left: "50%",
            transform: "translateX(-50%)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 6,
          }}
        >
          {activePowerUps.map((pu) => (
            <div
              key={pu.key}
              style={{
                background: pu.bg,
                borderRadius: 20,
                padding: "6px 20px",
                color: pu.color,
                fontSize: 15,
                fontWeight: 700,
                border: `2px solid ${pu.border}`,
                boxShadow: `0 0 12px ${pu.shadow}`,
                letterSpacing: 2,
                whiteSpace: "nowrap",
              }}
            >
              {pu.icon} {pu.label}{pu.timer !== null ? ` — ${pu.timer.toFixed(1)}s` : ""}
            </div>
          ))}
        </div>
      )}

      {/* Mouse click zones — subtle edge labels */}
      <div style={zoneStyle("left")}>
        <span style={zoneLabel("#ffd700")}>CLICK ← LEFT</span>
      </div>
      <div style={zoneStyle("right")}>
        <span style={zoneLabel("#ffd700")}>RIGHT → CLICK</span>
      </div>
      <div style={zoneStyle("top")}>
        <span style={zoneLabel("#88ddff")}>CLICK ↑ JUMP</span>
      </div>
      <div style={zoneStyle("bottom")}>
        <span style={zoneLabel("#ff9632")}>CLICK ↓ SLIDE</span>
      </div>

      <div
        style={{
          position: "absolute",
          bottom: 16,
          left: "50%",
          transform: "translateX(-50%)",
          background: "rgba(0,0,0,0.45)",
          borderRadius: 8,
          padding: "5px 14px",
          color: "#aaa",
          fontSize: 12,
          letterSpacing: 1,
          whiteSpace: "nowrap",
        }}
      >
        ← → / A D Switch Lane &nbsp;|&nbsp; SPACE Jump &nbsp;|&nbsp; ↓ Slide &nbsp;|&nbsp; Mouse Click
      </div>

      {/* BOTTOM-RIGHT: weapon attack button. */}
      <WeaponAttackButton />

      {/* BOTTOM-LEFT: manual character-ability button.
          - Pulses with the character's accent color when ready.
          - Shows a conic-gradient cooldown radial + remaining seconds while
            recharging.
          - Disabled (visually + via the store guard) until the cooldown
            elapses; clicks during cooldown are no-ops. */}
      <button
        onClick={(e) => {
          // Stop bubbling so the swipe-controls listener on the game canvas
          // doesn't also interpret the tap as a lane-switch / jump.
          e.stopPropagation();
          activateAbility();
        }}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        disabled={!abilityReady}
        aria-label={`Activate ${character.ability.name}${abilityReady ? "" : ` (cooldown ${Math.ceil(abilityCooldown)}s)`}`}
        title={`${character.ability.name} — ${abilityReady ? "READY" : `${Math.ceil(abilityCooldown)}s`}`}
        style={{
          position: "absolute",
          bottom: 28,
          left: 28,
          width: 84,
          height: 84,
          borderRadius: "50%",
          pointerEvents: "auto",
          cursor: abilityReady ? "pointer" : "not-allowed",
          border: `3px solid ${abilityReady ? character.accentColor : "rgba(160,160,170,0.55)"}`,
          // Conic gradient draws the recharging "pie slice" — when ready,
          // the entire disc is the accent color; while cooling, a darker
          // wedge represents elapsed cooldown so it feels like a charging meter.
          background: abilityReady
            ? `radial-gradient(circle, ${character.accentColor}cc 0%, rgba(0,0,0,0.78) 70%)`
            : `conic-gradient(rgba(40,40,50,0.85) 0deg ${(1 - cooldownPct) * 360}deg, rgba(0,0,0,0.85) ${(1 - cooldownPct) * 360}deg 360deg)`,
          color: abilityReady ? "#fff" : "rgba(220,220,230,0.85)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 2,
          fontWeight: 800,
          letterSpacing: 1,
          boxShadow: abilityReady
            ? `0 0 22px ${character.accentColor}99, 0 0 42px ${character.accentColor}55, inset 0 0 14px ${character.accentColor}66`
            : "0 4px 14px rgba(0,0,0,0.55), inset 0 0 8px rgba(0,0,0,0.6)",
          transition: "box-shadow 0.2s ease, border-color 0.2s ease",
          animation: abilityReady ? "rrAbilityPulse 1.6s ease-in-out infinite" : undefined,
          padding: 0,
          fontFamily: "inherit",
          // Force opacity to 1 even when `disabled` so the conic-gradient
          // cooldown wedge keeps its full color contrast (some browsers
          // dim disabled buttons by default).
          opacity: 1,
        }}
      >
        <span style={{ fontSize: 30, lineHeight: 1 }}>{abilityIcon}</span>
        <span style={{ fontSize: 9, letterSpacing: 1.5, opacity: 0.95 }}>
          {abilityReady ? "READY" : `${Math.ceil(abilityCooldown)}s`}
        </span>
        <style>{`@keyframes rrAbilityPulse {
          0%,100% { transform: scale(1); }
          50%     { transform: scale(1.06); }
        }`}</style>
      </button>
    </div>
  );
}

function CurrencyChip({ icon, value, color }: { icon: string; value: number; color: string }) {
  return (
    <div
      style={{
        background: "rgba(0,0,0,0.55)",
        borderRadius: 8,
        padding: "5px 10px",
        color,
        fontSize: 14,
        fontWeight: 700,
        letterSpacing: 1,
        border: `1px solid ${color}55`,
        display: "flex",
        alignItems: "center",
        gap: 5,
        minWidth: 60,
      }}
    >
      <span style={{ fontSize: 14 }}>{icon}</span>
      <span>{value.toLocaleString()}</span>
    </div>
  );
}

function zoneStyle(side: "left" | "right" | "top" | "bottom"): React.CSSProperties {
  const base: React.CSSProperties = {
    position: "absolute",
    pointerEvents: "none",
    display: "flex",
    justifyContent: "center",
  };
  if (side === "left")
    return { ...base, bottom: 0, left: 0, width: "30%", height: "100%", alignItems: "flex-end", paddingBottom: 20 };
  if (side === "right")
    return { ...base, bottom: 0, right: 0, width: "30%", height: "100%", alignItems: "flex-end", paddingBottom: 20 };
  if (side === "top")
    return { ...base, top: 0, left: "30%", width: "40%", height: "50%", alignItems: "flex-start", paddingTop: 92 };
  return { ...base, bottom: 0, left: "30%", width: "40%", height: "50%", alignItems: "flex-end", paddingBottom: 20 };
}

function zoneLabel(color: string): React.CSSProperties {
  return { color: `${color}40`, fontSize: 11, letterSpacing: 1 };
}
