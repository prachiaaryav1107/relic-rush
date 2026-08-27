import { useRef, useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { useKeyboardControls } from "@react-three/drei";
import * as THREE from "three";
import { useGameStore } from "@/stores/gameStore";
import {
  LANE_POSITIONS,
  LANE_SWITCH_SPEED,
  JUMP_HEIGHT,
  GRAVITY,
  SLIDE_DURATION,
  PLAYER_WIDTH,
  PLAYER_HEIGHT,
  PLAYER_DEPTH,
  COLORS,
  AERIAL_BOOST_Y,
  AIRPLANE_LADDER_BOTTOM_Y,
} from "@/game/constants";
import { CollisionData, CreatureCollider } from "./TrackSystem";
import { SwipeActions } from "@/hooks/useSwipeControls";
import { Character, getCharacterById } from "@/game/characters";
import { CreatureKind, isCreatureKind } from "@/game/aerial";

/**
 * Stable truthy sentinel used as a guard for the secondary `tickSniper` call
 * (see useFrame body). Declared at module scope so it doesn't need a re-eval
 * each frame and stays inert in production builds.
 */
const DIFFICULTY_DEFS_for_player_dummy_call = true;

import { Controls } from "./controls";

interface PlayerMovementState {
  laneIndex: number;
  currentX: number;
  velocityY: number;
  y: number;
  isJumping: boolean;
  isSliding: boolean;
  slideTimer: number;
  jumpHeld: boolean;
  leftHeld: boolean;
  rightHeld: boolean;
  greetHeld: boolean;
}

function makeInitialMovementState(): PlayerMovementState {
  return {
    laneIndex: 1,
    currentX: LANE_POSITIONS[1],
    velocityY: 0,
    y: 0,
    isJumping: false,
    isSliding: false,
    slideTimer: 0,
    jumpHeld: false,
    leftHeld: false,
    rightHeld: false,
    greetHeld: false,
  };
}

interface PlayerProps {
  collisionRef: React.MutableRefObject<CollisionData>;
  swipeRef: React.MutableRefObject<SwipeActions>;
}

export default function Player({ collisionRef, swipeRef }: PlayerProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const groupRef = useRef<THREE.Group>(null);
  const shieldRingRef = useRef<THREE.Mesh>(null);
  const [, getControls] = useKeyboardControls<Controls>();

  const phase = useGameStore((s) => s.phase);
  const paused = useGameStore((s) => s.paused);
  const characterId = useGameStore((s) => s.characterId);
  const character = useMemo(() => getCharacterById(characterId), [characterId]);
  const ghostActive = useGameStore((s) => s.ghostActive);
  const speedBoostActive = useGameStore((s) => s.speedBoostActive);
  const magnetActive = useGameStore((s) => s.magnetActive);
  const shieldActive = useGameStore((s) => s.shieldActive);
  const invulnTimer = useGameStore((s) => s.invulnTimer);
  const endGame = useGameStore((s) => s.endGame);
  const addScore = useGameStore((s) => s.addScore);
  const activateGhost = useGameStore((s) => s.activateGhost);
  const activateSpeedBoost = useGameStore((s) => s.activateSpeedBoost);
  const activateMagnet = useGameStore((s) => s.activateMagnet);
  const activateShield = useGameStore((s) => s.activateShield);
  const consumeShield = useGameStore((s) => s.consumeShield);
  const triggerCursedRelic = useGameStore((s) => s.triggerCursedRelic);
  const grantGhostShieldCharge = useGameStore((s) => s.grantGhostShieldCharge);
  const tick = useGameStore((s) => s.tick);
  const markRelicCollected = useGameStore((s) => s.markRelicCollected);
  const enterMine = useGameStore((s) => s.enterMine);
  const collectOre = useGameStore((s) => s.collectOre);
  const mineRunActive = useGameStore((s) => s.mineRunActive);
  const aerialBoostActive = useGameStore((s) => s.aerialBoostActive);
  const triggerAerialBoost = useGameStore((s) => s.triggerAerialBoost);
  const consumeAerialEntity = useGameStore((s) => s.consumeAerialEntity);
  const addCoins = useGameStore((s) => s.addCoins);
  const reflexSlowActive = useGameStore((s) => s.reflexSlowActive);
  const greetCreature = useGameStore((s) => s.greetCreature);
  const snubCreature = useGameStore((s) => s.snubCreature);
  const consumeVenomCharge = useGameStore((s) => s.consumeVenomCharge);
  const setNearbyCreature = useGameStore((s) => s.setNearbyCreature);
  // T02 / T03 — camera mode + sniper
  const cameraMode = useGameStore((s) => s.cameraMode);
  const tickSniper = useGameStore((s) => s.tickSniper);
  const consumeVenomCharge2 = consumeVenomCharge;

  const movementState = useRef<PlayerMovementState>(makeInitialMovementState());
  // Snubbed-snake bookkeeping: an aerial entity stays in collisionRef for
  // multiple frames as it scrolls past the player, so we de-dupe snub fires.
  const snubbedRef = useRef<Set<string>>(new Set());
  // Last value pushed to setNearbyCreature so we only update on change.
  const lastNearbyRef = useRef<{ id: string | null; kind: CreatureKind | null }>({
    id: null,
    kind: null,
  });

  useEffect(() => {
    if (phase === "running") {
      movementState.current = makeInitialMovementState();
      snubbedRef.current = new Set();
      lastNearbyRef.current = { id: null, kind: null };
      swipeRef.current.left = false;
      swipeRef.current.right = false;
      swipeRef.current.jump = false;
      swipeRef.current.slide = false;
      if (groupRef.current) {
        groupRef.current.position.set(LANE_POSITIONS[1], 0, 0);
      }
      if (meshRef.current) {
        meshRef.current.scale.set(1, 1, 1);
        meshRef.current.position.y = PLAYER_HEIGHT / 2;
      }
    }
  }, [phase, swipeRef]);

  const goldMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(character.bodyColor),
        roughness: character.bodyRoughness,
        metalness: character.bodyMetalness,
        emissive: new THREE.Color(character.bodyEmissive),
        emissiveIntensity: 0.4,
      }),
    [character]
  );
  const ghostMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(COLORS.ghostCyan),
        emissive: new THREE.Color("#00aaaa"),
        emissiveIntensity: 1.4,
        roughness: 0.3,
        metalness: 0.1,
        transparent: true,
        opacity: 0.7,
      }),
    []
  );
  const speedMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(COLORS.speedYellow),
        emissive: new THREE.Color("#aa8800"),
        emissiveIntensity: 1.1,
        roughness: 0.35,
        metalness: 0.4,
      }),
    []
  );
  const magnetMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(COLORS.magnetOrange),
        emissive: new THREE.Color("#aa3300"),
        emissiveIntensity: 1.0,
        roughness: 0.4,
        metalness: 0.3,
      }),
    []
  );

  useFrame((state, delta) => {
    if (phase !== "running") return;
    if (paused) return;

    tick(delta);
    // tick() may have transitioned phase → "completed" (time-mode hit zero).
    // Skip the rest of this frame — defensive re-check against the store so
    // we don't process collisions / call endGame against an already-ended run.
    if (useGameStore.getState().phase !== "running") return;

    const ms = movementState.current;

    // ── mad bull (one-per-run charging encounter) ──────────────────────
    // The bull spawns after a delay, then closes on the player at a fixed
    // world-Z rate. Front-charge → -50m knockback; rear-charge → +50m air
    // launch. Ghost/aerial-boost grant immunity (bull simply passes through).
    {
      const gs = useGameStore.getState();
      if (!gs.madBullSpawned && gs.madBullSpawnTimer > 0) {
        useGameStore.setState({
          madBullSpawnTimer: Math.max(0, gs.madBullSpawnTimer - delta),
        });
      } else if (!gs.madBullSpawned && !gs.madBullActive) {
        gs.spawnMadBull();
      }

      if (gs.madBullActive) {
        const BULL_SPEED = 30; // m/s closing rate
        const dir = gs.madBullDirection;
        const newZ =
          dir === "front" ? gs.madBullZ + BULL_SPEED * delta : gs.madBullZ - BULL_SPEED * delta;
        gs.updateMadBullZ(newZ);

        const passed = dir === "front" ? newZ > 6 : newZ < -6;
        if (passed) {
          gs.clearMadBull();
        } else {
          const bullX = LANE_POSITIONS[gs.madBullLane] ?? 0;
          const sameLane = Math.abs(bullX - ms.currentX) < 1.4;
          const overlapZ = Math.abs(newZ) < 1.5;
          const immune = ghostActive || aerialBoostActive;
          if (sameLane && overlapZ && !immune) {
            gs.hitByMadBull(dir);
          }
        }
      }
    }
    const controls = getControls();

    const swipe = swipeRef.current;

    const goLeft = controls.left || swipe.left;
    const goRight = controls.right || swipe.right;
    const doJump = controls.jump || swipe.jump;
    const doSlide = controls.slide || swipe.slide;

    swipe.left = false;
    swipe.right = false;
    swipe.jump = false;
    swipe.slide = false;

    if (goLeft && !ms.leftHeld && ms.laneIndex > 0) {
      ms.laneIndex--;
      ms.leftHeld = true;
    } else if (!goLeft) {
      ms.leftHeld = false;
    }

    if (goRight && !ms.rightHeld && ms.laneIndex < 2) {
      ms.laneIndex++;
      ms.rightHeld = true;
    } else if (!goRight) {
      ms.rightHeld = false;
    }

    const targetX = LANE_POSITIONS[ms.laneIndex];
    // Reflex-slow debuff (snake snub) dampens lane-switch responsiveness so
    // dodging feels sluggish for a few seconds.
    const reflexMult = reflexSlowActive ? 0.4 : 1.0;
    ms.currentX +=
      (targetX - ms.currentX) * Math.min(1, LANE_SWITCH_SPEED * reflexMult * delta);

    if (doJump && !ms.isJumping && !ms.jumpHeld) {
      ms.velocityY = Math.sqrt(2 * GRAVITY * JUMP_HEIGHT);
      ms.isJumping = true;
      ms.jumpHeld = true;
      ms.isSliding = false;
    } else if (!doJump) {
      ms.jumpHeld = false;
    }

    if (doSlide && !ms.isJumping && !ms.isSliding) {
      ms.isSliding = true;
      ms.slideTimer = SLIDE_DURATION;
    }

    // ── compute effective ground Y from any platform we're standing on ──
    // We sample BEFORE integrating gravity so a falling player can land on a
    // platform whose top surface is below their current y.
    const aerialNow = collisionRef.current.aerial;
    let groundY = 0;
    if (!aerialBoostActive) {
      for (const ent of aerialNow) {
        if (ent.kind !== "platform") continue;
        const dx = Math.abs(ms.currentX - ent.worldX);
        const dz = Math.abs(0 - ent.worldZ);
        if (dx < 1.0 && dz < (ent.length + 0.6) / 2) {
          // Only "stand" on the platform if approaching from above (or at) its top.
          if (ms.y + 0.05 >= ent.y) {
            groundY = Math.max(groundY, ent.y);
          }
        }
      }
    }

    // ── aerial boost lock: smoothly rise to AERIAL_BOOST_Y, freeze gravity ──
    if (aerialBoostActive) {
      const target = AERIAL_BOOST_Y;
      ms.y += (target - ms.y) * Math.min(1, 6 * delta);
      ms.velocityY = 0;
      ms.isJumping = true; // suppress re-jump while airborne
    } else if (ms.isJumping || ms.y > groundY) {
      // Normal gravity integration with platform-aware ground clamp.
      ms.velocityY -= GRAVITY * delta;
      ms.y += ms.velocityY * delta;
      if (ms.y <= groundY) {
        ms.y = groundY;
        ms.velocityY = 0;
        ms.isJumping = false;
      }
    } else {
      // Standing on ground/platform — keep y pinned to groundY in case the
      // platform we were on just expired.
      ms.y = groundY;
    }

    if (ms.isSliding) {
      ms.slideTimer -= delta;
      if (ms.slideTimer <= 0) {
        ms.isSliding = false;
        ms.slideTimer = 0;
      }
    }

    const group = groupRef.current;
    const mesh = meshRef.current;
    if (group && mesh) {
      group.position.set(ms.currentX, ms.y, 0);
      const slideScale = ms.isSliding ? 0.5 : 1.0;
      const slideY = ms.isSliding ? -PLAYER_HEIGHT * 0.25 : 0;
      mesh.scale.set(1, slideScale, 1);
      mesh.position.y = PLAYER_HEIGHT / 2 + slideY;

      if (ghostActive) {
        mesh.material = ghostMaterial;
      } else if (speedBoostActive) {
        mesh.material = speedMaterial;
      } else if (magnetActive) {
        mesh.material = magnetMaterial;
      } else {
        mesh.material = goldMaterial;
      }
    }

    if (shieldRingRef.current) {
      shieldRingRef.current.visible = shieldActive;
      shieldRingRef.current.rotation.y = state.clock.elapsedTime * 1.5;
      shieldRingRef.current.rotation.x = state.clock.elapsedTime * 0.8;
    }

    const px = ms.currentX;
    const py = ms.y + PLAYER_HEIGHT / 2;
    const pz = 0;
    const pw = PLAYER_WIDTH * 0.8;
    const ph = ms.isSliding ? PLAYER_HEIGHT * 0.5 : PLAYER_HEIGHT;
    const pd = PLAYER_DEPTH * 0.8;

    const { obstacles, relics, mineEntrances, ores, aerial, traps, trackFeatures } =
      collisionRef.current;

    // ── lane infrastructure (travelator / escalator / train) ──
    // These are the new cross-mode features. Detection uses each feature's
    // length along Z so a long train carriage collides for its full extent.
    //
    //   travelator → refresh a brief speed-boost timer while standing on it
    //   escalator  → push the player up to AERIAL_BOOST_Y (rides like aerial)
    //   train      → fatal lane-blocker (shield/venom/ghost can save)
    let onTravelator = false;
    let onEscalator = false;
    if (!ghostActive) {
      let trackShieldUp = useGameStore.getState().shieldActive;
      const liveInvulnFeat = useGameStore.getState().invulnTimer;
      for (const f of trackFeatures) {
        const overlapX = Math.abs(px - f.worldX) < (pw + 1.4) / 2;
        const overlapZ = Math.abs(pz - f.worldZ) < (pd + f.length) / 2;
        if (!overlapX || !overlapZ) continue;

        if (f.kind === "travelator") {
          // Always benefits the player — no defensive checks needed.
          onTravelator = true;
        } else if (f.kind === "escalator") {
          onEscalator = true;
        } else if (f.kind === "train" && liveInvulnFeat <= 0 && !aerialBoostActive) {
          // Trains are tall — jumping doesn't clear them. Only ghost / shield /
          // venom / aerial-boost can save you.
          if (trackShieldUp) {
            consumeShield();
            trackShieldUp = false;
          } else if (useGameStore.getState().venomCharges > 0) {
            consumeVenomCharge();
            useGameStore.setState({ invulnTimer: 0.6 });
            addScore(40);
          } else {
            endGame();
            return;
          }
        }
      }
    }
    if (onTravelator) {
      // Refresh a short speed-boost window so the boost decays naturally
      // when the player walks off the belt. We never *extend* below the
      // existing timer — only top it up.
      const cur = useGameStore.getState().speedBoostTimer;
      if (cur < 0.4) {
        useGameStore.setState({ speedBoostActive: true, speedBoostTimer: 0.6 });
      }
    }
    if (onEscalator) {
      // Lift the player up the ramp so they ride above ground-level hazards
      // for the duration. Cap at AERIAL_BOOST_Y; gravity will pull them back
      // down once they leave the ramp surface.
      const targetY = 2.4;
      if (ms.y < targetY) {
        ms.y = Math.min(targetY, ms.y + 6 * delta);
        ms.velocityY = Math.max(ms.velocityY, 0);
      }
    }

    // ── aerial entity collisions (jump pads, UFOs, airplanes, lifts) ──
    // Pads trigger from the ground. UFOs/airplanes only count when the player
    // is high enough — that's the timing-jump-from-platform mechanic.
    for (const ent of aerial) {
      const dx = Math.abs(ms.currentX - ent.worldX);
      const dz = Math.abs(0 - ent.worldZ);
      if (ent.kind === "platform") continue;
      const xyHit = dx < 1.1 && dz < 1.1;
      if (!xyHit) continue;

      if (ent.kind === "jumpPad") {
        if (ms.y < 0.6) {
          consumeAerialEntity(ent.id);
          triggerAerialBoost();
          addScore(50);
        }
      } else if (ent.kind === "mythical") {
        // Mythical beasts ride at AERIAL_BOOST_Y * 0.7 — reachable by a
        // well-timed jump from the ground or any aerial-boosted state.
        // Reward is large (set in aerial.ts) and scales with run difficulty.
        const reachable = aerialBoostActive || ms.y > Math.max(ent.y - 1.4, 0.7);
        if (reachable) {
          consumeAerialEntity(ent.id);
          if (ent.coinReward > 0) {
            const mult = useGameStore.getState().runRewardMult;
            addCoins(Math.max(1, Math.round(ent.coinReward * mult)));
          }
          addScore(500);
        }
      } else if (ent.kind === "ufo" || ent.kind === "airplane") {
        // Reachability:
        //  - UFOs require the player to be aerial-boosted, on a platform, or
        //    timing-jumping from a high surface (legacy behavior).
        //  - Airplanes now have a hanging rope ladder, so a clean ground jump
        //    that clears AIRPLANE_LADDER_BOTTOM_Y counts as catching the ladder.
        // Catch zone is the bottom rung itself, not a wide vacuum below it,
        // so the player has to commit a real jump up into the ladder rather
        // than brushing it from a tiny hop.
        const ladderReach =
          ent.kind === "airplane" && ms.y > AIRPLANE_LADDER_BOTTOM_Y - 0.1;
        const reachable =
          aerialBoostActive || ladderReach || ms.y > Math.max(ent.y - 1.4, 0.8);
        if (reachable) {
          consumeAerialEntity(ent.id);
          if (ent.coinReward > 0) {
            // T03: scale aerial coin payouts by the active difficulty.
            const mult = useGameStore.getState().runRewardMult;
            addCoins(Math.max(1, Math.round(ent.coinReward * mult)));
          }
          if (ent.grantsBoost) triggerAerialBoost();
          addScore(150);
        }
      } else if (ent.kind === "lift") {
        // Touching the lift's rising disc carries you to the sky.
        const liftY = ent.y;
        if (Math.abs(ms.y - liftY) < 1.2) {
          consumeAerialEntity(ent.id);
          triggerAerialBoost(40);
          addScore(75);
        }
      }
    }

    // ── friendly creature interactions (frog/eagle/snake) ──
    // Greet window is a region in front of the player where the HUD prompt
    // shows. Greeting awards a kind-specific positive effect. Letting a
    // SNAKE pass without greeting (only) triggers a reflex-slow snub.
    // Skipped while the player is locked in aerial boost since they're
    // out of reach of ground creatures and already mid-reward.
    const greetRaw = controls.greet;
    let greetAvailable = greetRaw && !ms.greetHeld; // rising edge, single-use
    ms.greetHeld = greetRaw;
    let nextNearbyId: string | null = null;
    let nextNearbyKind: CreatureKind | null = null;
    let bestGreetTarget: { ent: typeof aerial[number]; dz: number } | null = null;
    if (!aerialBoostActive) {
      // Two passes: first identify the single closest in-window creature
      // (so one G press never greets multiple creatures simultaneously),
      // and run snub detection on snakes that have already passed.
      for (const ent of aerial) {
        if (!isCreatureKind(ent.kind)) continue;
        const dx = Math.abs(ms.currentX - ent.worldX);
        const dz = ent.worldZ; // signed: + ahead, − behind player
        const inGreetWindow = dx < 1.4 && dz > -0.4 && dz < 2.6;
        if (inGreetWindow) {
          if (nextNearbyId === null) {
            nextNearbyId = ent.id;
            nextNearbyKind = ent.kind;
          }
          if (bestGreetTarget === null || dz < bestGreetTarget.dz) {
            bestGreetTarget = { ent, dz };
          }
        }
        if (
          ent.kind === "snake" &&
          dz < -1.0 &&
          dx < 1.6 &&
          !snubbedRef.current.has(ent.id)
        ) {
          // Snake passed without being greeted: it spits venom in revenge.
          snubbedRef.current.add(ent.id);
          snubCreature(ent.id, "snake");
          consumeAerialEntity(ent.id);
        }
      }
      if (greetAvailable && bestGreetTarget) {
        const ent = bestGreetTarget.ent;
        greetCreature(ent.id, ent.kind as CreatureKind);
        consumeAerialEntity(ent.id);
        if (ent.kind === "frog") {
          // Apply the high-jump impulse here where we own physics state.
          ms.velocityY = Math.sqrt(2 * GRAVITY * JUMP_HEIGHT * 1.8);
          ms.isJumping = true;
          ms.jumpHeld = true;
        }
        // Eagle / snake effects are entirely handled in greetCreature.
        if (nextNearbyId === ent.id) {
          nextNearbyId = null;
          nextNearbyKind = null;
        }
        greetAvailable = false;
      }
    }
    if (
      nextNearbyId !== lastNearbyRef.current.id ||
      nextNearbyKind !== lastNearbyRef.current.kind
    ) {
      lastNearbyRef.current = { id: nextNearbyId, kind: nextNearbyKind };
      setNearbyCreature(nextNearbyId, nextNearbyKind);
    }

    // Mine entrance trigger — only when on the main path. Use a swept
    // z-window scaled by per-frame travel so even top-speed sprints with
    // dropped frames cannot tunnel past a gate.
    if (!mineRunActive) {
      const sweepBack = useGameStore.getState().speed * delta + 0.6;
      for (const ent of mineEntrances) {
        const dz = pz - ent.worldZ;
        if (dz < -sweepBack || dz > 1.4) continue;
        if (Math.abs(px - ent.worldX) > 1.0) continue;
        enterMine(ent.type);
        break;
      }
    }

    // Ore collection during mine run
    for (const ore of ores) {
      const dx = Math.abs(px - ore.worldX);
      const dz = Math.abs(pz - ore.worldZ);
      const laneDiff = Math.abs(ore.lane - ms.laneIndex);
      const magnetRange = magnetActive && dz < 3.5 && laneDiff <= 1;
      const directHit = Math.sqrt(dx * dx + dz * dz) < 1.0;
      if (directHit || magnetRange) {
        collectOre(ore.id, ore.type);
      }
    }

    // ── T03: sniper tick (hard mode only). Mirrors obstacle-hit chain
    // (shield → venom+invuln → death) so it integrates cleanly with the
    // existing defensive abilities. Skipped if the player is currently
    // ghosted/invuln/aerial — those already grant safety from obstacles.
    if (!ghostActive && invulnTimer <= 0 && !aerialBoostActive) {
      const sniperHit = tickSniper(delta, ms.laneIndex);
      if (sniperHit) {
        if (shieldActive) {
          consumeShield();
        } else if (useGameStore.getState().venomCharges > 0) {
          consumeVenomCharge2();
          useGameStore.setState({ invulnTimer: 0.6 });
        } else {
          endGame();
          return;
        }
      }
    } else if (DIFFICULTY_DEFS_for_player_dummy_call) {
      // Keep the sniper state machine ticking even while the player is
      // safe so the warning beam still resolves on schedule. The hit return
      // value is ignored here — guards above already cover invulnerability.
      tickSniper(delta, ms.laneIndex);
    }

    // ── T02: camera control. TPV uses the canvas's fixed default; FPV is
    // driven per-frame here from the player's current world-X. We hide the
    // group entirely in FPV so the runner mesh doesn't fill the frame.
    if (cameraMode === "fpv") {
      // The world scrolls toward +z (obstacles approach from -z), so the
      // player is facing -z. Camera goes just behind the player's head at
      // slight +z and looks down the lane toward -z.
      state.camera.position.set(ms.currentX, ms.y + 1.55, 0.4);
      state.camera.lookAt(ms.currentX, ms.y + 1.4, -8);
      if (groupRef.current) groupRef.current.visible = false;
    } else {
      state.camera.position.set(0, 6, 9);
      state.camera.lookAt(0, 1, 0);
      if (groupRef.current) groupRef.current.visible = true;
    }

    // Re-read fresh defensive state after sniper resolution — the per-frame
    // selectors above are captured before the sniper hit chain may have
    // consumed shield/applied invuln, so use the live store to avoid stale
    // double-protection or false deaths in the obstacle loop below.
    const freshDefense = useGameStore.getState();
    const liveShieldActive = freshDefense.shieldActive;
    const liveInvulnTimer = freshDefense.invulnTimer;

    if (!ghostActive && liveInvulnTimer <= 0 && !aerialBoostActive) {
      // Track shield consumption locally so we don't try to spend a shield
      // twice in the same frame against multiple overlapping obstacles.
      let shieldStillUp = liveShieldActive;
      for (const obs of obstacles) {
        const overlapX = Math.abs(px - obs.worldX) < (pw + obs.w) / 2;
        const overlapZ = Math.abs(pz - obs.worldZ) < (pd + obs.d) / 2;
        if (!overlapX || !overlapZ) continue;

        let hits = false;
        if (obs.type === "arch") {
          const playerTop = py + ph / 2;
          hits = playerTop > 1.05 && !ms.isSliding;
        } else if (obs.type === "pillar") {
          // Pillar is 2.0 tall and CANNOT be cleared by an ordinary jump.
          // The outer guard already skips during aerialBoostActive; the only
          // other safe traversal is running over the top of an elevated
          // platform (groundY > 0). Without that, pillar always hits.
          hits = groundY <= 0;
        } else if (obs.type === "fire") {
          hits = ms.y < 0.5;
        }

        if (!hits) continue;

        if (shieldStillUp) {
          consumeShield();
          shieldStillUp = false;
          break;
        } else if (useGameStore.getState().venomCharges > 0) {
          // Snake's gift: auto-melt the obstacle in front of the player.
          // We piggy-back on the existing invulnTimer so the SAME obstacle
          // mesh (which lingers in collisionRef for several frames as it
          // scrolls past) cannot drain multiple charges in a row — same
          // pattern as `consumeShield`.
          consumeVenomCharge();
          useGameStore.setState({ invulnTimer: 0.6 });
          addScore(40);
          break;
        } else {
          endGame();
          return;
        }
      }
    }

    // ── trap & pit collisions (per-difficulty hazard overlay) ──
    // Pits are fatal unless the player is fully airborne (jump apex / aerial
    // boost / ghost). Traps are spike plates: fatal on the ground unless
    // sliding through them, jumping over them, or protected by ghost/shield/
    // venom. Skipped entirely while ghosted (a global immunity) or already
    // mid-aerial-boost (player is way above the lane plane).
    if (!ghostActive && !aerialBoostActive) {
      let trapShieldUp = useGameStore.getState().shieldActive;
      const liveInvuln2 = useGameStore.getState().invulnTimer;
      if (liveInvuln2 <= 0) {
        for (const t of traps) {
          // Trap collider footprint roughly matches its mesh: 1.6 x 1.4.
          const overlapX = Math.abs(px - t.worldX) < (pw + 1.4) / 2;
          const overlapZ = Math.abs(pz - t.worldZ) < (pd + 1.2) / 2;
          if (!overlapX || !overlapZ) continue;

          let hits = false;
          if (t.kind === "pit") {
            // Survive a pit by being meaningfully airborne.
            hits = ms.y < 0.55;
          } else if (t.kind === "dynamite") {
            // Dynamite blast radius is on the ground — clearable by
            // jumping high (>0.7m, slightly stricter than a slide) or by
            // being mid aerial-boost (already filtered above).
            hits = ms.y < 0.7;
          } else {
            // Spike trap: low to the ground. Jump or slide through it.
            hits = ms.y < 0.5 && !ms.isSliding;
          }
          if (!hits) continue;

          if (trapShieldUp) {
            consumeShield();
            trapShieldUp = false;
            break;
          } else if (useGameStore.getState().venomCharges > 0) {
            consumeVenomCharge();
            useGameStore.setState({ invulnTimer: 0.6 });
            addScore(40);
            break;
          } else if (t.kind === "dynamite") {
            // Explosion: setback, not death. Routed through the store so
            // the HUD flash + haptic are kicked off in one place.
            useGameStore.getState().triggerDynamite();
            break;
          } else {
            endGame();
            return;
          }
        }
      }
    }

    // ── monster creature collisions ──────────────────────────────────
    // Creatures are low ground-level blobs (~0.9 tall). The player can
    // clear them with a timely jump (py >= 1.0). Ghost and aerial-boost
    // grant full immunity. Shield absorbs one hit; venom charges absorb
    // one hit; otherwise the run ends.
    if (!ghostActive && !aerialBoostActive) {
      const liveInvulnCr = useGameStore.getState().invulnTimer;
      if (liveInvulnCr <= 0) {
        let crShieldUp = useGameStore.getState().shieldActive;
        for (const cr of collisionRef.current.creatures) {
          const overlapX = Math.abs(px - cr.worldX) < (pw + 0.9) / 2;
          const overlapZ = Math.abs(pz - cr.worldZ) < (pd + 0.9) / 2;
          if (!overlapX || !overlapZ) continue;
          // Jumpable: creature top is ~1.2 — clearing it requires being airborne.
          if (py >= 1.0) continue;
          // Hit!
          if (crShieldUp) {
            consumeShield();
            crShieldUp = false;
            break;
          } else if (useGameStore.getState().venomCharges > 0) {
            consumeVenomCharge();
            useGameStore.setState({ invulnTimer: 0.8 });
            addScore(60);
            break;
          } else {
            endGame();
            return;
          }
        }
      }
    }

    // ── weapon attack resolution ─────────────────────────────────────────
    // The HUD button sets `weaponAttackPending`; we resolve it here so the
    // collision ref is available. Fires a cone ~8m ahead in the same/adjacent lane.
    if (useGameStore.getState().weaponAttackPending) {
      const REACH = 8.0;
      const WIDTH = 2.2;
      const targets = collisionRef.current.creatures
        .filter((cr) => {
          const dz = cr.worldZ - pz;
          return dz < 1.5 && dz > -REACH && Math.abs(px - cr.worldX) < WIDTH;
        })
        .map((cr) => cr.id);
      useGameStore.getState().fireWeaponAtCreatures(targets);
    }

    for (const relic of relics) {
      const dz = Math.abs(pz - relic.worldZ);
      const dx = Math.abs(px - relic.worldX);

      const laneDiff = Math.abs(relic.lane - ms.laneIndex);
      const magnetRange = magnetActive && dz < 3.5 && laneDiff <= 1;
      const directHit = Math.sqrt(dx * dx + dz * dz) < 0.9;

      if (directHit || magnetRange) {
        markRelicCollected(relic.id);
        if (relic.type === "ghost") {
          activateGhost();
        } else if (relic.type === "speed") {
          activateSpeedBoost();
          addScore(100);
        } else if (relic.type === "magnet") {
          activateMagnet();
          addScore(100);
        } else if (relic.type === "shield") {
          activateShield();
          addScore(100);
        } else if (relic.type === "cursed") {
          // Cursed relic: spawns a ghost that shrouds the player for 2–5s
          // unless absorbed by a ghost-shield charge. Store decides which.
          triggerCursedRelic();
        } else if (relic.type === "ghostShield") {
          grantGhostShieldCharge();
          addScore(75);
        } else {
          addScore(50);
        }
      }
    }
  });

  return (
    <group ref={groupRef} position={[LANE_POSITIONS[1], 0, 0]}>
      <mesh ref={meshRef} castShadow position={[0, PLAYER_HEIGHT / 2, 0]}>
        <boxGeometry args={[PLAYER_WIDTH, PLAYER_HEIGHT, PLAYER_DEPTH]} />
        <meshStandardMaterial
          color={new THREE.Color(character.bodyColor)}
          roughness={character.bodyRoughness}
          metalness={character.bodyMetalness}
          emissive={new THREE.Color(character.bodyEmissive)}
          emissiveIntensity={0.4}
        />
      </mesh>
      <CharacterAccent character={character} />
      <mesh
        ref={shieldRingRef}
        position={[0, PLAYER_HEIGHT / 2, 0]}
        visible={false}
      >
        <torusGeometry args={[1.0, 0.08, 12, 32]} />
        <meshStandardMaterial
          color={new THREE.Color(COLORS.shieldBlue)}
          emissive={new THREE.Color("#3366ff")}
          emissiveIntensity={1.5}
          roughness={0.2}
          metalness={0.4}
          transparent
          opacity={0.55}
        />
      </mesh>
    </group>
  );
}

