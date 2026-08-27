import { create } from "zustand";
import { getBiomeIndexForDistance, BIOMES } from "@/game/biomes";
import {
  CHARACTERS,
  loadCharacterId,
  saveCharacterId,
  loadOwnedCharacters,
  saveOwnedCharacters,
  loadCoins,
  saveCoins,
  loadGems,
  saveGems,
  getCharacterById,
  getAbilityPower,
  loadCharacterUpgrades,
  saveCharacterUpgrades,
  emptyUpgrades,
  getUpgradeLevels,
  speedBonusForLevel,
  resistanceInvulnForLevel,
  strengthMultiplier,
  statUpgradeCost,
  MAX_STAT_LEVEL,
  SIGNATURE_DISTANCE,
  type CharacterStat,
  type CharacterUpgradesMap,
  type SignatureBuff,
  PACK_EXCLUSIVE_CHARACTER_IDS,
} from "@/game/characters";
import { AERIAL_BOOST_DISTANCE, AERIAL_BOOST_SPEED_MULT } from "@/game/constants";
import type { CreatureKind } from "@/game/aerial";
import {
  Material,
  MINE_TYPES,
  MINE_SPEED_MULT,
  GEARS,
  BOOSTS,
  getGearById,
  getBoostById,
  canAffordCost,
  loadOres,
  saveOres,
  loadOwnedGears,
  saveOwnedGears,
  loadEquippedGear,
  saveEquippedGear,
  loadEquippedGearIds,
  saveEquippedGearIds,
  loadGearSlotCount,
  saveGearSlotCount,
  DEFAULT_GEAR_SLOT_COUNT,
  MAX_GEAR_SLOT_COUNT,
  GEAR_SLOT_GEM_COSTS,
  loadBoostInventory,
  saveBoostInventory,
  BOOST_MAGNITUDES,
  OreState,
} from "@/game/mines";
import {
  SPIN_SEGMENTS,
  SPIN_FREE_COOLDOWN_MS,
  SPIN_GEM_COST,
  SPIN_BULK_COUNT,
  SPIN_BULK_GEM_COST,
  SpinReward,
  pickSegmentIndex,
  loadNextFreeSpinAt,
  saveNextFreeSpinAt,
} from "@/game/spin";
import {
  DailyStreakState,
  loadDailyStreak,
  saveDailyStreak,
  computeClaim,
  rewardForStreak,
  todayKey,
  canClaimToday,
} from "@/game/dailyRewards";
import {
  DailyMissionsState,
  MissionGoal,
  loadMissions,
  saveMissions,
  rollMissionsForDay,
  getMissionTemplate,
  isMissionComplete,
} from "@/game/missions";
import {
  Difficulty,
  TimeMode,
  CameraMode,
  DIFFICULTY_DEFS,
  TIME_MODE_DEFS,
  TIME_MODE_COMPLETION_BONUS,
  loadSelectedDifficulty,
  saveSelectedDifficulty,
  loadSelectedTimeMode,
  saveSelectedTimeMode,
  loadCameraMode,
  saveCameraMode,
  loadGearLevels,
  saveGearLevels,
  gearLevelMult,
  gearRefineCost,
  MAX_GEAR_LEVEL,
} from "@/game/runConfig";
import {
  RunMode,
  BotRacer,
  RaceResultEntry,
  buildBotRoster,
  tickBots,
  computeRaceResult,
  loadSelectedRunMode,
  saveSelectedRunMode,
  loadSelectedTeamFill,
  saveSelectedTeamFill,
  RACE_FINISH_DISTANCE,
} from "@/game/race";
import {
  BossEncounterState,
  WeaponId,
  chooseMonsterForEncounter,
  getMonsterDef,
  getWeaponDef,
  getWeaponAtLevel,
  getUpgradeCost,
  loadSelectedWeapon,
  saveSelectedWeapon,
  loadOwnedWeapons,
  saveOwnedWeapons,
  loadWeaponLevels,
  saveWeaponLevels,
  makeEncounter,
  WEAPONS,
  MAX_WEAPON_LEVEL,
  BOSS_ENCOUNTER_INTERVAL_M,
  DODGE_WINDOW_SECONDS,
  MONSTER_HIT_DAMAGE,
  MONSTER_DEFEAT_COINS,
  MONSTER_DEFEAT_GEMS,
  FLAME_STAFF_BURN_SECONDS,
  FLAME_STAFF_BURN_DAMAGE,
  VENOM_POISON_SECONDS,
  VENOM_POISON_DAMAGE,
  TIDE_CHILL_SECONDS,
  TIDE_CHILL_SLOW,
} from "@/game/bossEncounter";
import {
  ProximitySettings,
  ProximityCategory,
  loadProximitySettings,
  saveProximitySettings,
} from "@/game/proximity";
import {
  UserSettings,
  loadUserSettings,
  saveUserSettings,
  CURSOR_SPEED_MIN,
  CURSOR_SPEED_MAX,
  triggerHaptic,
  applyThemeToDocument,
  type ThemeMode,
} from "@/game/userSettings";
import {
  PackTier,
  PACK_DEFS,
  PurchaseRecord,
  loadPurchases,
  savePurchases,
  getMythicalSpawnBoost,
} from "@/game/packs";
import {
  GHOST_SHROUD_MIN_S,
  GHOST_SHROUD_MAX_S,
  MAX_GHOST_SHIELD_CHARGES,
  isTeamMode,
  isRaceMode,
} from "@/game/race";
import {
  Friend,
  loadFriends,
  saveFriends,
  addFriend as addFriendCalc,
  removeFriend as removeFriendCalc,
} from "@/game/friends";
import {
  TeamAssignment,
  TeamResultEntry,
  assignTeams,
  computeTeamResult,
} from "@/game/teams";
import {
  loadDevMode,
  saveDevMode,
  isDevCode,
  DEV_RESOURCES,
} from "@/game/dev";
import {
  QUESTS,
  QuestProgress,
  QuestRunCounters,
  QuestCompletionToast,
  loadQuestProgress,
  saveQuestProgress,
  emptyQuestRunCounters,
  findNewlyCompleted,
} from "@/game/quests";

const LS_TUTORIAL_SEEN = "relic-rush-tutorial-seen";
function loadTutorialSeen(): boolean {
  try {
    return localStorage.getItem(LS_TUTORIAL_SEEN) === "1";
  } catch {
    return false;
  }
}
function saveTutorialSeen(seen: boolean): void {
  try {
    if (seen) localStorage.setItem(LS_TUTORIAL_SEEN, "1");
    else localStorage.removeItem(LS_TUTORIAL_SEEN);
  } catch {
    // ignore
  }
}

export type GamePhase = "title" | "running" | "dead" | "completed" | "raceComplete";

const LS_TOPSCORES = "relic-rush-top-scores";

