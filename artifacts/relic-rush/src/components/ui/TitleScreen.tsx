import { useEffect, useRef, useState } from "react";
import { useGameStore } from "@/stores/gameStore";
import { applyThemeToDocument } from "@/game/userSettings";
import { BIOMES, Biome } from "@/game/biomes";
import {
  CHARACTERS,
  Character,
  MAX_OWNED_CHARACTERS,
  getAbilityPower,
  CHARACTER_STATS,
  MAX_STAT_LEVEL,
  statUpgradeCost,
  getUpgradeLevels,
  speedBonusForLevel,
  resistanceInvulnForLevel,
  strengthMultiplier,
  type CharacterStat,
  SIGNATURE_DISTANCE,
} from "@/game/characters";
import {
  GEARS,
  BOOSTS,
  MINE_TYPES,
  Material,
  canAffordCost,
  Gear,
  Boost,
  MAX_GEAR_SLOT_COUNT,
  GEAR_SLOT_GEM_COSTS,
} from "@/game/mines";
import {
  SPIN_FREE_COOLDOWN_MS,
  SPIN_GEM_COST,
  SPIN_BULK_COUNT,
  SPIN_BULK_GEM_COST,
  SPIN_TIERS,
  formatCooldown,
} from "@/game/spin";
import { lazy, Suspense } from "react";
import SpinWheel from "@/components/ui/SpinWheel";
import MissionsPanel from "@/components/ui/MissionsPanel";
// Modals — lazy-loaded so they don't bloat the title-screen bundle.
// Both are only opened by explicit user action (daily check-in / dev
// console hotkey), so a one-frame Suspense gap is fine.
const DailyRewardsModal = lazy(() => import("@/components/ui/DailyRewardsModal"));
const RewardToast = lazy(() => import("@/components/ui/RewardToast"));
const DeveloperModal = lazy(() => import("@/components/ui/DeveloperModal"));
import { FRIEND_COLORS, MAX_FRIENDS } from "@/game/friends";
import { PROXIMITY_CATEGORY_DEFS } from "@/game/proximity";
import { PACK_DEFS } from "@/game/packs";
import { canClaimToday } from "@/game/dailyRewards";
import {
  WEAPONS,
  MAX_WEAPON_LEVEL,
  type WeaponId,
  getWeaponAtLevel,
  getUpgradeCost,
} from "@/game/bossEncounter";
import {
  Difficulty,
  TimeMode,
  DIFFICULTIES,
  TIME_MODES,
  DIFFICULTY_DEFS,
  TIME_MODE_DEFS,
  MAX_GEAR_LEVEL,
  gearLevelMult,
  gearRefineCost,
} from "@/game/runConfig";
import {
  getMyReferralCode,
  loadFriendCode,
  saveFriendCode,
  loadReferralNetwork,
  saveReferralNetwork,
  normalizeCode,
  type NetworkEntry,
} from "@/game/referral";
import {
  STARTER_PACKS,
  formatPrice,
  loadClaimedPacks,
  saveClaimedPacks,
} from "@/game/starterPacks";

function isTouchDevice() {
  return typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
}

interface Powerup {
  name: string;
  color: string;
  desc: string;
  chip: string;
  duration: string;
  detail: string;
  tip: string;
}

const POWERUPS: Powerup[] = [
  {
    name: "Ghost",
    color: "#00ffee",
    chip: "🔵",
    desc: "Pass through obstacles for 4s",
    duration: "4 seconds",
    detail:
      "Phase your runner into the spirit world. Pillars, fire pits, and arches all become harmless. Your model glows cyan and turns translucent so you can see exactly when it ends.",
    tip: "Save it for dense obstacle clusters or when you're trapped between two lanes.",
  },
  {
    name: "Speed",
    color: "#ffee00",
    chip: "🟡",
    desc: "Double score rate, faster sprint",
    duration: "5 seconds",
    detail:
      "The world blurs past — your forward velocity climbs and every meter scores double. Distance counter accelerates noticeably while it's active.",
    tip: "Best paired with a clean stretch of track. Avoid grabbing it before tight obstacle patterns.",
  },
  {
    name: "Magnet",
    color: "#ff9900",
    chip: "🟠",
    desc: "Pull nearby coins to you",
    duration: "6 seconds",
    detail:
      "An orange aura pulls every gold relic within 4 meters into your runner — even across lanes. Great for sweeping up coin clusters.",
    tip: "Drift toward the lane with the most coins; the magnet will yank in everything else automatically.",
  },
  {
    name: "Shield",
    color: "#66bbff",
    chip: "🔷",
    desc: "Survive one hit",
    duration: "Until consumed",
    detail:
      "A blue energy bubble surrounds your runner. The next collision with any obstacle is absorbed instead of ending your run. The shield then pops in a flash of light.",
    tip: "Don't get cocky — slowing down to spec a clear path is still safer than relying on the shield.",
  },
];

interface ControlScheme {
  id: "keyboard" | "mouse" | "touch";
  title: string;
  rows: [string, string][];
  detail: string;
}

const CONTROL_SCHEMES: ControlScheme[] = [
  {
    id: "keyboard",
    title: "⌨ Keyboard",
    rows: [
      ["← → / A D", "Switch lane"],
      ["SPACE / ↑ / W", "Jump"],
      ["↓ / S", "Slide"],
      ["ESC", "Pause"],
    ],
    detail:
      "Most precise scheme. Lane switches feel instant and you can chain jump-then-slide combos quickly. Recommended for serious runs.",
  },
  {
    id: "mouse",
    title: "🖱 Mouse",
    rows: [
      ["On-screen pad", "Bottom-right buttons"],
      ["Click left zone", "Move left"],
      ["Click right zone", "Move right"],
      ["Click center top / bottom", "Jump / Slide"],
    ],
    detail:
      "Fully visual: a four-button pad lives in the lower-right of the screen during play. You can also click anywhere on the playfield — left third moves left, right third moves right, center top jumps, center bottom slides.",
  },
  {
    id: "touch",
    title: "👆 Touch",
    rows: [
      ["Swipe left / right", "Switch lane"],
      ["Swipe up", "Jump"],
      ["Swipe down", "Slide"],
      ["⏸ button", "Pause"],
    ],
    detail:
      "Designed for phones and tablets. Swipe anywhere on the screen — gestures need to travel at least 30 pixels. The pause button stays pinned to the HUD.",
  },
];

type Selection =
  | { kind: "biome"; data: Biome }
  | { kind: "powerup"; data: Powerup }
  | { kind: "control"; data: ControlScheme }
  | { kind: "character"; data: Character }
  | null;