function CharacterAccent({ character }: { character: Character }) {
  const headY = PLAYER_HEIGHT + 0.18;
  const headSize = 0.35;
  return (
    <group>
      {/* Head */}
      <mesh castShadow position={[0, headY, 0]}>
        <boxGeometry args={[PLAYER_WIDTH * 0.7, headSize, PLAYER_DEPTH * 0.7]} />
        <meshStandardMaterial
          color={new THREE.Color(character.headColor)}
          roughness={character.headRoughness}
          metalness={character.headMetalness}
        />
      </mesh>

      {/* Per-character accent */}
      {character.accent === "fedora" && (
        <>
          <mesh castShadow position={[0, headY + headSize / 2 + 0.04, 0]}>
            <cylinderGeometry args={[0.55, 0.55, 0.05, 16]} />
            <meshStandardMaterial color={new THREE.Color(character.accentColor)} roughness={0.85} />
          </mesh>
          <mesh castShadow position={[0, headY + headSize / 2 + 0.16, 0]}>
            <cylinderGeometry args={[0.32, 0.34, 0.22, 16]} />
            <meshStandardMaterial color={new THREE.Color(character.accentColor)} roughness={0.85} />
          </mesh>
        </>
      )}

      {character.accent === "antenna" && (
        <>
          <mesh position={[0, headY + headSize / 2 + 0.18, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.36, 8]} />
            <meshStandardMaterial color="#888" metalness={0.9} roughness={0.3} />
          </mesh>
          <mesh position={[0, headY + headSize / 2 + 0.42, 0]}>
            <sphereGeometry args={[0.07, 12, 12]} />
            <meshStandardMaterial
              color={new THREE.Color(character.accentColor)}
              emissive={new THREE.Color(character.accentEmissive)}
              emissiveIntensity={2}
              metalness={0.4}
              roughness={0.2}
            />
          </mesh>
          {/* Eye glow */}
          <mesh position={[0, headY, PLAYER_DEPTH * 0.36]}>
            <boxGeometry args={[0.32, 0.07, 0.02]} />
            <meshStandardMaterial
              color="#00ffff"
              emissive="#00aaff"
              emissiveIntensity={2.5}
            />
          </mesh>
        </>
      )}

      {character.accent === "plume" && (
        <>
          {/* Helmet dome */}
          <mesh castShadow position={[0, headY + headSize / 2, 0]}>
            <sphereGeometry args={[0.32, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial
              color={new THREE.Color(character.headColor)}
              metalness={0.95}
              roughness={0.25}
            />
          </mesh>
          {/* Plume base */}
          <mesh position={[0, headY + headSize / 2 + 0.32, 0]}>
            <boxGeometry args={[0.08, 0.08, 0.5]} />
            <meshStandardMaterial
              color={new THREE.Color(character.accentColor)}
              roughness={0.7}
              emissive={new THREE.Color(character.accentEmissive)}
              emissiveIntensity={0.6}
            />
          </mesh>
        </>
      )}

      {character.accent === "headband" && (
        <>
          <mesh position={[0, headY + 0.07, 0]}>
            <boxGeometry args={[PLAYER_WIDTH * 0.74, 0.09, PLAYER_DEPTH * 0.74]} />
            <meshStandardMaterial
              color={new THREE.Color(character.accentColor)}
              emissive={new THREE.Color(character.accentEmissive)}
              emissiveIntensity={1.2}
              roughness={0.5}
            />
          </mesh>
          {/* Eye slit */}
          <mesh position={[0, headY - 0.04, PLAYER_DEPTH * 0.36]}>
            <boxGeometry args={[0.36, 0.05, 0.02]} />
            <meshStandardMaterial color="#ff3344" emissive="#cc1122" emissiveIntensity={2.2} />
          </mesh>
          {/* Sash trail */}
          <mesh position={[PLAYER_WIDTH * 0.32, headY + 0.05, -0.02]} rotation={[0, 0, -0.3]}>
            <boxGeometry args={[0.05, 0.4, 0.04]} />
            <meshStandardMaterial
              color={new THREE.Color(character.accentColor)}
              emissive={new THREE.Color(character.accentEmissive)}
              emissiveIntensity={0.8}
            />
          </mesh>
        </>
      )}

      {character.accent === "visor" && (
        <>
          {/* Helmet bubble */}
          <mesh castShadow position={[0, headY + 0.05, 0]}>
            <sphereGeometry args={[0.34, 18, 14]} />
            <meshStandardMaterial
              color="#ffffff"
              roughness={0.15}
              metalness={0.1}
              transparent
              opacity={0.35}
            />
          </mesh>
          {/* Visor glass */}
          <mesh position={[0, headY + 0.05, PLAYER_DEPTH * 0.18]}>
            <sphereGeometry args={[0.28, 18, 12, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.3]} />
            <meshStandardMaterial
              color={new THREE.Color(character.accentColor)}
              emissive={new THREE.Color(character.accentEmissive)}
              emissiveIntensity={1.4}
              metalness={0.6}
              roughness={0.15}
              transparent
              opacity={0.85}
            />
          </mesh>
          {/* Backpack */}
          <mesh castShadow position={[0, PLAYER_HEIGHT * 0.55, -PLAYER_DEPTH * 0.45]}>
            <boxGeometry args={[PLAYER_WIDTH * 0.7, PLAYER_HEIGHT * 0.5, 0.25]} />
            <meshStandardMaterial color="#cccccc" roughness={0.5} metalness={0.3} />
          </mesh>
        </>
      )}

      {character.accent === "hood" && (
        <>
          {/* Cloak hood — cone over head */}
          <mesh castShadow position={[0, headY + 0.18, -0.04]} rotation={[0.15, 0, 0]}>
            <coneGeometry args={[0.36, 0.5, 16]} />
            <meshStandardMaterial
              color={new THREE.Color(character.accentColor)}
              roughness={0.78}
              metalness={0.05}
            />
          </mesh>
          {/* Glowing eye slit */}
          <mesh position={[0, headY + 0.04, PLAYER_DEPTH * 0.22]}>
            <boxGeometry args={[0.22, 0.04, 0.01]} />
            <meshStandardMaterial
              color={new THREE.Color(character.accentColor)}
              emissive={new THREE.Color(character.accentEmissive)}
              emissiveIntensity={2.2}
              toneMapped={false}
            />
          </mesh>
        </>
      )}

      {character.accent === "tricorn" && (
        <>
          {/* Tricorn hat — wide brim */}
          <mesh castShadow position={[0, headY + 0.26, 0]}>
            <cylinderGeometry args={[0.42, 0.42, 0.04, 16]} />
            <meshStandardMaterial color={new THREE.Color(character.accentColor)} roughness={0.85} />
          </mesh>
          {/* Crown */}
          <mesh castShadow position={[0, headY + 0.34, 0]}>
            <cylinderGeometry args={[0.18, 0.22, 0.16, 16]} />
            <meshStandardMaterial color={new THREE.Color(character.accentColor)} roughness={0.85} />
          </mesh>
          {/* Front peak */}
          <mesh castShadow position={[0, headY + 0.34, PLAYER_DEPTH * 0.32]} rotation={[0, 0, 0]}>
            <coneGeometry args={[0.1, 0.18, 4]} />
            <meshStandardMaterial color={new THREE.Color(character.accentColor)} roughness={0.85} />
          </mesh>
        </>
      )}

      {character.accent === "halo" && (
        <>
          {/* Floating halo ring above head */}
          <mesh position={[0, headY + 0.36, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.28, 0.035, 12, 28]} />
            <meshStandardMaterial
              color={new THREE.Color(character.accentColor)}
              emissive={new THREE.Color(character.accentEmissive)}
              emissiveIntensity={2.5}
              metalness={0.6}
              roughness={0.2}
              toneMapped={false}
            />
          </mesh>
          {/* Soft inner glow disc */}
          <mesh position={[0, headY + 0.36, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.05, 0.26, 24]} />
            <meshBasicMaterial
              color={new THREE.Color(character.accentColor)}
              transparent
              opacity={0.18}
              toneMapped={false}
            />
          </mesh>
        </>
      )}
    </group>
  );
}