function loadTopScores(): number[] {
  try {
    const raw = localStorage.getItem(LS_TOPSCORES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.slice(0, 3).map(Number).filter((n) => isFinite(n));
  } catch {
    // ignore
  }
  return [];
}

function saveTopScores(scores: number[]): void {
  try {
    localStorage.setItem(LS_TOPSCORES, JSON.stringify(scores));
  } catch {
    // ignore
  }
}

function computeTopScores(existing: number[], newScore: number): number[] {
  return [...existing, newScore]
    .filter((n) => n > 0)
    .sort((a, b) => b - a)
    .slice(0, 3);
}

// ─────────────────────── tuning ───────────────────────
const BASE_SPEED = 12;
const MAX_SPEED = 32;
const SPEED_INCREMENT = 0.5; // per 500m
const TIER_SPEED_BONUS = 1.5; // each difficulty tier adds this to base speed
const GHOST_DURATION = 3;
const SPEED_BOOST_DURATION = 4;
const MAGNET_DURATION = 5;
/** Cooldown (seconds) on the manually-activated character ability button.
 *  Exported so the HUD can render its radial without duplicating the value. */
export const ABILITY_COOLDOWN_MAX = 25;
/** Hard cap on `freeRevives` so the manual `extraFreeRevive` ability can't
 *  be spammed every cooldown into an unkillable run. */
const MAX_FREE_REVIVES = 3;

/** Distance per difficulty tier (also distance between auto-checkpoints). */
export const DIFFICULTY_INTERVAL = 2100;

/** Coin reward at end-of-tier milestone. Scales linearly with tier. */
function milestoneCoins(tier: number): number {
  return 50 + tier * 50; // tier 1: 100, tier 2: 150, tier 3: 200, ...
}

/** Gem reward at end-of-tier milestone. Tier 1: 0, tier 2+: scaling. */
function milestoneGems(tier: number): number {
  if (tier < 2) return 0;
  if (tier < 4) return 1;
  if (tier < 7) return 2;
  return 3;
}

/** Cost in gems to revive at the most recent checkpoint. */
export function continueCost(tier: number): number {
  return 5 + tier * 3;
}

export interface MilestoneEvent {
  id: number; // unique so toasts can be keyed
  tier: number;
  distance: number;
  coins: number;
  gems: number;
}

/**
 * Generic "you just earned X" toast event. Used by daily-streak and mission
 * claims so the player gets visible feedback (the modal closes immediately
 * on claim, otherwise a successful claim feels silent and broken).
 */
export interface RewardToastEvent {
  id: number;
  /** Short, all-caps eyebrow line e.g. "DAILY REWARD". */
  eyebrow: string;
  /** Emoji shown on the left. */
  icon: string;
  /** Main reward label e.g. "+100 Coins". */
  label: string;
  /** Border / glow accent color. */
  color: string;
  /** Optional sub line e.g. "Streak: 3 days". */
  sub?: string;
}

/** A single quick-chat bubble in the live race feed. */
export interface EmoteMessage {
  id: number;
  senderId: string;
  senderName: string;
  color: string;
  text: string;
  /** Wall-clock ms after which this bubble should disappear. */
  expiresAt: number;
}

export interface OreCollectEvent {
  id: number;
  type: Material;
  amount: number;
}

interface GameState {
  phase: GamePhase;
  score: number;
  distance: number;
  speed: number;
  ghostActive: boolean;
  ghostTimer: number;
  speedBoostActive: boolean;
  speedBoostTimer: number;
  magnetActive: boolean;
  magnetTimer: number;
  shieldActive: boolean;
  invulnTimer: number;
  /** Seconds remaining on the orange "dynamite blast" HUD flash. */
  dynamiteFlashTimer: number;
  // — mad bull (one charging encounter per run)
  /** True once the bull has been spawned this run, even if it has resolved. */
  /** Which animal is currently charging — selected randomly at spawn so the
   *  player can't pre-memorise a silhouette ↔ outcome mapping. */
  madBullKind: "bull" | "elephant" | "dino";
  /** What happens on collision — chosen INDEPENDENTLY of direction & kind so
   *  even an experienced player has to gamble each encounter. */
  madBullEffect: "push" | "propel";
  madBullSpawned: boolean;
  /** Bull is currently on-screen and dangerous. */
  madBullActive: boolean;
  /** 0/1/2 lane the bull is charging down. */
  madBullLane: number;
  /** World-Z of the bull relative to the player (0 = at the player). */
  madBullZ: number;
  /** "front" → charging head-on; "behind" → catching up from behind. */
  madBullDirection: "front" | "behind";
  /** Seconds until the bull is allowed to spawn this run. */
  madBullSpawnTimer: number;
  // — quick-chat / emotes (race & multiplayer modes)
  /** Recent chat-bubble feed; older entries auto-pruned by sendEmote. */
  emoteMessages: EmoteMessage[];
  // — breather stretches (warm-light, low-pressure 200m every 1000m).
  /** True while the player is inside a breather window. */
  breatherActive: boolean;
  /** Distance (m) at which the current breather started. 0 if inactive. */
  breatherStartedAt: number;
  // — dark stretches (low-light 250m every 1500m; player gets a torch cone).
  /** True while the player is inside a dark stretch. */
  darkStretchActive: boolean;
  /** Distance (m) at which the current dark stretch started. 0 if inactive. */
  darkStretchStartedAt: number;
  // — Explore mode taverns (chill-mode rest stops).
  /** Distance (m) at which the active tavern was spawned. 0 = no tavern. */
  tavernSpawnDistance: number;
  /** World lane (0..2) the active tavern sits in; -1 = no tavern. */
  tavernLane: number;
  /** Next distance threshold at which a new tavern should spawn. */
  nextTavernAt: number;
  /** Whether the player currently has the tavern menu open (pauses run). */
  tavernMenuOpen: boolean;
  // — Track set-pieces (rope bridge / uphill climb / volcano).
  /** Active set-piece kind (or null if none on screen). */
  trackEventKind: import("@/game/trackEvents").TrackEventKind | null;
  /** Distance (m) at which the active set-piece was spawned. */
  trackEventSpawnDistance: number;
  /** Next distance threshold at which a new set-piece should spawn. */
  nextTrackEventAt: number;
  /** Index into TRACK_EVENT_ORDER for the next set-piece (cycles for variety). */
  trackEventCycleIndex: number;
  highScore: number;
  topScores: number[];
  collectedRelicIds: Set<string>;
  collectedOreIds: Set<string>;
  biomeIndex: number;
  paused: boolean;
  characterId: string;
  // — currency & progression
  coins: number;
  gems: number;
  ownedCharacterIds: Set<string>;
  difficultyTier: number;
  /** Distance (m) of the most recent crossed checkpoint (= tier boundary). */
  lastCheckpoint: number;
  /** Most recent milestone event for the toast UI. Null if dismissed. */
  milestone: MilestoneEvent | null;
  /** Most recent generic reward toast (daily streak, mission claim). */
  rewardToast: RewardToastEvent | null;
  /** Per-run RNG seed driving random biome sequence. */
  runSeed: number;
  // — mines
  ores: OreState;
  /** True while the player is inside an off-road mine sub-run. */
  mineRunActive: boolean;
  mineRunType: Material | null;
  /** When `distance` reaches this, the mine run ends and the path reconnects. */
  mineExitDistance: number;
  /** When the mine run started (used to draw progress). */
  mineEnterDistance: number;
  /** Toast hint when ore is harvested. */
  oreToast: OreCollectEvent | null;
  // — crafting
  ownedGearIds: Set<string>;
  /**
   * Primary equipped gear id. Mirrors `equippedGearIds[0] ?? null` and is
   * preserved purely for backwards compatibility with code paths that
   * predate multi-slot equip. Always read `equippedGearIds` for the full
   * loadout; this field only exposes the first slot.
   */
  equippedGearId: string | null;
  /**
   * Full multi-slot loadout. Length is at most `gearSlotCount`. Effects
   * stack across all entries (sums for cumulative effects, max for
   * duration-overrides — see `aggregateGearEffect*`).
   */
  equippedGearIds: string[];
  /** Number of gear slots the player has unlocked (1..MAX_GEAR_SLOT_COUNT). */
  gearSlotCount: number;
  boostInventory: Record<string, number>;
  /** Free revives available this run (granted by Phoenix Heart). */
  freeRevives: number;
  /** % bonus added to every relic coin reward (from character abilities). */
  coinPickupBonusPct: number;
  /** Flat speed bonus added every frame (from character abilities). */
  runSpeedBonus: number;
  // — aerial boost (jump pads, UFOs, airplanes, lifts)
  /** True while the player is locked into an aerial sprint at high altitude. */
  aerialBoostActive: boolean;
  /** Distance (m) of aerial boost remaining; counts down using current speed. */
  aerialBoostRemaining: number;
  /** IDs of consumed aerial entities so they don't re-trigger after recycle. */
  consumedAerialIds: Set<string>;
  // — friendly NPC creatures (frogs/eagles/snakes)
  /** Snake-greet stockpile: each charge auto-melts the next obstacle hit. */
  venomCharges: number;
  /** True while the player's input lerp is dampened (snake snub punishment). */
  reflexSlowActive: boolean;
  /** Seconds remaining on the reflex-slow debuff. */
  reflexSlowTimer: number;
  /** Active aerial entity id of the closest greetable creature, or null. */
  nearbyCreatureId: string | null;
  /** Kind of nearby creature (drives the HUD greet prompt). */
  nearbyCreatureKind: CreatureKind | null;
  // — spin wheel
  /** Unix-ms timestamp at which the next free spin becomes available. */
  nextFreeSpinAt: number;
  /** When non-null, drives the spin wheel modal (segment to land on). */
  pendingSpin: {
    id: number;
    segmentIndex: number;
    reward: SpinReward;
    /** Source of this spin so we can show it to the user. */
    source: "free" | "paid" | "bulk";
  } | null;
  /** Queue of spin results from the most recent batch (for bulk spins). */
  spinQueue: { segmentIndex: number; reward: SpinReward }[];
  // — daily retention systems
  dailyStreak: DailyStreakState;
  dailyMissions: DailyMissionsState;
  /** When true, the daily-rewards modal is shown over the title screen. */
  dailyModalOpen: boolean;
  /** When true, in-game tutorial coaching bubbles are shown. */
  tutorialActive: boolean;
  // — run-config (T01)
  /** Player's currently selected difficulty (persists; snapshotted on startGame). */
  selectedDifficulty: Difficulty;
  /** Player's currently selected time-mode (persists; snapshotted on startGame). */
  selectedTimeMode: TimeMode;
  /** Player's currently selected run-mode (solo / race / multiplayer). */
  selectedRunMode: RunMode;
  // — Explore-mode quest system (sandbox-style objectives).
  /** Persistent lifetime quest counters + completed quest ids. */
  questProgress: QuestProgress;
  /** Per-run counters (reset on every Explore run start). */
  questRunCounters: QuestRunCounters;
  /** One-shot toast emitted when a quest just completed. UI clears via `dismissQuestToast`. */
  questToast: QuestCompletionToast | null;
  /** True while the journal panel is open (pauses run for readability). */
  questLogOpen: boolean;
  /** Snapshot of `paused` taken when the journal opened, restored on close. */
  questLogWasPaused: boolean;
  /**
   * `tavernSpawnDistance` of the most recently *counted* tavern visit. Prevents
   * close+reopen of the same tavern from inflating the visitTaverns counter.
   */
  questLastCountedTavern: number;
  selectedTeamFill: "friends" | "random";
  proximitySettings: ProximitySettings;
  /** Generic per-user prefs (input speed, haptics, gyro). */
  userSettings: UserSettings;
  /** Camera viewpoint preference (persists). */
  cameraMode: CameraMode;
  /** Real-money pack purchases (persists). */
  purchases: PurchaseRecord[];
  /**
   * Cached spawn-rate multiplier for mythical beasts, derived from `purchases`.
   * 0 = no boost, 0.25 / 0.5 / 1.0 = +25% / +50% / +100% over base rate.
   * Recomputed via `getMythicalSpawnBoost(purchases)` on every purchase action.
   */
  mythicalSpawnBoost: number;
  // — race / multiplayer (T02)
  /** Snapshot of selected run-mode at startGame. */
  runMode: RunMode;
  /** Bot competitors for the current race (empty in solo). */
  bots: BotRacer[];
  /** Seconds elapsed since the race started (only ticks while running in race/multi). */
  raceClock: number;
  /** Player's finish time (s) once they cross the line, or null if not yet/solo. */
  playerFinishTime: number | null;
  /** Final podium summary, populated on raceComplete. */
  raceResult: RaceResultEntry[] | null;
  /**
   * Per-racer team membership for the current team-mode run, snapshotted
   * at startGame. Null in solo / race / multiplayer modes.
   */
  teamAssignment: TeamAssignment | null;
  /** Team standings, populated on raceComplete in team modes. */
  teamResult: TeamResultEntry[] | null;
  // — local friends list (T-friends)
  /** Player's local friends list (LOCAL STUB — names only). */
  friends: Friend[];
  // — developer mode (LOCAL STUB)
  /**
   * When true, the player has unlocked free access to every character /
   * gear / boost via the dev login modal. Persists across sessions.
   */
  developerMode: boolean;
  // — cursed relics & ghost shield (T02)
  /** Seconds remaining on the current ghost-shroud vision blackout. */
  ghostShroudTimer: number;
  /** Pre-loaded ghost-shield charges (each absorbs one cursed relic). */
  ghostShieldCharges: number;
  // — active-run snapshots (frozen at startGame so menu changes can't affect a live run)
  runDifficulty: Difficulty;
  runTimeMode: TimeMode;
  /** Multiplier on per-frame baseSpeed for this run (from difficulty). */
  runSpeedMult: number;
  /** Multiplier on coin/gem rewards for this run (from difficulty). */
  runRewardMult: number;
  /** Seconds remaining in a time-bounded run; +Infinity for unlimited. */
  runTimeRemaining: number;
  // — sniper (hard mode only)
  /** Lane (0..2) currently sighted by the sniper, or -1 if none. */
  sniperLane: number;
  /** Seconds remaining on the current sight-warning before the shot fires. */
  sniperWarningTimer: number;
  /** Seconds remaining on the after-shot muzzle flash for the visual. */
  sniperFireFlashTimer: number;
  /** Seconds until the next sniper cycle begins (cooldown after a shot). */
  sniperCooldownTimer: number;
  // — boss mode (2nd parallel sniper, doubled hard-mode mults)
  /** True when the active run is the special "boss" mode. */
  isBossRun: boolean;
  /** Second sniper lane (boss mode only); -1 when inactive. */
  sniperLaneB: number;
  sniperWarningTimerB: number;
  sniperFireFlashTimerB: number;
  sniperCooldownTimerB: number;
  // — super boss mode (3rd sniper, tripled hard-mode mults, 3× trap density)
  /**
   * True when the active run is the special "super boss" mode. When set,
   * `isBossRun` is ALSO true so all existing boss code paths still fire; the
   * super flag layers a third sniper + extra-juiced multipliers on top.
   */
  isSuperBossRun: boolean;
  /** Third sniper lane (super-boss only); -1 when inactive. */
  sniperLaneC: number;
  sniperWarningTimerC: number;
  sniperFireFlashTimerC: number;
  sniperCooldownTimerC: number;
  // — boss encounters (super-boss only)
  /**
   * Live combat snapshot. Non-null while a mandatory monster fight is in
   * progress; the main tick early-exits and the BossEncounterOverlay drives
   * its own combat tick. Cleared on victory + on phase changes.
   */
  bossEncounter: BossEncounterState | null;
  /** Distance (m) at which the *next* encounter will fire in the current run. */
  nextBossEncounterDistance: number;
  /** Total monsters defeated this run — drives encounter rotation + summary. */
  bossEncountersDefeated: number;
  /** Persisted weapon selection (used in boss encounters). */
  selectedWeaponId: WeaponId;
  /** Permanently unlocked weapons (persisted). Fists always included. */
  ownedWeaponIds: Set<WeaponId>;
  /** Upgrade level (0–MAX_WEAPON_LEVEL) per weapon. Persisted. */
  weaponLevels: Record<WeaponId, number>;
  // — gear refinement (T07)
  /** Per-gear refinement level 0..3. */
  gearLevels: Record<string, number>;
  // — manual character ability (HUD button)
  /** Seconds remaining until the ability button is ready (0 = ready). */
  abilityCooldown: number;
  // — in-run weapon attacks (non-boss modes)
  /** Seconds remaining on the weapon attack cooldown (0 = ready to fire). */
  weaponCooldownTimer: number;
  /** Set to true by the HUD tap; resolved each frame by Player.tsx. */
  weaponAttackPending: boolean;
  /** Creature IDs killed by weapon fire this run — cleared on run start. */
  killedCreatureIds: Set<string>;
  // — last-run summary (drives the mode-complete overlay)
  lastRunCoins: number;
  lastRunOres: { silver: number; gold: number; diamond: number };
  lastRunBonusCoins: number;
  lastRunBonusGems: number;

  // — character progression (T09)
  /** Per-character upgrade levels (Speed/Resistance/Strength), persisted. */
  characterUpgrades: CharacterUpgradesMap;
  /**
   * Distance (m) accumulated in the current life. Resets on `endGame`
   * (true death without revive) and on `startGame`, but is preserved
   * across `continueFromCheckpoint` so progress carries through a paid
   * continue.
   */
  signatureLifeDistance: number;
  /** True once `signatureLifeDistance` has crossed SIGNATURE_DISTANCE this run. */
  signatureArmed: boolean;
  /**
   * Monotonic counter incremented every time the signature buff fires;
   * the HUD listens on this to flash an arming toast.
   */
  signatureFiredId: number;
  /** Snapshot of the buff that fired most recently (for the toast text). */
  signatureLastFired: SignatureBuff | null;
}

interface GameActions {
  startGame: () => void;
  endGame: () => void;
  continueFromCheckpoint: () => boolean;
  addScore: (points: number) => void;
  activateGhost: () => void;
  activateSpeedBoost: () => void;
  activateMagnet: () => void;
  activateShield: () => void;
  consumeShield: () => void;
  /** Trigger or extend the aerial boost (called by jump pads + UFO catches). */
  triggerAerialBoost: (distance?: number) => void;
  /** Spawn the mad bull if it hasn't appeared yet this run. */
  spawnMadBull: () => void;
  /** Update the bull's relative Z each frame. */
  updateMadBullZ: (z: number) => void;
  /** Despawn the bull (off-screen or after collision). */
  clearMadBull: () => void;
  /** Apply the mad bull's hit: front = -50m knockback, behind = +50m airborne. */
  hitByMadBull: (direction: "front" | "behind") => void;
  /**
   * Apply a dynamite explosion to the player: -60m knockback, 1.5s invuln,
   * and a 0.45s HUD flash. Non-fatal — designed as a "setback you'll recover
   * from" rather than a death.
   */
  triggerDynamite: () => void;
  /** Spawn the next explore-mode tavern at the current distance. */
  spawnTavern: () => void;
  /** Open the tavern interaction modal (pauses the run). */
  openTavernMenu: () => void;
  /** Close the tavern modal without ordering anything. */
  closeTavernMenu: () => void;
  /** Order an item from the tavern menu — applies its buff and despawns the tavern. */
  consumeTavernItem: (itemId: import("@/game/taverns").TavernItemKind) => void;
  /** Push a chat bubble into the live feed (player or bot). */
  sendEmote: (input: { senderId: string; senderName: string; color: string; text: string }) => void;
  /** Mark an aerial entity as consumed so it stops colliding/rendering. */
  consumeAerialEntity: (id: string) => void;
  /** Player greeted a creature → grant kind-specific positive effect. */
  greetCreature: (id: string, kind: CreatureKind) => void;
  /** Player ignored/passed a creature without greeting → kind-specific penalty (snake only). */
  snubCreature: (id: string, kind: CreatureKind) => void;
  /** Decrement venom stockpile by 1 (called when an obstacle hit is auto-melted). */
  consumeVenomCharge: () => void;
  /** Update HUD's nearby-creature prompt; pass nulls to clear. */
  setNearbyCreature: (id: string | null, kind: CreatureKind | null) => void;
  tick: (delta: number) => void;
  markRelicCollected: (id: string) => void;
  clearCollectedRelics: () => void;
  togglePause: () => void;
  resume: () => void;
  quitToTitle: () => void;
  setCharacter: (id: string) => void;
  buyCharacter: (id: string) => boolean;
  dismissMilestone: () => void;
  dismissRewardToast: () => void;
  addCoins: (n: number) => void;
  addGems: (n: number) => void;
  // mines & crafting
  enterMine: (type: Material) => void;
  collectOre: (oreId: string, type: Material) => void;
  craftGear: (id: string) => boolean;
  /**
   * Toggle a gear in/out of the equipped loadout.
   * - If already equipped → removes it.
   * - If not equipped and a free slot exists → adds it.
   * - If at the slot cap → no-op (UI should disable the button).
   * - Passing `null` clears the entire loadout (legacy semantics for
   *   "unequip everything").
   */
  equipGear: (id: string | null) => void;
  /** Spend gems to unlock the next gear slot. Returns false if can't afford or already at max. */
  purchaseGearSlot: () => boolean;
  craftBoost: (id: string) => boolean;
  consumeFreeRevive: () => boolean;
  dismissOreToast: () => void;
  // spin wheel
  trySpin: (source: "free" | "paid") => boolean;
  spinBulk: () => boolean;
  /** Buy a bulk-spin tier pack (25/50/100/1000); returns false if a spin is
   *  already pending or the player can't afford it. Generalises spinBulk. */
  spinTier: (count: number, gemCost: number) => boolean;
  finishSpin: () => void;
  clearSpinQueue: () => void;
  // daily retention systems
  openDailyModal: () => void;
  closeDailyModal: () => void;
  claimDailyReward: () => void;
  ensureMissionsForToday: () => void;
  claimMissionReward: (templateId: string) => boolean;
  /** Persist tutorial-seen flag and turn off the in-run overlay. */
  completeTutorial: () => void;
  /** Re-arm the tutorial for the next run (used by the title-screen "Demo" button). */
  replayTutorial: () => void;
  // — run-config (T01)
  setSelectedDifficulty: (d: Difficulty) => void;
  setSelectedTimeMode: (t: TimeMode) => void;
  setSelectedRunMode: (m: RunMode) => void;
  // — Boss encounters (super-boss only)
  /** Persist the player's chosen weapon for boss encounters. */
  setSelectedWeapon: (w: WeaponId) => void;
  /**
   * Spend coins to permanently unlock a weapon. Returns true on success,
   * false if not enough coins or already owned.
   */
  purchaseWeapon: (id: WeaponId) => boolean;
  /**
   * Spend coins to upgrade a weapon by one level. Returns true on success.
   * Fails if: not owned, already at max level, or can't afford.
   */
  upgradeWeapon: (id: WeaponId) => boolean;
  /** Player Attack tap inside an active encounter. No-op when on cooldown. */
  attackBoss: () => void;
  /** Player Dodge tap inside an active encounter. Only useful in the dodge window. */
  dodgeBossAttack: () => void;
  /** Drives the encounter combat loop; called by BossEncounterOverlay. */
  tickBossEncounter: (delta: number) => void;
  // — Explore-mode quests
  /** Open the quest journal (pauses run while in Explore). */
  openQuestLog: () => void;
  /** Close the quest journal. */
  closeQuestLog: () => void;
  /** Dismiss the most recent quest-completion toast. */
  dismissQuestToast: () => void;
  setSelectedTeamFill: (f: "friends" | "random") => void;
  setProximityEnabled: (enabled: boolean) => void;
  setProximityCategory: (cat: ProximityCategory, enabled: boolean) => void;
  setCursorSpeed: (n: number) => void;
  setHapticEnabled: (b: boolean) => void;
  setGyroEnabled: (b: boolean) => void;
  setThemeMode: (m: ThemeMode) => void;
  /**
   * Mark a real-money pack as purchased. Persists to localStorage and
   * recomputes `mythicalSpawnBoost` so future segments spawn beasts at the
   * boosted rate. The actual Stripe checkout call happens at the UI layer;
   * this action is invoked by the success handler.
   */
  purchasePack: (id: PackTier) => void;
  toggleCameraMode: () => void;
  // — cursed relics / race (T02)
  /**
   * Player picked up a cursed relic. If `ghostShieldCharges > 0`, consumes
   * one charge instead. Otherwise rolls a 2–5s shroud duration.
   */
  triggerCursedRelic: () => void;
  /** Player picked up an in-run ghost-shield relic (+1 charge, capped). */
  grantGhostShieldCharge: () => void;
  /** Dismiss the post-race podium and return to title. */
  dismissRaceComplete: () => void;
  // — friends (LOCAL STUB)
  /** Add a friend by display name. Returns ok / error message. */
  addFriend: (rawName: string) => { ok: boolean; error: string | null };
  /** Remove a friend by id. */
  removeFriend: (id: string) => void;
  // — developer mode (LOCAL STUB)
  /**
   * Validate a developer code and, if valid, enable dev mode + grant the
   * full unlock bundle. Returns true if the code was accepted.
   */
  tryDevCode: (code: string) => boolean;
  /** Turn off dev mode (resources keep what they have, ownership is retained). */
  disableDevMode: () => void;
  /** End-of-time celebration: persists summary and transitions to "completed" phase. */
  completeRun: () => void;
  // — sniper (T03)
  /**
   * Per-frame sniper update. Called from the player tick with the player's
   * current lane index. Returns true if a shot just landed on the player's
   * lane (caller handles the consequence — shield/venom/invuln/death).
   */
  tickSniper: (delta: number, playerLane: number) => boolean;
  // — gear refinement (T07)
  /** Spend ore to bump a gear's refinement level. Returns true on success. */
  refineGear: (id: string) => boolean;
  /**
   * Manually trigger the equipped character's ability. No-op unless the
   * cooldown has elapsed and the run is in the "running" phase. Resets the
   * cooldown to ABILITY_COOLDOWN_MAX on success.
   */
  activateAbility: () => boolean;
  /** HUD tap — arms a pending weapon shot if the cooldown is elapsed. */
  requestWeaponAttack: () => void;
  /**
   * Called by Player.tsx each frame when `weaponAttackPending` is true.
   * Marks the supplied creature IDs as killed, awards score, starts cooldown.
   */
  fireWeaponAtCreatures: (ids: string[]) => void;

  // — character progression (T09)
  /**
   * Spend coins or gems to bump a single stat on a single character. Returns
   * true on success. No-op if the character is locked, the stat is already at
   * MAX_STAT_LEVEL, or the player can't afford the cost.
   */
  upgradeStat: (
    characterId: string,
    stat: CharacterStat,
    currency: "coins" | "gems",
  ) => boolean;
}

const initialTopScores = loadTopScores();
const initialOwned = new Set(loadOwnedCharacters());
const initialCharacter = loadCharacterId();
const initialCharacterUpgrades = loadCharacterUpgrades();
const initialSeed = (Math.random() * 0xffffffff) >>> 0;
const initialOres = loadOres();
const initialOwnedGears = new Set(loadOwnedGears());
const initialEquippedGear = loadEquippedGear();
// Multi-slot loadout — filtered against actually-owned gear so a stale id
// never lingers after a save migration.
const initialEquippedGearIds = loadEquippedGearIds().filter((id) =>
  initialOwnedGears.has(id),
);
const initialGearSlotCount = loadGearSlotCount();
const initialBoosts = loadBoostInventory();
const initialDailyStreak = loadDailyStreak();
const initialDailyMissions = (() => {
  const loaded = loadMissions();
  const today = todayKey();
  if (loaded.rolledForDay !== today) {
    const fresh: DailyMissionsState = {
      rolledForDay: today,
      missions: rollMissionsForDay(today),
    };
    saveMissions(fresh);
    return fresh;
  }
  return loaded;
})();
const initialTutorialSeen = loadTutorialSeen();
// Auto-open the daily modal if the player hasn't yet claimed today.
const initialDailyModalOpen = canClaimToday(initialDailyStreak);

let milestoneIdCounter = 1;
let oreToastIdCounter = 1;
let questToastIdCounter = 1;

/**
 * Helper: apply a quest delta and return the updated quest state slice plus
 * any side-effect rewards (coins/gems) and the latest completion toast.
 *
 * `kind` selects which counter to bump. For "tryBrews" the `payload` is the
 * unique tavern-item id; for "discoverBiomes" it's the biome id; otherwise it's
 * a numeric amount applied to the matching lifetime counter.
 *
 * Returns nulls when nothing changed (e.g. duplicate brew, biome already
 * visited this run) so callers can early-return cheaply.
 */
function applyQuestProgress(
  progress: QuestProgress,
  run: QuestRunCounters,
  kind: "visitTaverns" | "tryBrews" | "collectOres" | "greetCreatures" | "wander" | "collectRelics" | "discoverBiomes",
  payload: number | string,
): {
  progress: QuestProgress;
  run: QuestRunCounters;
  toast: QuestCompletionToast | null;
  bonusCoins: number;
  bonusGems: number;
} | null {
  let nextProg = progress;
  let nextRun = run;
  let mutated = false;

  switch (kind) {
    case "visitTaverns":
      nextProg = { ...progress, visitTaverns: progress.visitTaverns + (payload as number) };
      mutated = true;
      break;
    case "collectOres":
      nextProg = { ...progress, collectOres: progress.collectOres + (payload as number) };
      mutated = true;
      break;
    case "greetCreatures":
      nextProg = { ...progress, greetCreatures: progress.greetCreatures + (payload as number) };
      mutated = true;
      break;
    case "wander":
      nextProg = { ...progress, wander: progress.wander + (payload as number) };
      mutated = true;
      break;
    case "collectRelics":
      nextProg = { ...progress, collectRelics: progress.collectRelics + (payload as number) };
      mutated = true;
      break;
    case "tryBrews": {
      const id = payload as string;
      if (progress.brewsTried.includes(id)) return null;
      nextProg = { ...progress, brewsTried: [...progress.brewsTried, id] };
      mutated = true;
      break;
    }
    case "discoverBiomes": {
      const id = payload as string;
      if (run.biomesThisRun.includes(id)) return null;
      nextRun = { ...run, biomesThisRun: [...run.biomesThisRun, id] };
      mutated = true;
      break;
    }
  }

  if (!mutated) return null;

  // Detect newly completed quests and grant rewards.
  const newly = findNewlyCompleted(nextProg, nextRun);
  let bonusCoins = 0;
  let bonusGems = 0;
  let toast: QuestCompletionToast | null = null;
  if (newly.length > 0) {
    const completedIds = [...nextProg.completedQuestIds];
    for (const q of newly) {
      bonusCoins += q.rewardCoins;
      bonusGems += q.rewardGems;
      completedIds.push(q.id);
    }
    nextProg = { ...nextProg, completedQuestIds: completedIds };
    // Surface the *last* completion as the toast (rare to complete >1 at once).
    const last = newly[newly.length - 1];
    toast = {
      id: questToastIdCounter++,
      questId: last.id,
      title: last.title,
      emoji: last.emoji,
      rewardCoins: last.rewardCoins,
      rewardGems: last.rewardGems,
    };
  }

  saveQuestProgress(nextProg);
  return { progress: nextProg, run: nextRun, toast, bonusCoins, bonusGems };
}
let spinIdCounter = 1;

/**
 * Build a single spin result. Resolves character rewards immediately against
 * the supplied owned-character set so the reveal label always matches what
 * will actually be granted (and bulk pulls can pre-walk the owned set to
 * avoid duplicate character grants).
 */
function buildSpin(state: {
  ownedCharacterIds: Set<string>;
  ownedGearIds: Set<string>;
}): {
  segmentIndex: number;
  reward: SpinReward;
} {
  const segmentIndex = pickSegmentIndex(Math.random);
  const reward = SPIN_SEGMENTS[segmentIndex].build(Math.random);
  if (reward.kind === "character") {
    // Exclude pack-exclusive limited-edition characters — those can only
    // be granted by their paid pack, never by the spin wheel.
    const unowned = CHARACTERS.filter(
      (c) => !state.ownedCharacterIds.has(c.id) && !PACK_EXCLUSIVE_CHARACTER_IDS.has(c.id),
    );
    if (unowned.length > 0) {
      const pick = unowned[Math.floor(Math.random() * unowned.length)];
      reward.characterId = pick.id;
      reward.label = `Unlocked ${pick.name}!`;
    } else {
      // Roster full → convert to gems before reveal.
      const fallback = 50;
      reward.kind = "gems";
      reward.amount = fallback;
      reward.label = `Roster full · +${fallback} Gems`;
      reward.icon = "💎";
      reward.color = "#7ce0ff";
    }
  } else if (reward.kind === "gear") {
    const unowned = GEARS.filter((g) => !state.ownedGearIds.has(g.id));
    if (unowned.length > 0) {
      const pick = unowned[Math.floor(Math.random() * unowned.length)];
      reward.gearId = pick.id;
      reward.label = `Crafted ${pick.name}!`;
      reward.icon = pick.icon;
    } else {
      // Workshop full → convert to a small gold-ore prize.
      reward.kind = "ore";
      reward.oreType = "gold";
      reward.amount = 4;
      reward.label = "Workshop full · +4 Gold Ore";
      reward.icon = "🥇";
      reward.color = "#ffd24a";
    }
  }
  return { segmentIndex, reward };
}

/**
 * Grant a daily-streak or mission reward into the appropriate persistent
 * stores. Returns a partial state patch to merge with `set()`. Centralized
 * so both systems behave identically.
 *
 * For "character" rewards: picks a random unowned character; if the roster
 * is already full, falls back to +50 gems so the player is never stiffed.
 */
let _rewardToastIdSeq = 1;
function nextRewardToastId(): number {
  return _rewardToastIdSeq++;
}

interface GrantedDescriptor {
  icon: string;
  label: string;
  color: string;
}

function grantSimpleReward(
  state: {
    coins: number;
    gems: number;
    ores: OreState;
    boostInventory: Record<string, number>;
    ownedCharacterIds: Set<string>;
  },
  reward: {
    kind: "coins" | "gems" | "ore" | "boost" | "character";
    amount: number;
    oreType?: Material;
    boostId?: string;
  },
): { updates: Partial<GameState>; granted: GrantedDescriptor } {
  const updates: Partial<GameState> = {};
  // Default descriptor — overwritten by each branch with what was actually
  // granted (important for the day-7 character → gems fallback path).
  let granted: GrantedDescriptor = {
    icon: "🎁",
    label: `+${reward.amount}`,
    color: "#ffd700",
  };
  switch (reward.kind) {
    case "coins": {
      const next = state.coins + reward.amount;
      saveCoins(next);
      updates.coins = next;
      granted = { icon: "🪙", label: `+${reward.amount} Coins`, color: "#ffd166" };
      break;
    }
    case "gems": {
      const next = state.gems + reward.amount;
      saveGems(next);
      updates.gems = next;
      granted = { icon: "💎", label: `+${reward.amount} Gems`, color: "#7ce0ff" };
      break;
    }
    case "ore": {
      if (reward.oreType) {
        const newOres: OreState = {
          ...state.ores,
          [reward.oreType]: state.ores[reward.oreType] + reward.amount,
        };
        saveOres(newOres);
        updates.ores = newOres;
        const oreIcons: Record<Material, string> = {
          silver: "🥈",
          gold: "🥇",
          diamond: "💠",
        };
        const oreColors: Record<Material, string> = {
          silver: "#cfd8dc",
          gold: "#ffd24a",
          diamond: "#7ce0ff",
        };
        granted = {
          icon: oreIcons[reward.oreType],
          label: `+${reward.amount} ${reward.oreType.charAt(0).toUpperCase()}${reward.oreType.slice(1)} Ore`,
          color: oreColors[reward.oreType],
        };
      }
      break;
    }
    case "boost": {
      if (reward.boostId) {
        const newInv = {
          ...state.boostInventory,
          [reward.boostId]:
            (state.boostInventory[reward.boostId] ?? 0) + reward.amount,
        };
        saveBoostInventory(newInv);
        updates.boostInventory = newInv;
        const boostDef = BOOSTS.find((b) => b.id === reward.boostId);
        granted = {
          icon: boostDef?.icon ?? "🧲",
          label: `+${reward.amount} ${boostDef?.name ?? reward.boostId}`,
          color: "#ff9900",
        };
      }
      break;
    }
    case "character": {
      // Same exclusion as the spin wheel — never give away a paid SKU.
      const unowned = CHARACTERS.filter(
        (c) =>
          !state.ownedCharacterIds.has(c.id) &&
          !PACK_EXCLUSIVE_CHARACTER_IDS.has(c.id),
      );
      if (unowned.length > 0) {
        const pick = unowned[Math.floor(Math.random() * unowned.length)];
        const newOwned = new Set(state.ownedCharacterIds);
        newOwned.add(pick.id);
        saveOwnedCharacters([...newOwned]);
        updates.ownedCharacterIds = newOwned;
        granted = {
          icon: "🌟",
          label: `Unlocked: ${pick.name}`,
          color: "#ff9ed1",
        };
      } else {
        // Roster full — never stiff the player. Fall back to gems and SAY so.
        const fallback = 50;
        const next = state.gems + fallback;
        saveGems(next);
        updates.gems = next;
        granted = {
          icon: "💎",
          label: `+${fallback} Gems (roster full)`,
          color: "#7ce0ff",
        };
      }
      break;
    }
  }
  return { updates, granted };
}

/**
 * Bump progress on any mission whose template matches `goal`. Returns the
 * updated DailyMissionsState (or the same reference if nothing changed).
 * Auto-rolls a fresh trio if a new calendar day has begun since the last
 * update, so missions reset at midnight without an explicit timer.
 */
function applyMissionProgress(
  current: DailyMissionsState,
  goal: MissionGoal,
  amount: number,
): DailyMissionsState {
  if (amount <= 0) return current;
  const today = todayKey();
  let base = current;
  let changed = false;
  if (current.rolledForDay !== today) {
    base = { rolledForDay: today, missions: rollMissionsForDay(today) };
    changed = true;
  }
  const missions = base.missions.map((m) => {
    const t = getMissionTemplate(m.templateId);
    if (!t || t.goal !== goal) return m;
    if (m.progress >= t.target) return m;
    const next = Math.min(t.target, m.progress + amount);
    if (next !== m.progress) {
      changed = true;
      return { ...m, progress: next };
    }
    return m;
  });
  if (!changed) return current;
  const out: DailyMissionsState = { ...base, missions };
  saveMissions(out);
  return out;
}

/**
 * Consume a single charge of any boost matching `effect`. Each boost id in
 * the inventory is decremented by at most 1 (not the entire stack), so a
 * stockpile of N Iron Lures lasts N runs.
 */
function consumeBoostsByEffect(
  inventory: Record<string, number>,
  effect: string,
): { newInventory: Record<string, number>; count: number } {
  const out = { ...inventory };
  let count = 0;
  for (const b of BOOSTS) {
    if (b.effect !== effect) continue;
    const owned = out[b.id] ?? 0;
    if (owned > 0) {
      count += 1;
      const remaining = owned - 1;
      if (remaining > 0) out[b.id] = remaining;
      else delete out[b.id];
    }
  }
  return { newInventory: out, count };
}

export const useGameStore = create<GameState & GameActions>((set, get) => ({
  phase: "title",
  score: 0,
  distance: 0,
  speed: BASE_SPEED,
  ghostActive: false,
  ghostTimer: 0,
  speedBoostActive: false,
  speedBoostTimer: 0,
  magnetActive: false,
  magnetTimer: 0,
  shieldActive: false,
  invulnTimer: 0,
  /** Seconds remaining on the dynamite-blast HUD flash. 0 = no flash. */
  dynamiteFlashTimer: 0,
  madBullKind: "bull",
  madBullEffect: "push",
  madBullSpawned: false,
  madBullActive: false,
  madBullLane: 1,
  madBullZ: 0,
  madBullDirection: "front",
  madBullSpawnTimer: 0,
  emoteMessages: [],
  breatherActive: false,
  breatherStartedAt: 0,
  darkStretchActive: false,
  darkStretchStartedAt: 0,
  tavernSpawnDistance: 0,
  tavernLane: -1,
  nextTavernAt: 150,
  tavernMenuOpen: false,
  trackEventKind: null,
  trackEventSpawnDistance: 0,
  // First set-piece arrives early so players see one in the first 400m.
  nextTrackEventAt: 350,
  trackEventCycleIndex: 0,
  highScore: initialTopScores[0] ?? 0,
  topScores: initialTopScores,
  collectedRelicIds: new Set<string>(),
  collectedOreIds: new Set<string>(),
  biomeIndex: 0,
  paused: false,
  characterId: initialOwned.has(initialCharacter) ? initialCharacter : CHARACTERS[0].id,
  coins: loadCoins(),
  gems: loadGems(),
  ownedCharacterIds: initialOwned,
  difficultyTier: 0,
  lastCheckpoint: 0,
  milestone: null,
  rewardToast: null,
  runSeed: initialSeed,
  ores: initialOres,
  mineRunActive: false,
  mineRunType: null,
  mineExitDistance: 0,
  mineEnterDistance: 0,
  oreToast: null,
  ownedGearIds: initialOwnedGears,
  equippedGearId:
    initialEquippedGearIds[0] ??
    (initialOwnedGears.has(initialEquippedGear ?? "") ? initialEquippedGear : null),
  equippedGearIds: initialEquippedGearIds.slice(0, initialGearSlotCount),
  gearSlotCount: initialGearSlotCount,
  boostInventory: initialBoosts,
  freeRevives: 0,
  coinPickupBonusPct: 0,
  runSpeedBonus: 0,
  aerialBoostActive: false,
  aerialBoostRemaining: 0,
  consumedAerialIds: new Set<string>(),
  venomCharges: 0,
  reflexSlowActive: false,
  reflexSlowTimer: 0,
  nearbyCreatureId: null,
  nearbyCreatureKind: null,
  nextFreeSpinAt: loadNextFreeSpinAt(),
  pendingSpin: null,
  spinQueue: [],
  dailyStreak: initialDailyStreak,
  dailyMissions: initialDailyMissions,
  dailyModalOpen: initialDailyModalOpen,
  // Tutorial defaults to active for first-run players. Manually re-armable
  // via the title-screen "Replay tutorial" button.
  tutorialActive: !initialTutorialSeen,
  // Run-config selections — persisted across sessions, snapshotted on startGame.
  selectedDifficulty: loadSelectedDifficulty(),
  selectedTimeMode: loadSelectedTimeMode(),
  selectedRunMode: loadSelectedRunMode(),
  selectedWeaponId: loadSelectedWeapon(),
  ownedWeaponIds: loadOwnedWeapons(),
  weaponLevels: loadWeaponLevels(),
  bossEncounter: null,
  nextBossEncounterDistance: BOSS_ENCOUNTER_INTERVAL_M,
  bossEncountersDefeated: 0,
  questProgress: loadQuestProgress(),
  questRunCounters: emptyQuestRunCounters(),
  questToast: null,
  questLogOpen: false,
  questLogWasPaused: false,
  questLastCountedTavern: -1,
  selectedTeamFill: loadSelectedTeamFill(),
  proximitySettings: loadProximitySettings(),
  userSettings: loadUserSettings(),
  purchases: loadPurchases(),
  mythicalSpawnBoost: getMythicalSpawnBoost(loadPurchases()),
  cameraMode: loadCameraMode(),
  runMode: "solo",
  bots: [],
  raceClock: 0,
  playerFinishTime: null,
  raceResult: null,
  teamAssignment: null,
  teamResult: null,
  friends: loadFriends(),
  developerMode: loadDevMode(),
  ghostShroudTimer: 0,
  ghostShieldCharges: 0,
  runDifficulty: "medium",
  runTimeMode: "unlimited",
  runSpeedMult: 1,
  runRewardMult: 1,
  runTimeRemaining: Number.POSITIVE_INFINITY,
  sniperLane: -1,
  sniperWarningTimer: 0,
  sniperFireFlashTimer: 0,
  sniperCooldownTimer: 0,
  isBossRun: false,
  isSuperBossRun: false,
  sniperLaneC: -1,
  sniperWarningTimerC: 0,
  sniperFireFlashTimerC: 0,
  sniperCooldownTimerC: Number.POSITIVE_INFINITY,
  sniperLaneB: -1,
  sniperWarningTimerB: 0,
  sniperFireFlashTimerB: 0,
  sniperCooldownTimerB: 0,
  gearLevels: loadGearLevels(),
  abilityCooldown: 0,
  weaponCooldownTimer: 0,
  weaponAttackPending: false,
  killedCreatureIds: new Set<string>(),
  lastRunCoins: 0,
  lastRunOres: { silver: 0, gold: 0, diamond: 0 },
  lastRunBonusCoins: 0,
  lastRunBonusGems: 0,
  // Character progression (T09)
  characterUpgrades: initialCharacterUpgrades,
  signatureLifeDistance: 0,
  signatureArmed: false,
  signatureFiredId: 0,
  signatureLastFired: null,

  setCharacter: (id: string) => {
    const owned = get().ownedCharacterIds;
    if (!owned.has(id)) return;
    saveCharacterId(id);
    set({ characterId: id });
  },

  buyCharacter: (id: string): boolean => {
    const state = get();
    const char = CHARACTERS.find((c) => c.id === id);
    if (!char) return false;
    if (state.ownedCharacterIds.has(id)) return false;
    if (state.highScore < char.unlockScore) return false;
    if (state.coins < char.coinPrice) return false;
    const newCoins = state.coins - char.coinPrice;
    const newOwned = new Set(state.ownedCharacterIds);
    newOwned.add(id);
    saveCoins(newCoins);
    saveOwnedCharacters([...newOwned]);
    set({ coins: newCoins, ownedCharacterIds: newOwned });
    return true;
  },

  addCoins: (n: number) => {
    const state = get();
    const delta = Math.floor(n);
    const next = Math.max(0, state.coins + delta);
    saveCoins(next);
    const dailyMissions =
      delta > 0
        ? applyMissionProgress(state.dailyMissions, "coins", delta)
        : state.dailyMissions;
    // Track in-run coin earnings for the mode-complete summary.
    const lastRunCoins =
      state.phase === "running" && delta > 0
        ? state.lastRunCoins + delta
        : state.lastRunCoins;
    set({ coins: next, dailyMissions, lastRunCoins });
  },

  addGems: (n: number) => {
    const next = Math.max(0, get().gems + Math.floor(n));
    saveGems(next);
    set({ gems: next });
  },

  dismissMilestone: () => set({ milestone: null }),
  dismissOreToast: () => set({ oreToast: null }),
  dismissRewardToast: () => set({ rewardToast: null }),

  togglePause: () => set((s) => (s.phase === "running" ? { paused: !s.paused } : {})),
  resume: () => set({ paused: false }),
  quitToTitle: () =>
    set({
      phase: "title",
      paused: false,
      milestone: null,
      mineRunActive: false,
      mineRunType: null,
      mineEnterDistance: 0,
      mineExitDistance: 0,
      collectedOreIds: new Set<string>(),
      oreToast: null,
      freeRevives: 0,
      coinPickupBonusPct: 0,
      runSpeedBonus: 0,
      aerialBoostActive: false,
      aerialBoostRemaining: 0,
      consumedAerialIds: new Set<string>(),
      venomCharges: 0,
      reflexSlowActive: false,
      reflexSlowTimer: 0,
      nearbyCreatureId: null,
      nearbyCreatureKind: null,
      pendingSpin: null,
      spinQueue: [],
      // Reset sniper + countdown on title return so a stale shot can never
      // carry into the next run.
      sniperLane: -1,
      sniperWarningTimer: 0,
      sniperFireFlashTimer: 0,
      sniperCooldownTimer: 0,
      isBossRun: false,
  isSuperBossRun: false,
  sniperLaneC: -1,
  sniperWarningTimerC: 0,
  sniperFireFlashTimerC: 0,
  sniperCooldownTimerC: Number.POSITIVE_INFINITY,
      sniperLaneB: -1,
      sniperWarningTimerB: 0,
      sniperFireFlashTimerB: 0,
      sniperCooldownTimerB: 0,
      // Boss encounter: clear any in-progress combat snapshot on title return.
      bossEncounter: null,
      nextBossEncounterDistance: BOSS_ENCOUNTER_INTERVAL_M,
      bossEncountersDefeated: 0,
      runTimeRemaining: Number.POSITIVE_INFINITY,
      // Clear manual ability cooldown so the title screen / next run starts clean.
      abilityCooldown: 0,
      weaponCooldownTimer: 0,
      weaponAttackPending: false,
      killedCreatureIds: new Set<string>(),
      // Reset signature meter so quitting to title doesn't carry stale progress.
      signatureLifeDistance: 0,
      signatureArmed: false,
    }),

  // ─── mines ───────────────────────────────────────────────────────
  enterMine: (type: Material) => {
    const state = get();
    if (state.mineRunActive) return;
    if (state.phase !== "running") return;
    const cfg = MINE_TYPES[type];
    // Tier-continuity guard: clamp the exit so we always reconnect inside
    // the same difficulty tier the player entered from. If the resulting
    // mine would be too short to be worth playing, skip the entry entirely.
    const tierEnd = (state.difficultyTier + 1) * DIFFICULTY_INTERVAL;
    const naturalExit = state.distance + cfg.length;
    const clampedExit = Math.min(naturalExit, tierEnd - 30);
    if (clampedExit - state.distance < 80) return;
    set({
      mineRunActive: true,
      mineRunType: type,
      mineEnterDistance: state.distance,
      mineExitDistance: clampedExit,
      // Fresh ore set so previously collected ids don't bleed through.
      collectedOreIds: new Set<string>(),
    });
  },

  collectOre: (oreId: string, type: Material) =>
    set((s) => {
      if (s.collectedOreIds.has(oreId)) return {};
      const newSet = new Set(s.collectedOreIds);
      newSet.add(oreId);
      const newOres = { ...s.ores, [type]: s.ores[type] + 1 };
      saveOres(newOres);
      // Track per-run ore haul for the mode-complete celebration overlay.
      const newLastRunOres = {
        ...s.lastRunOres,
        [type]: s.lastRunOres[type] + 1,
      };
      const patch: Partial<GameState> = {
        collectedOreIds: newSet,
        ores: newOres,
        lastRunOres: newLastRunOres,
        oreToast: { id: oreToastIdCounter++, type, amount: 1 },
        dailyMissions: applyMissionProgress(s.dailyMissions, "oresCollected", 1),
      };
      if (s.selectedRunMode === "explore") {
        const q = applyQuestProgress(s.questProgress, s.questRunCounters, "collectOres", 1);
        if (q) {
          patch.questProgress = q.progress;
          patch.questRunCounters = q.run;
          if (q.toast) patch.questToast = q.toast;
          if (q.bonusCoins > 0) {
            const c = s.coins + q.bonusCoins;
            patch.coins = c;
            saveCoins(c);
          }
          if (q.bonusGems > 0) {
            const g = s.gems + q.bonusGems;
            patch.gems = g;
            saveGems(g);
          }
        }
      }
      return patch;
    }),

  // ─── crafting ────────────────────────────────────────────────────
  craftGear: (id: string): boolean => {
    const state = get();
    const gear = GEARS.find((g) => g.id === id);
    if (!gear) return false;
    if (state.ownedGearIds.has(id)) return false;
    if (!canAffordCost(gear.cost, state.ores)) return false;
    const newOres: OreState = {
      silver: state.ores.silver - (gear.cost.silver ?? 0),
      gold: state.ores.gold - (gear.cost.gold ?? 0),
      diamond: state.ores.diamond - (gear.cost.diamond ?? 0),
    };
    const newOwned = new Set(state.ownedGearIds);
    newOwned.add(id);
    saveOres(newOres);
    saveOwnedGears([...newOwned]);
    // Auto-equip into the first free slot if there's room. Once the loadout
    // fills up the player decides what to swap manually.
    let newEquippedIds = state.equippedGearIds;
    if (newEquippedIds.length < state.gearSlotCount && !newEquippedIds.includes(id)) {
      newEquippedIds = [...newEquippedIds, id];
      saveEquippedGearIds(newEquippedIds);
    }
    set({
      ores: newOres,
      ownedGearIds: newOwned,
      equippedGearIds: newEquippedIds,
      equippedGearId: newEquippedIds[0] ?? null,
    });
    return true;
  },

  equipGear: (id: string | null) => {
    const state = get();
    // Legacy "clear everything" path.
    if (id === null) {
      saveEquippedGearIds([]);
      set({ equippedGearIds: [], equippedGearId: null });
      return;
    }
    if (!state.ownedGearIds.has(id)) return;
    let next: string[];
    if (state.equippedGearIds.includes(id)) {
      // Toggle off — unequip from whichever slot held it.
      next = state.equippedGearIds.filter((x) => x !== id);
    } else if (state.equippedGearIds.length >= state.gearSlotCount) {
      // No free slot — UI should prevent this, but defend the action.
      return;
    } else {
      next = [...state.equippedGearIds, id];
    }
    saveEquippedGearIds(next);
    set({ equippedGearIds: next, equippedGearId: next[0] ?? null });
  },

  purchaseGearSlot: (): boolean => {
    const state = get();
    if (state.gearSlotCount >= MAX_GEAR_SLOT_COUNT) return false;
    // Cost to expand from N → N+1 lives at index N (0-based: slot 1 free,
    // slot 2 = GEAR_SLOT_GEM_COSTS[1], …).
    const cost = GEAR_SLOT_GEM_COSTS[state.gearSlotCount] ?? Infinity;
    if (state.gems < cost) return false;
    const nextSlots = state.gearSlotCount + 1;
    const nextGems = state.gems - cost;
    saveGearSlotCount(nextSlots);
    saveGems(nextGems);
    set({ gearSlotCount: nextSlots, gems: nextGems });
    return true;
  },

  craftBoost: (id: string): boolean => {
    const state = get();
    const boost = BOOSTS.find((b) => b.id === id);
    if (!boost) return false;
    if (!canAffordCost(boost.cost, state.ores)) return false;
    const newOres: OreState = {
      silver: state.ores.silver - (boost.cost.silver ?? 0),
      gold: state.ores.gold - (boost.cost.gold ?? 0),
      diamond: state.ores.diamond - (boost.cost.diamond ?? 0),
    };
    const newInv = { ...state.boostInventory };
    newInv[id] = (newInv[id] ?? 0) + 1;
    saveOres(newOres);
    saveBoostInventory(newInv);
    set({ ores: newOres, boostInventory: newInv });
    return true;
  },

  consumeFreeRevive: (): boolean => {
    const state = get();
    if (state.freeRevives <= 0) return false;
    set({
      freeRevives: state.freeRevives - 1,
      phase: "running",
      paused: false,
      shieldActive: true,
      invulnTimer: 1.5,
    });
    return true;
  },

  // ─── spin wheel ──────────────────────────────────────────────────
  trySpin: (source: "free" | "paid"): boolean => {
    const state = get();
    if (state.pendingSpin || state.spinQueue.length > 0) return false;
    if (source === "free") {
      if (Date.now() < state.nextFreeSpinAt) return false;
      const next = Date.now() + SPIN_FREE_COOLDOWN_MS;
      saveNextFreeSpinAt(next);
      set({ nextFreeSpinAt: next });
    } else {
      if (state.gems < SPIN_GEM_COST) return false;
      const newGems = state.gems - SPIN_GEM_COST;
      saveGems(newGems);
      set({ gems: newGems });
    }
    const built = buildSpin(state);
    set({
      pendingSpin: {
        id: spinIdCounter++,
        segmentIndex: built.segmentIndex,
        reward: built.reward,
        source,
      },
    });
    return true;
  },

  spinBulk: (): boolean => {
    const state = get();
    if (state.pendingSpin || state.spinQueue.length > 0) return false;
    if (state.gems < SPIN_BULK_GEM_COST) return false;
    const newGems = state.gems - SPIN_BULK_GEM_COST;
    saveGems(newGems);
    // Build all 10 results up-front against a synthetic, evolving owned-set
    // so multi-character pulls don't grant duplicates.
    const simulatedOwned = new Set(state.ownedCharacterIds);
    const simulatedGears = new Set(state.ownedGearIds);
    const queue: { segmentIndex: number; reward: SpinReward }[] = [];
    for (let i = 0; i < SPIN_BULK_COUNT; i++) {
      const built = buildSpin({
        ...state,
        ownedCharacterIds: simulatedOwned,
        ownedGearIds: simulatedGears,
      });
      if (built.reward.kind === "character" && built.reward.characterId) {
        simulatedOwned.add(built.reward.characterId);
      } else if (built.reward.kind === "gear" && built.reward.gearId) {
        simulatedGears.add(built.reward.gearId);
      }
      queue.push(built);
    }
    const first = queue[0];
    set({
      gems: newGems,
      pendingSpin: {
        id: spinIdCounter++,
        segmentIndex: first.segmentIndex,
        reward: first.reward,
        source: "bulk",
      },
      spinQueue: queue.slice(1),
    });
    return true;
  },

  spinTier: (count: number, gemCost: number): boolean => {
    // Generalised version of spinBulk. We could refactor spinBulk to call
    // through to this but keep the original for legacy callers.
    if (count <= 0 || gemCost < 0) return false;
    const state = get();
    if (state.pendingSpin || state.spinQueue.length > 0) return false;
    if (state.gems < gemCost) return false;
    const newGems = state.gems - gemCost;
    saveGems(newGems);
    const simulatedOwned = new Set(state.ownedCharacterIds);
    const simulatedGears = new Set(state.ownedGearIds);
    const queue: { segmentIndex: number; reward: SpinReward }[] = [];
    for (let i = 0; i < count; i++) {
      const built = buildSpin({
        ...state,
        ownedCharacterIds: simulatedOwned,
        ownedGearIds: simulatedGears,
      });
      if (built.reward.kind === "character" && built.reward.characterId) {
        simulatedOwned.add(built.reward.characterId);
      } else if (built.reward.kind === "gear" && built.reward.gearId) {
        simulatedGears.add(built.reward.gearId);
      }
      queue.push(built);
    }
    const first = queue[0];
    set({
      gems: newGems,
      pendingSpin: {
        id: spinIdCounter++,
        segmentIndex: first.segmentIndex,
        reward: first.reward,
        source: "bulk",
      },
      spinQueue: queue.slice(1),
    });
    return true;
  },

  finishSpin: () => {
    const state = get();
    const pending = state.pendingSpin;
    if (!pending) return;

    // Grant the (already fully-resolved) reward.
    const r = pending.reward;
    const updates: Partial<GameState> = { pendingSpin: null };

    if (r.kind === "coins") {
      const next = state.coins + r.amount;
      saveCoins(next);
      updates.coins = next;
    } else if (r.kind === "gems") {
      const next = state.gems + r.amount;
      saveGems(next);
      updates.gems = next;
    } else if (r.kind === "ore" && r.oreType) {
      const newOres = { ...state.ores, [r.oreType]: state.ores[r.oreType] + r.amount };
      saveOres(newOres);
      updates.ores = newOres;
    } else if (r.kind === "boost" && r.boostId) {
      const id = r.boostId;
      const newInv = { ...state.boostInventory, [id]: (state.boostInventory[id] ?? 0) + r.amount };
      saveBoostInventory(newInv);
      updates.boostInventory = newInv;
    } else if (r.kind === "character" && r.characterId) {
      // Defensive: skip if already owned (e.g. another spin granted it first).
      if (!state.ownedCharacterIds.has(r.characterId)) {
        const newOwned = new Set(state.ownedCharacterIds);
        newOwned.add(r.characterId);
        saveOwnedCharacters([...newOwned]);
        updates.ownedCharacterIds = newOwned;
      }
    } else if (r.kind === "gear" && r.gearId) {
      // Defensive: skip if already owned. Auto-equip into a free slot if
      // there's room.
      if (!state.ownedGearIds.has(r.gearId)) {
        const newOwned = new Set(state.ownedGearIds);
        newOwned.add(r.gearId);
        saveOwnedGears([...newOwned]);
        updates.ownedGearIds = newOwned;
        if (
          state.equippedGearIds.length < state.gearSlotCount &&
          !state.equippedGearIds.includes(r.gearId)
        ) {
          const nextIds = [...state.equippedGearIds, r.gearId];
          saveEquippedGearIds(nextIds);
          updates.equippedGearIds = nextIds;
          updates.equippedGearId = nextIds[0] ?? null;
        }
      }
    }

    // Pop the next queued spin (bulk mode), if any.
    const queue = state.spinQueue;
    if (queue.length > 0) {
      const [next, ...rest] = queue;
      updates.pendingSpin = {
        id: spinIdCounter++,
        segmentIndex: next.segmentIndex,
        reward: next.reward,
        source: "bulk",
      };
      updates.spinQueue = rest;
    }

    set(updates);
  },

  clearSpinQueue: () => set({ pendingSpin: null, spinQueue: [] }),

  // ─── lifecycle ───────────────────────────────────────────────────
  startGame: () => {
    const state = get();
    const seed = (Math.random() * 0xffffffff) >>> 0;
    const gear = getGearById(state.equippedGearId);
    // Snapshot run-config so menu changes mid-run can never affect this run.
    // Boss mode forces "hard" difficulty and doubles its speed + reward
    // multipliers — this is what makes a boss run feel exceptional. Super
    // boss mode is "boss + a third sniper + 3× multipliers" — both flags are
    // true so existing boss-only branches (2nd sniper, doubled trap density)
    // still apply, and the super flag layers extra danger on top.
    const isSuperBossRun = state.selectedRunMode === "super_boss";
    const isBossRun = state.selectedRunMode === "boss" || isSuperBossRun;
    const runDifficulty: Difficulty = isBossRun ? "hard" : state.selectedDifficulty;
    const runTimeMode = state.selectedTimeMode;
    const diffDef = DIFFICULTY_DEFS[runDifficulty];
    const timeDef = TIME_MODE_DEFS[runTimeMode];
    const bossMult = isSuperBossRun ? 3 : isBossRun ? 2 : 1;
    // Doubling the *multiplier delta over 1.0* keeps the speed cap reasonable
    // while still feeling much faster than vanilla hard.
    const runSpeedMult = isBossRun
      ? 1 + (diffDef.speedMult - 1) * bossMult
      : diffDef.speedMult;
    const runRewardMult = diffDef.rewardMult * bossMult;
    // Race / multiplayer modes are bounded by RACE_FINISH_DISTANCE, NOT by a
    // wall-clock timer. Force infinite time so a timed-mode expiry frame can
    // never preempt the race-finish → "raceComplete" transition (otherwise
    // tick() would hit completeRun() first and route the player to the
    // standard mode-complete overlay instead of the podium).
    const runTimeRemaining =
      state.selectedRunMode === "solo"
        ? (timeDef.durationSeconds ?? Number.POSITIVE_INFINITY)
        : Number.POSITIVE_INFINITY;

    // Apply gear effects (boosted by refinement level — +25% per level).
    // With multi-slot equip, every gear in `equippedGearIds` contributes —
    // cumulative effects sum, duration-overrides take the max.
    let startSpeed = BASE_SPEED;
    let startWithShield = false;
    let startInvulnFromGear = 0;
    let gearMagnetSeconds = 0;
    let gearGhostShieldCharges = 0;
    let gearExtraRevives = 0;
    for (const gid of state.equippedGearIds) {
      const g = getGearById(gid);
      if (!g) continue;
      const lvl = state.gearLevels[g.id] ?? 0;
      const mult = gearLevelMult(lvl);
      if (g.effect === "extraStartSpeed") startSpeed += g.effectAmount * mult;
      if (g.effect === "startWithShield") {
        startWithShield = true;
        // Refinement on the shield gear grants extra invuln seconds at start.
        startInvulnFromGear += lvl * 0.5;
      }
      if (g.effect === "extraStartInvuln") {
        startInvulnFromGear += g.effectAmount * mult;
      }
      if (g.effect === "startWithMagnetGear") {
        // Multi-equip semantics: take the longest, not the sum.
        gearMagnetSeconds = Math.max(gearMagnetSeconds, g.effectAmount * mult);
      }
      if (g.effect === "startWithGhostShieldGear") {
        gearGhostShieldCharges += Math.round(g.effectAmount * mult);
      }
      if (g.effect === "extraStartRevive") {
        gearExtraRevives += Math.round(g.effectAmount * mult);
      }
    }
    // Reference the first-slot gear (legacy variable). Some downstream
    // start-of-run code still inspects `gear` for compatibility with the
    // pre-multi-equip era.
    void gear;

    // Apply boost effects (consumes one of each boost type)
    const inventory = state.boostInventory;
    const magnetBoost = consumeBoostsByEffect(inventory, "startWithMagnet");
    const speedBoost = consumeBoostsByEffect(magnetBoost.newInventory, "startWithSpeed");
    const reviveBoost = consumeBoostsByEffect(speedBoost.newInventory, "freeRevive");
    const ghostWardBoost = consumeBoostsByEffect(reviveBoost.newInventory, "startWithGhostShield");
    // ── New consumable boosts (post-launch additions) ────────────────
    // Each consumes one of its kind from inventory and stacks linearly
    // with everything above. We keep the helper-call chain so each step
    // operates on the previous step's "remaining" inventory.
    const coinBonusBoost = consumeBoostsByEffect(ghostWardBoost.newInventory, "startWithCoinBonus");
    const speedBonusBoost = consumeBoostsByEffect(coinBonusBoost.newInventory, "startWithSpeedBonus");
    const aegisBoost = consumeBoostsByEffect(speedBonusBoost.newInventory, "startWithShield");
    const rewardMultBoost = consumeBoostsByEffect(aegisBoost.newInventory, "startWithRewardMult");
    const invulnBoost = consumeBoostsByEffect(rewardMultBoost.newInventory, "startWithInvuln");
    // Final inventory after every boost type is consumed.
    const finalBoostInventory = invulnBoost.newInventory;
    // Apply Tail Wind to startSpeed up-front so first frame already shows it.
    if (speedBonusBoost.count > 0) {
      startSpeed += BOOST_MAGNITUDES.speedBonusUnits * speedBonusBoost.count;
    }
    if (aegisBoost.count > 0) {
      startWithShield = true;
    }

    let startMagnetActive = false;
    let startMagnetTimer = 0;
    let startSpeedActive = false;
    let startSpeedTimer = 0;
    if (magnetBoost.count > 0) {
      startMagnetActive = true;
      startMagnetTimer = MAGNET_DURATION;
    }
    // Magnet from a permanent gear stacks with the consumable boost — take
    // whichever timer is longer so the player never feels their gear was
    // wasted.
    if (gearMagnetSeconds > 0) {
      startMagnetActive = true;
      startMagnetTimer = Math.max(startMagnetTimer, gearMagnetSeconds);
    }
    if (speedBoost.count > 0) {
      startSpeedActive = true;
      startSpeedTimer = SPEED_BOOST_DURATION;
    }
    let freeRevives = reviveBoost.count + gearExtraRevives;
    let startInvuln = startInvulnFromGear;
    let coinPickupBonusPct = 0;
    let runSpeedBonus = 0;
    // Apply consumable Tail Wind to the persistent run speed bonus too,
    // so the boost stays in effect across the whole run rather than only
    // the first frame.
    if (speedBonusBoost.count > 0) {
      runSpeedBonus += BOOST_MAGNITUDES.speedBonusUnits * speedBonusBoost.count;
    }
    // Treasure Map → flat bonus on top of any character coinPickupBonus.
    if (coinBonusBoost.count > 0) {
      coinPickupBonusPct += BOOST_MAGNITUDES.coinBonusPct * coinBonusBoost.count;
    }
    // Battle Standard → seconds of plain invulnerability at the gate.
    if (invulnBoost.count > 0) {
      startInvuln = Math.max(
        startInvuln,
        BOOST_MAGNITUDES.invulnSeconds * invulnBoost.count,
      );
    }

    // ─── Apply equipped character's passive ability ───
    // Power scales with how many characters the player owns, so unlocking
    // more of the roster strengthens whichever ability is active.
    const character = getCharacterById(state.characterId);
    const ownedCount = state.ownedCharacterIds.size;
    // T09: per-character upgrades amplify ability power (Strength stat) and
    // contribute flat bonuses to base speed and starting invuln (Speed /
    // Resistance stats). They stack on top of gear/boost effects.
    const upgrades = getUpgradeLevels(state.characterUpgrades, character.id);
    startSpeed += speedBonusForLevel(upgrades.speed);
    runSpeedBonus += speedBonusForLevel(upgrades.speed);
    startInvuln += resistanceInvulnForLevel(upgrades.resistance);
    const power = getAbilityPower(character, ownedCount) * strengthMultiplier(upgrades.strength);
    switch (character.ability.effect) {
      case "coinPickupBonus":
        coinPickupBonusPct = power;
        break;
      case "startShieldAndInvuln":
        startWithShield = true;
        startInvuln = Math.max(startInvuln, power);
        break;
      case "extraFreeRevive":
        freeRevives += power;
        break;
      case "startSpeedBonus":
        // Persist as a flat bonus baked into every-frame speed recompute,
        // not just the first frame. `tick()` adds `runSpeedBonus` to base.
        startSpeed += power;
        runSpeedBonus = power;
        break;
      case "startSpeedBoost":
        if (power > 0) {
          startSpeedActive = true;
          startSpeedTimer = Math.max(startSpeedTimer, power);
        }
        break;
      case "startInvuln":
        startInvuln = Math.max(startInvuln, power);
        break;
      case "startMagnet":
        if (power > 0) {
          startMagnetActive = true;
          startMagnetTimer = Math.max(startMagnetTimer, power);
        }
        break;
    }

    // Persist the consumed inventory if anything was actually used.
    const anyBoostConsumed =
      magnetBoost.count > 0 ||
      speedBoost.count > 0 ||
      reviveBoost.count > 0 ||
      ghostWardBoost.count > 0 ||
      coinBonusBoost.count > 0 ||
      speedBonusBoost.count > 0 ||
      aegisBoost.count > 0 ||
      rewardMultBoost.count > 0 ||
      invulnBoost.count > 0;
    if (anyBoostConsumed) {
      saveBoostInventory(finalBoostInventory);
    }
    // Diviner's Lens stacks multiplicatively onto the difficulty/boss
    // reward multiplier the run was just configured with.
    let runRewardMultFinal = runRewardMult;
    if (rewardMultBoost.count > 0) {
      runRewardMultFinal *=
        BOOST_MAGNITUDES.rewardMultPer ** rewardMultBoost.count;
    }

    // Each Ghost Ward boost grants 2 ghost-shield charges (cap MAX_GHOST_SHIELD_CHARGES).
    // Permanent ghost-shield gear stacks on top of consumable charges.
    const startGhostShieldCharges = Math.min(
      MAX_GHOST_SHIELD_CHARGES,
      ghostWardBoost.count * 2 + gearGhostShieldCharges,
    );

    // Build bot roster for race / multiplayer / team modes (empty for solo).
    const runMode = state.selectedRunMode;
    let bots = buildBotRoster(runMode, seed);
    let teamAssignment: TeamAssignment | null = null;
    if (isTeamMode(runMode)) {
      const teamRes = assignTeams(
        runMode === "team_2v2v2" ? "team_2v2v2" : "team_3v3",
        bots,
        state.friends,
        state.selectedTeamFill,
      );
      bots = teamRes.bots;
      teamAssignment = teamRes.assignment;
    }

    set({
      phase: "running",
      paused: false,
      score: 0,
      distance: 0,
      speed: startSpeed,
      ghostActive: false,
      ghostTimer: 0,
      speedBoostActive: startSpeedActive,
      speedBoostTimer: startSpeedTimer,
      magnetActive: startMagnetActive,
      magnetTimer: startMagnetTimer,
      shieldActive: startWithShield,
      invulnTimer: startInvuln,
      // A flash from a previous run must never bleed into a new one.
      dynamiteFlashTimer: 0,
      madBullKind: "bull",
      madBullEffect: "push",
      madBullSpawned: false,
      madBullActive: false,
      madBullLane: 1,
      madBullZ: 0,
      madBullDirection: "front",
      // 25–60s from start before the bull can appear.
      madBullSpawnTimer: 25 + Math.random() * 35,
      emoteMessages: [],
      breatherActive: false,
      breatherStartedAt: 0,
      darkStretchActive: false,
      darkStretchStartedAt: 0,
      tavernSpawnDistance: 0,
      tavernLane: -1,
      // First tavern lands quickly so explore-mode players see one early.
      nextTavernAt: 150,
      tavernMenuOpen: false,
      trackEventKind: null,
      trackEventSpawnDistance: 0,
      nextTrackEventAt: 350,
      trackEventCycleIndex: 0,
      collectedRelicIds: new Set<string>(),
      collectedOreIds: new Set<string>(),
      biomeIndex: 0,
      difficultyTier: 0,
      lastCheckpoint: 0,
      milestone: null,
      runSeed: seed,
      mineRunActive: false,
      mineRunType: null,
      mineExitDistance: 0,
      mineEnterDistance: 0,
      oreToast: null,
      // Reset per-run quest counters; lifetime progress is preserved.
      questRunCounters: emptyQuestRunCounters(),
      boostInventory: finalBoostInventory,
      freeRevives,
      // — race / cursed-relic state for this run
      runMode,
      bots,
      raceClock: 0,
      playerFinishTime: null,
      raceResult: null,
      teamAssignment,
      teamResult: null,
      ghostShroudTimer: 0,
      ghostShieldCharges: startGhostShieldCharges,
      coinPickupBonusPct,
      runSpeedBonus,
      aerialBoostActive: false,
      aerialBoostRemaining: 0,
      consumedAerialIds: new Set<string>(),
      venomCharges: 0,
      reflexSlowActive: false,
      reflexSlowTimer: 0,
      nearbyCreatureId: null,
      nearbyCreatureKind: null,
      // Run-config snapshots
      runDifficulty,
      runTimeMode,
      runSpeedMult,
      runRewardMult: runRewardMultFinal,
      runTimeRemaining,
      // Manual character ability: ready immediately at run start.
      abilityCooldown: 0,
      // Weapon attack: ready from the start of each run.
      weaponCooldownTimer: 0,
      weaponAttackPending: false,
      killedCreatureIds: new Set<string>(),
      // Sniper: cold start; first cycle warms up after ~3s on hard.
      sniperLane: -1,
      sniperWarningTimer: 0,
      sniperFireFlashTimer: 0,
      sniperCooldownTimer: diffDef.sniperEnabled ? 3 : Number.POSITIVE_INFINITY,
      // Boss mode: snapshot the flag and arm the second sniper. Boss runs
      // always have sniperEnabled (forced "hard"), so the B sniper is always
      // primed — slightly offset cooldown so the two snipers don't fire in
      // perfect sync (which would feel cheap rather than hard).
      isBossRun,
      sniperLaneB: -1,
      sniperWarningTimerB: 0,
      sniperFireFlashTimerB: 0,
      sniperCooldownTimerB: isBossRun ? 4.5 : Number.POSITIVE_INFINITY,
      // Super boss: third sniper offset another ~1.5s so the trio fires in a
      // staggered cadence (3s / 4.5s / 6s starts) rather than simultaneously.
      isSuperBossRun,
      sniperLaneC: -1,
      sniperWarningTimerC: 0,
      sniperFireFlashTimerC: 0,
      sniperCooldownTimerC: isSuperBossRun ? 6.0 : Number.POSITIVE_INFINITY,
      // Boss encounters: arm the schedule for super-boss runs (first fight at
      // 500m), no-op otherwise. The encounter snapshot is null until tick()
      // crosses the milestone.
      bossEncounter: null,
      nextBossEncounterDistance: BOSS_ENCOUNTER_INTERVAL_M,
      bossEncountersDefeated: 0,
      // Reset run-summary trackers — populated by markRelicCollected /
      // collectOre / addCoins (when phase==="running") and consumed by the
      // mode-complete overlay.
      lastRunCoins: 0,
      lastRunOres: { silver: 0, gold: 0, diamond: 0 },
      lastRunBonusCoins: 0,
      lastRunBonusGems: 0,
      // Signature buff: fresh life, fresh meter.
      signatureLifeDistance: 0,
      signatureArmed: false,
    });
  },

  /**
   * On death, spend gems to resume at the last crossed checkpoint.
   * Returns true if the revive succeeded.
   */
  continueFromCheckpoint: (): boolean => {
    const state = get();
    if (state.phase !== "dead") return false;
    if (state.lastCheckpoint <= 0) return false;
    const cost = continueCost(state.difficultyTier);
    if (state.gems < cost) return false;
    const newGems = state.gems - cost;
    saveGems(newGems);
    set({
      gems: newGems,
      phase: "running",
      paused: false,
      distance: state.lastCheckpoint,
      ghostActive: false,
      ghostTimer: 0,
      speedBoostActive: false,
      speedBoostTimer: 0,
      magnetActive: false,
      magnetTimer: 0,
      shieldActive: true,
      invulnTimer: 1.5,
      dynamiteFlashTimer: 0,
      collectedRelicIds: new Set<string>(),
      milestone: null,
      mineRunActive: false,
      mineRunType: null,
      // T09: signatureLifeDistance is intentionally PRESERVED here so paid
      // continues carry meter progress through death (per task spec).
    });
    return true;
  },

  endGame: () => {
    const state = get();
    // Guard: only "running" runs can die. Prevents a same-frame race where
    // tick() → completeRun() (phase → "completed") and Player.useFrame keeps
    // processing collisions and tries to overwrite the result with "dead".
    if (state.phase !== "running") return;
    // EXPLORE MODE: no-fail. Pretend the player tripped, brief shield, no
    // game-over. Keeps the chill vibe — taverns, drinks, sightseeing.
    if (state.selectedRunMode === "explore") {
      set({
        shieldActive: true,
        invulnTimer: 2.0,
      });
      return;
    }
    // Phoenix Heart auto-revive on death (no UI prompt).
    if (state.freeRevives > 0) {
      get().consumeFreeRevive();
      return;
    }
    // Death buzz (no-op on desktop or when haptic disabled).
    triggerHaptic([60, 40, 120], state.userSettings.hapticEnabled);
    const finalScore = Math.floor(state.score);
    const newTopScores = computeTopScores(state.topScores, finalScore);
    saveTopScores(newTopScores);
    // Mission: count this run toward the "complete N runs today" goal.
    const dailyMissions = applyMissionProgress(
      state.dailyMissions,
      "runsCompleted",
      1,
    );
    set({
      phase: "dead",
      highScore: newTopScores[0] ?? finalScore,
      topScores: newTopScores,
      // Clear any in-progress encounter so the death overlay isn't drawn
      // behind the boss combat UI.
      bossEncounter: null,
      mineRunActive: false,
      // Reset manual-ability cooldown — game-over screens shouldn't show
      // a stale charging wedge.
      abilityCooldown: 0,
      weaponCooldownTimer: 0,
      weaponAttackPending: false,
      mineRunType: null,
      dailyMissions,
      // T09: a true death (no auto-revive, no continue) clears the meter so
      // the next run starts fresh.
      signatureLifeDistance: 0,
      signatureArmed: false,
    });
  },

  addScore: (points: number) => set((s) => ({ score: s.score + points })),

  activateGhost: () => set({ ghostActive: true, ghostTimer: GHOST_DURATION }),
  activateSpeedBoost: () =>
    set({ speedBoostActive: true, speedBoostTimer: SPEED_BOOST_DURATION }),
  activateMagnet: () => {
    const s = get();
    // Stack `longerMagnet` bonuses across every equipped gear.
    let bonus = 0;
    for (const gid of s.equippedGearIds) {
      const g = getGearById(gid);
      if (g?.effect !== "longerMagnet") continue;
      bonus += g.effectAmount * gearLevelMult(s.gearLevels[g.id] ?? 0);
    }
    set({ magnetActive: true, magnetTimer: MAGNET_DURATION + bonus });
  },
  activateShield: () => set({ shieldActive: true }),
  consumeShield: () => set({ shieldActive: false, invulnTimer: 0.6 }),

  /**
   * HUD-button trigger for the equipped character's ability. Each ability
   * has an "active burst" interpretation distinct from its passive
   * start-of-run effect — the durations are short and the cooldown is
   * generous so it acts as a tactical pop, not a permanent buff.
   *
   * Mapping (effect → burst):
   *  - coinPickupBonus     → 6s coin magnet (themed as a "lucky pull")
   *  - startShieldAndInvuln→ re-arm shield + 2s invulnerability
   *  - extraFreeRevive     → +1 free revive added to the run pool
   *  - startSpeedBonus     → SPEED_BOOST_DURATION speed boost
   *  - startSpeedBoost     → SPEED_BOOST_DURATION speed boost
   *  - startInvuln         → 3s invulnerability iframes
   *  - startMagnet         → MAGNET_DURATION coin magnet
   */
  upgradeStat: (characterId, stat, currency) => {
    const state = get();
    if (!state.ownedCharacterIds.has(characterId)) return false;
    const cur = getUpgradeLevels(state.characterUpgrades, characterId);
    const level = cur[stat];
    if (level >= MAX_STAT_LEVEL) return false;
    const cost = statUpgradeCost(level + 1);
    const price = currency === "coins" ? cost.coins : cost.gems;
    const wallet = currency === "coins" ? state.coins : state.gems;
    if (wallet < price) return false;
    const nextLevels = { ...cur, [stat]: level + 1 };
    const nextMap: CharacterUpgradesMap = {
      ...state.characterUpgrades,
      [characterId]: nextLevels,
    };
    saveCharacterUpgrades(nextMap);
    if (currency === "coins") {
      const nextCoins = state.coins - price;
      saveCoins(nextCoins);
      set({ characterUpgrades: nextMap, coins: nextCoins });
    } else {
      const nextGems = state.gems - price;
      saveGems(nextGems);
      set({ characterUpgrades: nextMap, gems: nextGems });
    }
    return true;
  },

  requestWeaponAttack: () => {
    const state = get();
    if (state.phase !== "running" || state.paused) return;
    if (state.bossEncounter !== null) return; // boss overlay owns attack taps
    if (state.weaponCooldownTimer > 0) return;
    set({ weaponAttackPending: true });
  },

  fireWeaponAtCreatures: (ids: string[]) => {
    const state = get();
    const weapon = getWeaponDef(state.selectedWeaponId);
    const level = state.weaponLevels[state.selectedWeaponId] ?? 0;
    const stats = getWeaponAtLevel(weapon, level);
    const newKilled = new Set(state.killedCreatureIds);
    let scoreGain = 0;
    for (const id of ids) {
      if (!newKilled.has(id)) {
        newKilled.add(id);
        scoreGain += 150;
      }
    }
    set({
      killedCreatureIds: newKilled,
      weaponCooldownTimer: stats.cooldownSeconds,
      weaponAttackPending: false,
      score: state.score + scoreGain,
    });
  },

  activateAbility: (): boolean => {
    const state = get();
    if (state.phase !== "running" || state.paused) return false;
    if (state.abilityCooldown > 0) return false;
    const character = getCharacterById(state.characterId);
    switch (character.ability.effect) {
      case "coinPickupBonus":
      case "startMagnet": {
        let bonus = 0;
        for (const gid of state.equippedGearIds) {
          const g = getGearById(gid);
          if (g?.effect !== "longerMagnet") continue;
          bonus += g.effectAmount * gearLevelMult(state.gearLevels[g.id] ?? 0);
        }
        const dur = (character.ability.effect === "coinPickupBonus" ? 6 : MAGNET_DURATION) + bonus;
        set({
          magnetActive: true,
          magnetTimer: Math.max(state.magnetTimer, dur),
          abilityCooldown: ABILITY_COOLDOWN_MAX,
        });
        return true;
      }
      case "startShieldAndInvuln":
        set({
          shieldActive: true,
          invulnTimer: Math.max(state.invulnTimer, 2),
          abilityCooldown: ABILITY_COOLDOWN_MAX,
        });
        return true;
      case "extraFreeRevive": {
        // Capped so a long run can't farm infinite revives via the cooldown.
        const next = Math.min(state.freeRevives + 1, MAX_FREE_REVIVES);
        if (next === state.freeRevives) return false; // already at cap
        set({
          freeRevives: next,
          abilityCooldown: ABILITY_COOLDOWN_MAX,
        });
        return true;
      }
      case "startSpeedBonus":
      case "startSpeedBoost":
        set({
          speedBoostActive: true,
          speedBoostTimer: Math.max(state.speedBoostTimer, SPEED_BOOST_DURATION),
          abilityCooldown: ABILITY_COOLDOWN_MAX,
        });
        return true;
      case "startInvuln":
        set({
          invulnTimer: Math.max(state.invulnTimer, 3),
          abilityCooldown: ABILITY_COOLDOWN_MAX,
        });
        return true;
    }
    return false;
  },

  triggerAerialBoost: (distance?: number) =>
    set((s) => {
      const add = distance ?? AERIAL_BOOST_DISTANCE;
      // Refresh to at least `add` so re-triggering mid-boost extends, never shortens.
      const remaining = Math.max(s.aerialBoostRemaining, add);
      return { aerialBoostActive: true, aerialBoostRemaining: remaining };
    }),

  spawnMadBull: () =>
    set((s) => {
      if (s.madBullSpawned || s.madBullActive) return {};
      // Coin-flip: charger either comes head-on from ahead, or stampedes
      // up from behind. Front spawns farther (-90) so the player has more
      // reaction time; rear spawns at +25 (just behind the camera) so it
      // closes quickly and feels like an ambush.
      const direction: "front" | "behind" = Math.random() < 0.5 ? "front" : "behind";
      const z = direction === "front" ? -90 : 25;
      const lane = Math.floor(Math.random() * 3);
      // Surprise mechanic: kind and effect are picked INDEPENDENTLY of
      // each other and of direction. So a charging elephant from ahead
      // could either knock you back OR rocket you forward — the only
      // way to find out is to take the hit. Bull is the most common
      // (familiar baseline); elephant + dino are the wildcards.
      const kindRoll = Math.random();
      const kind: "bull" | "elephant" | "dino" =
        kindRoll < 0.5 ? "bull" : kindRoll < 0.8 ? "elephant" : "dino";
      const effect: "push" | "propel" = Math.random() < 0.5 ? "push" : "propel";
      return {
        madBullSpawned: true,
        madBullActive: true,
        madBullDirection: direction,
        madBullLane: lane,
        madBullZ: z,
        madBullKind: kind,
        madBullEffect: effect,
      };
    }),

  updateMadBullZ: (z: number) => set({ madBullZ: z }),

  /** Despawn the active charger and queue the next one on a randomised
   *  20-50s timer so encounters keep coming throughout the run instead of
   *  stopping after the first one. */
  clearMadBull: () =>
    set({
      madBullActive: false,
      madBullSpawned: false,
      madBullSpawnTimer: 20 + Math.random() * 30,
    }),

  spawnTavern: () =>
    set((s) => {
      if (s.tavernLane >= 0) return {};
      // Always pick the side lanes (0 or 2) so the tavern doesn't block
      // the centre running line — players can run past if they don't want
      // to stop in.
      const lane = Math.random() < 0.5 ? 0 : 2;
      return {
        tavernLane: lane,
        tavernSpawnDistance: s.distance,
      };
    }),

  openTavernMenu: () =>
    set((s) => {
      if (s.tavernLane < 0) return {};
      const base: Partial<GameState> = { tavernMenuOpen: true, paused: true };
      // Quest: count this as one tavern visit (explore-only). Dedupe by the
      // tavern's spawn distance so close/reopen on the same building only
      // counts once toward the lifetime "visitTaverns" total.
      const tavernKey = s.tavernSpawnDistance;
      if (
        s.selectedRunMode === "explore" &&
        tavernKey !== s.questLastCountedTavern
      ) {
        base.questLastCountedTavern = tavernKey;
        const q = applyQuestProgress(s.questProgress, s.questRunCounters, "visitTaverns", 1);
        if (q) {
          base.questProgress = q.progress;
          base.questRunCounters = q.run;
          if (q.toast) base.questToast = q.toast;
          if (q.bonusCoins > 0) {
            const c = s.coins + q.bonusCoins;
            base.coins = c;
            saveCoins(c);
          }
          if (q.bonusGems > 0) {
            const g = s.gems + q.bonusGems;
            base.gems = g;
            saveGems(g);
          }
        }
      }
      return base;
    }),

  closeTavernMenu: () => set({ tavernMenuOpen: false, paused: false }),

  consumeTavernItem: (itemId) => {
    const s = get();
    if (s.tavernLane < 0) return;
    // Map menu items to existing buff/state systems so we don't grow the
    // state surface area for explore-mode-only effects.
    const patch: Partial<GameState> = {};
    switch (itemId) {
      case "ale":
        patch.shieldActive = true;
        patch.invulnTimer = Math.max(s.invulnTimer, 8);
        break;
      case "wine":
        patch.magnetActive = true;
        patch.magnetTimer = Math.max(s.magnetTimer, 8);
        break;
      case "cider":
        patch.speedBoostActive = true;
        patch.speedBoostTimer = Math.max(s.speedBoostTimer, 5);
        break;
      case "tea":
        patch.ghostActive = true;
        patch.ghostTimer = Math.max(s.ghostTimer, 6);
        break;
      case "stew":
        patch.coins = s.coins + 150;
        break;
      case "pie":
        patch.gems = s.gems + 1;
        break;
      case "feast":
        patch.score = s.score + 500;
        break;
      case "cheese":
        patch.venomCharges = s.venomCharges + 1;
        break;
    }
    // Despawn current tavern, queue the next one, close the modal, unpause.
    patch.tavernLane = -1;
    patch.tavernSpawnDistance = 0;
    patch.nextTavernAt = s.distance + 250;
    patch.tavernMenuOpen = false;
    patch.paused = false;
    // Quest progress: tally a unique brew tried (only in explore mode).
    if (s.selectedRunMode === "explore") {
      const q = applyQuestProgress(s.questProgress, s.questRunCounters, "tryBrews", itemId);
      if (q) {
        patch.questProgress = q.progress;
        patch.questRunCounters = q.run;
        if (q.toast) patch.questToast = q.toast;
        if (q.bonusCoins > 0) {
          const c = (patch.coins ?? s.coins) + q.bonusCoins;
          patch.coins = c;
          saveCoins(c);
        }
        if (q.bonusGems > 0) {
          const g = (patch.gems ?? s.gems) + q.bonusGems;
          patch.gems = g;
          saveGems(g);
        }
      }
    }
    set(patch);
  },

  triggerDynamite: () => {
    // Distinct three-pulse haptic so the player can feel the difference
    // between a charger shove and a dynamite blast.
    triggerHaptic([120, 40, 40, 40, 120], get().userSettings.hapticEnabled);
    set((s) => ({
      // Knock back, but never past the last checkpoint — we don't want
      // dynamite to undo earned distance.
      distance: Math.max(s.lastCheckpoint, s.distance - 60),
      // Long-ish invuln so the player doesn't immediately re-collide with
      // the next obstacle while recovering from the blast.
      invulnTimer: Math.max(s.invulnTimer, 1.5),
      // Flash the HUD orange for ~0.45s. The tick loop decays this.
      dynamiteFlashTimer: 0.45,
    }));
  },

  hitByMadBull: (_direction: "front" | "behind") => {
    // A satisfying long buzz on any charger collision.
    triggerHaptic([80, 30, 80, 30, 160], get().userSettings.hapticEnabled);
    set((s) => {
      // Outcome is driven by `madBullEffect` (decided at spawn), NOT by
      // `direction`. That decoupling is the surprise: a head-on dino
      // might rocket you forward, a rear-stampede elephant might shove
      // you backward. The player can never pre-plan around the visual.
      const next = { madBullActive: false, madBullSpawned: false, madBullSpawnTimer: 20 + Math.random() * 30 };
      if (s.madBullEffect === "push") {
        // Push back: 50m of lost progress + brief invuln so you don't
        // immediately collide with whatever you respawned inside.
        return {
          ...next,
          distance: Math.max(s.lastCheckpoint, s.distance - 50),
          invulnTimer: Math.max(s.invulnTimer, 1.2),
        };
      }
      // Propel: piggyback the existing aerial-boost system for the
      // airborne arc so we don't need a second airborne state machine.
      const remaining = Math.max(s.aerialBoostRemaining, 50);
      return {
        ...next,
        distance: s.distance + 50,
        score: s.score + 100,
        aerialBoostActive: true,
        aerialBoostRemaining: remaining,
      };
    });
  },

  sendEmote: ({ senderId, senderName, color, text }) =>
    set((s) => {
      const now = Date.now();
      const expiresAt = now + 4500;
      const next: EmoteMessage = {
        id: now + Math.random(),
        senderId,
        senderName,
        color,
        text,
        expiresAt,
      };
      const pruned = s.emoteMessages.filter((m) => m.expiresAt > now).slice(-11);
      return { emoteMessages: [...pruned, next] };
    }),

  consumeAerialEntity: (id: string) =>
    set((s) => {
      if (s.consumedAerialIds.has(id)) return {};
      const next = new Set(s.consumedAerialIds);
      next.add(id);
      return {
        consumedAerialIds: next,
        dailyMissions: applyMissionProgress(s.dailyMissions, "aerialCatches", 1),
      };
    }),

  greetCreature: (id: string, kind: CreatureKind) => {
    // Eagle's gift uses the existing aerial-boost system so we don't add a
    // second airborne state machine. Snake's gift is venom (auto-melts the
    // next obstacle). Frog's gift is the high-jump impulse, applied in
    // Player.tsx where we have direct access to player physics state.
    if (kind === "eagle") {
      get().triggerAerialBoost(35);
    } else if (kind === "snake") {
      set((s) => ({ venomCharges: Math.min(s.venomCharges + 2, 5) }));
    }
    // Score nudge so greeting also feels rewarding moment-to-moment.
    set((s) => {
      const patch: Partial<GameState> = { score: s.score + 60 };
      if (s.selectedRunMode === "explore") {
        const q = applyQuestProgress(s.questProgress, s.questRunCounters, "greetCreatures", 1);
        if (q) {
          patch.questProgress = q.progress;
          patch.questRunCounters = q.run;
          if (q.toast) patch.questToast = q.toast;
          if (q.bonusCoins > 0) {
            const c = s.coins + q.bonusCoins;
            patch.coins = c;
            saveCoins(c);
          }
          if (q.bonusGems > 0) {
            const g = s.gems + q.bonusGems;
            patch.gems = g;
            saveGems(g);
          }
        }
      }
      return patch;
    });
  },

  snubCreature: (_id: string, kind: CreatureKind) => {
    if (kind === "snake") {
      set({ reflexSlowActive: true, reflexSlowTimer: 5 });
    }
  },

  consumeVenomCharge: () =>
    set((s) => ({ venomCharges: Math.max(0, s.venomCharges - 1) })),

  setNearbyCreature: (id: string | null, kind: CreatureKind | null) =>
    set({ nearbyCreatureId: id, nearbyCreatureKind: kind }),

  clearCollectedRelics: () => set({ collectedRelicIds: new Set<string>() }),

  /** Each unique relic collected awards 1 coin (2 with magnet, +Prospector's Charm). */
  markRelicCollected: (id: string) =>
    set((s) => {
      if (s.collectedRelicIds.has(id)) return {};
      const newSet = new Set([...s.collectedRelicIds, id]);
      // Sum the doubleCoinReward bonus across every equipped gear so a
      // multi-slot loadout with two charms genuinely doubles up.
      let charm = 0;
      for (const gid of s.equippedGearIds) {
        const g = getGearById(gid);
        if (g?.effect !== "doubleCoinReward") continue;
        charm += g.effectAmount * gearLevelMult(s.gearLevels[g.id] ?? 0);
      }
      const baseReward = (s.magnetActive ? 2 : 1) + charm;
      // Character ability: percent bonus on every relic, rounded up so even
      // small bonuses still reward at least +1 coin per pickup.
      const bonus =
        s.coinPickupBonusPct > 0
          ? Math.ceil((baseReward * s.coinPickupBonusPct) / 100)
          : 0;
      // Difficulty-driven reward multiplier (hard pays out more, easy less).
      const reward = Math.max(1, Math.round((baseReward + bonus) * s.runRewardMult));
      const newCoins = s.coins + reward;
      saveCoins(newCoins);
      const patch: Partial<GameState> = {
        collectedRelicIds: newSet,
        coins: newCoins,
        dailyMissions: applyMissionProgress(s.dailyMissions, "coins", reward),
        lastRunCoins: s.lastRunCoins + reward,
      };
      if (s.selectedRunMode === "explore") {
        const q = applyQuestProgress(s.questProgress, s.questRunCounters, "collectRelics", 1);
        if (q) {
          patch.questProgress = q.progress;
          patch.questRunCounters = q.run;
          if (q.toast) patch.questToast = q.toast;
          if (q.bonusCoins > 0) {
            const c2 = newCoins + q.bonusCoins;
            patch.coins = c2;
            saveCoins(c2);
          }
          if (q.bonusGems > 0) {
            const g2 = s.gems + q.bonusGems;
            patch.gems = g2;
            saveGems(g2);
          }
        }
      }
      return patch;
    }),

  tick: (delta: number) => {
    const state = get();
    if (state.phase !== "running" || state.paused) return;
    // Super-boss mandatory encounters fully halt the run loop — no distance
    // gain, no sniper ticks, no traps spawning. The overlay drives its own
    // independent combat tick (see tickBossEncounter).
    if (state.bossEncounter) return;

    // ── time-mode countdown (T04)
    // Decrement only when the current run is bounded. On hit-zero, defer to
    // completeRun() (which transitions phase → "completed", awards bonuses,
    // and persists the score) and bail out so we don't run another tick frame
    // against an already-ended run.
    if (Number.isFinite(state.runTimeRemaining)) {
      const next = state.runTimeRemaining - delta;
      if (next <= 0) {
        get().completeRun();
        return;
      }
      // Patch only the timer here; the main set() below will overwrite a
      // bunch of fields and we want the countdown change to land before any
      // early returns inside the tick body.
      set({ runTimeRemaining: next });
    }

    const newDistance = state.distance + state.speed * delta;

    // ── Super-boss: trigger a mandatory monster encounter at every 500m
    // milestone. We start the encounter, snapshot distance at the trigger
    // (rounded down to the milestone), and bail — the overlay takes over.
    if (
      state.isSuperBossRun &&
      newDistance >= state.nextBossEncounterDistance &&
      !state.bossEncounter
    ) {
      const encounterIndex = state.bossEncountersDefeated + 1;
      const monster = chooseMonsterForEncounter(encounterIndex);
      set({
        // Snap distance to the milestone so the player doesn't lose progress.
        distance: state.nextBossEncounterDistance,
        bossEncounter: makeEncounter(encounterIndex, monster),
        // Calm the snipers so they don't keep ticking visually behind the overlay.
        sniperLane: -1,
        sniperWarningTimer: 0,
        sniperFireFlashTimer: 0,
        sniperLaneB: -1,
        sniperWarningTimerB: 0,
        sniperFireFlashTimerB: 0,
        sniperLaneC: -1,
        sniperWarningTimerC: 0,
        sniperFireFlashTimerC: 0,
      });
      return;
    }

    // ── cursed-relic ghost-shroud countdown
    let newGhostShroudTimer = state.ghostShroudTimer;
    if (newGhostShroudTimer > 0) {
      newGhostShroudTimer = Math.max(0, newGhostShroudTimer - delta);
    }

    // ── race / multiplayer: advance bots and detect player finish.
    // We use the player's *baseline* per-frame speed (state.speed) to drive
    // the bots so their pacing scales naturally with the player's pace.
    let newBots = state.bots;
    let newRaceClock = state.raceClock;
    let newPlayerFinishTime = state.playerFinishTime;
    if (isRaceMode(state.runMode)) {
      newRaceClock = state.raceClock + delta;
      newBots = tickBots(state.bots, delta, state.speed, newRaceClock);
      // Player crossed the line this frame? → end race, build podium.
      if (state.playerFinishTime == null && newDistance >= RACE_FINISH_DISTANCE) {
        newPlayerFinishTime = newRaceClock;
        const character = getCharacterById(state.characterId);
        const result = computeRaceResult(
          newBots,
          newDistance,
          newPlayerFinishTime,
          "You",
          character.bodyColor,
        );
        // If this is a team-mode run, also compute team standings so the
        // podium overlay can render the team leaderboard.
        const teamResult = state.teamAssignment
          ? computeTeamResult(result, state.teamAssignment)
          : null;
        // Roll forward any "all bots finished after player" sim ticks so
        // results are stable. Actually the podium is final on player-finish
        // — bots that haven't crossed are ranked by current distance, which
        // is fine because by guarantee at most 3 bots can ever beat us.
        const finalScore = Math.floor(state.score);
        const newTopScores = computeTopScores(state.topScores, finalScore);
        saveTopScores(newTopScores);
        const dailyMissionsRC = applyMissionProgress(
          state.dailyMissions,
          "runsCompleted",
          1,
        );
        set({
          phase: "raceComplete",
          paused: false,
          distance: newDistance,
          score: state.score,
          bots: newBots,
          raceClock: newRaceClock,
          playerFinishTime: newPlayerFinishTime,
          raceResult: result,
          teamResult,
          highScore: newTopScores[0] ?? finalScore,
          topScores: newTopScores,
          dailyMissions: dailyMissionsRC,
          ghostShroudTimer: 0,
          // Stop the sniper / mine state so the podium is calm.
          sniperLane: -1,
          sniperWarningTimer: 0,
          sniperFireFlashTimer: 0,
          sniperCooldownTimer: Number.POSITIVE_INFINITY,
          sniperLaneB: -1,
          sniperWarningTimerB: 0,
          sniperFireFlashTimerB: 0,
          sniperCooldownTimerB: Number.POSITIVE_INFINITY,
          // Super-boss third sniper — same calm-down treatment as A/B.
          sniperLaneC: -1,
          sniperWarningTimerC: 0,
          sniperFireFlashTimerC: 0,
          sniperCooldownTimerC: Number.POSITIVE_INFINITY,
          // Drop any in-progress boss combat — race finished, podium incoming.
          bossEncounter: null,
          mineRunActive: false,
          mineRunType: null,
        });
        return;
      }
    }
    const scoreRate = state.speedBoostActive || state.aerialBoostActive ? 20 : 10;
    const newScore = state.score + delta * scoreRate;

    // ── aerial boost countdown (consumes distance, not time) ──
    let newAerialActive = state.aerialBoostActive;
    let newAerialRemaining = state.aerialBoostRemaining;
    if (state.aerialBoostActive) {
      newAerialRemaining = Math.max(0, newAerialRemaining - state.speed * delta);
      if (newAerialRemaining <= 0) {
        newAerialActive = false;
        newAerialRemaining = 0;
      }
    }

    // ── difficulty tier
    const newTier = Math.floor(newDistance / DIFFICULTY_INTERVAL);

    // base speed
    const speedLevel = Math.floor(newDistance / 500);
    const tierBonus = newTier * TIER_SPEED_BONUS;
    // Stack the extraStartSpeed bonus across every equipped gear so the
    // multi-slot loadout actually pays out per-frame, not just at start.
    let gearSpeedBonus = 0;
    for (const gid of state.equippedGearIds) {
      const g = getGearById(gid);
      if (g?.effect !== "extraStartSpeed") continue;
      gearSpeedBonus += g.effectAmount * gearLevelMult(state.gearLevels[g.id] ?? 0);
    }
    const baseSpeed = Math.min(
      (BASE_SPEED + speedLevel * SPEED_INCREMENT + tierBonus + gearSpeedBonus + state.runSpeedBonus) *
        state.runSpeedMult,
      MAX_SPEED * state.runSpeedMult,
    );
    let newSpeed = baseSpeed;
    if (state.speedBoostActive) newSpeed = Math.min(newSpeed * 2, MAX_SPEED * 2);
    if (newAerialActive) newSpeed = Math.min(newSpeed * AERIAL_BOOST_SPEED_MULT, MAX_SPEED * 2);
    // Tributary slowdown: forward progress continues but at a reduced rate
    // while the player is harvesting ore inside a mine branch. Applied last
    // so it stacks correctly on top of any active speed boost.
    if (state.mineRunActive) newSpeed = newSpeed * MINE_SPEED_MULT;

    // ── power-up timers
    let newGhostActive = state.ghostActive;
    let newGhostTimer = state.ghostTimer;
    if (state.ghostActive) {
      newGhostTimer -= delta;
      if (newGhostTimer <= 0) {
        newGhostActive = false;
        newGhostTimer = 0;
      }
    }
    let newSpeedBoostActive = state.speedBoostActive;
    let newSpeedBoostTimer = state.speedBoostTimer;
    if (state.speedBoostActive) {
      newSpeedBoostTimer -= delta;
      if (newSpeedBoostTimer <= 0) {
        newSpeedBoostActive = false;
        newSpeedBoostTimer = 0;
      }
    }
    let newMagnetActive = state.magnetActive;
    let newMagnetTimer = state.magnetTimer;
    if (state.magnetActive) {
      newMagnetTimer -= delta;
      if (newMagnetTimer <= 0) {
        newMagnetActive = false;
        newMagnetTimer = 0;
      }
    }
    let newInvulnTimer = state.invulnTimer;
    if (newInvulnTimer > 0) {
      newInvulnTimer = Math.max(0, newInvulnTimer - delta);
    }

    // Decay the dynamite-blast HUD flash. Decoupled from invulnTimer so it
    // can be much shorter than the recovery invuln window.
    let newDynamiteFlashTimer = state.dynamiteFlashTimer;
    if (newDynamiteFlashTimer > 0) {
      newDynamiteFlashTimer = Math.max(0, newDynamiteFlashTimer - delta);
    }
    // Manual ability cooldown — counts toward 0 every frame so the HUD
    // button shows a smooth recharging timer.
    let newAbilityCooldown = state.abilityCooldown;
    if (newAbilityCooldown > 0) {
      newAbilityCooldown = Math.max(0, newAbilityCooldown - delta);
    }
    // Weapon attack cooldown — same pattern; drives the HUD attack button.
    let newWeaponCooldownTimer = state.weaponCooldownTimer;
    if (newWeaponCooldownTimer > 0) {
      newWeaponCooldownTimer = Math.max(0, newWeaponCooldownTimer - delta);
    }
    let newReflexSlowActive = state.reflexSlowActive;
    let newReflexSlowTimer = state.reflexSlowTimer;
    if (state.reflexSlowActive) {
      newReflexSlowTimer -= delta;
      if (newReflexSlowTimer <= 0) {
        newReflexSlowActive = false;
        newReflexSlowTimer = 0;
      }
    }

    const newBiomeIndex = getBiomeIndexForDistance(newDistance, state.runSeed);

    // ── milestone & checkpoint (every tier boundary crossed)
    const tierChanged = newTier > state.difficultyTier;
    let milestone: MilestoneEvent | null = state.milestone;
    let lastCheckpoint = state.lastCheckpoint;
    let coinsAfter = state.coins;
    let gemsAfter = state.gems;
    let totalGemAward = 0;
    let milestoneRunCoins = 0;
    if (tierChanged) {
      for (let t = state.difficultyTier + 1; t <= newTier; t++) {
        // Difficulty-scaled milestone payout: hard mode rewards more.
        const coinReward = Math.max(1, Math.round(milestoneCoins(t) * state.runRewardMult));
        const gemReward = Math.max(0, Math.round(milestoneGems(t) * state.runRewardMult));
        coinsAfter += coinReward;
        gemsAfter += gemReward;
        totalGemAward += gemReward;
        milestoneRunCoins += coinReward;
        lastCheckpoint = t * DIFFICULTY_INTERVAL;
        milestone = {
          id: milestoneIdCounter++,
          tier: t,
          distance: lastCheckpoint,
          coins: coinReward,
          gems: gemReward,
        };
      }
      saveCoins(coinsAfter);
      if (totalGemAward > 0) saveGems(gemsAfter);
    }

    // ── mine-run lifecycle: auto-exit on distance threshold
    let mineRunActive = state.mineRunActive;
    let mineRunType = state.mineRunType;
    let collectedOreIds = state.collectedOreIds;
    if (mineRunActive && newDistance >= state.mineExitDistance) {
      mineRunActive = false;
      mineRunType = null;
      collectedOreIds = new Set<string>();
    }

    // ── daily mission: distance progress, throttled to 25m buckets so we
    // don't hit localStorage every frame.
    const oldBucket = Math.floor(state.distance / 25);
    const newBucket = Math.floor(newDistance / 25);
    let dailyMissions = state.dailyMissions;
    if (newBucket > oldBucket) {
      dailyMissions = applyMissionProgress(
        state.dailyMissions,
        "distance",
        (newBucket - oldBucket) * 25,
      );
    }

    set({
      distance: newDistance,
      score: newScore,
      speed: newSpeed,
      ghostActive: newGhostActive,
      ghostTimer: newGhostTimer,
      speedBoostActive: newSpeedBoostActive,
      speedBoostTimer: newSpeedBoostTimer,
      magnetActive: newMagnetActive,
      magnetTimer: newMagnetTimer,
      invulnTimer: newInvulnTimer,
      dynamiteFlashTimer: newDynamiteFlashTimer,
      abilityCooldown: newAbilityCooldown,
      weaponCooldownTimer: newWeaponCooldownTimer,
      reflexSlowActive: newReflexSlowActive,
      reflexSlowTimer: newReflexSlowTimer,
      aerialBoostActive: newAerialActive,
      aerialBoostRemaining: newAerialRemaining,
      ...(newBiomeIndex !== state.biomeIndex ? { biomeIndex: newBiomeIndex } : {}),
      // ── Explore-mode quest progress: per-tick biome discovery + wander.
      // Bucket wander distance by 25m so we don't thrash localStorage.
      ...((): Partial<GameState> => {
        if (state.selectedRunMode !== "explore") return {};
        let prog = state.questProgress;
        let run = state.questRunCounters;
        let toast: QuestCompletionToast | null = state.questToast;
        let bonusCoins = 0;
        let bonusGems = 0;
        // Biome discovered this run?
        if (newBiomeIndex !== state.biomeIndex) {
          const biomeId = BIOMES[newBiomeIndex]?.id;
          if (biomeId) {
            const r = applyQuestProgress(prog, run, "discoverBiomes", biomeId);
            if (r) {
              prog = r.progress; run = r.run;
              if (r.toast) toast = r.toast;
              bonusCoins += r.bonusCoins;
              bonusGems += r.bonusGems;
            }
          }
        }
        // Wander distance bucket (25m).
        const prevBucket = Math.floor(state.distance / 25);
        const nextBucket = Math.floor(newDistance / 25);
        if (nextBucket > prevBucket) {
          const delta = (nextBucket - prevBucket) * 25;
          const r = applyQuestProgress(prog, run, "wander", delta);
          if (r) {
            prog = r.progress; run = r.run;
            if (r.toast) toast = r.toast;
            bonusCoins += r.bonusCoins;
            bonusGems += r.bonusGems;
          }
        }
        if (prog === state.questProgress && run === state.questRunCounters) return {};
        const out: Partial<GameState> = { questProgress: prog, questRunCounters: run };
        if (toast !== state.questToast) out.questToast = toast;
        if (bonusCoins > 0) {
          const c = (coinsAfter ?? state.coins) + bonusCoins;
          coinsAfter = c;
          saveCoins(c);
          out.coins = c;
        }
        if (bonusGems > 0) {
          const g = (gemsAfter ?? state.gems) + bonusGems;
          gemsAfter = g;
          saveGems(g);
          out.gems = g;
        }
        return out;
      })(),
      // Breather cycle: 1000m of normal play, then 200m of warm-lit relax,
      // then back to normal. Computed purely from distance so it's
      // deterministic and free (no extra timers).
      ...(() => {
        const inBreather = newDistance % 1200 >= 1000;
        if (inBreather === state.breatherActive) return {};
        return inBreather
          ? { breatherActive: true, breatherStartedAt: newDistance }
          : { breatherActive: false, breatherStartedAt: 0 };
      })(),
      // Dark-stretch cycle: 1250m of normal lighting, then 250m of pitch
      // dark with only a torch cone forward. Offset from the breather
      // cycle (different period) so the two effects rarely coincide.
      ...(() => {
        const inDark = newDistance % 1500 >= 1250;
        if (inDark === state.darkStretchActive) return {};
        return inDark
          ? { darkStretchActive: true, darkStretchStartedAt: newDistance }
          : { darkStretchActive: false, darkStretchStartedAt: 0 };
      })(),
      // ── Track set-pieces (rope bridge / uphill / volcano): one at a
      // time, despawn when fully scrolled past, then queue the next on a
      // cycle so every run sees variety in a predictable order.
      ...(() => {
        const TRACK_EVENT_ORDER = ["ropebridge", "uphill", "volcano"] as const;
        const SPACING = 400;
        const SPAWN_Z = -50;
        if (state.trackEventKind != null) {
          // Each event has a length; despawn once the rear has scrolled
          // past the player by a healthy margin so it's fully off-screen.
          const lengths: Record<string, number> = {
            ropebridge: 30,
            uphill: 35,
            volcano: 40,
          };
          const len = lengths[state.trackEventKind] ?? 30;
          const traveled = newDistance - state.trackEventSpawnDistance;
          const rearZ = SPAWN_Z + traveled + len;
          if (rearZ > 12) {
            return {
              trackEventKind: null,
              trackEventSpawnDistance: 0,
              nextTrackEventAt: newDistance + SPACING,
              trackEventCycleIndex: (state.trackEventCycleIndex + 1) % TRACK_EVENT_ORDER.length,
            };
          }
          return {};
        }
        if (newDistance >= state.nextTrackEventAt) {
          const kind = TRACK_EVENT_ORDER[state.trackEventCycleIndex % TRACK_EVENT_ORDER.length]!;
          return {
            trackEventKind: kind,
            trackEventSpawnDistance: newDistance,
          };
        }
        return {};
      })(),
      // ── Explore-mode taverns: spawn one when we cross nextTavernAt;
      // auto-despawn when fully scrolled past (z = -25 + traveled > 6m).
      ...(() => {
        if (state.selectedRunMode !== "explore") return {};
        // Despawn passed tavern (player walked by without stopping).
        if (state.tavernLane >= 0) {
          const z = -25 + (newDistance - state.tavernSpawnDistance);
          if (z > 8) {
            return {
              tavernLane: -1,
              tavernSpawnDistance: 0,
              nextTavernAt: newDistance + 250,
            };
          }
          return {};
        }
        // Try to spawn a new one.
        if (newDistance >= state.nextTavernAt) {
          const lane = Math.random() < 0.5 ? 0 : 2;
          return { tavernLane: lane, tavernSpawnDistance: newDistance };
        }
        return {};
      })(),
      ...(tierChanged
        ? {
            difficultyTier: newTier,
            lastCheckpoint,
            milestone,
            coins: coinsAfter,
            gems: gemsAfter,
            lastRunCoins: state.lastRunCoins + milestoneRunCoins,
          }
        : {}),
      ...(mineRunActive !== state.mineRunActive
        ? { mineRunActive, mineRunType, collectedOreIds }
        : {}),
      ...(dailyMissions !== state.dailyMissions ? { dailyMissions } : {}),
      ...(newGhostShroudTimer !== state.ghostShroudTimer
        ? { ghostShroudTimer: newGhostShroudTimer }
        : {}),
      ...(isRaceMode(state.runMode)
        ? { bots: newBots, raceClock: newRaceClock }
        : {}),
    });

    // ── T09: Signature buff meter ─────────────────────────────────
    // Accumulate per-life distance using the *new* speed (matches the
    // newDistance increment above). Once we cross SIGNATURE_DISTANCE we arm
    // the buff and auto-fire its effect via the existing activateX actions —
    // those handle whatever extra side-effects (e.g. magnet bonus duration)
    // the rest of the store already cares about.
    if (!state.signatureArmed) {
      const dDist = newSpeed * delta;
      const sigDist = state.signatureLifeDistance + dDist;
      if (sigDist >= SIGNATURE_DISTANCE) {
        const character = getCharacterById(state.characterId);
        const sig = character.signature;
        // Apply effect via existing actions or direct patches.
        switch (sig.effect) {
          case "ghost":
            set({ ghostActive: true, ghostTimer: Math.max(get().ghostTimer, sig.seconds) });
            break;
          case "speedBoost":
            set({
              speedBoostActive: true,
              speedBoostTimer: Math.max(get().speedBoostTimer, sig.seconds),
            });
            break;
          case "magnet":
            set({
              magnetActive: true,
              magnetTimer: Math.max(get().magnetTimer, sig.seconds),
            });
            break;
          case "shieldAndInvuln":
            set({
              shieldActive: true,
              invulnTimer: Math.max(get().invulnTimer, sig.seconds),
            });
            break;
          case "invuln":
            set({ invulnTimer: Math.max(get().invulnTimer, sig.seconds) });
            break;
          case "extraRevive":
            set((s) => ({
              freeRevives: Math.min(s.freeRevives + sig.amount, MAX_FREE_REVIVES),
            }));
            break;
          case "aerialBoost":
            get().triggerAerialBoost(sig.amount);
            break;
          case "coinBurst":
            get().addCoins(sig.amount);
            break;
        }
        set((s) => ({
          signatureLifeDistance: sigDist,
          signatureArmed: true,
          signatureFiredId: s.signatureFiredId + 1,
          signatureLastFired: sig,
        }));
      } else {
        set({ signatureLifeDistance: sigDist });
      }
    }
  },

  // ─── daily retention systems ─────────────────────────────────────
  openDailyModal: () => set({ dailyModalOpen: true }),
  closeDailyModal: () => set({ dailyModalOpen: false }),

  /**
   * Claim today's calendar reward. Updates the streak, grants the slot's
   * reward, and closes the modal. No-op if today is already claimed.
   */
  claimDailyReward: () => {
    const state = get();
    const today = todayKey();
    const next = computeClaim(state.dailyStreak, today);
    if (!next) return;
    saveDailyStreak(next);
    const reward = rewardForStreak(next.count);
    const { updates, granted } = grantSimpleReward(state, {
      kind: reward.kind,
      amount: reward.amount,
      oreType: reward.oreType,
      boostId: reward.boostId,
    });
    set({
      dailyStreak: next,
      dailyModalOpen: false,
      ...updates,
      rewardToast: {
        id: nextRewardToastId(),
        eyebrow: "DAILY REWARD",
        icon: granted.icon,
        label: granted.label,
        color: granted.color,
        sub: `Streak: ${next.count} day${next.count === 1 ? "" : "s"}`,
      },
    });
  },

  /**
   * Re-roll missions if the calendar day has rolled over since the last
   * update. Cheap to call from the title screen on mount.
   */
  ensureMissionsForToday: () => {
    const state = get();
    const today = todayKey();
    if (state.dailyMissions.rolledForDay === today) return;
    const fresh: DailyMissionsState = {
      rolledForDay: today,
      missions: rollMissionsForDay(today),
    };
    saveMissions(fresh);
    set({ dailyMissions: fresh });
  },

  /**
   * Claim the reward for a completed mission. Returns false if the mission
   * is not yet complete or already claimed.
   */
  claimMissionReward: (templateId: string): boolean => {
    const state = get();
    const idx = state.dailyMissions.missions.findIndex(
      (m) => m.templateId === templateId,
    );
    if (idx < 0) return false;
    const m = state.dailyMissions.missions[idx];
    const t = getMissionTemplate(templateId);
    if (!t) return false;
    if (m.claimed) return false;
    if (!isMissionComplete(m)) return false;
    const { updates, granted } = grantSimpleReward(state, {
      kind: t.reward.kind,
      amount: t.reward.amount,
      oreType: t.reward.oreType,
      boostId: t.reward.boostId,
    });
    const newMissions = state.dailyMissions.missions.map((mm, i) =>
      i === idx ? { ...mm, claimed: true } : mm,
    );
    const next: DailyMissionsState = {
      ...state.dailyMissions,
      missions: newMissions,
    };
    saveMissions(next);
    set({
      dailyMissions: next,
      ...updates,
      rewardToast: {
        id: nextRewardToastId(),
        eyebrow: "MISSION COMPLETE",
        icon: granted.icon,
        label: granted.label,
        color: granted.color,
        sub: t.label,
      },
    });
    return true;
  },

  completeTutorial: () => {
    if (!get().tutorialActive) return;
    saveTutorialSeen(true);
    set({ tutorialActive: false });
  },

  replayTutorial: () => {
    saveTutorialSeen(false);
    set({ tutorialActive: true });
  },

  // ─── run-config (T01) ────────────────────────────────────────────
  setSelectedDifficulty: (d: Difficulty) => {
    saveSelectedDifficulty(d);
    set({ selectedDifficulty: d });
  },
  setSelectedTimeMode: (t: TimeMode) => {
    saveSelectedTimeMode(t);
    set({ selectedTimeMode: t });
  },
  setSelectedRunMode: (m: RunMode) => {
    saveSelectedRunMode(m);
    set({ selectedRunMode: m });
  },
  setSelectedWeapon: (w: WeaponId) => {
    saveSelectedWeapon(w);
    set({ selectedWeaponId: w });
  },
  purchaseWeapon: (id: WeaponId): boolean => {
    const s = get();
    if (s.ownedWeaponIds.has(id)) return false;
    const def = WEAPONS.find((w) => w.id === id);
    if (!def) return false;
    if (s.coins < def.coinPrice) return false;
    const newOwned = new Set(s.ownedWeaponIds);
    newOwned.add(id);
    saveOwnedWeapons(newOwned);
    set({ coins: s.coins - def.coinPrice, ownedWeaponIds: newOwned });
    return true;
  },
  upgradeWeapon: (id: WeaponId): boolean => {
    const s = get();
    if (!s.ownedWeaponIds.has(id)) return false;
    const def = WEAPONS.find((w) => w.id === id);
    if (!def) return false;
    const currentLevel = s.weaponLevels[id] ?? 0;
    if (currentLevel >= MAX_WEAPON_LEVEL) return false;
    const cost = getUpgradeCost(def, currentLevel);
    if (s.coins < cost) return false;
    const newLevels = { ...s.weaponLevels, [id]: currentLevel + 1 };
    saveWeaponLevels(newLevels);
    set({ coins: s.coins - cost, weaponLevels: newLevels });
    return true;
  },
  // ─── boss encounter combat (super-boss only) ─────────────────────
  attackBoss: () => {
    const s = get();
    const enc = s.bossEncounter;
    if (!enc || enc.weaponCooldown > 0 || enc.monsterHp <= 0) return;
    const weaponDef = getWeaponDef(s.selectedWeaponId);
    const level = s.weaponLevels[s.selectedWeaponId] ?? 0;
    const stats = getWeaponAtLevel(weaponDef, level);
    const newHp = enc.monsterHp - stats.damage;
    const effect = weaponDef.effect ?? "none";
    set({
      bossEncounter: {
        ...enc,
        monsterHp: newHp,
        weaponCooldown: stats.cooldownSeconds,
        // Flame staff: refresh burn DOT on every hit.
        burnTimer: effect === "burn" ? FLAME_STAFF_BURN_SECONDS : enc.burnTimer,
        burnAccumulator: effect === "burn" ? 0 : enc.burnAccumulator,
        // Venom dagger: refresh poison DOT on every hit.
        poisonTimer: effect === "poison" ? VENOM_POISON_SECONDS : enc.poisonTimer,
        poisonAccumulator: effect === "poison" ? 0 : enc.poisonAccumulator,
        // Tide wand: refresh chill on every hit.
        chillTimer: effect === "chill" ? TIDE_CHILL_SECONDS : enc.chillTimer,
        victoryHoldTimer: newHp <= 0 ? 1.0 : enc.victoryHoldTimer,
      },
    });
  },
  dodgeBossAttack: () => {
    const s = get();
    const enc = s.bossEncounter;
    if (!enc || enc.monsterHp <= 0) return;
    // Only meaningful inside the dodge window; outside it the dodge is wasted
    // (mirrors the design — you can't preemptively dodge an attack).
    if (enc.monsterAttackTimer > DODGE_WINDOW_SECONDS) return;
    set({ bossEncounter: { ...enc, dodgedThisCycle: true } });
  },
  tickBossEncounter: (delta: number) => {
    const s = get();
    const enc = s.bossEncounter;
    if (!enc) return;

    // Victory pose: after a kill, count down the hold then resume the run +
    // schedule the next encounter at +500m.
    if (enc.monsterHp <= 0) {
      const hold = enc.victoryHoldTimer - delta;
      if (hold > 0) {
        set({ bossEncounter: { ...enc, victoryHoldTimer: hold } });
        return;
      }
      // Hand out rewards. Use the existing addCoins/addGems so all the
      // run-summary trackers and persistence get updated correctly.
      get().addCoins(MONSTER_DEFEAT_COINS);
      get().addGems(MONSTER_DEFEAT_GEMS);
      const monster = getMonsterDef(enc.monster);
      const nextDistance =
        Math.floor(s.distance / BOSS_ENCOUNTER_INTERVAL_M + 1) * BOSS_ENCOUNTER_INTERVAL_M;
      set({
        bossEncounter: null,
        bossEncountersDefeated: s.bossEncountersDefeated + 1,
        nextBossEncounterDistance: nextDistance,
        // Re-arm the snipers with a small cooldown so the player gets a
        // breather right after the encounter rather than instant beam death.
        sniperCooldownTimer: 2.0,
        sniperCooldownTimerB: 3.0,
        sniperCooldownTimerC: s.isSuperBossRun ? 4.0 : Number.POSITIVE_INFINITY,
      });
      // Cosmetic: log the kill in the existing reward toast pipeline if it
      // exists — but keep it lightweight, just bump score by a flat bonus.
      void monster;
      return;
    }

    // Live combat tick.
    let monsterAttackTimer = enc.monsterAttackTimer; // will be adjusted below with effectiveDelta + chill
    let weaponCooldown = Math.max(0, enc.weaponCooldown - delta);
    let dodgedThisCycle = enc.dodgedThisCycle;
    let playerHp = enc.playerHp;
    let monsterHp = enc.monsterHp;
    let hitFlashTimer = Math.max(0, enc.hitFlashTimer - delta);

    // ── DOT effects ──────────────────────────────────────────────────
    // Burn (flame staff).
    let burnTimer = Math.max(0, enc.burnTimer - delta);
    let burnAccumulator = enc.burnAccumulator;
    if (enc.burnTimer > 0) {
      const rate = FLAME_STAFF_BURN_DAMAGE / FLAME_STAFF_BURN_SECONDS;
      burnAccumulator += rate * delta;
      if (burnAccumulator >= 1) {
        const ticks = Math.floor(burnAccumulator);
        monsterHp -= ticks;
        burnAccumulator -= ticks;
      }
    }

    // Poison (venom dagger).
    let poisonTimer = Math.max(0, enc.poisonTimer - delta);
    let poisonAccumulator = enc.poisonAccumulator;
    if (enc.poisonTimer > 0) {
      const rate = VENOM_POISON_DAMAGE / VENOM_POISON_SECONDS;
      poisonAccumulator += rate * delta;
      if (poisonAccumulator >= 1) {
        const ticks = Math.floor(poisonAccumulator);
        monsterHp -= ticks;
        poisonAccumulator -= ticks;
      }
    }

    // Chill (tide wand): slows the monster's attack-cycle countdown.
    let chillTimer = Math.max(0, enc.chillTimer - delta);
    const chilled = enc.chillTimer > 0;

    // Monster strike: if the timer expired and the player didn't dodge, take
    // a hit and reset the cycle. If they did dodge, just reset (no damage).
    // Chill slows the countdown by TIDE_CHILL_SLOW; the effective delta is
    // smaller so the cycle takes longer to expire.
    const effectiveDelta = chilled ? delta * TIDE_CHILL_SLOW : delta;
    monsterAttackTimer = enc.monsterAttackTimer - effectiveDelta;
    if (monsterAttackTimer <= 0) {
      if (!dodgedThisCycle) {
        playerHp -= MONSTER_HIT_DAMAGE;
        hitFlashTimer = 0.25;
      }
      monsterAttackTimer = enc.baseAttackCycle;
      dodgedThisCycle = false;
    }

    // Monster killed by burn? Trigger victory hold.
    let victoryHoldTimer = enc.victoryHoldTimer;
    if (monsterHp <= 0 && victoryHoldTimer === 0) {
      victoryHoldTimer = 1.0;
    }

    // Player dead? End the encounter and route through the standard die() flow
    // so revives + Phoenix Heart all still apply.
    if (playerHp <= 0) {
      set({ bossEncounter: null });
      get().endGame();
      return;
    }

    set({
      bossEncounter: {
        ...enc,
        monsterAttackTimer,
        weaponCooldown,
        dodgedThisCycle,
        playerHp,
        monsterHp,
        hitFlashTimer,
        burnTimer,
        burnAccumulator,
        poisonTimer,
        poisonAccumulator,
        chillTimer,
        victoryHoldTimer,
      },
    });
  },
  openQuestLog: () =>
    set((s) => {
      // Journal is an Explore-only feature; ignore opens from any other mode.
      if (s.selectedRunMode !== "explore") return {};
      return {
        questLogOpen: true,
        questLogWasPaused: s.paused,
        paused: s.phase === "running" ? true : s.paused,
      };
    }),
  closeQuestLog: () =>
    set((s) => ({
      questLogOpen: false,
      // Restore the pre-open pause state instead of force-unpausing — avoids
      // accidentally clearing a tavern/pause-overlay pause that was in effect
      // before the journal popped.
      paused: s.phase === "running" ? s.questLogWasPaused : s.paused,
    })),
  dismissQuestToast: () => set({ questToast: null }),
  setSelectedTeamFill: (f: "friends" | "random") => {
    saveSelectedTeamFill(f);
    set({ selectedTeamFill: f });
  },
  setProximityEnabled: (enabled: boolean) => {
    const next: ProximitySettings = {
      ...get().proximitySettings,
      enabled,
    };
    saveProximitySettings(next);
    set({ proximitySettings: next });
  },
  setProximityCategory: (cat: ProximityCategory, enabled: boolean) => {
    const cur = get().proximitySettings;
    const next: ProximitySettings = {
      ...cur,
      categories: { ...cur.categories, [cat]: enabled },
    };
    saveProximitySettings(next);
    set({ proximitySettings: next });
  },
  setCursorSpeed: (n: number) => {
    const clamped = Math.min(CURSOR_SPEED_MAX, Math.max(CURSOR_SPEED_MIN, n));
    const next: UserSettings = { ...get().userSettings, cursorSpeed: clamped };
    saveUserSettings(next);
    set({ userSettings: next });
  },
  setHapticEnabled: (b: boolean) => {
    const next: UserSettings = { ...get().userSettings, hapticEnabled: b };
    saveUserSettings(next);
    set({ userSettings: next });
  },
  setGyroEnabled: (b: boolean) => {
    const next: UserSettings = { ...get().userSettings, gyroEnabled: b };
    saveUserSettings(next);
    set({ userSettings: next });
  },
  setThemeMode: (m: ThemeMode) => {
    const next: UserSettings = { ...get().userSettings, themeMode: m };
    saveUserSettings(next);
    // Reflect onto <html data-theme> immediately so the CSS swap happens
    // in the same tick as the React state update — avoids a one-frame
    // flash of the previous theme on slower devices.
    applyThemeToDocument(m);
    set({ userSettings: next });
  },
  purchasePack: (id: PackTier) => {
    const def = PACK_DEFS.find((p) => p.id === id);
    if (!def) return;
    const state = get();
    // Block double-purchase of the same pack — the UI also disables the
    // button, but defending the action keeps the gem/coin grant honest.
    if (state.purchases.some((p) => p.id === id)) return;
    const record: PurchaseRecord = { id, purchasedAt: Date.now() };
    const nextPurchases = [...state.purchases, record];
    savePurchases(nextPurchases);

    // Compose the consumable + character-unlock side effects so the whole
    // pack lands in a single store update.
    const newCoins = state.coins + (def.bonusCoins ?? 0);
    const newGems = state.gems + (def.bonusGems ?? 0);
    if (def.bonusCoins) saveCoins(newCoins);
    if (def.bonusGems) saveGems(newGems);

    let newOwned = state.ownedCharacterIds;
    if (def.unlocksCharacterId && !state.ownedCharacterIds.has(def.unlocksCharacterId)) {
      // Defensive: only grant a character that actually exists in the roster.
      const exists = CHARACTERS.some((c) => c.id === def.unlocksCharacterId);
      if (exists) {
        newOwned = new Set(state.ownedCharacterIds);
        newOwned.add(def.unlocksCharacterId);
        saveOwnedCharacters([...newOwned]);
      }
    }

    // ── Ultimate Unlock pack ──
    // Functionally identical to `tryDevCode`, but no developer badge.
    // Grants every entitlement in a single store update.
    // ── Forge Expansion pack ──
    // Permanently grants the maxed-out 6-slot gear loadout.
    if (def.unlocksAllGearSlots) {
      saveGearSlotCount(MAX_GEAR_SLOT_COUNT);
    }

    if (def.unlocksEverything) {
      const ultraCoins = Math.max(newCoins, DEV_RESOURCES.coins);
      const ultraGems = Math.max(newGems, DEV_RESOURCES.gems);
      const ultraOres: OreState = {
        silver: Math.max(state.ores.silver, DEV_RESOURCES.ores.silver),
        gold: Math.max(state.ores.gold, DEV_RESOURCES.ores.gold),
        diamond: Math.max(state.ores.diamond, DEV_RESOURCES.ores.diamond),
      };
      // Ultimate Unlock deliberately EXCLUDES pack-exclusive characters
      // (currently just The Legend) — those SKUs keep their separate value
      // proposition and are sold only through their own pack.
      const ultraOwned = new Set(newOwned);
      for (const c of CHARACTERS) {
        if (PACK_EXCLUSIVE_CHARACTER_IDS.has(c.id)) continue;
        ultraOwned.add(c.id);
      }
      const ultraGears = new Set(state.ownedGearIds);
      for (const g of GEARS) ultraGears.add(g.id);
      const ultraBoosts: Record<string, number> = { ...state.boostInventory };
      for (const b of BOOSTS) {
        ultraBoosts[b.id] = Math.max(
          ultraBoosts[b.id] ?? 0,
          DEV_RESOURCES.boostPerType,
        );
      }
      // Mark every OTHER pack as owned too, so the store grid reflects the
      // entitlement and the spawn boost calc doesn't miss anything — but
      // skip any pack that grants a pack-exclusive character (e.g. The
      // Legend pack), since the player still needs to buy that one
      // separately.
      const ultraExisting = new Set(nextPurchases.map((p) => p.id));
      const ultraPurchases: PurchaseRecord[] = [...nextPurchases];
      const ultraNow = Date.now();
      for (const pack of PACK_DEFS) {
        const grantsExclusive =
          !!pack.unlocksCharacterId &&
          PACK_EXCLUSIVE_CHARACTER_IDS.has(pack.unlocksCharacterId);
        if (grantsExclusive) continue;
        if (!ultraExisting.has(pack.id)) {
          ultraPurchases.push({ id: pack.id, purchasedAt: ultraNow });
        }
        if (pack.unlocksCharacterId) ultraOwned.add(pack.unlocksCharacterId);
      }
      // Stat upgrades only apply to characters the player actually owns —
      // pre-maxing a character they haven't bought would be wasted state.
      const ultraUpgrades: CharacterUpgradesMap = { ...state.characterUpgrades };
      for (const c of CHARACTERS) {
        if (!ultraOwned.has(c.id)) continue;
        ultraUpgrades[c.id] = {
          speed: MAX_STAT_LEVEL,
          resistance: MAX_STAT_LEVEL,
          strength: MAX_STAT_LEVEL,
        };
      }
      saveCoins(ultraCoins);
      saveGems(ultraGems);
      saveOres(ultraOres);
      saveOwnedCharacters([...ultraOwned]);
      saveOwnedGears([...ultraGears]);
      saveBoostInventory(ultraBoosts);
      savePurchases(ultraPurchases);
      saveCharacterUpgrades(ultraUpgrades);
      // Ultimate Unlock also maxes the gear-slot count so the player can
      // immediately equip every piece they were just granted.
      saveGearSlotCount(MAX_GEAR_SLOT_COUNT);
      set({
        purchases: ultraPurchases,
        mythicalSpawnBoost: getMythicalSpawnBoost(ultraPurchases),
        coins: ultraCoins,
        gems: ultraGems,
        ores: ultraOres,
        ownedCharacterIds: ultraOwned,
        ownedGearIds: ultraGears,
        boostInventory: ultraBoosts,
        characterUpgrades: ultraUpgrades,
        gearSlotCount: MAX_GEAR_SLOT_COUNT,
      });
      return;
    }

    set({
      purchases: nextPurchases,
      mythicalSpawnBoost: getMythicalSpawnBoost(nextPurchases),
      coins: newCoins,
      gems: newGems,
      ownedCharacterIds: newOwned,
      ...(def.unlocksAllGearSlots ? { gearSlotCount: MAX_GEAR_SLOT_COUNT } : {}),
    });
  },

  // ─── cursed relics / race (T02) ──────────────────────────────────
  triggerCursedRelic: () => {
    const s = get();
    if (s.phase !== "running") return;
    if (s.ghostShieldCharges > 0) {
      // Absorb the curse — consume one charge, no shroud.
      set({ ghostShieldCharges: s.ghostShieldCharges - 1 });
      return;
    }
    // Already shrouded? Refresh duration to a fresh roll instead of stacking.
    const dur =
      GHOST_SHROUD_MIN_S +
      Math.random() * (GHOST_SHROUD_MAX_S - GHOST_SHROUD_MIN_S);
    set({ ghostShroudTimer: Math.max(s.ghostShroudTimer, dur) });
  },

  grantGhostShieldCharge: () => {
    const s = get();
    set({
      ghostShieldCharges: Math.min(MAX_GHOST_SHIELD_CHARGES, s.ghostShieldCharges + 1),
    });
  },

  dismissRaceComplete: () => {
    if (get().phase !== "raceComplete") return;
    set({
      phase: "title",
      paused: false,
      raceResult: null,
      teamAssignment: null,
      teamResult: null,
      bots: [],
      ghostShroudTimer: 0,
    });
  },

  // ─── friends (LOCAL STUB) ─────────────────────────────────────────
  addFriend: (rawName: string) => {
    const state = get();
    const res = addFriendCalc(state.friends, rawName);
    if (res.added) {
      saveFriends(res.friends);
      set({ friends: res.friends });
      return { ok: true, error: null };
    }
    return { ok: false, error: res.error };
  },

  removeFriend: (id: string) => {
    const next = removeFriendCalc(get().friends, id);
    saveFriends(next);
    set({ friends: next });
  },

  // ─── developer mode (LOCAL STUB) ──────────────────────────────────
  tryDevCode: (code: string) => {
    if (!isDevCode(code)) return false;
    const state = get();
    // Grant the full unlock bundle.
    const newCoins = Math.max(state.coins, DEV_RESOURCES.coins);
    const newGems = Math.max(state.gems, DEV_RESOURCES.gems);
    const newOres: OreState = {
      silver: Math.max(state.ores.silver, DEV_RESOURCES.ores.silver),
      gold: Math.max(state.ores.gold, DEV_RESOURCES.ores.gold),
      diamond: Math.max(state.ores.diamond, DEV_RESOURCES.ores.diamond),
    };
    const newOwnedChars = new Set(state.ownedCharacterIds);
    for (const c of CHARACTERS) newOwnedChars.add(c.id);
    const newOwnedGears = new Set(state.ownedGearIds);
    for (const g of GEARS) newOwnedGears.add(g.id);
    const newBoosts: Record<string, number> = { ...state.boostInventory };
    for (const b of BOOSTS) {
      newBoosts[b.id] = Math.max(
        newBoosts[b.id] ?? 0,
        DEV_RESOURCES.boostPerType,
      );
    }
    // Grant every pack (incl. the limited-edition Legend pack) so the
    // mythical-beast spawn boost stacks to its full ceiling and any
    // pack-exclusive characters get unlocked through the normal path.
    const existingPackIds = new Set(state.purchases.map((p) => p.id));
    const nextPurchases: PurchaseRecord[] = [...state.purchases];
    const now = Date.now();
    for (const pack of PACK_DEFS) {
      if (!existingPackIds.has(pack.id)) {
        nextPurchases.push({ id: pack.id, purchasedAt: now });
      }
      // Pack-exclusive character unlocks (e.g. The Legend) — make sure
      // dev mode actually grants them too.
      if (pack.unlocksCharacterId) {
        newOwnedChars.add(pack.unlocksCharacterId);
      }
    }
    savePurchases(nextPurchases);
    // Max every per-character stat upgrade so every signature buff and
    // ability multiplier is at full power for testing.
    const newUpgrades: CharacterUpgradesMap = { ...state.characterUpgrades };
    for (const c of CHARACTERS) {
      newUpgrades[c.id] = {
        speed: MAX_STAT_LEVEL,
        resistance: MAX_STAT_LEVEL,
        strength: MAX_STAT_LEVEL,
      };
    }
    saveCharacterUpgrades(newUpgrades);
    saveCoins(newCoins);
    saveGems(newGems);
    saveOres(newOres);
    saveOwnedCharacters([...newOwnedChars]);
    saveOwnedGears([...newOwnedGears]);
    saveBoostInventory(newBoosts);
    saveDevMode(true);
    set({
      developerMode: true,
      coins: newCoins,
      gems: newGems,
      ores: newOres,
      ownedCharacterIds: newOwnedChars,
      ownedGearIds: newOwnedGears,
      boostInventory: newBoosts,
      purchases: nextPurchases,
      mythicalSpawnBoost: getMythicalSpawnBoost(nextPurchases),
      characterUpgrades: newUpgrades,
    });
    return true;
  },

  disableDevMode: () => {
    saveDevMode(false);
    set({ developerMode: false });
  },
  toggleCameraMode: () => {
    const next: CameraMode = get().cameraMode === "tpv" ? "fpv" : "tpv";
    saveCameraMode(next);
    set({ cameraMode: next });
  },

  // ─── time-mode completion (T04) ──────────────────────────────────
  completeRun: () => {
    const state = get();
    if (state.phase !== "running") return;
    // Only bounded time modes can "complete". Unlimited mode never grants
    // the completion bonus — guards against accidental callers.
    if (!Number.isFinite(state.runTimeRemaining)) return;
    const finalScore = Math.floor(state.score);
    const newTopScores = computeTopScores(state.topScores, finalScore);
    saveTopScores(newTopScores);
    // Completion bonus: 25 % of in-run coin haul, plus a small flat gem bonus.
    const bonusCoins = Math.max(5, Math.round(state.lastRunCoins * TIME_MODE_COMPLETION_BONUS));
    const bonusGems = 1 + Math.floor(state.difficultyTier / 3);
    const newCoins = state.coins + bonusCoins;
    const newGems = state.gems + bonusGems;
    saveCoins(newCoins);
    saveGems(newGems);
    const dailyMissions = applyMissionProgress(
      state.dailyMissions,
      "runsCompleted",
      1,
    );
    set({
      phase: "completed",
      paused: false,
      coins: newCoins,
      gems: newGems,
      highScore: newTopScores[0] ?? finalScore,
      topScores: newTopScores,
      mineRunActive: false,
      mineRunType: null,
      dailyMissions,
      lastRunBonusCoins: bonusCoins,
      lastRunBonusGems: bonusGems,
      // Stop the sniper immediately so the celebration overlay is calm.
      sniperLane: -1,
      sniperWarningTimer: 0,
      sniperFireFlashTimer: 0,
      sniperCooldownTimer: Number.POSITIVE_INFINITY,
      sniperLaneB: -1,
      sniperWarningTimerB: 0,
      sniperFireFlashTimerB: 0,
      sniperCooldownTimerB: Number.POSITIVE_INFINITY,
      // Super-boss third sniper — same calm-down treatment as A/B.
      sniperLaneC: -1,
      sniperWarningTimerC: 0,
      sniperFireFlashTimerC: 0,
      sniperCooldownTimerC: Number.POSITIVE_INFINITY,
      // Mode complete — drop any in-progress encounter for the same reason.
      bossEncounter: null,
    });
  },

  // ─── sniper (hard-mode only) (T03) ───────────────────────────────
  /**
   * Sniper state machine, advanced once per Player tick. Three phases:
   *   1. cooldown  — waiting between shots (no visual)
   *   2. warning   — a red beam locks onto a chosen lane for ~1.4s
   *   3. fire      — at warning end, evaluate hit; brief muzzle flash; reset
   *
   * Returns true on the single frame the shot fires AND the player was still
   * in the targeted lane (caller chains shield/venom/invuln/death).
   */
  tickSniper: (delta: number, playerLane: number): boolean => {
    const state = get();
    if (state.phase !== "running" || state.paused) return false;
    if (!DIFFICULTY_DEFS[state.runDifficulty].sniperEnabled) return false;
    // Aerial boost lifts the player above the firing plane — sniper can't hit.
    if (state.aerialBoostActive) return false;

    // Helper: advance one sniper's state machine for `delta` seconds. Returns
    // the next snapshot plus whether this sniper landed a hit on this tick.
    // Pulled out into a closure so the boss-mode B sniper can use the exact
    // same firing curve / cooldown / lane bias as the original.
    const tickOne = (
      lane: number,
      warning: number,
      flash: number,
      cooldown: number,
    ): {
      lane: number;
      warning: number;
      flash: number;
      cooldown: number;
      hit: boolean;
    } => {
      let f = flash > 0 ? Math.max(0, flash - delta) : 0;
      let l = lane;
      let w = warning;
      let c = cooldown;
      let hit = false;
      if (l >= 0) {
        w -= delta;
        if (w <= 0) {
          hit = playerLane === l;
          f = 0.35;
          l = -1;
          w = 0;
          c = 5.5 + Math.random() * 2.5;
        }
      } else {
        c -= delta;
        if (c <= 0) {
          const r = Math.random();
          l = r < 0.55 ? playerLane : Math.floor(Math.random() * 3);
          w = 1.4;
          c = 0;
        }
      }
      return { lane: l, warning: w, flash: f, cooldown: c, hit };
    };

    const a = tickOne(
      state.sniperLane,
      state.sniperWarningTimer,
      state.sniperFireFlashTimer,
      state.sniperCooldownTimer,
    );

    let didHit = a.hit;
    const updates: Partial<GameState> = {
      sniperLane: a.lane,
      sniperWarningTimer: a.warning,
      sniperFireFlashTimer: a.flash,
      sniperCooldownTimer: a.cooldown,
    };

    // Boss mode: tick the second sniper independently. Either landing a hit
    // counts as a hit so the player can be killed by EITHER beam — twice the
    // pressure of standard hard.
    if (state.isBossRun) {
      const b = tickOne(
        state.sniperLaneB,
        state.sniperWarningTimerB,
        state.sniperFireFlashTimerB,
        state.sniperCooldownTimerB,
      );
      didHit = didHit || b.hit;
      updates.sniperLaneB = b.lane;
      updates.sniperWarningTimerB = b.warning;
      updates.sniperFireFlashTimerB = b.flash;
      updates.sniperCooldownTimerB = b.cooldown;
    }

    // Super boss: tick the third sniper. Same independent-hit rule as B —
    // any of the three beams landing counts as a hit.
    if (state.isSuperBossRun) {
      const c = tickOne(
        state.sniperLaneC,
        state.sniperWarningTimerC,
        state.sniperFireFlashTimerC,
        state.sniperCooldownTimerC,
      );
      didHit = didHit || c.hit;
      updates.sniperLaneC = c.lane;
      updates.sniperWarningTimerC = c.warning;
      updates.sniperFireFlashTimerC = c.flash;
      updates.sniperCooldownTimerC = c.cooldown;
    }

    set(updates);
    return didHit;
  },

  // ─── gear refinement (T07) ───────────────────────────────────────
  refineGear: (id: string): boolean => {
    const state = get();
    if (!state.ownedGearIds.has(id)) return false;
    const gear = getGearById(id);
    if (!gear) return false;
    const currentLevel = state.gearLevels[id] ?? 0;
    if (currentLevel >= MAX_GEAR_LEVEL) return false;
    const cost = gearRefineCost(gear.cost, currentLevel + 1);
    if (
      state.ores.silver < cost.silver ||
      state.ores.gold < cost.gold ||
      state.ores.diamond < cost.diamond
    ) {
      return false;
    }
    const newOres: OreState = {
      silver: state.ores.silver - cost.silver,
      gold: state.ores.gold - cost.gold,
      diamond: state.ores.diamond - cost.diamond,
    };
    const newLevels = { ...state.gearLevels, [id]: currentLevel + 1 };
    saveOres(newOres);
    saveGearLevels(newLevels);
    set({ ores: newOres, gearLevels: newLevels });
    return true;
  },
}));