export default function TitleScreen() {
  const startGame = useGameStore((s) => s.startGame);
  const topScores = useGameStore((s) => s.topScores);
  const characterId = useGameStore((s) => s.characterId);
  const setCharacter = useGameStore((s) => s.setCharacter);
  const coins = useGameStore((s) => s.coins);
  const gems = useGameStore((s) => s.gems);
  const ownedCharacterIds = useGameStore((s) => s.ownedCharacterIds);
  const buyCharacter = useGameStore((s) => s.buyCharacter);
  const highScore = useGameStore((s) => s.highScore);
  const ores = useGameStore((s) => s.ores);
  const ownedGearIds = useGameStore((s) => s.ownedGearIds);
  const equippedGearIds = useGameStore((s) => s.equippedGearIds);
  const gearSlotCount = useGameStore((s) => s.gearSlotCount);
  const purchaseGearSlot = useGameStore((s) => s.purchaseGearSlot);
  const boostInventory = useGameStore((s) => s.boostInventory);
  const craftGear = useGameStore((s) => s.craftGear);
  const equipGear = useGameStore((s) => s.equipGear);
  const craftBoost = useGameStore((s) => s.craftBoost);
  const nextFreeSpinAt = useGameStore((s) => s.nextFreeSpinAt);
  const pendingSpin = useGameStore((s) => s.pendingSpin);
  const trySpin = useGameStore((s) => s.trySpin);
  const spinBulk = useGameStore((s) => s.spinBulk);
  const spinTier = useGameStore((s) => s.spinTier);
  const dailyStreak = useGameStore((s) => s.dailyStreak);
  const openDailyModal = useGameStore((s) => s.openDailyModal);
  const ensureMissionsForToday = useGameStore((s) => s.ensureMissionsForToday);
  const replayTutorial = useGameStore((s) => s.replayTutorial);
  const tutorialActive = useGameStore((s) => s.tutorialActive);
  const startGameAction = useGameStore((s) => s.startGame);
  const developerMode = useGameStore((s) => s.developerMode);
  const [devModalOpen, setDevModalOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // Re-roll missions if a new calendar day has begun while the tab was open.
  useEffect(() => {
    ensureMissionsForToday();
  }, [ensureMissionsForToday]);

  const dailyReady = canClaimToday(dailyStreak);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const freeReady = now >= nextFreeSpinAt;
  const freeRemainingMs = Math.max(0, nextFreeSpinAt - now);
  const isTouch = isTouchDevice();
  const playRef = useRef<HTMLDivElement>(null);
  const featuresRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<Selection>(null);
  // Two-view layout: home is the marketing / mode / leaderboard surface;
  // shop bundles every currency-spending surface (roster, upgrades, spin,
  // forge / packs / boosts) onto a dedicated screen. Kept as local state
  // (not a route) so the back button is one click and we don't re-mount
  // the whole title screen — preserving scroll position of in-flight
  // panels like Friends / Inventory while toggling.
  const [view, setView] = useState<"home" | "shop" | "characters" | "forge" | "inventory">("home");
  // When the player switches views, snap back to the top so they land at
  // the new screen's header instead of a random mid-page offset carried
  // over from wherever they last scrolled.
  useEffect(() => {
    playRef.current?.scrollTo({ top: 0, behavior: "auto" });
  }, [view]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const tag = t?.tagName;
      const isEditable =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        (t?.isContentEditable ?? false);
      if (e.code === "Escape" && selected) {
        e.preventDefault();
        setSelected(null);
        return;
      }
      if (e.code === "Space" || e.code === "Enter") {
        if (selected) return;
        if (isEditable) return;
        if (devModalOpen) return;
        e.preventDefault();
        startGame();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [startGame, selected, devModalOpen]);

  const scrollToFeatures = () => {
    featuresRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div
      ref={playRef}
      style={{
        position: "absolute",
        inset: 0,
        overflowY: "auto",
        overflowX: "hidden",
        // Light scrim only — alpha-only colors so the body's themed
        // cavern / parchment wash shows through. Two soft warm/cool
        // radial accents hint at torch + moonlight. The vertical
        // darkening is gentle (max 0.35 alpha) so the rich background
        // is the dominant visual rather than a near-opaque overlay.
        background:
          "radial-gradient(ellipse 70% 50% at 20% 0%, rgba(214,152,70,0.18), transparent 60%)," +
          "radial-gradient(ellipse 60% 50% at 80% 100%, rgba(80,130,170,0.14), transparent 65%)," +
          "linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.18) 60%, rgba(0,0,0,0.35) 100%)",
        fontFamily: "'Segoe UI', sans-serif",
        zIndex: 10,
        color: "#eee",
      }}
    >
      {view === "shop" && (
        <>
          <ShopHeader onBack={() => setView("home")} onPlay={startGame} />
          {/* Real-money store. Anything purchasable with USD lives here
              and ONLY here — keeping the home view focused on
              gameplay / in-game-currency surfaces. The four PACK_DEFS-
              backed panels share `purchasePack`; the StarterPacks grid
              uses its own claim-once-per-device flow. */}
          <PackStorePanel />
          <LegendPackPanel />
          <ForgeExpansionPanel />
          <UltimateUnlockPanel />
          <StarterPacksSection />
        </>
      )}

      {view === "home" && (<>
      {/* ───── HERO ───── */}
      <section
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "40px 20px",
          textAlign: "center",
        }}
      >
        <div
          style={{
            fontSize: 13,
            letterSpacing: 8,
            color: "#c4955a",
            marginBottom: 10,
            textTransform: "uppercase",
            opacity: 0.85,
          }}
        >
          A 3D Endless Runner
        </div>
        <h1
          style={{
            fontSize: "clamp(56px, 12vw, 132px)",
            fontWeight: 900,
            color: "#ffd700",
            margin: "0 0 8px",
            textShadow:
              "0 0 30px rgba(255,215,0,0.55), 0 4px 8px rgba(0,0,0,0.85), 0 0 80px rgba(255,160,40,0.3)",
            letterSpacing: 4,
            lineHeight: 1,
          }}
        >
          RELIC RUSH
        </h1>
        <div
          style={{
            fontSize: 18,
            color: "#d4a96a",
            marginBottom: 36,
            letterSpacing: 2,
            maxWidth: 540,
          }}
        >
          Sprint through eight legendary biomes. Dodge ancient traps. Hoard relics. Outrun the past.
        </div>

        {/* Currency display in hero */}
        <div
          style={{
            display: "flex",
            gap: 14,
            marginBottom: 18,
            justifyContent: "center",
            flexWrap: "wrap",
          }}
        >
          <HeroCurrency icon="🪙" label="COINS" value={coins} color="#ffd166" />
          <HeroCurrency icon="💎" label="GEMS" value={gems} color="#7ce0ff" />
        </div>

        {/* Daily reward + Demo buttons */}
        <div
          style={{
            display: "flex",
            gap: 10,
            marginBottom: 26,
            justifyContent: "center",
            flexWrap: "wrap",
          }}
        >
          <button
            onClick={openDailyModal}
            style={{
              background: dailyReady
                ? "linear-gradient(135deg, #d4a96a, #8a6240)"
                : "rgba(40,30,20,0.6)",
              color: dailyReady ? "#fff" : "#c4955a",
              border: `2px solid ${
                dailyReady ? "rgba(255,215,0,0.55)" : "rgba(212,169,106,0.35)"
              }`,
              borderRadius: 10,
              padding: "10px 18px",
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: 2,
              textTransform: "uppercase",
              cursor: "pointer",
              boxShadow: dailyReady
                ? "0 0 20px rgba(255,215,0,0.35)"
                : "none",
              animation: dailyReady ? "rrDailyPulse 1.6s ease-in-out infinite" : "none",
            }}
          >
            🎁 Daily Reward{dailyStreak.count > 0 ? ` · Streak ${dailyStreak.count}` : ""}
            {dailyReady ? " · NEW" : ""}
          </button>
          <button
            onClick={() => {
              replayTutorial();
              startGameAction();
            }}
            style={{
              background: "transparent",
              color: "#7ce0ff",
              border: "2px solid rgba(124,224,255,0.45)",
              borderRadius: 10,
              padding: "10px 18px",
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: 2,
              textTransform: "uppercase",
              cursor: "pointer",
            }}
          >
            ▶ Demo · Tutorial Run
          </button>
          {/* Shop entry point — sole way to reach the roster / upgrade /
              spin / forge surfaces from the home view. Styled as a
              high-affordance gold pill so it reads as a peer of the
              Daily Reward CTA rather than a tertiary link. */}
          <button
            onClick={() => setView("shop")}
            style={{
              background: "linear-gradient(135deg, #ffcc77, #d4a96a)",
              color: "#2a1810",
              border: "2px solid rgba(255,215,0,0.65)",
              borderRadius: 10,
              padding: "10px 18px",
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: 2,
              textTransform: "uppercase",
              cursor: "pointer",
              boxShadow: "0 0 18px rgba(255,215,0,0.30)",
            }}
          >
            🛒 Shop
          </button>
          {/* Roster entry — peer of the Shop pill. Characters + the
              progression panel live on their own dedicated page now so
              the home view stays focused on play / daily loop, while
              still being one click away. */}
          <button
            onClick={() => setView("characters")}
            style={{
              background: "linear-gradient(135deg, #b8aaff, #6a5ad6)",
              color: "#150f3a",
              border: "2px solid rgba(155,140,255,0.65)",
              borderRadius: 10,
              padding: "10px 18px",
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: 2,
              textTransform: "uppercase",
              cursor: "pointer",
              boxShadow: "0 0 18px rgba(155,140,255,0.30)",
            }}
          >
            👥 Characters
          </button>
          {/* Forge entry — peer of Shop / Characters. Ore-crafted gears
              and boosts live on their own dedicated page now so the
              home view stays focused on play / daily loop. */}
          <button
            onClick={() => setView("forge")}
            style={{
              background: "linear-gradient(135deg, #ffcc77, #b97a3a)",
              color: "#2a1810",
              border: "2px solid rgba(255,204,119,0.65)",
              borderRadius: 10,
              padding: "10px 18px",
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: 2,
              textTransform: "uppercase",
              cursor: "pointer",
              boxShadow: "0 0 18px rgba(255,204,119,0.30)",
            }}
          >
            🔨 Forge
          </button>
          {/* Inventory entry — peer of Shop / Characters / Forge. The
              inventory page is read-only and gives a clean, gallery-
              style overview of everything the player owns (currencies,
              characters, gear, boosts) without buying / crafting noise. */}
          <button
            onClick={() => setView("inventory")}
            style={{
              background: "linear-gradient(135deg, #7ce0a8, #2f8a5e)",
              color: "#06241a",
              border: "2px solid rgba(124,224,168,0.65)",
              borderRadius: 10,
              padding: "10px 18px",
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: 2,
              textTransform: "uppercase",
              cursor: "pointer",
              boxShadow: "0 0 18px rgba(124,224,168,0.30)",
            }}
          >
            🎒 Inventory
          </button>
        </div>
        <style>{`
          @keyframes rrDailyPulse {
            0%, 100% { box-shadow: 0 0 18px rgba(255,215,0,0.30); }
            50%      { box-shadow: 0 0 30px rgba(255,215,0,0.65); }
          }
        `}</style>

        {/* If the player hasn't seen the tutorial yet, hint it. */}
        {tutorialActive && (
          <div
            style={{
              fontSize: 11,
              color: "#7ce0ff",
              marginBottom: 14,
              letterSpacing: 2,
              textTransform: "uppercase",
              opacity: 0.85,
            }}
          >
            New here? Try the Demo for a guided first run.
          </div>
        )}

        <button
          onClick={startGame}
          style={{
            background: "linear-gradient(135deg, #d4a96a, #8a6240)",
            color: "#fff",
            border: "2px solid rgba(255,215,0,0.55)",
            borderRadius: 14,
            padding: "18px 64px",
            fontSize: 22,
            fontWeight: 800,
            cursor: "pointer",
            letterSpacing: 4,
            textTransform: "uppercase",
            boxShadow:
              "0 6px 24px rgba(0,0,0,0.5), 0 0 40px rgba(255,215,0,0.25)",
            transition: "transform 0.12s, box-shadow 0.12s",
            minWidth: 240,
            minHeight: 60,
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.transform = "scale(1.05)";
            e.currentTarget.style.boxShadow =
              "0 8px 32px rgba(0,0,0,0.55), 0 0 60px rgba(255,215,0,0.45)";
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.transform = "scale(1)";
            e.currentTarget.style.boxShadow =
              "0 6px 24px rgba(0,0,0,0.5), 0 0 40px rgba(255,215,0,0.25)";
          }}
        >
          ▶ Play Now
        </button>
        <div
          style={{
            fontSize: 12,
            color: "#888",
            marginTop: 14,
            letterSpacing: 2,
          }}
        >
          {isTouch ? "or tap anywhere to start" : "or press SPACE"}
        </div>

        {/* Info / compendium link — opens the standalone /info page. */}
        <a
          href={`${import.meta.env.BASE_URL}info`}
          style={{
            display: "inline-block",
            marginTop: 18,
            padding: "10px 22px",
            background: "rgba(124,224,255,0.08)",
            color: "#7ce0ff",
            border: "1.5px solid rgba(124,224,255,0.45)",
            borderRadius: 10,
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: 3,
            textTransform: "uppercase",
            textDecoration: "none",
            cursor: "pointer",
          }}
        >
          📖 Info & Compendium
        </a>

        {/* Scroll hint */}
        <button
          onClick={scrollToFeatures}
          style={{
            marginTop: 60,
            background: "transparent",
            border: "none",
            color: "rgba(212,169,106,0.7)",
            fontSize: 13,
            letterSpacing: 4,
            textTransform: "uppercase",
            cursor: "pointer",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 6,
            animation: "rrBounce 2s ease-in-out infinite",
          }}
        >
          <span>Explore</span>
          <span style={{ fontSize: 22 }}>↓</span>
        </button>
        <style>{`@keyframes rrBounce { 0%,100% { transform: translateY(0); } 50% { transform: translateY(8px); } }`}</style>
      </section>

      {/* ───── LEADERBOARD ─────
          Surfaced at the very top of home (just below the hero) per
          player request — the "best runs" list is the most-checked
          piece of progress on the title screen, so it earns prime
          real-estate ahead of daily missions / mode / biomes etc. */}
      <section style={sectionStyle}>
        <SectionHeader kicker="Hall of Fame" title="Best Runs" subtitle="Your top scores live here" />
        <div
          style={{
            maxWidth: 480,
            margin: "0 auto",
            background: "rgba(0,0,0,0.55)",
            border: "1px solid rgba(212,169,106,0.3)",
            borderRadius: 14,
            padding: "20px 28px",
          }}
        >
          {topScores.length === 0 ? (
            <div style={{ textAlign: "center", color: "#888", fontSize: 14, padding: "20px 0" }}>
              No runs yet — make history.
            </div>
          ) : (
            topScores.map((s, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "10px 0",
                  borderBottom:
                    i < topScores.length - 1 ? "1px solid rgba(212,169,106,0.12)" : "none",
                }}
              >
                <span
                  style={{
                    fontSize: 14,
                    color: i === 0 ? "#ffd700" : "#bba060",
                    fontWeight: 700,
                    letterSpacing: 2,
                  }}
                >
                  {medalFor(i)} #{i + 1}
                </span>
                <span
                  style={{
                    fontSize: i === 0 ? 22 : 18,
                    color: i === 0 ? "#ffd700" : "#d4a96a",
                    fontWeight: i === 0 ? 800 : 600,
                  }}
                >
                  {s.toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      </section>

      {/* ───── DAILY MISSIONS ───── */}
      <section ref={featuresRef} style={{ ...sectionStyle, paddingTop: 30, paddingBottom: 10 }}>
        <MissionsPanel />
      </section>
      </>)}

      {view === "characters" && (
        <>
          <ShopHeader
            onBack={() => setView("home")}
            onPlay={startGame}
            kicker="Roster · Progression"
            title="👥 Characters"
            accent="#9b8cff"
            kickerColor="#b8aaff"
          />
        </>
      )}

      {view === "characters" && (<>
      {/* ───── CHARACTERS ───── */}
      <section style={sectionStyle}>
        <SectionHeader
          kicker="Roster · Shop"
          title="Characters"
          subtitle="Reach the score requirement to unlock — then buy with coins"
        />
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
            gap: 16,
            maxWidth: 1200,
            margin: "0 auto 12px",
            width: "100%",
          }}
        >
          {CHARACTERS.map((c) => {
            const isActive = c.id === characterId;
            const isOwned = ownedCharacterIds.has(c.id);
            const isUnlocked = highScore >= c.unlockScore;
            const canAfford = coins >= c.coinPrice;
            const canBuy = isUnlocked && !isOwned && canAfford;
            const ownedCount = ownedCharacterIds.size;
            const currentPower = getAbilityPower(c, ownedCount);
            const maxPower = getAbilityPower(c, MAX_OWNED_CHARACTERS);
            const atMax = currentPower >= maxPower;

            const borderColor = isActive
              ? "#ffd700"
              : isOwned
                ? "rgba(124,224,168,0.55)"
                : isUnlocked
                  ? "rgba(255,215,0,0.4)"
                  : "rgba(120,120,130,0.4)";

            return (
              <div
                key={c.id}
                onClick={() => setSelected({ kind: "character", data: c })}
                onDoubleClick={() => isOwned && setCharacter(c.id)}
                style={{
                  borderRadius: 14,
                  overflow: "hidden",
                  border: `${isActive ? "2px" : "1px"} solid ${borderColor}`,
                  background: "rgba(0,0,0,0.55)",
                  boxShadow: isActive
                    ? "0 0 28px rgba(255,215,0,0.35), 0 4px 16px rgba(0,0,0,0.4)"
                    : "0 4px 16px rgba(0,0,0,0.4)",
                  transition: "transform 0.15s, box-shadow 0.15s, border-color 0.15s",
                  cursor: "pointer",
                  position: "relative",
                  opacity: isUnlocked ? 1 : 0.78,
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.transform = "translateY(-3px)";
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.transform = "translateY(0)";
                }}
              >
                {isActive && (
                  <div
                    style={{
                      position: "absolute",
                      top: 8,
                      right: 8,
                      background: "#ffd700",
                      color: "#1a0f00",
                      fontSize: 10,
                      letterSpacing: 2,
                      fontWeight: 800,
                      padding: "3px 8px",
                      borderRadius: 4,
                      zIndex: 2,
                    }}
                  >
                    EQUIPPED
                  </div>
                )}
                {!isActive && isOwned && (
                  <div
                    style={{
                      position: "absolute",
                      top: 8,
                      right: 8,
                      background: "rgba(124,224,168,0.85)",
                      color: "#0a1a12",
                      fontSize: 10,
                      letterSpacing: 2,
                      fontWeight: 800,
                      padding: "3px 8px",
                      borderRadius: 4,
                      zIndex: 2,
                    }}
                  >
                    OWNED
                  </div>
                )}
                <div style={{ position: "relative" }}>
                  <CharacterPreview character={c} />
                  {!isUnlocked && (
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        background: "rgba(0,0,0,0.6)",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6,
                      }}
                    >
                      <div style={{ fontSize: 28 }}>🔒</div>
                      <div style={{ fontSize: 10, color: "#ddd", letterSpacing: 2, textAlign: "center", padding: "0 8px" }}>
                        REACH {c.unlockScore.toLocaleString()}m
                      </div>
                    </div>
                  )}
                </div>
                <div style={{ padding: "12px 14px 14px", textAlign: "center" }}>
                  <div
                    style={{
                      fontSize: 10,
                      letterSpacing: 3,
                      color: "#888",
                      textTransform: "uppercase",
                      marginBottom: 4,
                    }}
                  >
                    {c.tagline}
                  </div>
                  <div style={{ fontSize: 17, fontWeight: 700, color: "#ffd700", marginBottom: 8 }}>
                    {c.name}
                  </div>

                  {/* Ability badge */}
                  <div
                    style={{
                      marginBottom: 10,
                      padding: "8px 10px",
                      borderRadius: 8,
                      background: `linear-gradient(135deg, ${c.accentColor}22, rgba(0,0,0,0.35))`,
                      border: `1px solid ${c.accentColor}66`,
                      textAlign: "left",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 6,
                        marginBottom: 4,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 9,
                          letterSpacing: 2,
                          color: "#bbb",
                          textTransform: "uppercase",
                          fontWeight: 700,
                        }}
                      >
                        ✦ Ability
                      </span>
                      <span
                        title={`Scales with characters owned (${ownedCount}/${MAX_OWNED_CHARACTERS})`}
                        style={{
                          fontSize: 9,
                          letterSpacing: 1,
                          color: atMax ? "#7ce0a8" : "#ffd070",
                          fontWeight: 800,
                        }}
                      >
                        {atMax ? "MAX" : `LV ${ownedCount}/${MAX_OWNED_CHARACTERS}`}
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 800,
                        color: c.accentColor,
                        marginBottom: 2,
                      }}
                    >
                      {c.ability.name}
                    </div>
                    <div style={{ fontSize: 10.5, color: "#ddd", lineHeight: 1.35 }}>
                      {c.ability.describe(currentPower)}
                    </div>
                    {!atMax && (
                      <div style={{ fontSize: 9, color: "#888", marginTop: 3, fontStyle: "italic" }}>
                        At full roster: {c.ability.describe(maxPower)}
                      </div>
                    )}
                  </div>

                  {/* Action button */}
                  {isOwned ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setCharacter(c.id);
                      }}
                      disabled={isActive}
                      style={{
                        width: "100%",
                        padding: "8px 10px",
                        fontSize: 11,
                        letterSpacing: 2,
                        fontWeight: 700,
                        textTransform: "uppercase",
                        background: isActive ? "rgba(255,215,0,0.15)" : "rgba(124,224,168,0.18)",
                        color: isActive ? "#ffd700" : "#7ce0a8",
                        border: `1px solid ${isActive ? "#ffd700" : "rgba(124,224,168,0.5)"}`,
                        borderRadius: 6,
                        cursor: isActive ? "default" : "pointer",
                      }}
                    >
                      {isActive ? "✓ Equipped" : "Equip"}
                    </button>
                  ) : !isUnlocked ? (
                    <div
                      style={{
                        padding: "8px 10px",
                        fontSize: 11,
                        letterSpacing: 2,
                        color: "#888",
                        border: "1px dashed rgba(150,150,160,0.3)",
                        borderRadius: 6,
                        textTransform: "uppercase",
                      }}
                    >
                      🔒 Locked
                    </div>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (canBuy) buyCharacter(c.id);
                      }}
                      disabled={!canBuy}
                      style={{
                        width: "100%",
                        padding: "8px 10px",
                        fontSize: 11,
                        letterSpacing: 2,
                        fontWeight: 700,
                        textTransform: "uppercase",
                        background: canBuy
                          ? "linear-gradient(135deg, #d4a96a, #8a6240)"
                          : "rgba(60,60,70,0.5)",
                        color: canBuy ? "#fff" : "#888",
                        border: `1px solid ${canBuy ? "#ffd700" : "rgba(120,120,130,0.4)"}`,
                        borderRadius: 6,
                        cursor: canBuy ? "pointer" : "not-allowed",
                      }}
                    >
                      🪙 Buy · {c.coinPrice.toLocaleString()}
                    </button>
                  )}
                  {!isOwned && isUnlocked && !canAfford && (
                    <div style={{ fontSize: 10, color: "#aa6666", marginTop: 4, letterSpacing: 1 }}>
                      Need {(c.coinPrice - coins).toLocaleString()} more coins
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ───── WEAPON SHOP ───── */}
      <WeaponShopSection />

      {/* ───── CHARACTER PROGRESSION (T09) ───── */}
      <CharacterUpgradePanel />

      </>)}

      {view === "shop" && (<>
      {/* ───── SPIN WHEEL ───── */}
      <section style={sectionStyle}>
        <SectionHeader
          kicker="Wheel of Relics · Daily Reward"
          title="Spin"
          subtitle={`Free spin every ${SPIN_FREE_COOLDOWN_MS / (60 * 60 * 1000)} hours · Pay gems for extras · Win coins, ore, boosts, even unlock characters`}
        />
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: 14,
            maxWidth: 900,
            margin: "0 auto",
            width: "100%",
          }}
        >
          <SpinTile
            badge={freeReady ? "READY" : "COOLDOWN"}
            badgeColor={freeReady ? "#7ce0a8" : "#888"}
            title="Free Spin"
            sub={freeReady ? "Available now" : `Next in ${formatCooldown(freeRemainingMs)}`}
            buttonLabel={freeReady ? "🎰 Spin Free" : "Locked"}
            buttonColor="#7ce0a8"
            disabled={!freeReady || !!pendingSpin}
            onClick={() => trySpin("free")}
          />
          <SpinTile
            badge="GEMS"
            badgeColor="#7ce0ff"
            title="Single Spin"
            sub={`Costs ${SPIN_GEM_COST} 💎 · One spin`}
            buttonLabel={`💎 Spin · ${SPIN_GEM_COST}`}
            buttonColor="#7ce0ff"
            disabled={gems < SPIN_GEM_COST || !!pendingSpin}
            onClick={() => trySpin("paid")}
          />
          <SpinTile
            badge="BULK · STARTER"
            badgeColor="#ffcc77"
            title={`${SPIN_BULK_COUNT}× Spin Pack`}
            sub={`Costs ${SPIN_BULK_GEM_COST} 💎 · Save ${SPIN_GEM_COST * SPIN_BULK_COUNT - SPIN_BULK_GEM_COST} 💎`}
            buttonLabel={`💎 Spin ×${SPIN_BULK_COUNT} · ${SPIN_BULK_GEM_COST}`}
            buttonColor="#ffcc77"
            disabled={gems < SPIN_BULK_GEM_COST || !!pendingSpin}
            onClick={() => spinBulk()}
          />
          {SPIN_TIERS.map((tier) => (
            <SpinTile
              key={tier.count}
              badge={`BULK · ${tier.badge}`}
              badgeColor={tier.badgeColor}
              title={tier.label}
              sub={`Costs ${tier.gemCost.toLocaleString()} 💎 · Save ~${tier.discountPct}% vs single`}
              buttonLabel={`💎 Spin ×${tier.count} · ${tier.gemCost.toLocaleString()}`}
              buttonColor={tier.buttonColor}
              disabled={gems < tier.gemCost || !!pendingSpin}
              onClick={() => spinTier(tier.count, tier.gemCost)}
            />
          ))}
        </div>
        <div
          style={{
            marginTop: 14,
            textAlign: "center",
            fontSize: 11,
            color: "#888",
            letterSpacing: 1,
          }}
        >
          Possible rewards: coins · gems · silver/gold/diamond ore · boost charges · 🌟 mystery character (epic!)
        </div>
      </section>

      </>)}

      {/* Spin modal */}
      {pendingSpin && <SpinWheel onClose={() => { /* modal closes via finishSpin */ }} />}

      {/* Daily rewards modal — auto-opens on first title visit each day. */}
      <Suspense fallback={null}>
        <DailyRewardsModal />
        <RewardToast />
      </Suspense>

      {view === "home" && (<>
      {/* ───── MODE (T05) — difficulty + time-mode selectors ───── */}
      <ModeSection />
      </>)}

      {view === "forge" && (
        <ShopHeader
          onBack={() => setView("home")}
          onPlay={startGame}
          kicker="Off-Road Mines · Crafting"
          title="🔨 Forge"
          accent="#ffcc77"
          kickerColor="#d4a96a"
        />
      )}

      {view === "inventory" && (
        <>
          <ShopHeader
            onBack={() => setView("home")}
            onPlay={startGame}
            kicker="Vault · Read-only"
            title="🎒 Inventory"
            accent="#7ce0a8"
            kickerColor="#9fe0c0"
          />
          <InventoryFullPage />
        </>
      )}

      {view === "forge" && (<>
      {/* ───── FORGE ───── */}
      <section style={sectionStyle}>
        <SectionHeader
          kicker="Off-Road Mines · Crafting"
          title="The Forge"
          subtitle="Run into a glowing gate during play to dive into a silver, gold, or diamond mine — then return here to craft gears and boosts"
        />
        {/* Ore stockpile */}
        <div
          style={{
            display: "flex",
            gap: 12,
            justifyContent: "center",
            flexWrap: "wrap",
            marginBottom: 22,
          }}
        >
          <OreStockpile material="silver" amount={ores.silver} />
          <OreStockpile material="gold" amount={ores.gold} />
          <OreStockpile material="diamond" amount={ores.diamond} />
        </div>

        {/* Gears */}
        <GearLoadoutHeader
          equippedCount={equippedGearIds.length}
          slotCount={gearSlotCount}
          gems={gems}
          onBuySlot={purchaseGearSlot}
        />
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: 14,
            maxWidth: 1100,
            margin: "0 auto 28px",
            width: "100%",
          }}
        >
          {GEARS.map((g) => {
            const isEquipped = equippedGearIds.includes(g.id);
            // "Slots full" only blocks NEW equips — already-equipped gear
            // must always be unequippable to free up a slot.
            const slotsFull =
              !isEquipped && equippedGearIds.length >= gearSlotCount;
            return (
              <GearCard
                key={g.id}
                gear={g}
                owned={ownedGearIds.has(g.id)}
                equipped={isEquipped}
                slotsFull={slotsFull}
                canAfford={canAffordCost(g.cost, ores)}
                onCraft={() => craftGear(g.id)}
                onEquip={() => equipGear(g.id)}
              />
            );
          })}
        </div>

        {/* ReferralSection / FriendsPanel / InventoryPanel removed from
            the Forge — keeping this page strictly to ore-crafted gear &
            boosts. The components themselves still exist for reuse on
            other surfaces if needed later. */}

        {/* Starter Packs (real-money, IAP) live on the dedicated Shop
            view now — keeping the Forge focused on ore-crafted gear &
            boosts so the menu chrome doesn't mix in-game economy with
            real-money purchases. */}

        {/* Boosts */}
        <div
          style={{
            fontSize: 11,
            letterSpacing: 4,
            color: "#ffcc77",
            textTransform: "uppercase",
            textAlign: "center",
            marginBottom: 10,
          }}
        >
          ⚡ Boosts · Auto-Used Next Run
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: 14,
            maxWidth: 1100,
            margin: "0 auto",
            width: "100%",
          }}
        >
          {BOOSTS.map((b) => (
            <BoostCard
              key={b.id}
              boost={b}
              owned={boostInventory[b.id] ?? 0}
              canAfford={canAffordCost(b.cost, ores)}
              onCraft={() => craftBoost(b.id)}
            />
          ))}
        </div>
      </section>

      </>)}

      {view === "home" && (<>
      {/* ───── BIOMES ───── */}
      <section style={sectionStyle}>
        <SectionHeader kicker="Eight Worlds" title="Biomes" subtitle="Randomized — the path shifts every 700 meters" />
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: 16,
            maxWidth: 1100,
            margin: "0 auto",
            width: "100%",
          }}
        >
          {BIOMES.map((b, i) => (
            <div
              key={b.id}
              onClick={() => setSelected({ kind: "biome", data: b })}
              style={{
                borderRadius: 14,
                overflow: "hidden",
                border: "1px solid rgba(212,169,106,0.25)",
                background: "rgba(0,0,0,0.55)",
                boxShadow: "0 4px 16px rgba(0,0,0,0.4)",
                transition: "transform 0.15s, box-shadow 0.15s, border-color 0.15s",
                cursor: "pointer",
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.transform = "translateY(-3px)";
                e.currentTarget.style.borderColor = "rgba(255,215,0,0.65)";
                e.currentTarget.style.boxShadow =
                  "0 8px 24px rgba(0,0,0,0.55), 0 0 24px rgba(255,215,0,0.18)";
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.borderColor = "rgba(212,169,106,0.25)";
                e.currentTarget.style.boxShadow = "0 4px 16px rgba(0,0,0,0.4)";
              }}
            >
              {/* Color preview */}
              <div
                style={{
                  height: 90,
                  background: `linear-gradient(180deg, ${b.skyTop} 0%, ${b.skyHorizon} 70%, ${b.groundColor} 100%)`,
                  position: "relative",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    bottom: 0,
                    left: 0,
                    right: 0,
                    height: 18,
                    background: `linear-gradient(180deg, ${b.trackEdge}, ${b.trackBase})`,
                    borderTop: `1px solid ${b.laneLine}`,
                  }}
                />
              </div>
              <div style={{ padding: "14px 16px" }}>
                <div
                  style={{
                    fontSize: 10,
                    letterSpacing: 3,
                    color: "#888",
                    textTransform: "uppercase",
                    marginBottom: 4,
                  }}
                >
                  Stage {i + 1}
                </div>
                <div style={{ fontSize: 17, fontWeight: 700, color: "#ffd700", marginBottom: 4 }}>
                  {b.name}
                </div>
                <div style={{ fontSize: 12, color: "#aaa", lineHeight: 1.4 }}>
                  {biomeBlurb(b.id)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ───── POWER-UPS ───── */}
      <section style={sectionStyle}>
        <SectionHeader kicker="Relics" title="Power-Ups" subtitle="Grab them mid-run for an edge" />
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 16,
            maxWidth: 1000,
            margin: "0 auto",
            width: "100%",
          }}
        >
          {POWERUPS.map((p) => (
            <div
              key={p.name}
              onClick={() => setSelected({ kind: "powerup", data: p })}
              style={{
                borderRadius: 14,
                padding: "18px 18px",
                background: "rgba(0,0,0,0.55)",
                border: `1px solid ${p.color}55`,
                boxShadow: `0 4px 16px rgba(0,0,0,0.4), 0 0 24px ${p.color}22`,
                display: "flex",
                gap: 14,
                alignItems: "center",
                cursor: "pointer",
                transition: "transform 0.15s, box-shadow 0.15s",
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.transform = "translateY(-3px)";
                e.currentTarget.style.boxShadow = `0 8px 28px rgba(0,0,0,0.55), 0 0 36px ${p.color}66`;
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.boxShadow = `0 4px 16px rgba(0,0,0,0.4), 0 0 24px ${p.color}22`;
              }}
            >
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: "50%",
                  background: `radial-gradient(circle, ${p.color}cc 0%, ${p.color}33 70%, transparent 100%)`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 22,
                  flexShrink: 0,
                }}
              >
                {p.chip}
              </div>
              <div>
                <div style={{ fontSize: 17, fontWeight: 700, color: p.color, marginBottom: 3 }}>
                  {p.name}
                </div>
                <div style={{ fontSize: 12, color: "#bbb", lineHeight: 1.4 }}>{p.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ───── CONTROLS ───── */}
      <section style={sectionStyle}>
        <SectionHeader kicker="How to Play" title="Controls" subtitle="Three ways to run" />
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            gap: 16,
            maxWidth: 1000,
            margin: "0 auto",
            width: "100%",
          }}
        >
          {CONTROL_SCHEMES.map((scheme) => (
            <ControlCard
              key={scheme.id}
              title={scheme.title}
              rows={scheme.rows}
              onClick={() => setSelected({ kind: "control", data: scheme })}
            />
          ))}
        </div>
      </section>

      {/* Leaderboard moved to the top of the home view (right under the
          hero) so high scores are the first thing returning players see.
          The Final CTA below now closes the home flow on its own. */}

      {/* ───── FINAL CTA ───── */}
      <section
        style={{
          ...sectionStyle,
          paddingTop: 40,
          paddingBottom: 80,
          textAlign: "center",
        }}
      >
        <h2
          style={{
            fontSize: 36,
            color: "#ffd700",
            margin: "0 0 18px",
            letterSpacing: 3,
            textShadow: "0 0 20px rgba(255,215,0,0.4)",
          }}
        >
          Ready?
        </h2>
        <button
          onClick={startGame}
          style={{
            background: "linear-gradient(135deg, #d4a96a, #8a6240)",
            color: "#fff",
            border: "2px solid rgba(255,215,0,0.55)",
            borderRadius: 14,
            padding: "16px 56px",
            fontSize: 20,
            fontWeight: 800,
            cursor: "pointer",
            letterSpacing: 4,
            textTransform: "uppercase",
            boxShadow: "0 6px 24px rgba(0,0,0,0.5), 0 0 40px rgba(255,215,0,0.25)",
            minWidth: 220,
            minHeight: 56,
          }}
        >
          ▶ Start Running
        </button>
        <div
          style={{
            marginTop: 32,
            fontSize: 11,
            color: "#666",
            letterSpacing: 3,
            textTransform: "uppercase",
          }}
        >
          Built with React Three Fiber · v1.0
        </div>
        <div style={{ marginTop: 14 }}>
          <button
            onClick={() => setDevModalOpen(true)}
            style={{
              background: "transparent",
              border: "1px solid rgba(124,224,255,0.3)",
              color: developerMode ? "#7ce0a8" : "#7ce0ff",
              borderRadius: 8,
              padding: "6px 14px",
              fontSize: 11,
              letterSpacing: 3,
              textTransform: "uppercase",
              cursor: "pointer",
            }}
          >
            🛠 {developerMode ? "Dev mode active" : "Developer"}
          </button>
        </div>
      </section>

      </>)}

      {/* DEV MODE badge (top-left) — only when developer mode is active. */}
      {developerMode && (
        <div
          style={{
            position: "fixed",
            top: 12,
            left: 12,
            background: "rgba(124,224,168,0.18)",
            border: "1px solid rgba(124,224,168,0.55)",
            color: "#7ce0a8",
            padding: "5px 10px",
            borderRadius: 6,
            fontSize: 10,
            fontWeight: 900,
            letterSpacing: 3,
            zIndex: 50,
            boxShadow: "0 0 12px rgba(124,224,168,0.25)",
          }}
        >
          ⚙ DEV MODE
        </div>
      )}

      <Suspense fallback={null}>
        <DeveloperModal open={devModalOpen} onClose={() => setDevModalOpen(false)} />
      </Suspense>

      {/* ───── DETAIL MODAL ───── */}
      {selected && <DetailModal selection={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────
// Friends panel (LOCAL STUB)
// ──────────────────────────────────────────────────────────────────

function FriendsPanel() {
  const friends = useGameStore((s) => s.friends);
  const addFriendAction = useGameStore((s) => s.addFriend);
  const removeFriend = useGameStore((s) => s.removeFriend);
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const submit = () => {
    setErr(null);
    const res = addFriendAction(name);
    if (res.ok) {
      setName("");
    } else {
      setErr(res.error);
    }
  };

  return (
    <div
      style={{
        padding: "20px 22px",
        borderRadius: 14,
        background: "rgba(0,0,0,0.55)",
        border: "1px solid rgba(255,216,107,0.35)",
        maxWidth: 720,
        margin: "20px auto 0",
      }}
    >
      <div
        style={{
          fontSize: 11,
          letterSpacing: 4,
          color: "#ffd86b",
          textTransform: "uppercase",
          marginBottom: 6,
          textAlign: "center",
        }}
      >
        👥 Friends · {friends.length}/{MAX_FRIENDS}
      </div>
      <div
        style={{
          fontSize: 13,
          color: "#aaa",
          lineHeight: 1.5,
          marginBottom: 14,
          textAlign: "center",
        }}
      >
        Friends fill your team's slots in 2v2v2 / 3v3 race modes.
      </div>

      <div style={{ display: "flex", gap: 10, marginBottom: 12, justifyContent: "center", flexWrap: "wrap" }}>
        <input
          type="text"
          value={name}
          placeholder="Friend's name"
          maxLength={18}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
          style={{
            flex: "1 1 200px",
            minWidth: 160,
            padding: "8px 12px",
            background: "rgba(0,0,0,0.4)",
            border: "1px solid rgba(255,255,255,0.18)",
            borderRadius: 8,
            color: "#fff",
            fontSize: 14,
          }}
        />
        <button
          onClick={submit}
          disabled={friends.length >= MAX_FRIENDS}
          style={{
            background: "rgba(255,216,107,0.18)",
            color: "#ffd86b",
            border: "1px solid rgba(255,216,107,0.5)",
            borderRadius: 8,
            padding: "8px 18px",
            fontSize: 12,
            fontWeight: 800,
            letterSpacing: 2,
            cursor: friends.length >= MAX_FRIENDS ? "not-allowed" : "pointer",
            opacity: friends.length >= MAX_FRIENDS ? 0.4 : 1,
            textTransform: "uppercase",
          }}
        >
          + Add
        </button>
      </div>
      {err && (
        <div style={{ fontSize: 12, color: "#ff8a9c", marginBottom: 10, textAlign: "center" }}>
          {err}
        </div>
      )}

      {friends.length === 0 ? (
        <div
          style={{
            fontSize: 12,
            color: "#666",
            textAlign: "center",
            fontStyle: "italic",
            padding: "8px 0",
          }}
        >
          No friends yet. Add a name to fill your team in 2v2v2 / 3v3.
        </div>
      ) : (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
          {friends.map((f, i) => (
            <div
              key={f.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                background: "rgba(0,0,0,0.45)",
                border: `1px solid ${f.color}66`,
                borderRadius: 999,
                padding: "5px 10px 5px 14px",
                fontSize: 13,
                color: "#fff",
              }}
            >
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: "50%",
                  background: f.color || FRIEND_COLORS[i % FRIEND_COLORS.length],
                }}
              />
              <span style={{ fontWeight: 700 }}>{f.name}</span>
              <button
                onClick={() => removeFriend(f.id)}
                title="Remove friend"
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#888",
                  cursor: "pointer",
                  fontSize: 14,
                  padding: 2,
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <div
        style={{
          marginTop: 12,
          fontSize: 10,
          color: "#7e6f9a",
          lineHeight: 1.4,
          textAlign: "center",
          letterSpacing: 1,
        }}
      >
        ⚠ Local stub — friend names are saved on this device only. Real online
        play needs a backend (matchmaking + presence sync) which isn't shipped yet.
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────
// Inventory snapshot panel
// ──────────────────────────────────────────────────────────────────

function InventoryPanel() {
  const ownedCharacterIds = useGameStore((s) => s.ownedCharacterIds);
  const ownedGearIds = useGameStore((s) => s.ownedGearIds);
  const equippedGearId = useGameStore((s) => s.equippedGearId);
  const boostInventory = useGameStore((s) => s.boostInventory);
  const ores = useGameStore((s) => s.ores);
  const coins = useGameStore((s) => s.coins);
  const gems = useGameStore((s) => s.gems);

  const ownedCharacters = CHARACTERS.filter((c) => ownedCharacterIds.has(c.id));
  const ownedGears = GEARS.filter((g) => ownedGearIds.has(g.id));
  const totalBoosts = BOOSTS.reduce((acc, b) => acc + (boostInventory[b.id] ?? 0), 0);

  const cellStyle: React.CSSProperties = {
    background: "rgba(0,0,0,0.4)",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: 10,
    padding: "10px 12px",
    fontSize: 12,
  };

  return (
    <div
      style={{
        padding: "20px 22px",
        borderRadius: 14,
        background: "rgba(0,0,0,0.55)",
        border: "1px solid rgba(167,139,255,0.35)",
        maxWidth: 720,
        margin: "20px auto 0",
      }}
    >
      <div
        style={{
          fontSize: 11,
          letterSpacing: 4,
          color: "#a78bff",
          textTransform: "uppercase",
          marginBottom: 12,
          textAlign: "center",
        }}
      >
        🎒 Inventory
      </div>

      {/* Currency row */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))",
          gap: 8,
          marginBottom: 12,
        }}
      >
        <div style={cellStyle}>
          <div style={{ fontSize: 10, color: "#888", letterSpacing: 2 }}>COINS</div>
          <div style={{ fontSize: 16, fontWeight: 900, color: "#ffd86b" }}>
            🪙 {coins.toLocaleString()}
          </div>
        </div>
        <div style={cellStyle}>
          <div style={{ fontSize: 10, color: "#888", letterSpacing: 2 }}>GEMS</div>
          <div style={{ fontSize: 16, fontWeight: 900, color: "#a78bff" }}>
            💎 {gems.toLocaleString()}
          </div>
        </div>
        <div style={cellStyle}>
          <div style={{ fontSize: 10, color: "#888", letterSpacing: 2 }}>ORES</div>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#dde6f0" }}>
            🥈 {ores.silver} · 🥇 {ores.gold} · 💎 {ores.diamond}
          </div>
        </div>
      </div>

      {/* Characters */}
      <InventoryRow
        label={`Characters · ${ownedCharacters.length}/${CHARACTERS.length}`}
        empty="No characters owned yet."
        items={ownedCharacters.map((c) => ({
          key: c.id,
          swatch: c.bodyColor,
          name: c.name,
        }))}
      />

      {/* Gear */}
      <InventoryRow
        label={`Gear · ${ownedGears.length}/${GEARS.length}`}
        empty="No gear crafted yet."
        items={ownedGears.map((g) => ({
          key: g.id,
          icon: g.icon,
          name: g.name,
          subtitle: equippedGearId === g.id ? "EQUIPPED" : undefined,
        }))}
      />

      {/* Boosts */}
      <InventoryRow
        label={`Boosts · ${totalBoosts} stockpiled`}
        empty="No boosts in stockpile."
        items={BOOSTS.filter((b) => (boostInventory[b.id] ?? 0) > 0).map((b) => ({
          key: b.id,
          icon: b.icon,
          name: b.name,
          subtitle: `×${boostInventory[b.id]}`,
        }))}
      />
    </div>
  );
}

/**
 * InventoryFullPage — gallery-style read-only vault for the dedicated
 * Inventory view. Distinct from the compact InventoryPanel (which was
 * built to slot inside the Forge) so this page can breathe: bigger
 * currency cards up top, separated section blocks for Characters /
 * Gear / Boosts, and "—/—" progress chips on each header so the
 * player sees collection completeness at a glance. Read-only by
 * design — buying / crafting / equipping all live on their own pages.
 */
function InventoryFullPage() {
  const ownedCharacterIds = useGameStore((s) => s.ownedCharacterIds);
  const ownedGearIds = useGameStore((s) => s.ownedGearIds);
  const equippedGearId = useGameStore((s) => s.equippedGearId);
  const boostInventory = useGameStore((s) => s.boostInventory);
  const ores = useGameStore((s) => s.ores);
  const coins = useGameStore((s) => s.coins);
  const gems = useGameStore((s) => s.gems);

  const ownedCharacters = CHARACTERS.filter((c) => ownedCharacterIds.has(c.id));
  const ownedGears = GEARS.filter((g) => ownedGearIds.has(g.id));
  const ownedBoosts = BOOSTS.filter((b) => (boostInventory[b.id] ?? 0) > 0);
  const totalBoosts = BOOSTS.reduce(
    (acc, b) => acc + (boostInventory[b.id] ?? 0),
    0,
  );

  return (
    <section
      style={{
        maxWidth: 1100,
        margin: "8px auto 60px",
        padding: "0 20px",
        display: "flex",
        flexDirection: "column",
        gap: 28,
      }}
    >
      {/* Currencies — five big cards in a flex/grid that wraps cleanly. */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
          gap: 14,
        }}
      >
        <CurrencyCard
          label="Coins"
          value={coins.toLocaleString()}
          icon="🪙"
          accent="#ffd86b"
        />
        <CurrencyCard
          label="Gems"
          value={gems.toLocaleString()}
          icon="💎"
          accent="#a78bff"
        />
        <CurrencyCard
          label="Silver Ore"
          value={ores.silver.toLocaleString()}
          icon="🥈"
          accent="#cfd6e0"
        />
        <CurrencyCard
          label="Gold Ore"
          value={ores.gold.toLocaleString()}
          icon="🥇"
          accent="#ffd700"
        />
        <CurrencyCard
          label="Diamond Ore"
          value={ores.diamond.toLocaleString()}
          icon="💎"
          accent="#7ce0ff"
        />
      </div>

      {/* Characters block. */}
      <InventorySection
        accent="#a78bff"
        title="Characters"
        count={`${ownedCharacters.length} / ${CHARACTERS.length}`}
        empty="No characters owned yet — earn coins and unlock from the Characters page."
      >
        {ownedCharacters.map((c) => (
          <InventoryTile key={c.id} accent={c.bodyColor}>
            <span
              aria-hidden
              style={{
                width: 26,
                height: 26,
                borderRadius: "50%",
                background: c.bodyColor,
                boxShadow: `0 0 14px ${c.bodyColor}`,
                flexShrink: 0,
              }}
            />
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 800,
                  color: "#f3f3f7",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {c.name}
              </div>
              <div style={{ fontSize: 10, color: "#9ec0c8", letterSpacing: 1 }}>
                Roster
              </div>
            </div>
          </InventoryTile>
        ))}
      </InventorySection>

      {/* Gear block. */}
      <InventorySection
        accent="#ffcc77"
        title="Gear"
        count={`${ownedGears.length} / ${GEARS.length}`}
        empty="No gear crafted yet — head to the Forge to craft from ore."
      >
        {ownedGears.map((g) => {
          const equipped = equippedGearId === g.id;
          return (
            <InventoryTile
              key={g.id}
              accent={equipped ? "#7ce0a8" : "#ffcc77"}
            >
              <span style={{ fontSize: 24 }}>{g.icon}</span>
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 800,
                    color: "#f3f3f7",
                  }}
                >
                  {g.name}
                </div>
                <div
                  style={{
                    fontSize: 10,
                    letterSpacing: 1,
                    color: equipped ? "#7ce0a8" : "#9ec0c8",
                    fontWeight: equipped ? 800 : 500,
                  }}
                >
                  {equipped ? "★ EQUIPPED" : "Stowed"}
                </div>
              </div>
            </InventoryTile>
          );
        })}
      </InventorySection>

      {/* Boosts block — show count chips instead of duplicate tiles. */}
      <InventorySection
        accent="#7ce0ff"
        title="Boosts"
        count={`${totalBoosts} stockpiled`}
        empty="No boosts in stockpile — craft from the Forge."
      >
        {ownedBoosts.map((b) => (
          <InventoryTile key={b.id} accent="#7ce0ff">
            <span style={{ fontSize: 24 }}>{b.icon}</span>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 800,
                  color: "#f3f3f7",
                }}
              >
                {b.name}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: "#7ce0ff",
                  letterSpacing: 1,
                  fontWeight: 700,
                }}
              >
                ×{boostInventory[b.id]}
              </div>
            </div>
          </InventoryTile>
        ))}
      </InventorySection>
    </section>
  );
}

function CurrencyCard({
  label,
  value,
  icon,
  accent,
}: {
  label: string;
  value: string;
  icon: string;
  accent: string;
}) {
  return (
    <div
      style={{
        background: "rgba(8,12,18,0.65)",
        border: `1.5px solid ${accent}55`,
        borderRadius: 14,
        padding: "16px 18px",
        display: "flex",
        alignItems: "center",
        gap: 12,
        boxShadow: `0 0 18px ${accent}22`,
      }}
    >
      <div
        style={{
          fontSize: 28,
          width: 44,
          height: 44,
          borderRadius: 10,
          background: `${accent}1a`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <div style={{ minWidth: 0 }}>
        <div
          style={{
            fontSize: 10,
            letterSpacing: 3,
            color: "#9ec0c8",
            textTransform: "uppercase",
            marginBottom: 2,
          }}
        >
          {label}
        </div>
        <div
          style={{
            fontSize: 22,
            fontWeight: 900,
            color: accent,
            lineHeight: 1.1,
          }}
        >
          {value}
        </div>
      </div>
    </div>
  );
}

function InventorySection({
  title,
  count,
  accent,
  empty,
  children,
}: {
  title: string;
  count: string;
  accent: string;
  empty: string;
  children: React.ReactNode;
}) {
  const childArray = Array.isArray(children) ? children : [children];
  const hasItems = childArray.some((c) => c !== false && c != null);
  return (
    <div
      style={{
        background: "rgba(8,12,18,0.55)",
        border: `1px solid ${accent}3a`,
        borderRadius: 16,
        padding: "20px 22px",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: 12,
          marginBottom: 14,
          flexWrap: "wrap",
        }}
      >
        <div
          style={{
            fontSize: 18,
            fontWeight: 800,
            color: accent,
            letterSpacing: 2,
            textTransform: "uppercase",
          }}
        >
          {title}
        </div>
        <div
          style={{
            fontSize: 11,
            letterSpacing: 2,
            color: "#9ec0c8",
            textTransform: "uppercase",
            background: `${accent}14`,
            border: `1px solid ${accent}55`,
            padding: "4px 10px",
            borderRadius: 999,
            fontWeight: 700,
          }}
        >
          {count}
        </div>
      </div>
      {hasItems ? (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
            gap: 10,
          }}
        >
          {children}
        </div>
      ) : (
        <div
          style={{
            fontSize: 12,
            color: "#788890",
            fontStyle: "italic",
            padding: "10px 4px",
          }}
        >
          {empty}
        </div>
      )}
    </div>
  );
}

function InventoryTile({
  accent,
  children,
}: {
  accent: string;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "10px 12px",
        background: "rgba(0,0,0,0.4)",
        border: `1px solid ${accent}3a`,
        borderRadius: 10,
      }}
    >
      {children}
    </div>
  );
}

function InventoryRow({
  label,
  empty,
  items,
}: {
  label: string;
  empty: string;
  items: {
    key: string;
    name: string;
    icon?: string;
    swatch?: string;
    subtitle?: string;
  }[];
}) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div
        style={{
          fontSize: 10,
          letterSpacing: 3,
          color: "#9ec0c8",
          textTransform: "uppercase",
          marginBottom: 6,
        }}
      >
        {label}
      </div>
      {items.length === 0 ? (
        <div style={{ fontSize: 11, color: "#666", fontStyle: "italic" }}>
          {empty}
        </div>
      ) : (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {items.map((it) => (
            <div
              key={it.key}
              style={{
                background: "rgba(0,0,0,0.4)",
                border: "1px solid rgba(255,255,255,0.12)",
                borderRadius: 8,
                padding: "5px 10px",
                fontSize: 12,
                color: "#ddd",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              {it.icon && <span style={{ fontSize: 16 }}>{it.icon}</span>}
              {it.swatch && (
                <span
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: "50%",
                    background: it.swatch,
                    boxShadow: `0 0 6px ${it.swatch}`,
                  }}
                />
              )}
              <span>{it.name}</span>
              {it.subtitle && (
                <span style={{ fontSize: 10, color: "#7ce0a8", letterSpacing: 1, fontWeight: 700 }}>
                  {it.subtitle}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────
// T05 — Mode-select section (difficulty + time mode pills)
// ──────────────────────────────────────────────────────────────────

/** Run-mode option metadata (drives the SOLO / RACE / MULTIPLAYER pills). */
type RunModeOption = {
  id: "solo" | "race" | "multiplayer" | "team_2v2v2" | "team_3v3" | "boss" | "super_boss" | "explore";
  label: string;
  emoji: string;
  blurb: string;
  color: string;
  group: "individual" | "team";
  disclaimer?: string;
};

const RUN_MODE_OPTIONS: RunModeOption[] = [
  {
    id: "solo",
    label: "Solo",
    emoji: "🏃",
    blurb: "Endless run. No bots, no finish line — chase your own best.",
    color: "#7ce0a8",
    group: "individual",
  },
  {
    id: "race",
    label: "Race",
    emoji: "🏁",
    blurb: "Sprint to 1500m against 5 bots. Podium ceremony at the finish.",
    color: "#ffd86b",
    group: "individual",
  },
  {
    id: "multiplayer",
    label: "Multiplayer",
    emoji: "👥",
    blurb: "Up to 6 players in one race.",
    color: "#a78bff",
    group: "individual",
    disclaimer: "Local stub — bots simulate other players (no online matchmaking yet).",
  },
  {
    id: "explore",
    label: "Explore",
    emoji: "🍻",
    blurb:
      "Chill mode. No game-over. Wander the world, stop at taverns for free drinks and food, and just vibe.",
    color: "#7ce0ff",
    group: "individual",
    disclaimer: "Buffs from tavern items are free — explore mode is for fun, not score chasing.",
  },
  {
    id: "boss",
    label: "Boss",
    emoji: "👹",
    blurb:
      "Forced Hard difficulty. TWO simultaneous snipers, 2× speed bonus, 2× rewards, 2× trap density. The ultimate gauntlet.",
    color: "#ff3344",
    group: "individual",
    disclaimer: "Brutal — bring your best loadout.",
  },
  {
    id: "super_boss",
    label: "Super Boss",
    emoji: "💀",
    blurb:
      "A tier above Boss. THREE staggered snipers (red/purple/gold), 3× speed bonus, 3× rewards, 3× trap density. Almost certainly fatal.",
    color: "#ff0066",
    group: "individual",
    disclaimer: "Suicide run — only attempt with a fully refined loadout.",
  },
  {
    id: "team_2v2v2",
    label: "Team 2v2v2",
    emoji: "🤝",
    blurb: "Three teams of two race for combined-distance gold.",
    color: "#ffd700",
    group: "team",
    disclaimer: "Local stub — your friends list fills your team's slots; opponents are bots.",
  },
  {
    id: "team_3v3",
    label: "Team 3v3",
    emoji: "🛡",
    blurb: "Two teams of three. Best aggregate run wins the cup.",
    color: "#7ce0ff",
    group: "team",
    disclaimer: "Local stub — your friends list fills your team's slots; opponents are bots.",
  },
];

/**
 * Full weapon shop — shown in the Characters tab. Displays all 9 weapons with
 * buy / upgrade / equip actions. Each card shows base stats at current level
 * and a preview of next-level stats when an upgrade is available.
 */
function WeaponShopSection() {
  const coins = useGameStore((s) => s.coins);
  const selectedWeaponId = useGameStore((s) => s.selectedWeaponId);
  const ownedWeaponIds = useGameStore((s) => s.ownedWeaponIds);
  const weaponLevels = useGameStore((s) => s.weaponLevels);
  const setSelectedWeapon = useGameStore((s) => s.setSelectedWeapon);
  const purchaseWeapon = useGameStore((s) => s.purchaseWeapon);
  const upgradeWeapon = useGameStore((s) => s.upgradeWeapon);

  const EFFECT_LABEL: Record<string, string> = {
    burn: "🔥 Burn DOT",
    poison: "☠ Poison DOT",
    chill: "❄ Chill slow",
    none: "",
  };

  return (
    <section
      style={{
        maxWidth: 900,
        margin: "0 auto 36px",
        padding: "0 6px",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          marginBottom: 16,
        }}
      >
        <div
          style={{
            flex: 1,
            height: 1,
            background: "linear-gradient(90deg, transparent, rgba(255,138,138,0.4))",
          }}
        />
        <div
          style={{
            fontSize: 11,
            letterSpacing: 4,
            color: "#ff8a8a",
            textTransform: "uppercase",
            fontWeight: 800,
            whiteSpace: "nowrap",
          }}
        >
          ⚔ Weapon Arsenal
        </div>
        <div
          style={{
            flex: 1,
            height: 1,
            background: "linear-gradient(90deg, rgba(255,138,138,0.4), transparent)",
          }}
        />
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
          gap: 10,
        }}
      >
        {WEAPONS.map((w) => {
          const owned = ownedWeaponIds.has(w.id);
          const equipped = selectedWeaponId === w.id;
          const level = weaponLevels[w.id] ?? 0;
          const stats = getWeaponAtLevel(w, level);
          const maxed = level >= MAX_WEAPON_LEVEL;
          const upgradeCost = maxed ? Infinity : getUpgradeCost(w, level);
          const canAffordBuy = coins >= w.coinPrice;
          const canAffordUpgrade = !maxed && coins >= upgradeCost;
          const nextStats = !maxed ? getWeaponAtLevel(w, level + 1) : null;
          const effectLabel = EFFECT_LABEL[w.effect ?? "none"] ?? "";

          // Tier colour accent
          const tierColor =
            w.coinPrice === 0
              ? "#888"
              : w.coinPrice < 500
                ? "#8db8e2"
                : w.coinPrice < 1000
                  ? "#7cdb8a"
                  : w.coinPrice < 1500
                    ? "#e2a84a"
                    : "#c780f0";

          return (
            <div
              key={w.id}
              style={{
                background: equipped
                  ? "rgba(255,138,138,0.08)"
                  : owned
                    ? "rgba(255,255,255,0.04)"
                    : "rgba(0,0,0,0.45)",
                border: `2px solid ${equipped ? "#ff8a8a" : owned ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.07)"}`,
                borderRadius: 12,
                padding: "12px 14px",
                display: "flex",
                flexDirection: "column",
                gap: 6,
                boxShadow: equipped ? "0 0 20px rgba(255,138,138,0.25)" : "none",
                transition: "border 0.15s, box-shadow 0.15s",
                opacity: owned ? 1 : 0.78,
              }}
            >
              {/* Title row */}
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 22 }}>{w.emoji}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 900,
                      fontSize: 13,
                      letterSpacing: 1,
                      color: equipped ? "#ff8a8a" : "#e8e8e8",
                      textTransform: "uppercase",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {w.name}
                  </div>
                  {/* Level pips */}
                  {owned && (
                    <div style={{ display: "flex", gap: 3, marginTop: 3 }}>
                      {Array.from({ length: MAX_WEAPON_LEVEL }).map((_, i) => (
                        <div
                          key={i}
                          style={{
                            width: 14,
                            height: 4,
                            borderRadius: 2,
                            background: i < level ? tierColor : "rgba(255,255,255,0.14)",
                          }}
                        />
                      ))}
                      <span
                        style={{ fontSize: 9, letterSpacing: 1, color: "#777", marginLeft: 4, lineHeight: "14px" }}
                      >
                        Lv {level}
                      </span>
                    </div>
                  )}
                </div>
                {w.coinPrice > 0 && !owned && (
                  <div
                    style={{
                      fontSize: 9,
                      letterSpacing: 2,
                      color: tierColor,
                      border: `1px solid ${tierColor}55`,
                      borderRadius: 4,
                      padding: "2px 5px",
                      textTransform: "uppercase",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {w.coinPrice >= 2000
                      ? "Legendary"
                      : w.coinPrice >= 1000
                        ? "Epic"
                        : w.coinPrice >= 500
                          ? "Rare"
                          : "Common"}
                  </div>
                )}
                {w.coinPrice === 0 && (
                  <div
                    style={{
                      fontSize: 9,
                      letterSpacing: 2,
                      color: "#888",
                      border: "1px solid #55555555",
                      borderRadius: 4,
                      padding: "2px 5px",
                      textTransform: "uppercase",
                    }}
                  >
                    Free
                  </div>
                )}
              </div>

              {/* Blurb */}
              <div style={{ fontSize: 10, color: "#999", lineHeight: 1.45 }}>{w.blurb}</div>

              {/* Stats row */}
              <div
                style={{
                  display: "flex",
                  gap: 10,
                  fontSize: 11,
                  color: owned ? "#cce" : "#777",
                  fontWeight: 600,
                  letterSpacing: 0.5,
                }}
              >
                <span>⚔ {stats.damage} dmg</span>
                <span>⏱ {stats.cooldownSeconds.toFixed(2)}s cd</span>
                {effectLabel && <span style={{ color: "#e9b85e", fontSize: 10 }}>{effectLabel}</span>}
              </div>

              {/* Next-level preview */}
              {owned && nextStats && (
                <div
                  style={{
                    fontSize: 10,
                    color: "#7acf8e",
                    letterSpacing: 0.5,
                    opacity: 0.85,
                  }}
                >
                  ▲ Lv {level + 1}: {nextStats.damage} dmg · {nextStats.cooldownSeconds.toFixed(2)}s cd
                </div>
              )}
              {owned && maxed && (
                <div
                  style={{ fontSize: 10, color: tierColor, letterSpacing: 1, fontWeight: 700, textTransform: "uppercase" }}
                >
                  ★ Max Level
                </div>
              )}

              {/* Action buttons */}
              <div style={{ display: "flex", gap: 6, marginTop: 4, flexWrap: "wrap" }}>
                {!owned ? (
                  /* Buy */
                  <button
                    onClick={() => purchaseWeapon(w.id)}
                    disabled={!canAffordBuy}
                    style={{
                      flex: 1,
                      padding: "7px 10px",
                      fontSize: 11,
                      fontWeight: 700,
                      letterSpacing: 1.5,
                      textTransform: "uppercase",
                      background: canAffordBuy
                        ? `linear-gradient(135deg, ${tierColor}55, ${tierColor}22)`
                        : "rgba(30,30,40,0.7)",
                      color: canAffordBuy ? "#fff" : "#555",
                      border: `1px solid ${canAffordBuy ? tierColor : "rgba(255,255,255,0.08)"}`,
                      borderRadius: 7,
                      cursor: canAffordBuy ? "pointer" : "not-allowed",
                    }}
                  >
                    🪙 Buy · {w.coinPrice.toLocaleString()}
                  </button>
                ) : (
                  <>
                    {/* Upgrade */}
                    {!maxed && (
                      <button
                        onClick={() => upgradeWeapon(w.id)}
                        disabled={!canAffordUpgrade}
                        style={{
                          flex: 1,
                          padding: "7px 10px",
                          fontSize: 11,
                          fontWeight: 700,
                          letterSpacing: 1,
                          textTransform: "uppercase",
                          background: canAffordUpgrade
                            ? "linear-gradient(135deg, #4a7cdc55, #4a7cdc22)"
                            : "rgba(30,30,40,0.7)",
                          color: canAffordUpgrade ? "#8ab4ff" : "#555",
                          border: `1px solid ${canAffordUpgrade ? "#4a7cdc" : "rgba(255,255,255,0.08)"}`,
                          borderRadius: 7,
                          cursor: canAffordUpgrade ? "pointer" : "not-allowed",
                        }}
                      >
                        ▲ Upgrade · 🪙 {upgradeCost.toLocaleString()}
                      </button>
                    )}
                    {/* Equip */}
                    <button
                      onClick={() => setSelectedWeapon(w.id as WeaponId)}
                      disabled={equipped}
                      style={{
                        flex: equipped ? 1 : "0 0 auto",
                        padding: "7px 12px",
                        fontSize: 11,
                        fontWeight: 700,
                        letterSpacing: 1,
                        textTransform: "uppercase",
                        background: equipped
                          ? "rgba(255,138,138,0.15)"
                          : "rgba(255,255,255,0.07)",
                        color: equipped ? "#ff8a8a" : "#bbb",
                        border: `1px solid ${equipped ? "#ff8a8a55" : "rgba(255,255,255,0.14)"}`,
                        borderRadius: 7,
                        cursor: equipped ? "default" : "pointer",
                      }}
                    >
                      {equipped ? "✓ Equipped" : "Equip"}
                    </button>
                  </>
                )}
              </div>
              {/* "need more coins" micro-hint */}
              {!owned && !canAffordBuy && (
                <div style={{ fontSize: 9, color: "#a05555", letterSpacing: 0.8 }}>
                  Need {(w.coinPrice - coins).toLocaleString()} more 🪙
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ModeSection() {
  const selectedDifficulty = useGameStore((s) => s.selectedDifficulty);
  const selectedTimeMode = useGameStore((s) => s.selectedTimeMode);
  const selectedRunMode = useGameStore((s) => s.selectedRunMode);
  const selectedTeamFill = useGameStore((s) => s.selectedTeamFill);
  const friendsCount = useGameStore((s) => s.friends.length);
  const setSelectedDifficulty = useGameStore((s) => s.setSelectedDifficulty);
  const setSelectedTimeMode = useGameStore((s) => s.setSelectedTimeMode);
  const setSelectedRunMode = useGameStore((s) => s.setSelectedRunMode);
  const setSelectedTeamFill = useGameStore((s) => s.setSelectedTeamFill);
  // Determine whether the player is currently in the "individual" or "team"
  // group based on the persisted run-mode selection. Local-only state — when
  // the player flips the group toggle we snap to a sensible default mode in
  // that group.
  const currentGroup: "individual" | "team" =
    selectedRunMode === "team_2v2v2" || selectedRunMode === "team_3v3"
      ? "team"
      : "individual";
  const switchGroup = (g: "individual" | "team") => {
    if (g === currentGroup) return;
    setSelectedRunMode(g === "team" ? "team_2v2v2" : "race");
  };
  const visibleModes = RUN_MODE_OPTIONS.filter((m) => m.group === currentGroup);
  const sectionStyle: React.CSSProperties = {
    padding: "60px 20px",
    maxWidth: 1200,
    margin: "0 auto",
  };
  return (
    <section style={sectionStyle}>
      <SectionHeader
        kicker="Run Configuration"
        title="Mode"
        subtitle="Pick your difficulty and run length. Hard mode unlocks the sniper but pays out 1.7×"
      />

      {/* Group toggle — INDIVIDUAL vs TEAM */}
      <div
        style={{
          fontSize: 11,
          letterSpacing: 4,
          color: "#9ec0c8",
          textTransform: "uppercase",
          textAlign: "center",
          marginBottom: 10,
        }}
      >
        🏁 Run Mode · race for podium gold
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          gap: 8,
          marginBottom: 16,
        }}
      >
        {(["individual", "team"] as const).map((g) => {
          const sel = currentGroup === g;
          const color = g === "team" ? "#ffd700" : "#7ce0a8";
          return (
            <button
              key={g}
              onClick={() => switchGroup(g)}
              style={{
                padding: "8px 22px",
                background: sel ? `${color}22` : "rgba(0,0,0,0.55)",
                border: `2px solid ${sel ? color : "rgba(255,255,255,0.12)"}`,
                borderRadius: 999,
                color: sel ? color : "#aaa",
                cursor: "pointer",
                fontWeight: 800,
                letterSpacing: 2,
                fontSize: 12,
                textTransform: "uppercase",
                boxShadow: sel ? `0 0 18px ${color}55` : "none",
                transition: "all 0.15s",
              }}
            >
              {g === "team" ? "🤝 Team" : "🏃 Individual"}
            </button>
          );
        })}
      </div>

      {/* Team fill toggle — FRIENDS vs RANDOM (only when team group active) */}
      {currentGroup === "team" && (
        <div style={{ maxWidth: 600, margin: "0 auto 18px" }}>
          <div
            style={{
              fontSize: 10,
              letterSpacing: 3,
              color: "#9ec0c8",
              textTransform: "uppercase",
              textAlign: "center",
              marginBottom: 8,
            }}
          >
            Your team fills with
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              gap: 8,
              marginBottom: 6,
            }}
          >
            {(
              [
                {
                  id: "friends" as const,
                  label: `👥 Friends${friendsCount > 0 ? ` (${friendsCount})` : ""}`,
                  color: "#7ce0ff",
                },
                {
                  id: "random" as const,
                  label: "🎲 Random",
                  color: "#a78bff",
                },
              ]
            ).map((opt) => {
              const sel = selectedTeamFill === opt.id;
              return (
                <button
                  key={opt.id}
                  onClick={() => setSelectedTeamFill(opt.id)}
                  style={{
                    padding: "6px 16px",
                    background: sel ? `${opt.color}22` : "rgba(0,0,0,0.55)",
                    border: `2px solid ${sel ? opt.color : "rgba(255,255,255,0.12)"}`,
                    borderRadius: 999,
                    color: sel ? opt.color : "#aaa",
                    cursor: "pointer",
                    fontWeight: 700,
                    letterSpacing: 1.5,
                    fontSize: 11,
                    transition: "all 0.15s",
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <div
            style={{
              fontSize: 10,
              lineHeight: 1.5,
              color: "#ffb37c",
              textAlign: "center",
              padding: "0 12px",
            }}
          >
            {selectedTeamFill === "friends"
              ? friendsCount > 0
                ? "⚠ Local stub — your saved friends fill your team's slots; remaining racers are bots."
                : "⚠ Add friends below to fill your team. Empty slots stay as bots."
              : "⚠ Local stub — all 6 racers are bots, split evenly across teams."}
          </div>
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 12,
          maxWidth: 900,
          margin: "0 auto 28px",
        }}
      >
        {visibleModes.map((opt) => {
          const sel = selectedRunMode === opt.id;
          return (
            <button
              key={opt.id}
              onClick={() => setSelectedRunMode(opt.id)}
              style={{
                padding: "14px 16px",
                background: sel ? `${opt.color}22` : "rgba(0,0,0,0.55)",
                border: `2px solid ${sel ? opt.color : "rgba(255,255,255,0.12)"}`,
                borderRadius: 14,
                color: sel ? opt.color : "#aaa",
                cursor: "pointer",
                textAlign: "left",
                boxShadow: sel ? `0 0 24px ${opt.color}55` : "none",
                transition: "all 0.15s",
              }}
            >
              <div style={{ fontSize: 20, marginBottom: 4 }}>
                {opt.emoji}{" "}
                <span style={{ fontWeight: 900, letterSpacing: 2 }}>
                  {opt.label.toUpperCase()}
                </span>
              </div>
              <div style={{ fontSize: 12, color: "#bbb", lineHeight: 1.4, marginBottom: 6 }}>
                {opt.blurb}
              </div>
              {opt.disclaimer && (
                <div
                  style={{
                    fontSize: 10,
                    lineHeight: 1.4,
                    color: "#ffb37c",
                    background: "rgba(255,179,124,0.1)",
                    border: "1px solid rgba(255,179,124,0.3)",
                    borderRadius: 6,
                    padding: "4px 6px",
                    marginTop: 4,
                  }}
                >
                  ⚠ {opt.disclaimer}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Weapon loadout hint — full shop is in the Characters tab. */}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 14,
          maxWidth: 900,
          margin: "0 auto 24px",
        }}
      >
        {DIFFICULTIES.map((d: Difficulty) => {
          const def = DIFFICULTY_DEFS[d];
          const sel = selectedDifficulty === d;
          return (
            <button
              key={d}
              onClick={() => setSelectedDifficulty(d)}
              style={{
                padding: "14px 16px",
                background: sel ? `${def.color}22` : "rgba(0,0,0,0.55)",
                border: `2px solid ${sel ? def.color : "rgba(255,255,255,0.12)"}`,
                borderRadius: 14,
                color: sel ? def.color : "#aaa",
                cursor: "pointer",
                textAlign: "left",
                boxShadow: sel ? `0 0 24px ${def.color}55` : "none",
                transition: "all 0.15s",
              }}
            >
              <div style={{ fontSize: 22, marginBottom: 4 }}>
                {def.icon} <span style={{ fontWeight: 900, letterSpacing: 2 }}>{def.label.toUpperCase()}</span>
              </div>
              <div style={{ fontSize: 12, color: "#bbb", lineHeight: 1.4, marginBottom: 8 }}>
                {def.blurb}
              </div>
              <div style={{ fontSize: 10, letterSpacing: 1, color: sel ? def.color : "#777" }}>
                {Math.round(def.speedMult * 100)}% speed · {Math.round(def.rewardMult * 100)}% rewards
                {def.sniperEnabled ? " · 🎯 sniper" : ""}
              </div>
            </button>
          );
        })}
      </div>

      <div
        style={{
          fontSize: 11,
          letterSpacing: 4,
          color: "#9ec0c8",
          textTransform: "uppercase",
          textAlign: "center",
          marginBottom: 10,
        }}
      >
        ⏱ Time Mode · {Math.round(0.25 * 100)}% bonus on completion
      </div>
      <div
        style={{
          display: "flex",
          gap: 10,
          justifyContent: "center",
          flexWrap: "wrap",
          maxWidth: 900,
          margin: "0 auto",
        }}
      >
        {TIME_MODES.map((t: TimeMode) => {
          const def = TIME_MODE_DEFS[t];
          const sel = selectedTimeMode === t;
          return (
            <button
              key={t}
              onClick={() => setSelectedTimeMode(t)}
              style={{
                minWidth: 130,
                padding: "12px 18px",
                background: sel ? `${def.color}22` : "rgba(0,0,0,0.55)",
                border: `2px solid ${sel ? def.color : "rgba(255,255,255,0.12)"}`,
                borderRadius: 12,
                color: sel ? def.color : "#aaa",
                cursor: "pointer",
                fontSize: 14,
                fontWeight: 800,
                letterSpacing: 2,
                boxShadow: sel ? `0 0 18px ${def.color}55` : "none",
              }}
            >
              {def.label.toUpperCase()}
              <div style={{ fontSize: 10, color: "#888", marginTop: 4, letterSpacing: 1, fontWeight: 500 }}>
                {def.blurb}
              </div>
            </button>
          );
        })}
      </div>

      <ProximitySettingsPanel />
      <UserSettingsPanel />
      {/* Real-money pack panels (PackStorePanel / LegendPackPanel /
          ForgeExpansionPanel / UltimateUnlockPanel) live on the
          dedicated Shop view now — character upgrades stay focused on
          coin/ore progression so the menu doesn't mix in-game economy
          with USD purchases. */}
    </section>
  );
}

// ──────────────────────────────────────────────────────────────────
// Real-money pack store (LOCAL STUB — see src/game/packs.ts header).
// Three tiers grant a permanent mythical-beast spawn boost. The
// "Buy" button is a local stub for now; real Stripe wiring will go
// here once the integration is connected.
// ──────────────────────────────────────────────────────────────────
function PackStorePanel() {
  const purchases = useGameStore((s) => s.purchases);
  const purchasePack = useGameStore((s) => s.purchasePack);
  const ownedIds = new Set(purchases.map((p) => p.id));
  return (
    <div
      style={{
        marginTop: 24,
        padding: "18px 20px",
        maxWidth: 720,
        marginLeft: "auto",
        marginRight: "auto",
        background: "rgba(8,12,18,0.55)",
        border: "1px solid rgba(252, 211, 77, 0.3)",
        borderRadius: 14,
      }}
    >
      <div
        style={{
          fontSize: 11,
          letterSpacing: 4,
          color: "#fcd34d",
          textTransform: "uppercase",
          textAlign: "center",
          marginBottom: 6,
        }}
      >
        ✦ Mythical-Beast Packs
      </div>
      <div
        style={{
          fontSize: 11,
          color: "#9ec0c8",
          textAlign: "center",
          marginBottom: 14,
          fontStyle: "italic",
        }}
      >
        Each pack permanently boosts your in-run mythical-beast spawn rate.
        Purchases stack to the highest tier owned.
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 10,
        }}
      >
        {PACK_DEFS.filter(
          // Exclude the Ultimate Unlock (its own panel below), any
          // limited-edition character SKUs (Legend pack has its own panel),
          // AND the Forge Expansion Kit (also its own panel) so the
          // mythical-beast grid stays focused on the spawn-boost tiers only.
          (p) =>
            !p.unlocksEverything &&
            !p.isLimitedEdition &&
            !p.unlocksAllGearSlots,
        ).map((p) => {
          const owned = ownedIds.has(p.id);
          return (
            <div
              key={p.id}
              style={{
                padding: 12,
                background: owned ? `${p.color}22` : "rgba(0,0,0,0.35)",
                border: `1px solid ${owned ? p.color : "rgba(255,255,255,0.12)"}`,
                borderRadius: 12,
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              {p.isLimitedEdition && (
                <div
                  style={{
                    alignSelf: "flex-start",
                    fontSize: 9,
                    letterSpacing: 2,
                    padding: "2px 8px",
                    background: p.color,
                    color: "#1a1100",
                    borderRadius: 999,
                    fontWeight: 900,
                    textTransform: "uppercase",
                  }}
                >
                  ★ Limited Edition
                </div>
              )}
              <div style={{ fontWeight: 800, fontSize: 14, color: p.color }}>
                {p.label}
              </div>
              <div style={{ fontSize: 11, color: "#cfeff7", lineHeight: 1.4 }}>
                {p.blurb}
              </div>
              {(p.bonusGems ?? 0) > 0 && (
                <div style={{ fontSize: 11, color: "#7ce0ff", fontWeight: 700 }}>
                  💎 +{p.bonusGems} Gems included
                </div>
              )}
              <div style={{ fontSize: 12, color: "#fff", fontWeight: 700 }}>
                ${p.priceUsd.toFixed(2)}
              </div>
              <button
                disabled={owned}
                onClick={() => purchasePack(p.id)}
                style={{
                  padding: "8px 10px",
                  background: owned ? "rgba(255,255,255,0.08)" : p.color,
                  color: owned ? "#9ec0c8" : "#0a0a0e",
                  border: "none",
                  borderRadius: 8,
                  fontWeight: 800,
                  cursor: owned ? "default" : "pointer",
                }}
              >
                {owned ? "✓ Owned" : "Buy (stub)"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────
// Legend Pack — dedicated panel for the limited-edition character SKU.
// Lives between the mythical-beast grid and the Ultimate Unlock panel
// so the shop reads as: spawn-boost tiers → exclusive character →
// "have it all" capstone. Same `purchasePack` action wires it up.
// ──────────────────────────────────────────────────────────────────
function LegendPackPanel() {
  const purchases = useGameStore((s) => s.purchases);
  const purchasePack = useGameStore((s) => s.purchasePack);
  // Pick the first limited-edition pack (currently just "The Legend").
  // Future limited drops can either get their own panel or rotate through
  // this one.
  const pack = PACK_DEFS.find(
    (p) => p.isLimitedEdition && !p.unlocksEverything,
  );
  if (!pack) return null;
  const owned = purchases.some((p) => p.id === pack.id);
  return (
    <div
      style={{
        marginTop: 24,
        padding: "20px 22px",
        maxWidth: 720,
        marginLeft: "auto",
        marginRight: "auto",
        background:
          "linear-gradient(135deg, rgba(255,215,107,0.16), rgba(255,90,207,0.10))",
        border: `2px solid ${pack.color}`,
        borderRadius: 16,
        boxShadow: `0 0 28px ${pack.color}33, inset 0 0 20px rgba(0,0,0,0.4)`,
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 12,
          right: 14,
          fontSize: 9,
          letterSpacing: 3,
          padding: "3px 10px",
          background: pack.color,
          color: "#1a1100",
          borderRadius: 999,
          fontWeight: 900,
          textTransform: "uppercase",
        }}
      >
        ★ Limited Edition
      </div>
      <div
        style={{
          fontSize: 11,
          letterSpacing: 5,
          color: pack.color,
          textTransform: "uppercase",
          marginBottom: 6,
        }}
      >
        ✦ Exclusive Character
      </div>
      <div
        style={{
          fontSize: 22,
          fontWeight: 900,
          color: "#fff",
          letterSpacing: 1,
          marginBottom: 8,
        }}
      >
        {pack.label}
      </div>
      <div
        style={{
          fontSize: 12,
          color: "#cfeff7",
          lineHeight: 1.6,
          marginBottom: 14,
        }}
      >
        {pack.blurb}
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
          gap: 8,
          marginBottom: 16,
          fontSize: 11,
          color: "#9ec0c8",
        }}
      >
        <div>★ Unlocks The Legend</div>
        <div>✦ +500% coin pickups</div>
        <div>✦ +50% mythical spawns</div>
        {(pack.bonusGems ?? 0) > 0 && <div>💎 +{pack.bonusGems} gems</div>}
        {pack.bonusCoins > 0 && (
          <div>🪙 +{pack.bonusCoins.toLocaleString()} coins</div>
        )}
        <div>✦ Sold ONLY here</div>
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div
          style={{
            fontSize: 26,
            fontWeight: 900,
            color: "#fff",
            letterSpacing: 1,
          }}
        >
          ${pack.priceUsd.toFixed(2)}
        </div>
        <button
          disabled={owned}
          onClick={() => purchasePack(pack.id)}
          style={{
            padding: "12px 26px",
            background: owned ? "rgba(255,255,255,0.08)" : pack.color,
            color: owned ? "#9ec0c8" : "#1a1100",
            border: "none",
            borderRadius: 10,
            fontWeight: 900,
            fontSize: 13,
            letterSpacing: 2,
            textTransform: "uppercase",
            cursor: owned ? "default" : "pointer",
            boxShadow: owned ? "none" : `0 0 20px ${pack.color}88`,
          }}
        >
          {owned ? "✓ Owned — Legend Unlocked" : "Buy (stub) · Unlock The Legend"}
        </button>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────
// Forge Expansion Kit — dedicated panel for the gear-slot expansion
// pack. Sits between the Legend pack and the Ultimate Unlock so the
// shop reads: spawn-boost tiers → exclusive character → loadout
// expansion → "have it all" capstone. Wired through the same
// `purchasePack` action — see the `unlocksAllGearSlots` branch.
// ──────────────────────────────────────────────────────────────────
function ForgeExpansionPanel() {
  const purchases = useGameStore((s) => s.purchases);
  const purchasePack = useGameStore((s) => s.purchasePack);
  const gearSlotCount = useGameStore((s) => s.gearSlotCount);
  const pack = PACK_DEFS.find((p) => p.unlocksAllGearSlots);
  if (!pack) return null;
  const owned = purchases.some((p) => p.id === pack.id);
  const slotsMaxed = gearSlotCount >= 6;
  return (
    <div
      style={{
        marginTop: 24,
        padding: "20px 22px",
        maxWidth: 720,
        marginLeft: "auto",
        marginRight: "auto",
        background:
          "linear-gradient(135deg, rgba(168,196,255,0.18), rgba(120,140,200,0.10))",
        border: `2px solid ${pack.color}`,
        borderRadius: 16,
        boxShadow: `0 0 28px ${pack.color}33, inset 0 0 20px rgba(0,0,0,0.4)`,
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 12,
          right: 14,
          fontSize: 9,
          letterSpacing: 3,
          padding: "3px 10px",
          background: pack.color,
          color: "#0a1428",
          borderRadius: 999,
          fontWeight: 900,
          textTransform: "uppercase",
        }}
      >
        ⚙ Loadout Boost
      </div>
      <div
        style={{
          fontSize: 11,
          letterSpacing: 5,
          color: pack.color,
          textTransform: "uppercase",
          marginBottom: 6,
        }}
      >
        ✦ Gear Slot Expansion
      </div>
      <div
        style={{
          fontSize: 22,
          fontWeight: 900,
          color: "#fff",
          letterSpacing: 1,
          marginBottom: 8,
        }}
      >
        {pack.label}
      </div>
      <div
        style={{
          fontSize: 12,
          color: "#cfeff7",
          lineHeight: 1.6,
          marginBottom: 14,
        }}
      >
        {pack.blurb}
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
          gap: 8,
          marginBottom: 16,
          fontSize: 11,
          color: "#9ec0c8",
        }}
      >
        <div>⚙ Unlocks all 6 gear slots</div>
        <div>✦ Stack every gear effect</div>
        <div>✦ Skip the gem grind</div>
        {(pack.bonusGems ?? 0) > 0 && <div>💎 +{pack.bonusGems} gems</div>}
        <div>♾ Permanent — one purchase</div>
        <div>★ Currently: {gearSlotCount} / 6 slots</div>
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div
          style={{
            fontSize: 26,
            fontWeight: 900,
            color: "#fff",
            letterSpacing: 1,
          }}
        >
          ${pack.priceUsd.toFixed(2)}
        </div>
        <button
          disabled={owned || slotsMaxed}
          onClick={() => purchasePack(pack.id)}
          style={{
            padding: "12px 26px",
            background:
              owned || slotsMaxed ? "rgba(255,255,255,0.08)" : pack.color,
            color: owned || slotsMaxed ? "#9ec0c8" : "#0a1428",
            border: "none",
            borderRadius: 10,
            fontWeight: 900,
            fontSize: 13,
            letterSpacing: 2,
            textTransform: "uppercase",
            cursor: owned || slotsMaxed ? "default" : "pointer",
            boxShadow: owned || slotsMaxed ? "none" : `0 0 20px ${pack.color}88`,
          }}
        >
          {owned
            ? "✓ Owned — All Slots Unlocked"
            : slotsMaxed
              ? "✓ All 6 Slots Already Unlocked"
              : "Buy (stub) · Unlock All 6 Slots"}
        </button>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────
// Ultimate Unlock — its own dedicated section of the shop, separate
// from the mythical-beast pack grid. Lives below the pack grid so it
// reads as a "and one more thing" capstone offer. Same `purchasePack`
// action wires it up — see the `unlocksEverything` branch in the store.
// ──────────────────────────────────────────────────────────────────
function UltimateUnlockPanel() {
  const purchases = useGameStore((s) => s.purchases);
  const purchasePack = useGameStore((s) => s.purchasePack);
  const pack = PACK_DEFS.find((p) => p.unlocksEverything);
  if (!pack) return null;
  const owned = purchases.some((p) => p.id === pack.id);
  return (
    <div
      style={{
        marginTop: 24,
        padding: "22px 24px",
        maxWidth: 720,
        marginLeft: "auto",
        marginRight: "auto",
        background:
          "linear-gradient(135deg, rgba(124,224,168,0.18), rgba(124,168,255,0.12))",
        border: `2px solid ${pack.color}`,
        borderRadius: 16,
        boxShadow: `0 0 32px ${pack.color}33, inset 0 0 24px rgba(0,0,0,0.4)`,
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 12,
          right: 14,
          fontSize: 9,
          letterSpacing: 3,
          padding: "3px 10px",
          background: pack.color,
          color: "#0a1a12",
          borderRadius: 999,
          fontWeight: 900,
          textTransform: "uppercase",
        }}
      >
        ◆ Whale Tier
      </div>
      <div
        style={{
          fontSize: 11,
          letterSpacing: 5,
          color: pack.color,
          textTransform: "uppercase",
          marginBottom: 6,
        }}
      >
        ✦ Ultimate Unlock
      </div>
      <div
        style={{
          fontSize: 24,
          fontWeight: 900,
          color: "#fff",
          letterSpacing: 1,
          marginBottom: 8,
        }}
      >
        {pack.label}
      </div>
      <div
        style={{
          fontSize: 12,
          color: "#cfeff7",
          lineHeight: 1.6,
          marginBottom: 14,
        }}
      >
        {pack.blurb}
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
          gap: 8,
          marginBottom: 16,
          fontSize: 11,
          color: "#9ec0c8",
        }}
      >
        <div>✦ Every standard character</div>
        <div>✦ Every gear piece</div>
        <div>✦ All boosts stockpiled</div>
        <div>✦ Every other pack owned</div>
        <div>✦ Max coins, gems, ores</div>
        <div>✦ Every owned stat maxed</div>
      </div>
      {/* Honesty disclosure — The Legend is the one entitlement this pack
          deliberately does NOT grant, since it's sold exclusively through
          its own SKU. Calling that out up-front avoids buyer surprise. */}
      <div
        style={{
          marginBottom: 16,
          padding: "10px 12px",
          background: "rgba(255,215,107,0.08)",
          border: "1px dashed rgba(255,215,107,0.45)",
          borderRadius: 8,
          fontSize: 11,
          color: "#ffd76b",
          lineHeight: 1.5,
        }}
      >
        ★ <strong>Does not include The Legend.</strong> The limited-edition
        character is sold exclusively through its own pack above and is the
        only entitlement this bundle leaves out.
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div
          style={{
            fontSize: 28,
            fontWeight: 900,
            color: "#fff",
            letterSpacing: 1,
          }}
        >
          ${pack.priceUsd.toFixed(2)}
        </div>
        <button
          disabled={owned}
          onClick={() => purchasePack(pack.id)}
          style={{
            padding: "12px 28px",
            background: owned ? "rgba(255,255,255,0.08)" : pack.color,
            color: owned ? "#9ec0c8" : "#0a1a12",
            border: "none",
            borderRadius: 10,
            fontWeight: 900,
            fontSize: 14,
            letterSpacing: 2,
            textTransform: "uppercase",
            cursor: owned ? "default" : "pointer",
            boxShadow: owned ? "none" : `0 0 20px ${pack.color}88`,
          }}
        >
          {owned ? "✓ Owned — All Unlocked" : "Buy (stub) · Unlock Everything"}
        </button>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────
// Proximity-alert preferences (master toggle + per-category opt-in).
// ──────────────────────────────────────────────────────────────────
/**
 * UserSettingsPanel — generic input/accessibility prefs.
 *
 * Lives next to the proximity-alerts panel under the "Settings" tab. All
 * changes write through to localStorage immediately via the store actions
 * (no separate "save" button), matching the pattern of every other pref
 * block in this screen.
 */
/**
 * Wipe every Relic Rush save key from localStorage and reload. Save keys
 * use one of two prefixes historically — the kebab-case "relic-rush-" and
 * the camelCase "relicRush." namespace — so we scan for both. After the
 * wipe we hard-reload the page so the Zustand store re-initializes from a
 * fully empty slate (rather than trying to surgically reset every slice
 * by hand and risk leaving stale in-memory state behind).
 */
function wipeAllSaveData() {
  if (typeof window === "undefined") return;
  try {
    const ls = window.localStorage;
    const toDelete: string[] = [];
    for (let i = 0; i < ls.length; i++) {
      const key = ls.key(i);
      if (!key) continue;
      if (key.startsWith("relic-rush") || key.startsWith("relicRush")) {
        toDelete.push(key);
      }
    }
    for (const key of toDelete) ls.removeItem(key);
  } catch {
    // localStorage may be unavailable (private mode etc.) — fall through
    // to the reload anyway so at least in-memory state resets.
  }
  window.location.reload();
}

export function UserSettingsPanel() {
  const userSettings = useGameStore((s) => s.userSettings);
  const setCursorSpeed = useGameStore((s) => s.setCursorSpeed);
  const setHapticEnabled = useGameStore((s) => s.setHapticEnabled);
  const setGyroEnabled = useGameStore((s) => s.setGyroEnabled);
  const setThemeMode = useGameStore((s) => s.setThemeMode);
  // Push the saved theme onto <html data-theme> on first mount, so a
  // page reload restores the player's last choice before the first paint
  // hits the screen. Idempotent — no-op if the attribute already matches.
  useEffect(() => {
    applyThemeToDocument(userSettings.themeMode);
  }, [userSettings.themeMode]);
  // Two-tap confirm gate so a stray click can't nuke the player's progress.
  const [confirmingWipe, setConfirmingWipe] = useState(false);
  // Auto-cancel the armed state after 5s if the player walks away.
  useEffect(() => {
    if (!confirmingWipe) return;
    const t = window.setTimeout(() => setConfirmingWipe(false), 5000);
    return () => window.clearTimeout(t);
  }, [confirmingWipe]);

  const rowStyle: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "10px 14px",
    background: "rgba(0,0,0,0.35)",
    border: "1.5px solid rgba(212,169,106,0.25)",
    borderRadius: 10,
    marginBottom: 8,
  };
  const labelStyle: React.CSSProperties = {
    color: "#ffd700",
    fontSize: 14,
    fontWeight: 700,
    letterSpacing: 1,
  };
  const blurbStyle: React.CSSProperties = {
    color: "#9ec0c8",
    fontSize: 11,
    marginTop: 3,
  };

  return (
    <div style={{ marginTop: 18 }}>
      <div
        style={{
          color: "#d4a96a",
          fontSize: 12,
          letterSpacing: 3,
          textTransform: "uppercase",
          marginBottom: 8,
          fontWeight: 700,
        }}
      >
        Input & Feedback
      </div>

      {/* Cursor / swipe sensitivity */}
      <div style={rowStyle}>
        <div style={{ flex: 1 }}>
          <div style={labelStyle}>Cursor / Swipe Speed</div>
          <div style={blurbStyle}>
            Lower = bigger swipes needed. Higher = twitchier ({userSettings.cursorSpeed.toFixed(2)}×)
          </div>
        </div>
        <input
          type="range"
          min={0.5}
          max={2.0}
          step={0.05}
          value={userSettings.cursorSpeed}
          onChange={(e) => setCursorSpeed(Number(e.target.value))}
          style={{ width: 140, accentColor: "#ffd700" }}
        />
      </div>

      {/* Haptic feedback */}
      <div style={rowStyle}>
        <div style={{ flex: 1 }}>
          <div style={labelStyle}>Haptic Feedback</div>
          <div style={blurbStyle}>
            Buzz on hits, pickups, and big events (mobile only).
          </div>
        </div>
        <Toggle
          on={userSettings.hapticEnabled}
          onChange={() => setHapticEnabled(!userSettings.hapticEnabled)}
        />
      </div>

      {/* Gyro mode */}
      <div style={rowStyle}>
        <div style={{ flex: 1 }}>
          <div style={labelStyle}>Gyro Mode (Tilt)</div>
          <div style={blurbStyle}>
            Tilt phone forward to slide, back to jump, sideways to switch lanes.
          </div>
        </div>
        <Toggle
          on={userSettings.gyroEnabled}
          onChange={() => setGyroEnabled(!userSettings.gyroEnabled)}
        />
      </div>

      {/* Theme — dark / light. Honest disclosure: only menu chrome
          changes; the in-run 3D scene keeps its own art direction. */}
      <div style={rowStyle}>
        <div style={{ flex: 1 }}>
          <div style={labelStyle}>
            {userSettings.themeMode === "light" ? "☀ Light" : "🌙 Dark"} Theme
          </div>
          <div style={blurbStyle}>
            Toggles the menu / HUD chrome between the temple-night dark
            theme and a parchment-light theme. The 3D gameplay scene
            (sky, biomes, lighting) is unaffected.
          </div>
        </div>
        <Toggle
          on={userSettings.themeMode === "light"}
          onChange={() =>
            setThemeMode(userSettings.themeMode === "light" ? "dark" : "light")
          }
        />
      </div>

      {/* ── Danger zone ── full save-data wipe with two-tap confirm.
          Lives at the bottom of the settings panel intentionally so a
          curious tap can't reach it before the player has read the rest. */}
      <div
        style={{
          marginTop: 22,
          padding: "14px 16px",
          background: "rgba(120,30,30,0.18)",
          border: "1.5px dashed rgba(255,90,90,0.55)",
          borderRadius: 12,
        }}
      >
        <div
          style={{
            color: "#ff8a8a",
            fontSize: 12,
            letterSpacing: 3,
            textTransform: "uppercase",
            fontWeight: 800,
            marginBottom: 6,
          }}
        >
          ⚠ Danger Zone
        </div>
        <div
          style={{
            color: "#f8d4d4",
            fontSize: 11,
            lineHeight: 1.55,
            marginBottom: 12,
          }}
        >
          <strong>Delete all gameplay data.</strong> Wipes every save on
          this device — coins, gems, ores, characters, gear, refinement
          levels, equipped loadout, boost inventory, packs, missions,
          daily streak, spin cooldown, friends, top scores, settings, and
          tutorial progress. This is permanent and cannot be undone. The
          page will reload immediately afterwards.
        </div>
        <button
          onClick={() => {
            if (confirmingWipe) {
              wipeAllSaveData();
            } else {
              setConfirmingWipe(true);
            }
          }}
          style={{
            width: "100%",
            padding: "10px 14px",
            fontSize: 12,
            letterSpacing: 2,
            fontWeight: 800,
            textTransform: "uppercase",
            background: confirmingWipe
              ? "linear-gradient(135deg, #ff5a5a, #8a1a1a)"
              : "rgba(255,90,90,0.12)",
            color: confirmingWipe ? "#fff" : "#ff8a8a",
            border: `1.5px solid ${confirmingWipe ? "#ff5a5a" : "rgba(255,90,90,0.55)"}`,
            borderRadius: 8,
            cursor: "pointer",
            boxShadow: confirmingWipe
              ? "0 0 16px rgba(255,90,90,0.45)"
              : "none",
          }}
        >
          {confirmingWipe
            ? "⚠ Tap again to permanently delete everything"
            : "🗑 Delete All Gameplay Data"}
        </button>
      </div>
    </div>
  );
}

function Toggle({ on, onChange }: { on: boolean; onChange: () => void }) {
  return (
    <button
      onClick={onChange}
      aria-pressed={on}
      style={{
        width: 52,
        height: 28,
        borderRadius: 14,
        background: on ? "#ffd700" : "rgba(255,255,255,0.18)",
        border: "1.5px solid rgba(212,169,106,0.55)",
        position: "relative",
        cursor: "pointer",
        transition: "background 0.15s",
      }}
    >
      <span
        style={{
          position: "absolute",
          top: 2,
          left: on ? 26 : 2,
          width: 22,
          height: 22,
          borderRadius: "50%",
          background: on ? "#1a0f08" : "#fff",
          transition: "left 0.15s",
        }}
      />
    </button>
  );
}

export function ProximitySettingsPanel() {
  const settings = useGameStore((s) => s.proximitySettings);
  const setEnabled = useGameStore((s) => s.setProximityEnabled);
  const setCategory = useGameStore((s) => s.setProximityCategory);
  return (
    <div
      style={{
        marginTop: 36,
        padding: "18px 20px",
        maxWidth: 720,
        marginLeft: "auto",
        marginRight: "auto",
        background: "rgba(8,12,18,0.55)",
        border: "1px solid rgba(124, 224, 255, 0.25)",
        borderRadius: 14,
      }}
    >
      <div
        style={{
          fontSize: 11,
          letterSpacing: 4,
          color: "#9ec0c8",
          textTransform: "uppercase",
          textAlign: "center",
          marginBottom: 12,
        }}
      >
        ⚠ Proximity Alerts
      </div>

      {/* Master enable checkbox */}
      <label
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          cursor: "pointer",
          padding: "8px 10px",
          background: settings.enabled ? "rgba(124,224,255,0.08)" : "transparent",
          border: `1px solid ${settings.enabled ? "rgba(124,224,255,0.4)" : "rgba(255,255,255,0.1)"}`,
          borderRadius: 10,
          marginBottom: 12,
        }}
      >
        <input
          type="checkbox"
          checked={settings.enabled}
          onChange={(e) => setEnabled(e.target.checked)}
          style={{ width: 18, height: 18, cursor: "pointer" }}
        />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: settings.enabled ? "#7ce0ff" : "#cfeff7" }}>
            Warn me about incoming items
          </div>
          <div style={{ fontSize: 11, color: "#9ec0c8", marginTop: 2 }}>
            Shows a small heads-up panel during a run with the next few
            boosts and hazards ahead.
          </div>
        </div>
      </label>

      {/* Per-category opt-in (greyed when master is off) */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          gap: 8,
          opacity: settings.enabled ? 1 : 0.45,
          pointerEvents: settings.enabled ? "auto" : "none",
        }}
      >
        {PROXIMITY_CATEGORY_DEFS.map((def) => {
          const on = settings.categories[def.id];
          return (
            <label
              key={def.id}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 8,
                padding: "8px 10px",
                background: on ? `${def.color}18` : "rgba(0,0,0,0.35)",
                border: `1px solid ${on ? `${def.color}66` : "rgba(255,255,255,0.1)"}`,
                borderRadius: 10,
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={on}
                onChange={(e) => setCategory(def.id, e.target.checked)}
                style={{ width: 16, height: 16, marginTop: 2, cursor: "pointer" }}
              />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: on ? def.color : "#cfeff7" }}>
                  {def.emoji} {def.label}
                </div>
                <div style={{ fontSize: 10, color: "#9ec0c8", marginTop: 2, lineHeight: 1.4 }}>
                  {def.blurb}
                </div>
              </div>
            </label>
          );
        })}
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────
// T08 — Referral code (LOCAL STUB)
// ──────────────────────────────────────────────────────────────────

function ReferralSection() {
  const [myCode] = useState(() => getMyReferralCode());
  const [friendCode, setFriend] = useState<string | null>(() => loadFriendCode());
  const [network, setNetwork] = useState<NetworkEntry[]>(() => loadReferralNetwork());
  const [input, setInput] = useState("");
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = () => {
    setErr(null);
    const norm = normalizeCode(input);
    if (!norm) {
      setErr("Code looks invalid. Try a 4–12 char alphanumeric.");
      return;
    }
    if (norm === myCode) {
      setErr("You can't refer yourself.");
      return;
    }
    if (friendCode) {
      setErr("You've already redeemed a referral code on this device.");
      return;
    }
    saveFriendCode(norm);
    setFriend(norm);
    // Locally pretend the referrer's network grew. Real verification needs
    // a backend — UI is honest about that below.
    const next: NetworkEntry[] = [...network, { code: norm, addedAt: Date.now() }];
    saveReferralNetwork(next);
    setNetwork(next);
    setInput("");
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(myCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // ignore
    }
  };

  return (
    <div
      style={{
        marginTop: 36,
        padding: "20px 22px",
        borderRadius: 14,
        background: "rgba(0,0,0,0.55)",
        border: "1px solid rgba(124,224,255,0.35)",
        maxWidth: 720,
        margin: "36px auto 0",
      }}
    >
      <div
        style={{
          fontSize: 11,
          letterSpacing: 4,
          color: "#7ce0ff",
          textTransform: "uppercase",
          marginBottom: 6,
          textAlign: "center",
        }}
      >
        🤝 Referrals · BETA
      </div>
      <div style={{ fontSize: 13, color: "#aaa", lineHeight: 1.5, marginBottom: 14, textAlign: "center" }}>
        Share your code with friends. Track your "rumored network" locally on this device.
      </div>
      <div style={{ display: "flex", gap: 10, alignItems: "center", justifyContent: "center", marginBottom: 14, flexWrap: "wrap" }}>
        <span style={{ fontSize: 11, color: "#888", letterSpacing: 2 }}>YOUR CODE</span>
        <code
          style={{
            background: "rgba(124,224,255,0.1)",
            border: "1px solid rgba(124,224,255,0.5)",
            color: "#7ce0ff",
            padding: "6px 14px",
            borderRadius: 8,
            fontSize: 18,
            fontWeight: 900,
            letterSpacing: 4,
          }}
        >
          {myCode}
        </code>
        <button
          onClick={copy}
          style={{
            background: "rgba(124,224,255,0.18)",
            color: "#7ce0ff",
            border: "1px solid rgba(124,224,255,0.5)",
            borderRadius: 6,
            padding: "6px 14px",
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: 2,
            cursor: "pointer",
          }}
        >
          {copied ? "✓ COPIED" : "COPY"}
        </button>
      </div>

      <div style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "center", marginBottom: 8, flexWrap: "wrap" }}>
        <input
          type="text"
          value={input}
          placeholder={friendCode ? friendCode : "FRIEND'S CODE"}
          disabled={!!friendCode}
          onChange={(e) => setInput(e.target.value)}
          maxLength={12}
          style={{
            background: "rgba(0,0,0,0.55)",
            color: "#fff",
            border: "1px solid rgba(255,255,255,0.18)",
            borderRadius: 6,
            padding: "8px 12px",
            fontSize: 14,
            letterSpacing: 3,
            fontFamily: "monospace",
            textAlign: "center",
            minWidth: 140,
          }}
        />
        <button
          onClick={submit}
          disabled={!!friendCode || input.trim().length === 0}
          style={{
            background: friendCode ? "rgba(60,60,70,0.5)" : "linear-gradient(135deg, #7ce0ff, #3a8aaa)",
            color: friendCode ? "#888" : "#0a1a22",
            border: "none",
            borderRadius: 6,
            padding: "8px 16px",
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: 2,
            cursor: friendCode ? "not-allowed" : "pointer",
          }}
        >
          {friendCode ? "REDEEMED" : "REDEEM"}
        </button>
      </div>
      {err && (
        <div style={{ color: "#ff8a9c", fontSize: 11, textAlign: "center", marginBottom: 8 }}>
          {err}
        </div>
      )}
      <div style={{ fontSize: 11, color: "#aaa", textAlign: "center", marginTop: 8 }}>
        Rumored network: <strong style={{ color: "#7ce0ff" }}>{network.length}</strong> friend{network.length === 1 ? "" : "s"}
      </div>
      <div
        style={{
          marginTop: 14,
          fontSize: 10,
          color: "#888",
          lineHeight: 1.5,
          background: "rgba(255,200,100,0.06)",
          border: "1px solid rgba(255,200,100,0.25)",
          borderRadius: 8,
          padding: "8px 12px",
        }}
      >
        ⚠ <strong>Honest disclaimer:</strong> this is a local-only stub. Real verification (friend
        plays 100h or pays $10 USD) requires accounts + payments, which Relic Rush doesn't have yet.
        Network counts are stored on this device only and don't grant rewards.
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────
// Starter Packs (LOCAL STUB — no real payments)
// 20 tiers, $4.99 → $199.99 in $10 increments. Claiming a pack credits
// coins + gems immediately and marks the pack as claimed for this device
// so each can only be redeemed once.
// ──────────────────────────────────────────────────────────────────

function StarterPacksSection() {
  const addCoins = useGameStore((s) => s.addCoins);
  const addGems = useGameStore((s) => s.addGems);
  const [claimed, setClaimed] = useState<Set<string>>(() => loadClaimedPacks());
  const [flash, setFlash] = useState<string | null>(null);

  const claim = (packId: string) => {
    if (claimed.has(packId)) return;
    const pack = STARTER_PACKS.find((p) => p.id === packId);
    if (!pack) return;
    addCoins(pack.coins);
    addGems(pack.gems);
    const next = new Set(claimed);
    next.add(packId);
    saveClaimedPacks(next);
    setClaimed(next);
    setFlash(packId);
    setTimeout(() => setFlash((f) => (f === packId ? null : f)), 1400);
  };

  return (
    <div
      style={{
        marginTop: 36,
        padding: "20px 22px",
        borderRadius: 14,
        background: "rgba(0,0,0,0.55)",
        border: "1px solid rgba(255,204,119,0.35)",
        maxWidth: 1100,
        margin: "36px auto 0",
      }}
    >
      <div
        style={{
          fontSize: 11,
          letterSpacing: 4,
          color: "#ffcc77",
          textTransform: "uppercase",
          marginBottom: 6,
          textAlign: "center",
        }}
      >
        💎 Starter Packs · 20 Tiers
      </div>
      <div
        style={{
          fontSize: 13,
          color: "#aaa",
          lineHeight: 1.5,
          marginBottom: 16,
          textAlign: "center",
        }}
      >
        Pick a pack to instantly stock up on coins and gems. Each pack can be
        claimed once per device.
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
          gap: 12,
        }}
      >
        {STARTER_PACKS.map((pack) => {
          const isClaimed = claimed.has(pack.id);
          const isFlashing = flash === pack.id;
          return (
            <div
              key={pack.id}
              style={{
                position: "relative",
                background: isClaimed
                  ? "rgba(20,20,28,0.7)"
                  : `linear-gradient(165deg, rgba(0,0,0,0.65) 0%, ${pack.accent}1f 100%)`,
                border: `1px solid ${isClaimed ? "rgba(120,120,130,0.35)" : `${pack.accent}77`}`,
                borderRadius: 12,
                padding: "14px 12px 12px",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 6,
                opacity: isClaimed ? 0.6 : 1,
                transition: "transform 0.15s ease, box-shadow 0.2s ease",
                boxShadow: isFlashing
                  ? `0 0 24px ${pack.accent}cc, 0 0 48px ${pack.accent}77`
                  : "none",
                transform: isFlashing ? "scale(1.04)" : "scale(1)",
              }}
            >
              {pack.badge && !isClaimed && (
                <div
                  style={{
                    position: "absolute",
                    top: -8,
                    right: 8,
                    background: pack.accent,
                    color: "#0a0a14",
                    fontSize: 9,
                    fontWeight: 900,
                    letterSpacing: 1.5,
                    padding: "2px 8px",
                    borderRadius: 6,
                    textTransform: "uppercase",
                  }}
                >
                  {pack.badge}
                </div>
              )}
              <div
                style={{
                  fontSize: 10,
                  letterSpacing: 2,
                  color: pack.accent,
                  textTransform: "uppercase",
                }}
              >
                {pack.name}
              </div>
              <div
                style={{
                  fontSize: 22,
                  fontWeight: 900,
                  color: "#fff",
                  lineHeight: 1,
                  marginTop: 2,
                }}
              >
                {formatPrice(pack.priceUsd)}
              </div>
              {pack.valueBonusPct > 0 && (
                <div
                  style={{
                    fontSize: 9,
                    color: "#ffcc77",
                    letterSpacing: 1.5,
                    fontWeight: 700,
                  }}
                >
                  +{pack.valueBonusPct}% GEM BONUS
                </div>
              )}
              <div
                style={{
                  marginTop: 6,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 3,
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                <span style={{ color: "#ffd86b" }}>
                  🪙 {pack.coins.toLocaleString()}
                </span>
                <span style={{ color: "#9bd6ff" }}>
                  💎 {pack.gems.toLocaleString()}
                </span>
              </div>
              <button
                onClick={() => claim(pack.id)}
                disabled={isClaimed}
                style={{
                  marginTop: 8,
                  width: "100%",
                  background: isClaimed
                    ? "rgba(60,60,70,0.5)"
                    : `linear-gradient(135deg, ${pack.accent}, ${pack.accent}aa)`,
                  color: isClaimed ? "#888" : "#0a0a14",
                  border: "none",
                  borderRadius: 6,
                  padding: "8px 10px",
                  fontSize: 11,
                  fontWeight: 900,
                  letterSpacing: 1.5,
                  cursor: isClaimed ? "not-allowed" : "pointer",
                  textTransform: "uppercase",
                }}
              >
                {isClaimed ? "✓ Claimed" : "Get"}
              </button>
            </div>
          );
        })}
      </div>

      <div
        style={{
          marginTop: 16,
          fontSize: 10,
          color: "#888",
          lineHeight: 1.5,
          background: "rgba(255,200,100,0.06)",
          border: "1px solid rgba(255,200,100,0.25)",
          borderRadius: 8,
          padding: "8px 12px",
        }}
      >
        ⚠ <strong>Honest disclaimer:</strong> this is a local-only preview of the
        starter-pack economy. No real payment is processed — clicking "Get"
        instantly credits the rewards on this device. Live billing requires
        accounts + a payments provider, which Relic Rush doesn't have yet.
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────

function DetailModal({
  selection,
  onClose,
}: {
  selection: NonNullable<Selection>;
  onClose: () => void;
}) {
  const accent =
    selection.kind === "biome"
      ? selection.data.skyTop
      : selection.kind === "powerup"
        ? selection.data.color
        : selection.kind === "character"
          ? selection.data.accentColor
          : "#d4a96a";

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.75)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 50,
        padding: 20,
        animation: "rrFade 0.18s ease-out",
      }}
    >
      <style>{`@keyframes rrFade { from { opacity: 0; } to { opacity: 1; } }
@keyframes rrPop { from { opacity: 0; transform: scale(0.94) translateY(8px); } to { opacity: 1; transform: scale(1) translateY(0); } }`}</style>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "linear-gradient(180deg, rgba(20,12,8,0.98), rgba(10,6,4,0.98))",
          border: `2px solid ${accent}66`,
          borderRadius: 18,
          maxWidth: 520,
          width: "100%",
          maxHeight: "85vh",
          overflowY: "auto",
          boxShadow: `0 16px 48px rgba(0,0,0,0.7), 0 0 60px ${accent}33`,
          color: "#eee",
          fontFamily: "'Segoe UI', sans-serif",
          animation: "rrPop 0.22s ease-out",
        }}
      >
        {selection.kind === "biome" && <BiomeDetail biome={selection.data} />}
        {selection.kind === "powerup" && <PowerupDetail powerup={selection.data} />}
        {selection.kind === "control" && <ControlDetail scheme={selection.data} />}
        {selection.kind === "character" && <CharacterDetail character={selection.data} />}

        <div style={{ padding: "0 28px 24px" }}>
          <button
            onClick={onClose}
            style={{
              width: "100%",
              padding: "12px 20px",
              background: "transparent",
              border: `1px solid ${accent}77`,
              borderRadius: 10,
              color: "#eee",
              fontSize: 14,
              fontWeight: 700,
              letterSpacing: 3,
              textTransform: "uppercase",
              cursor: "pointer",
              transition: "background 0.15s",
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.background = `${accent}22`;
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.background = "transparent";
            }}
          >
            Close · ESC
          </button>
        </div>
      </div>
    </div>
  );
}

function BiomeDetail({ biome }: { biome: Biome }) {
  return (
    <>
      <div
        style={{
          height: 140,
          background: `linear-gradient(180deg, ${biome.skyTop} 0%, ${biome.skyHorizon} 65%, ${biome.groundColor} 100%)`,
          position: "relative",
          borderRadius: "16px 16px 0 0",
        }}
      >
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 28,
            background: `linear-gradient(180deg, ${biome.trackEdge}, ${biome.trackBase})`,
            borderTop: `2px solid ${biome.laneLine}`,
          }}
        />
      </div>
      <div style={{ padding: "20px 28px 8px" }}>
        <div
          style={{
            fontSize: 11,
            letterSpacing: 4,
            color: "#888",
            textTransform: "uppercase",
            marginBottom: 4,
          }}
        >
          Biome
        </div>
        <h2 style={{ fontSize: 28, color: "#ffd700", margin: "0 0 12px", letterSpacing: 1 }}>
          {biome.name}
        </h2>
        <p style={{ fontSize: 14, color: "#ccc", lineHeight: 1.6, margin: "0 0 18px" }}>
          {biomeLongDescription(biome.id)}
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
          <Stat label="Sky" swatch={biome.skyTop} value={biome.skyTop} />
          <Stat label="Horizon" swatch={biome.skyHorizon} value={biome.skyHorizon} />
          <Stat label="Track" swatch={biome.trackBase} value={biome.trackBase} />
          <Stat label="Ground" swatch={biome.groundColor} value={biome.groundColor} />
        </div>

        <DetailRow label="Length" value="700 m before next biome" />
        <DetailRow label="Fog" value={`${biome.fogNear}m → ${biome.fogFar}m`} />
        <DetailRow label="Sun" value={`${biome.sunIntensity.toFixed(1)} intensity`} />
        <DetailRow label="Watch for" value={biomeHazards(biome.id)} />
      </div>
    </>
  );
}

function PowerupDetail({ powerup }: { powerup: Powerup }) {
  return (
    <>
      <div
        style={{
          padding: "32px 28px 20px",
          textAlign: "center",
          background: `radial-gradient(circle at 50% 0%, ${powerup.color}22 0%, transparent 70%)`,
          borderRadius: "16px 16px 0 0",
        }}
      >
        <div
          style={{
            width: 80,
            height: 80,
            margin: "0 auto 14px",
            borderRadius: "50%",
            background: `radial-gradient(circle, ${powerup.color}cc 0%, ${powerup.color}33 60%, transparent 100%)`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 38,
            boxShadow: `0 0 40px ${powerup.color}66`,
          }}
        >
          {powerup.chip}
        </div>
        <div
          style={{
            fontSize: 11,
            letterSpacing: 4,
            color: "#888",
            textTransform: "uppercase",
            marginBottom: 4,
          }}
        >
          Power-Up
        </div>
        <h2 style={{ fontSize: 28, color: powerup.color, margin: "0 0 6px", letterSpacing: 2 }}>
          {powerup.name}
        </h2>
        <div style={{ fontSize: 13, color: "#aaa" }}>{powerup.desc}</div>
      </div>
      <div style={{ padding: "8px 28px 8px" }}>
        <p style={{ fontSize: 14, color: "#ccc", lineHeight: 1.6, margin: "0 0 18px" }}>
          {powerup.detail}
        </p>
        <DetailRow label="Duration" value={powerup.duration} />
        <DetailRow label="Pro tip" value={powerup.tip} />
      </div>
    </>
  );
}

function CharacterPreview({ character }: { character: Character }) {
  const accent = character.accentColor;
  return (
    <div
      style={{
        height: 140,
        background: `radial-gradient(circle at 50% 80%, ${accent}33 0%, rgba(0,0,0,0) 70%), linear-gradient(180deg, #1a1410 0%, #0a0604 100%)`,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        position: "relative",
      }}
    >
      <CharacterSilhouette character={character} scale={1} />
      {/* "ground" */}
      <div
        style={{
          position: "absolute",
          bottom: 6,
          width: "60%",
          height: 6,
          background: "radial-gradient(ellipse, rgba(0,0,0,0.6) 0%, transparent 70%)",
          borderRadius: "50%",
        }}
      />
    </div>
  );
}

function CharacterSilhouette({
  character,
  scale = 1,
}: {
  character: Character;
  scale?: number;
}) {
  const c = character;
  const W = 38 * scale;
  const H = 56 * scale;
  const headSize = 22 * scale;
  return (
    <div
      style={{
        position: "relative",
        width: W,
        height: H + headSize + 24 * scale,
        marginBottom: 18 * scale,
      }}
    >
      {/* Body */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          width: W,
          height: H,
          background: `linear-gradient(180deg, ${c.bodyColor} 0%, ${shade(c.bodyColor, -0.3)} 100%)`,
          border: `1px solid ${shade(c.bodyColor, -0.5)}`,
          borderRadius: 4,
          boxShadow: c.bodyMetalness > 0.6 ? `inset -3px 0 6px rgba(255,255,255,0.2)` : "none",
        }}
      />
      {/* Head */}
      <div
        style={{
          position: "absolute",
          bottom: H + 4 * scale,
          left: (W - headSize) / 2,
          width: headSize,
          height: headSize,
          background: c.headColor,
          border: `1px solid ${shade(c.headColor, -0.4)}`,
          borderRadius: 3,
        }}
      />
      {/* Accent overlay */}
      {c.accent === "fedora" && (
        <>
          <div
            style={{
              position: "absolute",
              bottom: H + headSize + 2 * scale,
              left: (W - 34 * scale) / 2,
              width: 34 * scale,
              height: 4 * scale,
              background: c.accentColor,
              borderRadius: 1,
            }}
          />
          <div
            style={{
              position: "absolute",
              bottom: H + headSize + 6 * scale,
              left: (W - 16 * scale) / 2,
              width: 16 * scale,
              height: 12 * scale,
              background: c.accentColor,
              borderRadius: "3px 3px 0 0",
            }}
          />
        </>
      )}
      {c.accent === "antenna" && (
        <>
          <div
            style={{
              position: "absolute",
              bottom: H + headSize,
              left: W / 2 - 1,
              width: 2,
              height: 14 * scale,
              background: "#888",
            }}
          />
          <div
            style={{
              position: "absolute",
              bottom: H + headSize + 12 * scale,
              left: W / 2 - 4 * scale,
              width: 8 * scale,
              height: 8 * scale,
              borderRadius: "50%",
              background: c.accentColor,
              boxShadow: `0 0 12px ${c.accentColor}`,
            }}
          />
          {/* Robot eye */}
          <div
            style={{
              position: "absolute",
              bottom: H + headSize / 2 + 2,
              left: (W - 12 * scale) / 2,
              width: 12 * scale,
              height: 3 * scale,
              background: "#00ffff",
              boxShadow: "0 0 6px #00ffff",
              borderRadius: 1,
            }}
          />
        </>
      )}
      {c.accent === "plume" && (
        <>
          {/* Helmet dome */}
          <div
            style={{
              position: "absolute",
              bottom: H + headSize - 4 * scale,
              left: (W - headSize) / 2,
              width: headSize,
              height: headSize / 2,
              background: c.headColor,
              border: `1px solid ${shade(c.headColor, -0.4)}`,
              borderRadius: "50% 50% 0 0",
            }}
          />
          {/* Plume */}
          <div
            style={{
              position: "absolute",
              bottom: H + headSize + 4 * scale,
              left: W / 2 - 2,
              width: 4,
              height: 18 * scale,
              background: `linear-gradient(180deg, ${c.accentColor} 0%, ${shade(c.accentColor, -0.3)} 100%)`,
              borderRadius: 2,
            }}
          />
        </>
      )}
      {c.accent === "headband" && (
        <>
          <div
            style={{
              position: "absolute",
              bottom: H + headSize - 5 * scale,
              left: (W - headSize - 2) / 2,
              width: headSize + 2,
              height: 5 * scale,
              background: c.accentColor,
              boxShadow: `0 0 8px ${c.accentColor}`,
              borderRadius: 1,
            }}
          />
          {/* Ninja eye slit */}
          <div
            style={{
              position: "absolute",
              bottom: H + headSize / 2,
              left: (W - 14 * scale) / 2,
              width: 14 * scale,
              height: 2 * scale,
              background: "#ff3344",
              boxShadow: "0 0 4px #ff3344",
            }}
          />
          {/* Sash */}
          <div
            style={{
              position: "absolute",
              bottom: H + headSize - 12 * scale,
              left: W - 4,
              width: 3,
              height: 18 * scale,
              background: c.accentColor,
              transform: "rotate(15deg)",
              transformOrigin: "top center",
            }}
          />
        </>
      )}
      {c.accent === "visor" && (
        <>
          {/* Helmet bubble */}
          <div
            style={{
              position: "absolute",
              bottom: H + 2 * scale,
              left: (W - headSize - 6 * scale) / 2,
              width: headSize + 6 * scale,
              height: headSize + 6 * scale,
              background: "rgba(255,255,255,0.15)",
              border: "1px solid rgba(255,255,255,0.3)",
              borderRadius: "50%",
            }}
          />
          {/* Visor */}
          <div
            style={{
              position: "absolute",
              bottom: H + headSize / 2,
              left: (W - 18 * scale) / 2,
              width: 18 * scale,
              height: 8 * scale,
              background: c.accentColor,
              boxShadow: `0 0 10px ${c.accentColor}`,
              borderRadius: "50%",
            }}
          />
          {/* Backpack */}
          <div
            style={{
              position: "absolute",
              bottom: H * 0.2,
              left: -4,
              width: 6 * scale,
              height: H * 0.6,
              background: "#cccccc",
              borderRadius: 2,
            }}
          />
        </>
      )}
    </div>
  );
}

function shade(hex: string, amt: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  const adj = (v: number) => Math.max(0, Math.min(255, Math.round(v + 255 * amt)));
  return `rgb(${adj(r)}, ${adj(g)}, ${adj(b)})`;
}

function CharacterDetail({ character }: { character: Character }) {
  return (
    <>
      <div
        style={{
          height: 220,
          background: `radial-gradient(circle at 50% 70%, ${character.accentColor}33 0%, rgba(0,0,0,0) 60%), linear-gradient(180deg, #1a1410 0%, #0a0604 100%)`,
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          borderRadius: "16px 16px 0 0",
          position: "relative",
        }}
      >
        <CharacterSilhouette character={character} scale={1.7} />
        <div
          style={{
            position: "absolute",
            bottom: 12,
            width: "60%",
            height: 8,
            background: "radial-gradient(ellipse, rgba(0,0,0,0.6) 0%, transparent 70%)",
            borderRadius: "50%",
          }}
        />
      </div>
      <div style={{ padding: "20px 28px 8px" }}>
        <div
          style={{
            fontSize: 11,
            letterSpacing: 4,
            color: "#888",
            textTransform: "uppercase",
            marginBottom: 4,
          }}
        >
          {character.tagline}
        </div>
        <h2 style={{ fontSize: 28, color: "#ffd700", margin: "0 0 12px", letterSpacing: 1 }}>
          {character.name}
        </h2>
        <p style={{ fontSize: 14, color: "#ccc", lineHeight: 1.6, margin: "0 0 18px" }}>
          {character.description}
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
          <Stat label="Body" swatch={character.bodyColor} value={character.bodyColor} />
          <Stat label="Accent" swatch={character.accentColor} value={character.accentColor} />
        </div>

        <DetailRow
          label="Finish"
          value={
            character.bodyMetalness > 0.7
              ? "Metallic"
              : character.bodyMetalness > 0.3
                ? "Semi-metal"
                : "Matte"
          }
        />
        <DetailRow
          label="Style"
          value={
            character.accent === "fedora"
              ? "Classic explorer hat"
              : character.accent === "antenna"
                ? "Robot antenna + visor eye"
                : character.accent === "plume"
                  ? "Steel helmet + plume crest"
                  : character.accent === "headband"
                    ? "Glowing headband + sash"
                    : "Glass dome + cyan visor"
          }
        />
        <SelectFromDetail characterId={character.id} />
      </div>
    </>
  );
}

function SelectFromDetail({ characterId }: { characterId: string }) {
  const currentId = useGameStore((s) => s.characterId);
  const setCharacter = useGameStore((s) => s.setCharacter);
  const isActive = currentId === characterId;
  return (
    <button
      onClick={() => setCharacter(characterId)}
      disabled={isActive}
      style={{
        marginTop: 14,
        width: "100%",
        padding: "12px 16px",
        background: isActive ? "rgba(255,215,0,0.15)" : "linear-gradient(180deg, #ffd700, #d4a700)",
        color: isActive ? "#ffd700" : "#1a0f00",
        border: isActive ? "1px solid #ffd700" : "none",
        borderRadius: 8,
        fontSize: 13,
        fontWeight: 800,
        letterSpacing: 3,
        textTransform: "uppercase",
        cursor: isActive ? "default" : "pointer",
        boxShadow: isActive ? "none" : "0 4px 12px rgba(255,215,0,0.3)",
      }}
    >
      {isActive ? "✓ Currently Selected" : "Select This Runner"}
    </button>
  );
}

function ControlDetail({ scheme }: { scheme: ControlScheme }) {
  return (
    <div style={{ padding: "26px 28px 10px" }}>
      <div
        style={{
          fontSize: 11,
          letterSpacing: 4,
          color: "#888",
          textTransform: "uppercase",
          marginBottom: 4,
        }}
      >
        Control Scheme
      </div>
      <h2 style={{ fontSize: 28, color: "#ffd700", margin: "0 0 12px", letterSpacing: 1 }}>
        {scheme.title}
      </h2>
      <p style={{ fontSize: 14, color: "#ccc", lineHeight: 1.6, margin: "0 0 18px" }}>
        {scheme.detail}
      </p>
      <div
        style={{
          background: "rgba(212,169,106,0.06)",
          border: "1px solid rgba(212,169,106,0.18)",
          borderRadius: 10,
          padding: "12px 14px",
          marginBottom: 8,
        }}
      >
        {scheme.rows.map(([key, val], i) => (
          <div
            key={i}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "8px 0",
              borderBottom: i < scheme.rows.length - 1 ? "1px solid rgba(212,169,106,0.1)" : "none",
              fontSize: 13,
            }}
          >
            <span
              style={{
                color: "#d4a96a",
                background: "rgba(212,169,106,0.15)",
                padding: "4px 10px",
                borderRadius: 5,
                fontFamily: "monospace",
                fontSize: 12,
              }}
            >
              {key}
            </span>
            <span style={{ color: "#bbb", textAlign: "right", marginLeft: 12 }}>{val}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Stat({ label, swatch, value }: { label: string; swatch: string; value: string }) {
  return (
    <div
      style={{
        background: "rgba(212,169,106,0.06)",
        border: "1px solid rgba(212,169,106,0.18)",
        borderRadius: 8,
        padding: "8px 10px",
        display: "flex",
        alignItems: "center",
        gap: 8,
      }}
    >
      <div
        style={{
          width: 22,
          height: 22,
          borderRadius: 5,
          background: swatch,
          border: "1px solid rgba(255,255,255,0.15)",
          flexShrink: 0,
        }}
      />
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 10, color: "#888", letterSpacing: 1, textTransform: "uppercase" }}>
          {label}
        </div>
        <div style={{ fontSize: 12, color: "#ddd", fontFamily: "monospace" }}>{value}</div>
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
        padding: "10px 0",
        borderBottom: "1px solid rgba(212,169,106,0.1)",
        gap: 14,
        fontSize: 13,
      }}
    >
      <span
        style={{
          color: "#888",
          letterSpacing: 2,
          textTransform: "uppercase",
          fontSize: 11,
          minWidth: 80,
          paddingTop: 2,
        }}
      >
        {label}
      </span>
      <span style={{ color: "#ddd", textAlign: "right", lineHeight: 1.5 }}>{value}</span>
    </div>
  );
}

function biomeLongDescription(id: string): string {
  switch (id) {
    case "ruins":
      return "The starting biome. Sun-baked sandstone, terracotta arches, and toppled pillars mark the entrance to the temple. Watch for fire braziers and stone pillars in the lanes.";
    case "snow":
      return "A windswept mountain pass shrouded in cold mist. Frozen pines line the path, mountains layer into the distance, and frost patches glint on the track. Visibility is shorter — fog closes in fast.";
    case "forest":
      return "Deep canopy darkens the world to emerald greens. Multi-layered trees, ferns, and moss-covered boulders crowd the trail. Fog is thick and the sun barely reaches you.";
    case "coast":
      return "Wide open sky, longest visibility of any biome. A wooden boardwalk runs the length of the path, with shallow turquoise water on either side fading into deep blue. Look for beach umbrellas and rolling waves.";
    case "neon":
      return "A high-speed cyberpunk highway in eternal night. Skyscrapers glow with random window grids, dashed yellow road lines streak by, and a distant skyline silhouette adds depth. Lighting is moody, fog is short.";
    case "volcano":
      return "A blistering rift carved through cooling lava flows. Glowing magma cracks vein the obsidian track, and the air shimmers with heat haze. The sky is bruised red and orange.";
    case "crystal":
      return "Vast underground caverns lined with luminous amethyst spires. The air glows violet and teal, refracted through every facet. Quiet, cold, and otherworldly.";
    case "steppe":
      return "Endless wind-scoured grasslands beneath a leaden, storm-bruised sky. Rusted cairns and weathered standing stones break the horizon. The atmosphere is heavy with rain that never quite falls.";
    default:
      return "";
  }
}

function biomeHazards(id: string): string {
  switch (id) {
    case "ruins":   return "Stone pillars and fire pits";
    case "snow":    return "Limited fog visibility";
    case "forest":  return "Heavy fog and dense obstacles";
    case "coast":   return "Long-range targets, easier";
    case "neon":    return "Short fog, fast pace, low light";
    case "volcano": return "Heat haze, glowing hazards";
    case "crystal": return "Reflective surfaces, low contrast";
    case "steppe":  return "Open sightlines, gusting wind";
    default:        return "—";
  }
}

// ──────────────────────────────────────────────────────────────────

const sectionStyle: React.CSSProperties = {
  paddingTop: 60,
  paddingBottom: 60,
  paddingLeft: 24,
  paddingRight: 24,
  width: "100%",
  boxSizing: "border-box",
};

/**
 * ShopHeader — sticky banner at the top of the shop view. Provides:
 *   • a "Back" pill that returns the player to the home view
 *   • a centered "Shop" title so the screen is unmistakably its own
 *     destination rather than a sub-section of the title page
 *   • a quick "Play Now" pill so the player can jump straight into a
 *     run after spending currency, without bouncing back through home
 * The actions are passed in (rather than re-deriving from the store)
 * so this component stays trivially testable and the parent owns the
 * navigation contract.
 */
function ShopHeader({
  onBack,
  onPlay,
  kicker = "Marketplace",
  title = "🛒 Shop",
  accent = "#ffd700",
  kickerColor = "#d4a96a",
}: {
  onBack: () => void;
  onPlay: () => void;
  kicker?: string;
  title?: string;
  accent?: string;
  kickerColor?: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 16,
        maxWidth: 1100,
        margin: "32px auto 8px",
        padding: "0 20px",
      }}
    >
      <button
        onClick={onBack}
        style={{
          background: "rgba(0,0,0,0.45)",
          color: "#7ce0ff",
          border: "1.5px solid rgba(124,224,255,0.45)",
          borderRadius: 10,
          padding: "10px 18px",
          fontSize: 12,
          fontWeight: 800,
          letterSpacing: 2,
          textTransform: "uppercase",
          cursor: "pointer",
        }}
      >
        ← Back
      </button>
      <div style={{ textAlign: "center", flex: 1 }}>
        <div
          style={{
            fontSize: 11,
            letterSpacing: 6,
            color: kickerColor,
            textTransform: "uppercase",
            marginBottom: 4,
          }}
        >
          {kicker}
        </div>
        <div
          style={{
            fontSize: 30,
            fontWeight: 800,
            color: accent,
            letterSpacing: 4,
            textTransform: "uppercase",
            textShadow: `0 0 18px ${accent}59`,
          }}
        >
          {title}
        </div>
      </div>
      <button
        onClick={onPlay}
        style={{
          background: "linear-gradient(135deg, #d4a96a, #8a6240)",
          color: "#fff",
          border: "2px solid rgba(255,215,0,0.55)",
          borderRadius: 10,
          padding: "10px 18px",
          fontSize: 12,
          fontWeight: 800,
          letterSpacing: 2,
          textTransform: "uppercase",
          cursor: "pointer",
          boxShadow: "0 0 18px rgba(255,215,0,0.30)",
        }}
      >
        ▶ Play
      </button>
    </div>
  );
}

function SectionHeader({
  kicker,
  title,
  subtitle,
}: {
  kicker: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div style={{ textAlign: "center", marginBottom: 36 }}>
      <div
        style={{
          fontSize: 12,
          letterSpacing: 6,
          color: "#c4955a",
          textTransform: "uppercase",
          marginBottom: 6,
        }}
      >
        {kicker}
      </div>
      <h2
        style={{
          fontSize: 38,
          color: "#ffd700",
          margin: "0 0 8px",
          letterSpacing: 2,
          textShadow: "0 2px 8px rgba(0,0,0,0.6)",
        }}
      >
        {title}
      </h2>
      <div style={{ fontSize: 14, color: "#aaa", letterSpacing: 1 }}>{subtitle}</div>
    </div>
  );
}

function ControlCard({
  title,
  rows,
  onClick,
}: {
  title: string;
  rows: [string, string][];
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      style={{
        background: "rgba(0,0,0,0.55)",
        border: "1px solid rgba(212,169,106,0.25)",
        borderRadius: 14,
        padding: "18px 20px",
        cursor: onClick ? "pointer" : "default",
        transition: "transform 0.15s, border-color 0.15s, box-shadow 0.15s",
      }}
      onMouseOver={(e) => {
        if (!onClick) return;
        e.currentTarget.style.transform = "translateY(-3px)";
        e.currentTarget.style.borderColor = "rgba(255,215,0,0.6)";
        e.currentTarget.style.boxShadow = "0 8px 24px rgba(0,0,0,0.55), 0 0 24px rgba(255,215,0,0.18)";
      }}
      onMouseOut={(e) => {
        if (!onClick) return;
        e.currentTarget.style.transform = "translateY(0)";
        e.currentTarget.style.borderColor = "rgba(212,169,106,0.25)";
        e.currentTarget.style.boxShadow = "none";
      }}
    >
      <div
        style={{
          fontSize: 16,
          fontWeight: 700,
          color: "#ffd700",
          marginBottom: 14,
          letterSpacing: 1,
        }}
      >
        {title}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {rows.map(([key, val], i) => (
          <div
            key={i}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 10,
              fontSize: 13,
            }}
          >
            <span
              style={{
                color: "#d4a96a",
                background: "rgba(212,169,106,0.1)",
                padding: "3px 8px",
                borderRadius: 5,
                fontFamily: "monospace",
              }}
            >
              {key}
            </span>
            <span style={{ color: "#bbb" }}>{val}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function biomeBlurb(id: string): string {
  switch (id) {
    case "ruins":  return "Sun-bleached pillars and crumbling stone arches.";
    case "snow":   return "Icy peaks, frozen pines, glassy frost patches.";
    case "forest": return "Towering canopies, ferns, and mossy boulders.";
    case "coast":  return "Wooden boardwalks, beach umbrellas, rolling sea.";
    case "neon":    return "Cyberpunk skyline, glowing windows, neon dashes.";
    case "volcano": return "Molten rifts, obsidian track, scorched sky.";
    case "crystal": return "Glowing amethyst spires, refracted violet light.";
    case "steppe":  return "Wind-scoured grasslands under a stormy sky.";
    default:        return "";
  }
}

function HeroCurrency({
  icon,
  label,
  value,
  color,
}: {
  icon: string;
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        background: "rgba(0,0,0,0.55)",
        border: `1px solid ${color}55`,
        borderRadius: 10,
        padding: "8px 16px",
        color,
        fontFamily: "'Segoe UI', sans-serif",
        boxShadow: `0 0 16px ${color}22`,
      }}
    >
      <span style={{ fontSize: 22 }}>{icon}</span>
      <div style={{ display: "flex", flexDirection: "column", lineHeight: 1, textAlign: "left" }}>
        <span style={{ fontSize: 9, letterSpacing: 3, color: "#888", marginBottom: 3 }}>
          {label}
        </span>
        <span style={{ fontSize: 18, fontWeight: 800 }}>{value.toLocaleString()}</span>
      </div>
    </div>
  );
}

function medalFor(i: number): string {
  if (i === 0) return "🥇";
  if (i === 1) return "🥈";
  if (i === 2) return "🥉";
  return "  ";
}

const ORE_LABELS: Record<Material, string> = {
  silver: "Silver",
  gold: "Gold",
  diamond: "Diamond",
};

const ORE_ICONS: Record<Material, string> = {
  silver: "🥈",
  gold: "🥇",
  diamond: "💎",
};

const ORE_TINTS: Record<Material, { fg: string; border: string; glow: string }> = {
  silver: { fg: "#dde6ee", border: "rgba(207,216,224,0.5)", glow: "rgba(207,216,224,0.25)" },
  gold: { fg: "#ffd24a", border: "rgba(255,204,85,0.55)", glow: "rgba(255,204,85,0.28)" },
  diamond: { fg: "#cffaff", border: "rgba(158,230,255,0.55)", glow: "rgba(58,160,200,0.28)" },
};

function OreStockpile({ material, amount }: { material: Material; amount: number }) {
  const tint = ORE_TINTS[material];
  const cfg = MINE_TYPES[material];
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        background: "rgba(0,0,0,0.55)",
        border: `1px solid ${tint.border}`,
        borderRadius: 12,
        padding: "10px 18px",
        color: tint.fg,
        boxShadow: `0 0 18px ${tint.glow}`,
        minWidth: 160,
      }}
    >
      <span style={{ fontSize: 26 }}>{ORE_ICONS[material]}</span>
      <div style={{ display: "flex", flexDirection: "column", lineHeight: 1, textAlign: "left" }}>
        <span style={{ fontSize: 9, letterSpacing: 3, color: "#888", marginBottom: 3 }}>
          {ORE_LABELS[material].toUpperCase()} ORE
        </span>
        <span style={{ fontSize: 20, fontWeight: 800 }}>{amount.toLocaleString()}</span>
        <span style={{ fontSize: 9, letterSpacing: 1, color: "#888", marginTop: 4 }}>
          from {cfg.name}
        </span>
      </div>
    </div>
  );
}

function CostRow({ cost }: { cost: { silver?: number; gold?: number; diamond?: number } }) {
  const items: { mat: Material; n: number }[] = [];
  if (cost.silver) items.push({ mat: "silver", n: cost.silver });
  if (cost.gold) items.push({ mat: "gold", n: cost.gold });
  if (cost.diamond) items.push({ mat: "diamond", n: cost.diamond });
  return (
    <div style={{ display: "flex", gap: 8, justifyContent: "center", marginTop: 8 }}>
      {items.map((it) => (
        <span
          key={it.mat}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            fontSize: 11,
            color: ORE_TINTS[it.mat].fg,
            background: "rgba(0,0,0,0.45)",
            padding: "3px 8px",
            borderRadius: 5,
            border: `1px solid ${ORE_TINTS[it.mat].border}`,
            letterSpacing: 1,
            fontWeight: 700,
          }}
        >
          {ORE_ICONS[it.mat]} {it.n}
        </span>
      ))}
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────
// GearLoadoutHeader — shows "X / Y slots used" and a "Buy Slot" button
// when the player has gems and isn't already at the cap. Replaces the
// old static "Equip One" caption now that the loadout is multi-slot.
// ──────────────────────────────────────────────────────────────────
function GearLoadoutHeader({
  equippedCount,
  slotCount,
  gems,
  onBuySlot,
}: {
  equippedCount: number;
  slotCount: number;
  gems: number;
  onBuySlot: () => boolean;
}) {
  const maxed = slotCount >= MAX_GEAR_SLOT_COUNT;
  // Cost to expand from N → N+1 lives at index N. (Slot 1 was free.)
  const nextCost = maxed
    ? null
    : (GEAR_SLOT_GEM_COSTS[slotCount] ?? null);
  const canAfford = nextCost !== null && gems >= nextCost;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 14,
        flexWrap: "wrap",
        marginBottom: 12,
      }}
    >
      <div
        style={{
          fontSize: 11,
          letterSpacing: 4,
          color: "#9ec0c8",
          textTransform: "uppercase",
        }}
      >
        ⚙ Gears · Loadout {equippedCount} / {slotCount}
        {slotCount > 1 ? "" : " · Equip One"}
      </div>
      {maxed ? (
        <div
          style={{
            fontSize: 10,
            letterSpacing: 2,
            color: "#ffd700",
            background: "rgba(255,215,0,0.12)",
            border: "1px solid rgba(255,215,0,0.45)",
            padding: "4px 10px",
            borderRadius: 999,
            textTransform: "uppercase",
          }}
        >
          ★ All Slots Unlocked
        </div>
      ) : (
        <button
          onClick={() => {
            if (canAfford) onBuySlot();
          }}
          disabled={!canAfford}
          style={{
            fontSize: 10,
            letterSpacing: 2,
            fontWeight: 700,
            color: canAfford ? "#0a1a14" : "#888",
            background: canAfford
              ? "linear-gradient(135deg, #ffd700, #b8860b)"
              : "rgba(60,60,70,0.5)",
            border: `1px solid ${canAfford ? "#ffd700" : "rgba(120,120,130,0.4)"}`,
            padding: "5px 12px",
            borderRadius: 6,
            textTransform: "uppercase",
            cursor: canAfford ? "pointer" : "not-allowed",
          }}
          title={
            canAfford
              ? `Unlock slot ${slotCount + 1} for ${nextCost} gems`
              : `Need ${nextCost} gems to unlock slot ${slotCount + 1}`
          }
        >
          ✦ Buy Slot {slotCount + 1} · {nextCost}💎
        </button>
      )}
    </div>
  );
}

function GearCard({
  gear,
  owned,
  equipped,
  slotsFull,
  canAfford,
  onCraft,
  onEquip,
}: {
  gear: Gear;
  owned: boolean;
  equipped: boolean;
  /** When true, the equip button is disabled because every slot is occupied
   *  by a different gear. (An already-equipped card stays interactable so
   *  the player can free its slot.) */
  slotsFull: boolean;
  canAfford: boolean;
  onCraft: () => void;
  onEquip: () => void;
}) {
  // T07 — refinement state pulled fresh from the store so the card re-renders
  // when the level changes. We keep the prop surface unchanged for backwards
  // compat with the existing call site.
  const level = useGameStore((s) => s.gearLevels[gear.id] ?? 0);
  const ores = useGameStore((s) => s.ores);
  const refineGear = useGameStore((s) => s.refineGear);
  const nextCost = level < MAX_GEAR_LEVEL ? gearRefineCost(gear.cost, level + 1) : null;
  const canRefine =
    !!nextCost &&
    ores.silver >= nextCost.silver &&
    ores.gold >= nextCost.gold &&
    ores.diamond >= nextCost.diamond;
  const effectPctNow = Math.round((gearLevelMult(level) - 1) * 100);
  const borderColor = equipped
    ? "#ffd700"
    : owned
      ? "rgba(124,224,168,0.55)"
      : canAfford
        ? "rgba(158,192,200,0.55)"
        : "rgba(120,120,130,0.4)";
  return (
    <div
      style={{
        position: "relative",
        borderRadius: 14,
        padding: "16px 16px 14px",
        background: "rgba(0,0,0,0.55)",
        border: `${equipped ? "2px" : "1px"} solid ${borderColor}`,
        boxShadow: equipped
          ? "0 0 20px rgba(255,215,0,0.3), 0 4px 16px rgba(0,0,0,0.4)"
          : "0 4px 16px rgba(0,0,0,0.4)",
        textAlign: "center",
      }}
    >
      {equipped && (
        <div
          style={{
            position: "absolute",
            top: 8,
            right: 8,
            background: "#ffd700",
            color: "#1a0f00",
            fontSize: 9,
            letterSpacing: 2,
            fontWeight: 800,
            padding: "3px 7px",
            borderRadius: 4,
          }}
        >
          EQUIPPED
        </div>
      )}
      <div style={{ fontSize: 36, marginBottom: 6 }}>{gear.icon}</div>
      <div style={{ fontSize: 16, fontWeight: 800, color: "#ffd700", marginBottom: 4 }}>
        {gear.name}
      </div>
      <div style={{ fontSize: 12, color: "#aaa", lineHeight: 1.4, minHeight: 34 }}>
        {gear.blurb}
      </div>
      {!owned && <CostRow cost={gear.cost} />}
      {/* T07: refinement row — visible only when owned. Shows current level
          (●●○ style), the active +X% bonus, and a "Refine" button + ore
          cost for the next level. Hidden once max level is reached. */}
      {owned && (
        <div
          style={{
            marginTop: 10,
            padding: "8px 10px",
            background: "rgba(124,224,168,0.08)",
            border: "1px solid rgba(124,224,168,0.3)",
            borderRadius: 8,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: 11,
              color: "#7ce0a8",
              letterSpacing: 1,
              marginBottom: nextCost ? 6 : 0,
            }}
          >
            <span>
              REFINEMENT {Array.from({ length: MAX_GEAR_LEVEL })
                .map((_, i) => (i < level ? "●" : "○"))
                .join("")}
            </span>
            <span>+{effectPctNow}%</span>
          </div>
          {nextCost ? (
            <>
              <div style={{ fontSize: 10, color: "#888", marginBottom: 4 }}>
                Next: +{Math.round((gearLevelMult(level + 1) - 1) * 100)}% effect
              </div>
              <CostRow cost={nextCost} />
              <button
                onClick={() => refineGear(gear.id)}
                disabled={!canRefine}
                style={{
                  width: "100%",
                  marginTop: 6,
                  padding: "6px 8px",
                  fontSize: 10,
                  letterSpacing: 2,
                  fontWeight: 700,
                  textTransform: "uppercase",
                  background: canRefine
                    ? "linear-gradient(135deg, #7ce0a8, #3a7a5a)"
                    : "rgba(60,60,70,0.5)",
                  color: canRefine ? "#0a1a14" : "#888",
                  border: `1px solid ${canRefine ? "#7ce0a8" : "rgba(120,120,130,0.4)"}`,
                  borderRadius: 5,
                  cursor: canRefine ? "pointer" : "not-allowed",
                }}
              >
                ✦ Refine to L{level + 1}
              </button>
            </>
          ) : (
            <div style={{ fontSize: 10, color: "#ffd700", letterSpacing: 2, textAlign: "center" }}>
              ★ MAX REFINED
            </div>
          )}
        </div>
      )}
      <div style={{ marginTop: 12 }}>
        {owned ? (
          <button
            onClick={onEquip}
            disabled={!equipped && slotsFull}
            style={{
              width: "100%",
              padding: "8px 10px",
              fontSize: 11,
              letterSpacing: 2,
              fontWeight: 700,
              textTransform: "uppercase",
              background: equipped
                ? "rgba(255,215,0,0.18)"
                : slotsFull
                  ? "rgba(60,60,70,0.5)"
                  : "rgba(124,224,168,0.18)",
              color: equipped ? "#ffd700" : slotsFull ? "#888" : "#7ce0a8",
              border: `1px solid ${
                equipped
                  ? "#ffd700"
                  : slotsFull
                    ? "rgba(120,120,130,0.4)"
                    : "rgba(124,224,168,0.5)"
              }`,
              borderRadius: 6,
              cursor: !equipped && slotsFull ? "not-allowed" : "pointer",
            }}
            title={
              equipped
                ? "Click to unequip and free this slot"
                : slotsFull
                  ? "All loadout slots are full — unequip one or buy another slot"
                  : "Equip into a free slot"
            }
          >
            {equipped ? "✓ Equipped — tap to remove" : slotsFull ? "Slots Full" : "Equip"}
          </button>
        ) : (
          <button
            onClick={() => canAfford && onCraft()}
            disabled={!canAfford}
            style={{
              width: "100%",
              padding: "8px 10px",
              fontSize: 11,
              letterSpacing: 2,
              fontWeight: 700,
              textTransform: "uppercase",
              background: canAfford
                ? "linear-gradient(135deg, #9ec0c8, #4a6470)"
                : "rgba(60,60,70,0.5)",
              color: canAfford ? "#fff" : "#888",
              border: `1px solid ${canAfford ? "#9ec0c8" : "rgba(120,120,130,0.4)"}`,
              borderRadius: 6,
              cursor: canAfford ? "pointer" : "not-allowed",
            }}
          >
            ⚒ Craft
          </button>
        )}
      </div>
    </div>
  );
}

function BoostCard({
  boost,
  owned,
  canAfford,
  onCraft,
}: {
  boost: Boost;
  owned: number;
  canAfford: boolean;
  onCraft: () => void;
}) {
  return (
    <div
      style={{
        position: "relative",
        borderRadius: 14,
        padding: "16px 16px 14px",
        background: "rgba(0,0,0,0.55)",
        border: owned > 0
          ? "1px solid rgba(255,204,119,0.55)"
          : canAfford
            ? "1px solid rgba(255,204,119,0.4)"
            : "1px solid rgba(120,120,130,0.4)",
        boxShadow: "0 4px 16px rgba(0,0,0,0.4)",
        textAlign: "center",
      }}
    >
      {owned > 0 && (
        <div
          style={{
            position: "absolute",
            top: 8,
            right: 8,
            background: "rgba(255,204,119,0.9)",
            color: "#2a1a00",
            fontSize: 11,
            letterSpacing: 1,
            fontWeight: 800,
            padding: "3px 8px",
            borderRadius: 4,
          }}
        >
          ×{owned}
        </div>
      )}
      <div style={{ fontSize: 36, marginBottom: 6 }}>{boost.icon}</div>
      <div style={{ fontSize: 16, fontWeight: 800, color: "#ffcc77", marginBottom: 4 }}>
        {boost.name}
      </div>
      <div style={{ fontSize: 12, color: "#aaa", lineHeight: 1.4, minHeight: 34 }}>
        {boost.blurb}
      </div>
      <CostRow cost={boost.cost} />
      <button
        onClick={() => canAfford && onCraft()}
        disabled={!canAfford}
        style={{
          width: "100%",
          marginTop: 12,
          padding: "8px 10px",
          fontSize: 11,
          letterSpacing: 2,
          fontWeight: 700,
          textTransform: "uppercase",
          background: canAfford
            ? "linear-gradient(135deg, #ffcc77, #aa6633)"
            : "rgba(60,60,70,0.5)",
          color: canAfford ? "#fff" : "#888",
          border: `1px solid ${canAfford ? "#ffcc77" : "rgba(120,120,130,0.4)"}`,
          borderRadius: 6,
          cursor: canAfford ? "pointer" : "not-allowed",
        }}
      >
        ⚒ Brew
      </button>
    </div>
  );
}

function SpinTile({
  badge,
  badgeColor,
  title,
  sub,
  buttonLabel,
  buttonColor,
  disabled,
  onClick,
}: {
  badge: string;
  badgeColor: string;
  title: string;
  sub: string;
  buttonLabel: string;
  buttonColor: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <div
      style={{
        position: "relative",
        borderRadius: 14,
        padding: "18px 18px 16px",
        background: "rgba(0,0,0,0.55)",
        border: `1px solid ${buttonColor}55`,
        boxShadow: `0 4px 16px rgba(0,0,0,0.4), 0 0 24px ${buttonColor}22`,
        textAlign: "center",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 8,
          right: 8,
          background: `${badgeColor}22`,
          color: badgeColor,
          fontSize: 9,
          letterSpacing: 2,
          fontWeight: 800,
          padding: "3px 7px",
          borderRadius: 4,
          border: `1px solid ${badgeColor}66`,
        }}
      >
        {badge}
      </div>
      <div style={{ fontSize: 36, marginBottom: 6 }}>🎰</div>
      <div style={{ fontSize: 17, fontWeight: 800, color: "#ffd700", marginBottom: 4 }}>
        {title}
      </div>
      <div style={{ fontSize: 12, color: "#aaa", lineHeight: 1.4, minHeight: 30, marginBottom: 10 }}>
        {sub}
      </div>
      <button
        onClick={onClick}
        disabled={disabled}
        style={{
          width: "100%",
          padding: "10px 12px",
          fontSize: 12,
          letterSpacing: 2,
          fontWeight: 800,
          textTransform: "uppercase",
          background: disabled
            ? "rgba(60,60,70,0.5)"
            : `linear-gradient(135deg, ${buttonColor}, #8a6240)`,
          color: disabled ? "#888" : "#1a1208",
          border: `1px solid ${disabled ? "rgba(120,120,130,0.4)" : buttonColor}`,
          borderRadius: 6,
          cursor: disabled ? "not-allowed" : "pointer",
          boxShadow: disabled ? "none" : `0 0 18px ${buttonColor}33`,
        }}
      >
        {buttonLabel}
      </button>
    </div>
  );
}

/**
 * T09: Per-character upgrade panel.
 *
 * Shown beneath the character grid on the title screen. Renders a card per
 * OWNED character with three stat tracks (Speed / Resistance / Strength),
 * each upgradable with coins or gems. The signature buff for the character
 * is shown above the stats as flavour + a reminder of the 350m arming rule.
 *
 * Locked characters are intentionally hidden from this panel — the grid
 * above already lets the player buy them, and there's no point upgrading a
 * stat track you can't equip.
 */
function CharacterUpgradePanel() {
  const ownedCharacterIds = useGameStore((s) => s.ownedCharacterIds);
  const characterUpgrades = useGameStore((s) => s.characterUpgrades);
  const upgradeStat = useGameStore((s) => s.upgradeStat);
  const coins = useGameStore((s) => s.coins);
  const gems = useGameStore((s) => s.gems);
  const owned = CHARACTERS.filter((c) => ownedCharacterIds.has(c.id));

  return (
    <section style={sectionStyle}>
      <SectionHeader
        kicker={`Per-Character Progression · Reach ${SIGNATURE_DISTANCE}m to arm Signature Buff`}
        title="Upgrades"
        subtitle="Spend coins or gems to bolster each hero's Speed, Resistance, and Strength. Unlocked stat levels persist forever."
      />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: 16,
          maxWidth: 1100,
          margin: "0 auto",
          width: "100%",
        }}
      >
        {owned.length === 0 && (
          <div
            style={{
              gridColumn: "1 / -1",
              padding: 24,
              textAlign: "center",
              color: "#888",
              fontSize: 13,
              letterSpacing: 1,
              border: "1px dashed rgba(120,120,140,0.3)",
              borderRadius: 12,
            }}
          >
            Unlock a character above to begin upgrading.
          </div>
        )}
        {owned.map((c) => {
          const lv = getUpgradeLevels(characterUpgrades, c.id);
          return (
            <div
              key={c.id}
              style={{
                background: "rgba(20,16,30,0.7)",
                border: `1px solid ${c.accentColor}55`,
                borderRadius: 12,
                padding: 14,
                display: "flex",
                flexDirection: "column",
                gap: 10,
                boxShadow: `0 0 18px ${c.accentColor}22`,
              }}
            >
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: "#fff", letterSpacing: 1 }}>
                    {c.name}
                  </div>
                  <div style={{ fontSize: 10, color: "#a99", letterSpacing: 2, textTransform: "uppercase" }}>
                    {c.tagline}
                  </div>
                </div>
                <div
                  style={{
                    fontSize: 10,
                    letterSpacing: 1.5,
                    color: c.accentColor,
                    background: `${c.accentColor}22`,
                    border: `1px solid ${c.accentColor}66`,
                    borderRadius: 8,
                    padding: "4px 8px",
                    whiteSpace: "nowrap",
                  }}
                >
                  {c.signature.icon} {c.signature.name}
                </div>
              </div>
              <div style={{ fontSize: 11, color: "#bba", lineHeight: 1.4 }}>
                {c.signature.blurb}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {CHARACTER_STATS.map((stat) => {
                  const level = lv[stat];
                  const maxed = level >= MAX_STAT_LEVEL;
                  const cost = maxed ? null : statUpgradeCost(level + 1);
                  const canCoin = !!cost && coins >= cost.coins;
                  const canGem = !!cost && gems >= cost.gems;
                  const effectStr =
                    stat === "speed"
                      ? `+${speedBonusForLevel(level).toFixed(1)} run speed`
                      : stat === "resistance"
                      ? `+${resistanceInvulnForLevel(level).toFixed(1)}s start invuln`
                      : `×${strengthMultiplier(level).toFixed(2)} ability power`;
                  const statColor =
                    stat === "speed" ? "#ffd166" : stat === "resistance" ? "#7ce0ff" : "#ff9eb1";
                  return (
                    <div
                      key={stat}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "minmax(0, 1fr) auto",
                        gap: 8,
                        background: "rgba(0,0,0,0.35)",
                        borderRadius: 8,
                        padding: "8px 10px",
                        border: "1px solid rgba(255,255,255,0.05)",
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 6,
                          }}
                        >
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 800,
                              letterSpacing: 2,
                              textTransform: "uppercase",
                              color: statColor,
                            }}
                          >
                            {stat}
                          </span>
                          <span style={{ fontSize: 10, color: "#aaa" }}>
                            Lv {level}/{MAX_STAT_LEVEL}
                          </span>
                        </div>
                        <div style={{ display: "flex", gap: 3, marginTop: 4 }}>
                          {Array.from({ length: MAX_STAT_LEVEL }).map((_, i) => (
                            <div
                              key={i}
                              style={{
                                flex: 1,
                                height: 5,
                                borderRadius: 2,
                                background:
                                  i < level
                                    ? `linear-gradient(90deg, ${statColor}, #fff)`
                                    : "rgba(255,255,255,0.08)",
                              }}
                            />
                          ))}
                        </div>
                        <div style={{ fontSize: 10, color: "#998", marginTop: 4 }}>
                          {effectStr}
                        </div>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 96 }}>
                        {maxed ? (
                          <div
                            style={{
                              fontSize: 10,
                              letterSpacing: 2,
                              color: "#ffd700",
                              textAlign: "center",
                              padding: "6px 8px",
                              border: "1px solid #ffd70066",
                              borderRadius: 6,
                            }}
                          >
                            ★ MAX
                          </div>
                        ) : (
                          <>
                            <button
                              onClick={() => upgradeStat(c.id, stat as CharacterStat, "coins")}
                              disabled={!canCoin}
                              title={canCoin ? `Spend ${cost!.coins} coins` : `Need ${cost!.coins - coins} more coins`}
                              style={upgradeBtnStyle(canCoin, "#ffd166")}
                            >
                              🪙 {cost!.coins.toLocaleString()}
                            </button>
                            <button
                              onClick={() => upgradeStat(c.id, stat as CharacterStat, "gems")}
                              disabled={!canGem}
                              title={canGem ? `Spend ${cost!.gems} gems` : `Need ${cost!.gems - gems} more gems`}
                              style={upgradeBtnStyle(canGem, "#7ce0ff")}
                            >
                              💎 {cost!.gems.toLocaleString()}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function upgradeBtnStyle(enabled: boolean, color: string): React.CSSProperties {
  return {
    pointerEvents: enabled ? "auto" : "none",
    background: enabled ? `${color}22` : "rgba(60,60,70,0.4)",
    color: enabled ? color : "#666",
    border: `1px solid ${enabled ? color : "rgba(120,120,130,0.3)"}`,
    borderRadius: 6,
    padding: "5px 8px",
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: 1,
    cursor: enabled ? "pointer" : "not-allowed",
    whiteSpace: "nowrap",
  };
}
