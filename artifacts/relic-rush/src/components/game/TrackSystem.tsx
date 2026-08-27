import { useState, useRef, useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGameStore } from "@/stores/gameStore";
import {
  LANE_POSITIONS,
  SEGMENT_LENGTH,
  SEGMENT_WIDTH,
  SEGMENT_COUNT,
  RECYCLE_Z,
  COLORS,
  ObstacleType,
} from "@/game/constants";
import {
  getSegmentData,
  getInitialSegmentPositions,
  SegmentData,
  ObstacleData,
  RelicData,
} from "@/game/segmentData";
import { Biome } from "@/game/biomes";
import {
  Material,
  MINE_TYPES,
  MineType,
  getMineEntranceForSegment,
  getOresForSegment,
  OreSpawn,
  MineEntranceSpawn,
} from "@/game/mines";
import {
  AerialEntity,
  AerialKind,
  getAerialForSegment,
  getMythicalForSegment,
} from "@/game/aerial";
import { BASE_MYTHICAL_SPAWN_RATE } from "@/game/packs";
import { TrapEntity, getTrapsForSegment } from "@/game/traps";
import {
  MonsterCreatureEntity,
  getCreaturesForSegment,
  CREATURE_COLOR,
} from "@/game/monsterCreatures";
import {
  TrackFeatureEntity,
  TrackFeatureKind,
  getTrackFeaturesForSegment,
} from "@/game/trackFeatures";
import { PLATFORM_HEIGHT, AIRPLANE_Y, AIRPLANE_LADDER_BOTTOM_Y } from "@/game/constants";

export interface ObstacleCollider {
  worldX: number;
  worldZ: number;
  type: ObstacleType;
  w: number;
  h: number;
  d: number;
}

export interface RelicCollider {
  id: string;
  lane: number;
  worldX: number;
  worldZ: number;
  type: "gold" | "ghost" | "speed" | "magnet" | "shield" | "cursed" | "ghostShield";
}

export interface MineEntranceCollider {
  id: string;
  lane: number;
  worldX: number;
  worldZ: number;
  type: Material;
}

export interface OreCollider {
  id: string;
  lane: number;
  worldX: number;
  worldZ: number;
  type: Material;
}

export interface AerialCollider {
  id: string;
  kind: AerialKind;
  /** Current world X (drift-adjusted for UFOs/airplanes). */
  worldX: number;
  worldZ: number;
  y: number;
  /** Walkable top-surface depth for platforms (else 0). */
  length: number;
  /** True if catching this entity grants/extends the aerial boost. */
  grantsBoost: boolean;
  /** Coin reward on catch. */
  coinReward: number;
  /** True if catching this entity instantly lifts the player to AERIAL_BOOST_Y. */
  liftsPlayer: boolean;
}

export interface TrapCollider {
  id: string;
  kind: "pit" | "trap" | "dynamite";
  worldX: number;
  worldZ: number;
  lane: number;
}

export interface TrackFeatureCollider {
  id: string;
  kind: TrackFeatureKind;
  worldX: number;
  /** Center of the feature along Z. */
  worldZ: number;
  lane: number;
  length: number;
}

export interface CreatureCollider {
  id: string;
  lane: number;
  worldX: number;
  worldZ: number;
}

export interface CollisionData {
  obstacles: ObstacleCollider[];
  relics: RelicCollider[];
  mineEntrances: MineEntranceCollider[];
  ores: OreCollider[];
  aerial: AerialCollider[];
  traps: TrapCollider[];
  trackFeatures: TrackFeatureCollider[];
  creatures: CreatureCollider[];
}

interface SlotState {
  segIndex: number;
  version: number;
}

function getObstacleDims(type: ObstacleType): { w: number; h: number; d: number } {
  if (type === "pillar") return { w: 0.9, h: 2.0, d: 0.9 };
  if (type === "arch") return { w: 1.5, h: 0.4, d: 0.7 };
  return { w: 1.0, h: 0.4, d: 0.8 };
}

function makeInitialSlots(): SlotState[] {
  return Array.from({ length: SEGMENT_COUNT }, (_, i) => ({ segIndex: i, version: 0 }));
}

// ─────────────────── obstacle meshes ───────────────────

function PillarMesh({ laneX }: { laneX: number }) {
  const terracottaColor = useMemo(() => new THREE.Color(COLORS.terracotta), []);
  const capColor = useMemo(() => new THREE.Color(COLORS.darksand), []);
  return (
    <group position={[laneX, 0, 0]}>
      <mesh castShadow position={[0, 1.0, 0]}>
        <boxGeometry args={[0.9, 2.0, 0.9]} />
        <meshLambertMaterial color={terracottaColor} />
      </mesh>
      <mesh castShadow position={[0, 2.15, 0]}>
        <boxGeometry args={[1.1, 0.3, 1.1]} />
        <meshLambertMaterial color={capColor} />
      </mesh>
    </group>
  );
}

function ArchMesh({ laneX }: { laneX: number }) {
  const archColor = useMemo(() => new THREE.Color(COLORS.archBrown), []);
  return (
    <group position={[laneX, 0, 0]}>
      <mesh castShadow position={[-0.55, 0.6, 0]}>
        <boxGeometry args={[0.4, 1.2, 0.7]} />
        <meshLambertMaterial color={archColor} />
      </mesh>
      <mesh castShadow position={[0.55, 0.6, 0]}>
        <boxGeometry args={[0.4, 1.2, 0.7]} />
        <meshLambertMaterial color={archColor} />
      </mesh>
      <mesh castShadow position={[0, 1.3, 0]}>
        <boxGeometry args={[1.5, 0.4, 0.7]} />
        <meshLambertMaterial color={archColor} />
      </mesh>
    </group>
  );
}

function FireMesh({ laneX }: { laneX: number }) {
  const fireColor = useMemo(() => new THREE.Color(COLORS.fire), []);
  const emissiveFire = useMemo(() => new THREE.Color("#ff3300"), []);
  const amberColor = useMemo(() => new THREE.Color("#ffaa00"), []);
  const yellowColor = useMemo(() => new THREE.Color("#ffcc00"), []);
  const orangeColor = useMemo(() => new THREE.Color("#ff8800"), []);
  return (
    <group position={[laneX, 0, 0]}>
      <mesh castShadow position={[0, 0.2, 0]}>
        <boxGeometry args={[1.0, 0.4, 0.8]} />
        <meshLambertMaterial color={fireColor} emissive={emissiveFire} emissiveIntensity={0.6} />
      </mesh>
      <mesh castShadow position={[-0.25, 0.55, 0]}>
        <coneGeometry args={[0.12, 0.5, 4]} />
        <meshLambertMaterial color={amberColor} emissive={emissiveFire} emissiveIntensity={0.9} />
      </mesh>
      <mesh castShadow position={[0, 0.6, 0]}>
        <coneGeometry args={[0.12, 0.55, 4]} />
        <meshLambertMaterial color={yellowColor} emissive={emissiveFire} emissiveIntensity={0.9} />
      </mesh>
      <mesh castShadow position={[0.25, 0.5, 0]}>
        <coneGeometry args={[0.1, 0.45, 4]} />
        <meshLambertMaterial color={orangeColor} emissive={emissiveFire} emissiveIntensity={0.9} />
      </mesh>
    </group>
  );
}

// ─────────────────── aerial / hard-to-reach extras ───────────────────

function JumpPadMesh({ laneX }: { laneX: number }) {
  const ringRef = useRef<THREE.Mesh>(null);
  const padColor = useMemo(() => new THREE.Color("#22f0c8"), []);
  const padEmissive = useMemo(() => new THREE.Color("#00b890"), []);
  const guardColor = useMemo(() => new THREE.Color("#3a2a1a"), []);
  useFrame((s) => {
    if (ringRef.current) {
      const t = s.clock.elapsedTime;
      const k = 1 + Math.sin(t * 6) * 0.15;
      ringRef.current.scale.set(k, 1, k);
    }
  });
  return (
    <group position={[laneX, 0, 0]}>
      {/* Side guards make the pad hard to reach without a precise lane snap. */}
      <mesh castShadow position={[-1.0, 0.6, 0]}>
        <boxGeometry args={[0.35, 1.2, 1.2]} />
        <meshLambertMaterial color={guardColor} />
      </mesh>
      <mesh castShadow position={[1.0, 0.6, 0]}>
        <boxGeometry args={[0.35, 1.2, 1.2]} />
        <meshLambertMaterial color={guardColor} />
      </mesh>
      {/* Glowing pad surface */}
      <mesh receiveShadow position={[0, 0.06, 0]}>
        <cylinderGeometry args={[0.85, 0.85, 0.12, 24]} />
        <meshStandardMaterial color={padColor} emissive={padEmissive} emissiveIntensity={1.2} metalness={0.4} roughness={0.3} />
      </mesh>
      {/* Pulsing energy ring */}
      <mesh ref={ringRef} position={[0, 0.14, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.55, 0.78, 28]} />
        <meshBasicMaterial color={padColor} transparent opacity={0.55} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      {/* Floating "LAUNCH" beam */}
      <mesh position={[0, 1.4, 0]}>
        <cylinderGeometry args={[0.18, 0.4, 2.4, 12, 1, true]} />
        <meshBasicMaterial color={padColor} transparent opacity={0.22} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  );
}

function PlatformMesh({ laneX, length }: { laneX: number; length: number }) {
  const stoneColor = useMemo(() => new THREE.Color("#7a5a3a"), []);
  const trimColor = useMemo(() => new THREE.Color("#d4a96a"), []);
  return (
    <group position={[laneX, 0, 0]}>
      {/* Support pillar */}
      <mesh castShadow position={[0, PLATFORM_HEIGHT / 2, 0]}>
        <boxGeometry args={[1.4, PLATFORM_HEIGHT, 1.4]} />
        <meshLambertMaterial color={stoneColor} />
      </mesh>
      {/* Walkable top */}
      <mesh receiveShadow castShadow position={[0, PLATFORM_HEIGHT + 0.1, 0]}>
        <boxGeometry args={[1.6, 0.2, length]} />
        <meshStandardMaterial color={trimColor} roughness={0.7} />
      </mesh>
      {/* Climbing notches */}
      {[0.5, 1.0].map((h, i) => (
        <mesh key={i} position={[0.75, h, 0]}>
          <boxGeometry args={[0.06, 0.06, 0.5]} />
          <meshLambertMaterial color={trimColor} />
        </mesh>
      ))}
    </group>
  );
}

function UfoMesh({ x, y }: { x: number; y: number }) {
  const ref = useRef<THREE.Group>(null);
  const hullColor = useMemo(() => new THREE.Color("#a0b0c0"), []);
  const domeColor = useMemo(() => new THREE.Color("#00ffee"), []);
  const beamColor = useMemo(() => new THREE.Color("#88ffee"), []);
  useFrame((s) => {
    if (ref.current) {
      ref.current.rotation.y = s.clock.elapsedTime * 1.2;
      ref.current.position.y = y + Math.sin(s.clock.elapsedTime * 2) * 0.08;
    }
  });
  return (
    <group ref={ref} position={[x, y, 0]}>
      {/* Saucer body */}
      <mesh castShadow>
        <cylinderGeometry args={[0.85, 0.55, 0.22, 20]} />
        <meshStandardMaterial color={hullColor} metalness={0.85} roughness={0.25} />
      </mesh>
      {/* Glass dome */}
      <mesh position={[0, 0.18, 0]}>
        <sphereGeometry args={[0.42, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={domeColor} emissive={domeColor} emissiveIntensity={0.9} transparent opacity={0.7} metalness={0.4} />
      </mesh>
      {/* Tractor beam */}
      <mesh position={[0, -0.9, 0]}>
        <cylinderGeometry args={[0.15, 0.55, 1.6, 12, 1, true]} />
        <meshBasicMaterial color={beamColor} transparent opacity={0.25} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      {/* Underside lights */}
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.55, -0.06, Math.sin(a) * 0.55]}>
            <sphereGeometry args={[0.07, 8, 8]} />
            <meshBasicMaterial color={beamColor} toneMapped={false} />
          </mesh>
        );
      })}
    </group>
  );
}

function AirplaneMesh({ x, y }: { x: number; y: number }) {
  const ref = useRef<THREE.Group>(null);
  const ladderRef = useRef<THREE.Group>(null);
  const fuselage = useMemo(() => new THREE.Color("#e8eaf0"), []);
  const stripe = useMemo(() => new THREE.Color("#ff5544"), []);
  const propGray = useMemo(() => new THREE.Color("#444"), []);
  const ropeColor = useMemo(() => new THREE.Color("#8a5a2c"), []);
  const rungColor = useMemo(() => new THREE.Color("#d4a96a"), []);
  // Ladder hangs from the plane belly down to AIRPLANE_LADDER_BOTTOM_Y in
  // world space, expressed locally as a negative offset relative to the
  // plane's anchor at y=AIRPLANE_Y.
  const ladderTopLocal = -0.18;
  const ladderLength = AIRPLANE_Y - AIRPLANE_LADDER_BOTTOM_Y; // ≈ 1.8
  const RUNG_COUNT = 5;
  useFrame((s) => {
    if (ref.current) {
      ref.current.rotation.z = Math.sin(s.clock.elapsedTime * 1.4) * 0.15;
    }
    if (ladderRef.current) {
      // Ladder swings independently of the plane's banking — slower amplitude
      // so it reads as physical rope-sway, not engine vibration.
      ladderRef.current.rotation.z = Math.sin(s.clock.elapsedTime * 0.9 + 0.7) * 0.12;
    }
  });
  return (
    <group position={[x, y, 0]}>
      {/* Hanging ladder — child of the plane group so it follows X drift but
          NOT the banking rotation (kept outside the inner ref). Anchored at
          the plane belly and swings gently. */}
      <group ref={ladderRef} position={[0, ladderTopLocal, 0]}>
        {/* Two ropes (left + right rail) */}
        {[-0.16, 0.16].map((rx) => (
          <mesh key={rx} position={[rx, -ladderLength / 2, 0]}>
            <cylinderGeometry args={[0.018, 0.018, ladderLength, 6]} />
            <meshStandardMaterial color={ropeColor} roughness={0.95} />
          </mesh>
        ))}
        {/* Rungs */}
        {Array.from({ length: RUNG_COUNT }).map((_, i) => {
          const t = (i + 1) / (RUNG_COUNT + 1); // 0..1, evenly spaced
          const ry = -ladderLength * t;
          return (
            <mesh key={i} position={[0, ry, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.025, 0.025, 0.36, 6]} />
              <meshStandardMaterial color={rungColor} roughness={0.6} metalness={0.2} />
            </mesh>
          );
        })}
        {/* Subtle glow ring at the bottom rung so the catch zone reads at
            a glance — the player needs to jump up to roughly this Y. */}
        <mesh position={[0, -ladderLength + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.22, 0.34, 18]} />
          <meshBasicMaterial color="#ffd166" transparent opacity={0.55} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      </group>
      <group ref={ref}>
        {/* Fuselage */}
        <mesh castShadow rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.18, 0.18, 1.6, 12]} />
          <meshStandardMaterial color={fuselage} metalness={0.5} roughness={0.4} />
        </mesh>
        {/* Nose cone */}
        <mesh castShadow position={[0.85, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <coneGeometry args={[0.18, 0.3, 12]} />
          <meshStandardMaterial color={fuselage} metalness={0.5} roughness={0.4} />
        </mesh>
        {/* Wings */}
        <mesh castShadow position={[0.05, 0, 0]}>
          <boxGeometry args={[0.55, 0.06, 1.8]} />
          <meshStandardMaterial color={fuselage} metalness={0.4} roughness={0.5} />
        </mesh>
        {/* Tail fin */}
        <mesh castShadow position={[-0.7, 0.22, 0]}>
          <boxGeometry args={[0.3, 0.4, 0.05]} />
          <meshStandardMaterial color={stripe} roughness={0.6} />
        </mesh>
        {/* Stripe */}
        <mesh position={[0, 0.0, 0]}>
          <boxGeometry args={[1.5, 0.07, 0.05]} />
          <meshStandardMaterial color={stripe} roughness={0.5} />
        </mesh>
        {/* Spinning prop */}
        <mesh position={[1.0, 0, 0]} rotation={[0, 0, 0]}>
          <boxGeometry args={[0.02, 0.6, 0.05]} />
          <meshLambertMaterial color={propGray} />
        </mesh>
      </group>
    </group>
  );
}

function LiftMesh({ laneX, y }: { laneX: number; y: number }) {
  const discRef = useRef<THREE.Mesh>(null);
  const beamColor = useMemo(() => new THREE.Color("#ffcc00"), []);
  const poleColor = useMemo(() => new THREE.Color("#3a3a4a"), []);
  const discColor = useMemo(() => new THREE.Color("#ffd900"), []);
  useFrame((s) => {
    if (discRef.current) {
      // Comedic bobbing rise — disc oscillates between low and high.
      const bob = (Math.sin(s.clock.elapsedTime * 1.1) + 1) * 0.5; // 0..1
      discRef.current.position.y = y + bob * 1.6;
      discRef.current.rotation.y = s.clock.elapsedTime * 2;
    }
  });
  return (
    <group position={[laneX, 0, 0]}>
      {/* Tall pole reaching toward UFO altitude */}
      <mesh position={[0, 1.6, 0]}>
        <cylinderGeometry args={[0.06, 0.06, 3.2, 8]} />
        <meshStandardMaterial color={poleColor} metalness={0.7} roughness={0.4} />
      </mesh>
      {/* Light beam silhouette of the lift shaft */}
      <mesh position={[0, 1.6, 0]}>
        <cylinderGeometry args={[0.4, 0.4, 3.2, 12, 1, true]} />
        <meshBasicMaterial color={beamColor} transparent opacity={0.12} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      {/* Animated rising disc */}
      <mesh ref={discRef} castShadow position={[0, y, 0]}>
        <cylinderGeometry args={[0.55, 0.55, 0.16, 18]} />
        <meshStandardMaterial color={discColor} emissive={beamColor} emissiveIntensity={0.8} metalness={0.5} roughness={0.3} />
      </mesh>
      {/* Cap on top */}
      <mesh position={[0, 3.25, 0]}>
        <sphereGeometry args={[0.14, 12, 8]} />
        <meshStandardMaterial color={beamColor} emissive={beamColor} emissiveIntensity={1.4} />
      </mesh>
    </group>
  );
}

function AerialEntityMesh({ entity, currentX }: { entity: AerialEntity; currentX: number }) {
  const laneX = LANE_POSITIONS[entity.lane];
  switch (entity.kind) {
    case "jumpPad":
      return <JumpPadMesh laneX={laneX} />;
    case "platform":
      return <PlatformMesh laneX={laneX} length={entity.length ?? 4} />;
    case "ufo":
      return <UfoMesh x={currentX} y={entity.y} />;
    case "airplane":
      return <AirplaneMesh x={currentX} y={entity.y} />;
    case "lift":
      return <LiftMesh laneX={laneX} y={entity.y} />;
    case "frog":
      return <FrogMesh laneX={laneX} />;
    case "eagle":
      return <EagleMesh laneX={laneX} y={entity.y} />;
    case "snake":
      return <SnakeMesh laneX={laneX} />;
    case "mythical":
      return <MythicalBeastMesh x={currentX} y={entity.y} />;
  }
}

// ─────────────────── mythical beast (premium spawn) ───────────────────
// A glowing dragon-like silhouette that drifts at mid-altitude. The vivid
// gold + violet palette signals "rare reward" — players should feel the
// adrenaline of spotting one across the horizon.
function MythicalBeastMesh({ x, y }: { x: number; y: number }) {
  const ref = useRef<THREE.Group>(null);
  const wingsRef = useRef<THREE.Group>(null);
  const bodyColor = useMemo(() => new THREE.Color("#fcd34d"), []);
  const accentColor = useMemo(() => new THREE.Color("#c084fc"), []);
  const emissive = useMemo(() => new THREE.Color("#a855f7"), []);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    if (ref.current) {
      ref.current.position.y = y + Math.sin(t * 1.6) * 0.25;
      ref.current.rotation.y = Math.sin(t * 0.5) * 0.3;
    }
    if (wingsRef.current) {
      wingsRef.current.rotation.z = Math.sin(t * 5) * 0.55;
    }
  });
  return (
    <group ref={ref} position={[x, y, 0]}>
      {/* Body */}
      <mesh castShadow scale={[0.8, 0.55, 1.6]}>
        <sphereGeometry args={[0.55, 16, 12]} />
        <meshStandardMaterial color={bodyColor} emissive={emissive} emissiveIntensity={0.35} metalness={0.4} roughness={0.4} />
      </mesh>
      {/* Head */}
      <mesh castShadow position={[0, 0.18, 0.65]}>
        <sphereGeometry args={[0.32, 14, 12]} />
        <meshStandardMaterial color={bodyColor} emissive={emissive} emissiveIntensity={0.4} metalness={0.4} roughness={0.4} />
      </mesh>
      {/* Eyes */}
      {[-0.12, 0.12].map((ex) => (
        <mesh key={ex} position={[ex, 0.28, 0.88]}>
          <sphereGeometry args={[0.05, 8, 8]} />
          <meshBasicMaterial color="#ffffff" toneMapped={false} />
        </mesh>
      ))}
      {/* Tail */}
      <mesh castShadow position={[0, -0.05, -0.85]} rotation={[0.3, 0, 0]} scale={[0.18, 0.18, 0.9]}>
        <coneGeometry args={[0.5, 1.0, 6]} />
        <meshStandardMaterial color={accentColor} emissive={emissive} emissiveIntensity={0.6} />
      </mesh>
      {/* Wings */}
      <group ref={wingsRef}>
        <mesh position={[-0.7, 0.1, 0]} rotation={[0, 0, -0.4]}>
          <coneGeometry args={[0.22, 1.4, 3]} />
          <meshStandardMaterial color={accentColor} emissive={emissive} emissiveIntensity={0.8} transparent opacity={0.9} />
        </mesh>
        <mesh position={[0.7, 0.1, 0]} rotation={[0, 0, 0.4]}>
          <coneGeometry args={[0.22, 1.4, 3]} />
          <meshStandardMaterial color={accentColor} emissive={emissive} emissiveIntensity={0.8} transparent opacity={0.9} />
        </mesh>
      </group>
      {/* Aura glow */}
      <mesh>
        <sphereGeometry args={[1.2, 14, 10]} />
        <meshBasicMaterial color={emissive} transparent opacity={0.08} toneMapped={false} />
      </mesh>
    </group>
  );
}

// ─────────────────── traps & pits (per-difficulty hazards) ───────────────────
// Visually distinct from the deterministic pillar/arch/fire obstacles so the
// player can read them at a glance.

function TrapMesh({ laneX }: { laneX: number }) {
  const baseColor = useMemo(() => new THREE.Color("#3a1f1f"), []);
  const spikeColor = useMemo(() => new THREE.Color("#c0c0c8"), []);
  const glow = useMemo(() => new THREE.Color("#ff3344"), []);
  return (
    <group position={[laneX, 0, 0]}>
      {/* Base plate */}
      <mesh receiveShadow position={[0, 0.04, 0]}>
        <boxGeometry args={[1.6, 0.08, 1.4]} />
        <meshStandardMaterial color={baseColor} emissive={glow} emissiveIntensity={0.25} />
      </mesh>
      {/* Spike row */}
      {[-0.5, -0.25, 0, 0.25, 0.5].map((dx) => (
        <mesh key={dx} castShadow position={[dx, 0.28, 0]}>
          <coneGeometry args={[0.1, 0.5, 4]} />
          <meshStandardMaterial color={spikeColor} metalness={0.6} roughness={0.3} />
        </mesh>
      ))}
      {/* Warning glow */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.7, 0.95, 16]} />
        <meshBasicMaterial color={glow} transparent opacity={0.45} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  );
}

function PitMesh({ laneX }: { laneX: number }) {
  const wallColor = useMemo(() => new THREE.Color("#0a0a0e"), []);
  const rim = useMemo(() => new THREE.Color("#3a2a1a"), []);
  return (
    <group position={[laneX, 0, 0]}>
      {/* Dark hole — a deep box sunk below the floor */}
      <mesh position={[0, -1.2, 0]}>
        <boxGeometry args={[1.7, 2.4, 1.7]} />
        <meshStandardMaterial color={wallColor} side={THREE.BackSide} />
      </mesh>
      {/* Rim around the opening so the pit reads from far away */}
      {[
        { p: [0, 0.05, 0.92], s: [1.9, 0.1, 0.18] as [number, number, number] },
        { p: [0, 0.05, -0.92], s: [1.9, 0.1, 0.18] as [number, number, number] },
        { p: [0.92, 0.05, 0], s: [0.18, 0.1, 1.9] as [number, number, number] },
        { p: [-0.92, 0.05, 0], s: [0.18, 0.1, 1.9] as [number, number, number] },
      ].map((seg, i) => (
        <mesh key={i} position={seg.p as [number, number, number]} scale={seg.s}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color={rim} />
        </mesh>
      ))}
    </group>
  );
}

// ─────────────────── lane infrastructure (travelator / escalator / train) ───
// These are visually distinct so the player reads them at a glance:
//   travelator → animated yellow belt strip with arrow chevrons
//   escalator  → angled blue ramp with side rails
//   train      → long dark carriage with bright headlight + red trim

function TravelatorMesh({ length }: { length: number }) {
  const beltRef = useRef<THREE.Mesh>(null);
  const beltMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#1a1a22"),
        emissive: new THREE.Color("#fcd34d"),
        emissiveIntensity: 0.45,
      }),
    [],
  );
  const railColor = useMemo(() => new THREE.Color("#3a3a48"), []);
  // Animate the chevron offset to sell the moving-belt look.
  useFrame((state) => {
    if (!beltRef.current) return;
    beltMat.emissiveIntensity = 0.4 + Math.sin(state.clock.elapsedTime * 5) * 0.15;
  });
  return (
    <group>
      {/* Belt surface */}
      <mesh ref={beltRef} position={[0, 0.06, 0]} receiveShadow>
        <boxGeometry args={[1.5, 0.12, length]} />
        <primitive object={beltMat} attach="material" />
      </mesh>
      {/* Side rails */}
      <mesh position={[0.85, 0.18, 0]}>
        <boxGeometry args={[0.1, 0.36, length]} />
        <meshStandardMaterial color={railColor} metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[-0.85, 0.18, 0]}>
        <boxGeometry args={[0.1, 0.36, length]} />
        <meshStandardMaterial color={railColor} metalness={0.6} roughness={0.3} />
      </mesh>
      {/* Forward chevrons painted on the belt — every 1m */}
      {Array.from({ length: Math.max(2, Math.floor(length)) }, (_, i) => {
        const z = -length / 2 + i + 0.5;
        return (
          <mesh
            key={i}
            position={[0, 0.13, z]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <coneGeometry args={[0.45, 0.6, 3]} />
            <meshBasicMaterial color="#fcd34d" toneMapped={false} />
          </mesh>
        );
      })}
    </group>
  );
}

function EscalatorMesh({ length }: { length: number }) {
  const stepColor = useMemo(() => new THREE.Color("#3a4a5a"), []);
  const accent = useMemo(() => new THREE.Color("#7ce0ff"), []);
  return (
    <group>
      {/* Sloped ramp body (rises from y=0 at front to y=AERIAL_BOOST_Y at back) */}
      <mesh
        position={[0, 1.1, 0]}
        rotation={[Math.atan2(2.2, length), 0, 0]}
      >
        <boxGeometry args={[1.5, 0.15, length * 1.05]} />
        <meshStandardMaterial color={stepColor} metalness={0.4} roughness={0.5} />
      </mesh>
      {/* Glowing handrails */}
      {[0.85, -0.85].map((x) => (
        <mesh
          key={x}
          position={[x, 1.55, 0]}
          rotation={[Math.atan2(2.2, length), 0, 0]}
        >
          <boxGeometry args={[0.08, 0.08, length * 1.05]} />
          <meshStandardMaterial
            color={accent}
            emissive={accent}
            emissiveIntensity={0.7}
          />
        </mesh>
      ))}
      {/* Step ridges along the ramp */}
      {Array.from({ length: Math.max(3, Math.floor(length * 1.2)) }, (_, i) => {
        const t = i / (Math.max(3, Math.floor(length * 1.2)) - 1);
        const z = -length / 2 + t * length;
        const y = 0.18 + t * 2.0;
        return (
          <mesh key={i} position={[0, y, z]}>
            <boxGeometry args={[1.45, 0.06, 0.18]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.3} />
          </mesh>
        );
      })}
    </group>
  );
}

function TrainMesh({ length }: { length: number }) {
  const bodyColor = useMemo(() => new THREE.Color("#1a1f2e"), []);
  const accentColor = useMemo(() => new THREE.Color("#ff3344"), []);
  const headlight = useMemo(() => new THREE.Color("#fff7c0"), []);
  const windowColor = useMemo(() => new THREE.Color("#7ce0ff"), []);
  return (
    <group>
      {/* Main carriage body */}
      <mesh position={[0, 1.4, 0]} castShadow>
        <boxGeometry args={[1.7, 2.6, length]} />
        <meshStandardMaterial color={bodyColor} metalness={0.5} roughness={0.4} />
      </mesh>
      {/* Roof */}
      <mesh position={[0, 2.75, 0]}>
        <boxGeometry args={[1.6, 0.15, length * 0.95]} />
        <meshStandardMaterial color="#0e1018" metalness={0.5} roughness={0.4} />
      </mesh>
      {/* Side red trim */}
      {[0.86, -0.86].map((x) => (
        <mesh key={x} position={[x, 1.0, 0]}>
          <boxGeometry args={[0.04, 0.18, length * 0.95]} />
          <meshStandardMaterial
            color={accentColor}
            emissive={accentColor}
            emissiveIntensity={0.6}
          />
        </mesh>
      ))}
      {/* Windows along both sides */}
      {Array.from({ length: Math.max(3, Math.floor(length / 2.5)) }, (_, i) => {
        const t = i / Math.max(2, Math.floor(length / 2.5) - 1);
        const z = -length / 2 + 1 + t * (length - 2);
        return (
          <group key={i}>
            {[0.86, -0.86].map((x) => (
              <mesh key={x} position={[x, 1.85, z]}>
                <boxGeometry args={[0.03, 0.55, 1.1]} />
                <meshStandardMaterial
                  color={windowColor}
                  emissive={windowColor}
                  emissiveIntensity={0.5}
                />
              </mesh>
            ))}
          </group>
        );
      })}
      {/* Front headlight (player-facing end) */}
      <mesh position={[0, 1.5, length / 2 + 0.05]}>
        <sphereGeometry args={[0.35, 16, 12]} />
        <meshBasicMaterial color={headlight} toneMapped={false} />
      </mesh>
      <mesh position={[0, 1.5, length / 2 + 0.6]}>
        <coneGeometry args={[1.6, 3.5, 16, 1, true]} />
        <meshBasicMaterial
          color={headlight}
          transparent
          opacity={0.18}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
      {/* Wheels */}
      {[length * 0.35, -length * 0.35].map((z) => (
        <group key={z}>
          {[0.7, -0.7].map((x) => (
            <mesh key={x} position={[x, 0.35, z]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.35, 0.35, 0.18, 14]} />
              <meshStandardMaterial color="#0a0a0e" metalness={0.7} roughness={0.3} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function TrackFeatureEntityMesh({ entity }: { entity: TrackFeatureEntity }) {
  const laneX = LANE_POSITIONS[entity.lane];
  return (
    <group position={[laneX, 0, 0]}>
      {entity.kind === "travelator" && <TravelatorMesh length={entity.length} />}
      {entity.kind === "escalator" && <EscalatorMesh length={entity.length} />}
      {entity.kind === "train" && <TrainMesh length={entity.length} />}
    </group>
  );
}

function TrapEntityMesh({ entity }: { entity: TrapEntity }) {
  const laneX = LANE_POSITIONS[entity.lane];
  if (entity.kind === "pit") return <PitMesh laneX={laneX} />;
  if (entity.kind === "dynamite") return <DynamiteMesh laneX={laneX} />;
  return <TrapMesh laneX={laneX} />;
}

/**
 * DynamiteMesh — bundle of red sticks with a sparking fuse on top. Has a
 * subtle wobble + emissive pulse so the player reads it as "live / armed"
 * at a glance and doesn't confuse it with a coin pickup.
 */
function DynamiteMesh({ laneX }: { laneX: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const sparkRef = useRef<THREE.Mesh>(null);
  const stick = useMemo(
    () => new THREE.MeshStandardMaterial({ color: new THREE.Color("#c8281a"), roughness: 0.7 }),
    [],
  );
  const band = useMemo(
    () => new THREE.MeshStandardMaterial({ color: new THREE.Color("#1a1a1a"), roughness: 0.6 }),
    [],
  );
  const fuse = useMemo(
    () => new THREE.MeshStandardMaterial({ color: new THREE.Color("#a8884a"), roughness: 0.9 }),
    [],
  );
  const sparkMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color("#ffe080"),
        toneMapped: false,
        transparent: true,
        opacity: 0.9,
      }),
    [],
  );
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      // Tiny "armed and twitching" wobble.
      groupRef.current.rotation.z = Math.sin(t * 5) * 0.04;
    }
    if (sparkRef.current) {
      // Spark flickers in scale + opacity.
      const flick = 0.7 + Math.abs(Math.sin(t * 22)) * 0.5;
      sparkRef.current.scale.setScalar(flick);
      (sparkRef.current.material as THREE.MeshBasicMaterial).opacity =
        0.55 + Math.abs(Math.sin(t * 22)) * 0.45;
    }
  });
  return (
    <group position={[laneX, 0, 0]}>
      {/* Three bound sticks */}
      <group ref={groupRef} position={[0, 0.45, 0]}>
        {[-0.18, 0, 0.18].map((dx, i) => (
          <mesh key={i} position={[dx, 0, 0]} material={stick} castShadow>
            <cylinderGeometry args={[0.13, 0.13, 0.85, 10]} />
          </mesh>
        ))}
        {/* Binding bands */}
        <mesh position={[0, 0.18, 0]} material={band}>
          <torusGeometry args={[0.32, 0.04, 6, 16]} />
        </mesh>
        <mesh position={[0, -0.18, 0]} material={band}>
          <torusGeometry args={[0.32, 0.04, 6, 16]} />
        </mesh>
        {/* Fuse curling out the top */}
        <mesh position={[0.05, 0.55, 0.05]} rotation={[0.3, 0, 0.3]} material={fuse}>
          <cylinderGeometry args={[0.025, 0.025, 0.35, 6]} />
        </mesh>
        {/* Spark at the fuse tip */}
        <mesh ref={sparkRef} position={[0.13, 0.78, 0.12]} material={sparkMat}>
          <sphereGeometry args={[0.09, 8, 8]} />
        </mesh>
      </group>
      {/* Warning ring on the ground (orange so it's distinct from the red
          spike-trap warning ring). */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.6, 0.85, 18]} />
        <meshBasicMaterial
          color={new THREE.Color("#ff8a20")}
          transparent
          opacity={0.55}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

// ─────────────────── friendly NPC creatures ───────────────────
// These are visually distinct from obstacles (bright greens, browns/golds,
// soft shapes) so players read them as inviting, not threatening. Animation
// per-frame using clock time so they read as alive even before greet.

function FrogMesh({ laneX }: { laneX: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const bodyColor = useMemo(() => new THREE.Color("#3fbf52"), []);
  const bellyColor = useMemo(() => new THREE.Color("#bce97a"), []);
  const eyeWhite = useMemo(() => new THREE.Color("#ffffff"), []);
  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;
    // Hop: small idle bounce that briefly leaps every ~1.6s.
    const idle = Math.abs(Math.sin(t * 3)) * 0.05;
    const leap = Math.max(0, Math.sin(t * 2 - laneX) - 0.85) * 1.4;
    groupRef.current.position.y = idle + leap;
    groupRef.current.rotation.y = Math.sin(t * 1.2) * 0.2;
  });
  return (
    <group position={[laneX, 0, 0]} ref={groupRef}>
      {/* body */}
      <mesh castShadow position={[0, 0.32, 0]} scale={[1.1, 0.7, 1.2]}>
        <sphereGeometry args={[0.34, 14, 12]} />
        <meshLambertMaterial color={bodyColor} />
      </mesh>
      {/* belly */}
      <mesh position={[0, 0.22, 0.05]} scale={[0.9, 0.45, 0.9]}>
        <sphereGeometry args={[0.3, 12, 10]} />
        <meshLambertMaterial color={bellyColor} />
      </mesh>
      {/* eyes */}
      {[-0.16, 0.16].map((x) => (
        <group key={x} position={[x, 0.55, 0.05]}>
          <mesh>
            <sphereGeometry args={[0.11, 10, 10]} />
            <meshLambertMaterial color={eyeWhite} />
          </mesh>
          <mesh position={[0, 0, 0.075]}>
            <sphereGeometry args={[0.05, 8, 8]} />
            <meshLambertMaterial color="#111" />
          </mesh>
        </group>
      ))}
      {/* legs */}
      {[[-0.28, 0.26], [0.28, 0.26]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.1, z]} castShadow>
          <boxGeometry args={[0.14, 0.18, 0.22]} />
          <meshLambertMaterial color={bodyColor} />
        </mesh>
      ))}
    </group>
  );
}

function EagleMesh({ laneX, y }: { laneX: number; y: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const wingsRef = useRef<THREE.Group>(null);
  const bodyColor = useMemo(() => new THREE.Color("#6b4423"), []);
  const headColor = useMemo(() => new THREE.Color("#f6e2b0"), []);
  const beakColor = useMemo(() => new THREE.Color("#f0a830"), []);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      groupRef.current.position.y = y + Math.sin(t * 2 + laneX) * 0.15;
    }
    if (wingsRef.current) {
      // Flap on the Z axis so wings angle relative to the body.
      wingsRef.current.rotation.z = Math.sin(t * 4 + laneX) * 0.4;
    }
  });
  return (
    <group position={[laneX, y, 0]} ref={groupRef}>
      {/* body */}
      <mesh castShadow position={[0, 0, 0]} scale={[0.8, 0.5, 1.2]}>
        <sphereGeometry args={[0.42, 14, 12]} />
        <meshLambertMaterial color={bodyColor} />
      </mesh>
      {/* head */}
      <mesh castShadow position={[0, 0.18, 0.42]}>
        <sphereGeometry args={[0.22, 12, 10]} />
        <meshLambertMaterial color={headColor} />
      </mesh>
      {/* beak */}
      <mesh position={[0, 0.12, 0.66]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.07, 0.18, 6]} />
        <meshLambertMaterial color={beakColor} />
      </mesh>
      {/* eyes */}
      {[-0.09, 0.09].map((x) => (
        <mesh key={x} position={[x, 0.22, 0.55]}>
          <sphereGeometry args={[0.035, 8, 8]} />
          <meshLambertMaterial color="#111" />
        </mesh>
      ))}
      {/* wings — flap as a child group */}
      <group ref={wingsRef}>
        <mesh position={[-0.5, 0.05, 0]} rotation={[0, 0, -0.3]}>
          <coneGeometry args={[0.15, 1.1, 3]} />
          <meshLambertMaterial color={bodyColor} />
        </mesh>
        <mesh position={[0.5, 0.05, 0]} rotation={[0, 0, 0.3]}>
          <coneGeometry args={[0.15, 1.1, 3]} />
          <meshLambertMaterial color={bodyColor} />
        </mesh>
      </group>
      {/* tail */}
      <mesh position={[0, -0.05, -0.5]} rotation={[0.4, 0, 0]}>
        <coneGeometry args={[0.18, 0.4, 4]} />
        <meshLambertMaterial color={bodyColor} />
      </mesh>
    </group>
  );
}

function SnakeMesh({ laneX }: { laneX: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const segments = 6;
  const bodyColor = useMemo(() => new THREE.Color("#2f8f3a"), []);
  const stripeColor = useMemo(() => new THREE.Color("#86c552"), []);
  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.children.forEach((child, i) => {
      child.position.x = Math.sin(t * 3 + i * 0.7 + laneX) * 0.18;
    });
  });
  return (
    <group position={[laneX, 0.18, 0]}>
      <group ref={groupRef}>
        {Array.from({ length: segments }).map((_, i) => (
          <mesh
            key={i}
            castShadow
            position={[0, 0, -i * 0.28 + (segments - 1) * 0.14]}
            scale={[1, 1, 1]}
          >
            <sphereGeometry args={[0.18 - i * 0.012, 10, 8]} />
            <meshLambertMaterial color={i % 2 === 0 ? bodyColor : stripeColor} />
          </mesh>
        ))}
      </group>
      {/* head — fixed at front of slither column */}
      <group position={[0, 0, (segments - 1) * 0.14 + 0.16]}>
        <mesh castShadow scale={[1.2, 0.9, 1.4]}>
          <sphereGeometry args={[0.18, 12, 10]} />
          <meshLambertMaterial color={bodyColor} />
        </mesh>
        {[-0.08, 0.08].map((x) => (
          <mesh key={x} position={[x, 0.06, 0.13]}>
            <sphereGeometry args={[0.035, 8, 8]} />
            <meshLambertMaterial color="#ffcc00" emissive="#aa8800" emissiveIntensity={0.6} />
          </mesh>
        ))}
        {/* forked tongue */}
        <mesh position={[0, -0.02, 0.22]}>
          <boxGeometry args={[0.04, 0.02, 0.12]} />
          <meshBasicMaterial color="#cc2244" />
        </mesh>
      </group>
    </group>
  );
}

function ObstacleMesh({ obs }: { obs: ObstacleData }) {
  const laneX = LANE_POSITIONS[obs.lane];
  if (obs.type === "pillar") return <PillarMesh laneX={laneX} />;
  if (obs.type === "arch") return <ArchMesh laneX={laneX} />;
  return <FireMesh laneX={laneX} />;
}

// ─────────────────── relic meshes (unchanged) ───────────────────

function ChaliceMesh() {
  const goldColor = useMemo(() => new THREE.Color(COLORS.gold), []);
  const goldEmissive = useMemo(() => new THREE.Color("#886600"), []);
  const darkGold = useMemo(() => new THREE.Color("#b8860b"), []);
  return (
    <group position={[0, -0.25, 0]}>
      <mesh castShadow position={[0, 0.55, 0]}>
        <cylinderGeometry args={[0.22, 0.16, 0.32, 12, 1, true]} />
        <meshLambertMaterial color={goldColor} emissive={goldEmissive} emissiveIntensity={0.5} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.4, 0]}>
        <torusGeometry args={[0.22, 0.025, 6, 12]} />
        <meshLambertMaterial color={goldColor} emissive={goldEmissive} emissiveIntensity={0.6} />
      </mesh>
      <mesh castShadow position={[0, 0.28, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 0.22, 8]} />
        <meshLambertMaterial color={darkGold} emissive={goldEmissive} emissiveIntensity={0.3} />
      </mesh>
      <mesh castShadow position={[0, 0.13, 0]}>
        <cylinderGeometry args={[0.18, 0.2, 0.06, 12]} />
        <meshLambertMaterial color={goldColor} emissive={goldEmissive} emissiveIntensity={0.5} />
      </mesh>
    </group>
  );
}

function LanternMesh() {
  const ghostColor = useMemo(() => new THREE.Color(COLORS.ghostCyan), []);
  const ghostEmissive = useMemo(() => new THREE.Color("#00aaaa"), []);
  const frameColor = useMemo(() => new THREE.Color("#446677"), []);
  return (
    <group position={[0, -0.2, 0]}>
      <mesh position={[0, 0.7, 0]}>
        <torusGeometry args={[0.06, 0.015, 6, 12]} />
        <meshLambertMaterial color={frameColor} />
      </mesh>
      <mesh castShadow position={[0, 0.6, 0]}>
        <cylinderGeometry args={[0.18, 0.18, 0.04, 8]} />
        <meshLambertMaterial color={frameColor} />
      </mesh>
      <mesh position={[0, 0.42, 0]}>
        <sphereGeometry args={[0.18, 12, 12]} />
        <meshLambertMaterial
          color={ghostColor}
          emissive={ghostEmissive}
          emissiveIntensity={1.4}
          transparent
          opacity={0.75}
        />
      </mesh>
      {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((rot, i) => (
        <mesh key={i} position={[Math.sin(rot) * 0.16, 0.42, Math.cos(rot) * 0.16]}>
          <boxGeometry args={[0.025, 0.36, 0.025]} />
          <meshLambertMaterial color={frameColor} />
        </mesh>
      ))}
      <mesh castShadow position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.16, 0.18, 0.06, 8]} />
        <meshLambertMaterial color={frameColor} />
      </mesh>
    </group>
  );
}

function SwordMesh() {
  const speedColor = useMemo(() => new THREE.Color(COLORS.speedYellow), []);
  const speedEmissive = useMemo(() => new THREE.Color("#886600"), []);
  const hiltColor = useMemo(() => new THREE.Color("#5a3010"), []);
  const guardColor = useMemo(() => new THREE.Color("#cc9933"), []);
  return (
    <group position={[0, -0.05, 0]} rotation={[0, 0, 0]}>
      <mesh castShadow position={[0, 0.5, 0]}>
        <boxGeometry args={[0.1, 0.7, 0.03]} />
        <meshLambertMaterial color={speedColor} emissive={speedEmissive} emissiveIntensity={0.7} />
      </mesh>
      <mesh castShadow position={[0, 0.88, 0]}>
        <coneGeometry args={[0.05, 0.12, 4]} />
        <meshLambertMaterial color={speedColor} emissive={speedEmissive} emissiveIntensity={0.7} />
      </mesh>
      <mesh castShadow position={[0, 0.13, 0]}>
        <boxGeometry args={[0.32, 0.05, 0.06]} />
        <meshLambertMaterial color={guardColor} emissive={speedEmissive} emissiveIntensity={0.4} />
      </mesh>
      <mesh castShadow position={[0, 0.0, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 0.18, 8]} />
        <meshLambertMaterial color={hiltColor} />
      </mesh>
      <mesh position={[0, -0.1, 0]}>
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshLambertMaterial color={guardColor} emissive={speedEmissive} emissiveIntensity={0.4} />
      </mesh>
    </group>
  );
}

function StaffMesh() {
  const magnetColor = useMemo(() => new THREE.Color(COLORS.magnetOrange), []);
  const magnetEmissive = useMemo(() => new THREE.Color("#882200"), []);
  const woodColor = useMemo(() => new THREE.Color("#5a3010"), []);
  return (
    <group position={[0, -0.1, 0]}>
      <mesh castShadow position={[0, 0.95, 0]}>
        <sphereGeometry args={[0.16, 12, 12]} />
        <meshLambertMaterial
          color={magnetColor}
          emissive={magnetEmissive}
          emissiveIntensity={1.0}
          transparent
          opacity={0.85}
        />
      </mesh>
      <mesh position={[0, 0.95, 0]}>
        <torusGeometry args={[0.2, 0.015, 6, 16]} />
        <meshLambertMaterial color={magnetColor} emissive={magnetEmissive} emissiveIntensity={0.7} />
      </mesh>
      <mesh castShadow position={[0, 0.78, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 0.1, 8]} />
        <meshLambertMaterial color={magnetColor} emissive={magnetEmissive} emissiveIntensity={0.4} />
      </mesh>
      <mesh castShadow position={[0, 0.35, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 0.78, 8]} />
        <meshLambertMaterial color={woodColor} />
      </mesh>
    </group>
  );
}

function ShieldMesh() {
  const shieldColor = useMemo(() => new THREE.Color(COLORS.shieldBlue), []);
  const shieldEmissive = useMemo(() => new THREE.Color("#002288"), []);
  const trimColor = useMemo(() => new THREE.Color("#ddccaa"), []);
  return (
    <group position={[0, 0, 0]}>
      <mesh castShadow position={[0, 0, 0]}>
        <cylinderGeometry args={[0.36, 0.36, 0.06, 16]} />
        <meshLambertMaterial color={shieldColor} emissive={shieldEmissive} emissiveIntensity={0.8} />
      </mesh>
      <mesh position={[0, 0.04, 0]}>
        <torusGeometry args={[0.36, 0.025, 6, 24]} />
        <meshLambertMaterial color={trimColor} emissive={shieldEmissive} emissiveIntensity={0.3} />
      </mesh>
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[0.08, 0.02, 0.5]} />
        <meshLambertMaterial color={trimColor} emissive={shieldEmissive} emissiveIntensity={0.5} />
      </mesh>
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[0.5, 0.02, 0.08]} />
        <meshLambertMaterial color={trimColor} emissive={shieldEmissive} emissiveIntensity={0.5} />
      </mesh>
      <mesh position={[0, 0.07, 0]}>
        <cylinderGeometry args={[0.08, 0.08, 0.04, 12]} />
        <meshLambertMaterial color={trimColor} emissive={shieldEmissive} emissiveIntensity={0.6} />
      </mesh>
    </group>
  );
}

/**
 * Cursed relic visual — a black orb wrapped in a red-and-black flame aura.
 * Pulsing emissive ring + flickering vertical flame ribbons signal "DANGER,
 * AVOID." On contact, store.triggerCursedRelic() spawns the haunting ghost.
 *
 * No custom shader so it works on every WebGL backend. The flicker is a
 * cheap useFrame tween over emissiveIntensity + scale.
 */
function CursedRelicMesh() {
  const flameARef = useRef<THREE.Mesh>(null);
  const flameBRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const ribbonRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (flameARef.current) {
      const s = 1 + Math.sin(t * 7) * 0.08;
      flameARef.current.scale.set(s, 1 + Math.sin(t * 9) * 0.15, s);
    }
    if (flameBRef.current) {
      const s = 1 + Math.sin(t * 5 + 1) * 0.1;
      flameBRef.current.scale.set(s, 1 + Math.sin(t * 6 + 2) * 0.18, s);
    }
    if (ringRef.current) {
      ringRef.current.rotation.z = -t * 1.2;
    }
    if (ribbonRef.current) {
      ribbonRef.current.rotation.y = t * 2.4;
    }
  });
  return (
    <group>
      {/* Black core — the cursed relic itself. */}
      <mesh>
        <sphereGeometry args={[0.22, 14, 14]} />
        <meshStandardMaterial
          color="#0a0006"
          emissive="#3a0008"
          emissiveIntensity={0.9}
          roughness={0.4}
          metalness={0.3}
        />
      </mesh>
      {/* Inner blood-red flame */}
      <mesh ref={flameARef} position={[0, 0.05, 0]}>
        <coneGeometry args={[0.22, 0.55, 12]} />
        <meshBasicMaterial color="#ff1a1a" transparent opacity={0.55} toneMapped={false} />
      </mesh>
      {/* Outer black-purple smoke flame */}
      <mesh ref={flameBRef} position={[0, 0.1, 0]}>
        <coneGeometry args={[0.34, 0.78, 12]} />
        <meshBasicMaterial color="#1a0006" transparent opacity={0.7} toneMapped={false} />
      </mesh>
      {/* Spinning warning ring */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.18, 0]}>
        <ringGeometry args={[0.32, 0.42, 24]} />
        <meshBasicMaterial color="#ff2a3a" side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      {/* Counter-rotating ember ribbon */}
      <mesh ref={ribbonRef} position={[0, 0.15, 0]}>
        <torusGeometry args={[0.3, 0.04, 8, 18]} />
        <meshBasicMaterial color="#ff5028" toneMapped={false} />
      </mesh>
    </group>
  );
}

/**
 * Ghost-shield relic — a friendly cyan spectral orb with a wispy tail.
 * Visually distinct from cursed relics so players read it as "PICK UP".
 */
function GhostShieldRelicMesh() {
  const orbRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (orbRef.current) {
      const s = 1 + Math.sin(t * 3.5) * 0.06;
      orbRef.current.scale.set(s, s, s);
    }
  });
  return (
    <group>
      <mesh ref={orbRef}>
        <sphereGeometry args={[0.26, 14, 14]} />
        <meshStandardMaterial
          color="#cfeaff"
          emissive="#7ce0ff"
          emissiveIntensity={1.4}
          transparent
          opacity={0.85}
          roughness={0.2}
          metalness={0.2}
        />
      </mesh>
      <mesh position={[0, -0.15, 0]}>
        <coneGeometry args={[0.18, 0.4, 12]} />
        <meshBasicMaterial color="#7ce0ff" transparent opacity={0.5} toneMapped={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.22, 0]}>
        <ringGeometry args={[0.28, 0.36, 18]} />
        <meshBasicMaterial color="#aef0ff" side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  );
}

function RelicMesh({ relic }: { relic: RelicData }) {
  const groupRef = useRef<THREE.Group>(null);
  const collected = useGameStore((s) => s.collectedRelicIds.has(relic.id));

  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = state.clock.elapsedTime * 1.6;
      groupRef.current.position.y = 0.95 + Math.sin(state.clock.elapsedTime * 2.5) * 0.08;
    }
  });

  if (collected) return null;

  const laneX = LANE_POSITIONS[relic.lane];

  return (
    <group position={[laneX, 0.95, 0]}>
      <group ref={groupRef}>
        {relic.type === "gold" && <ChaliceMesh />}
        {relic.type === "ghost" && <LanternMesh />}
        {relic.type === "speed" && <SwordMesh />}
        {relic.type === "magnet" && <StaffMesh />}
        {relic.type === "shield" && <ShieldMesh />}
        {relic.type === "cursed" && <CursedRelicMesh />}
        {relic.type === "ghostShield" && <GhostShieldRelicMesh />}
      </group>
    </group>
  );
}

// ─────────────────── mine entrance ───────────────────

function MineEntranceMesh({ spawn }: { spawn: MineEntranceSpawn }) {
  const cfg = MINE_TYPES[spawn.type];
  const laneX = LANE_POSITIONS[spawn.lane];
  const stoneColor = useMemo(() => new THREE.Color("#1a1a1a"), []);
  const oreColor = useMemo(() => new THREE.Color(cfg.oreColor), [cfg.oreColor]);
  const oreEmissive = useMemo(() => new THREE.Color(cfg.oreEmissive), [cfg.oreEmissive]);
  const veinColor = useMemo(() => new THREE.Color(cfg.veinColor), [cfg.veinColor]);

  const ringRef = useRef<THREE.Mesh>(null);
  const chevronGroupRef = useRef<THREE.Group>(null);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (ringRef.current) {
      ringRef.current.rotation.z = t * 0.6;
    }
    // Pulse the ground-level chevrons so the diversion path "flows" into the gate.
    if (chevronGroupRef.current) {
      chevronGroupRef.current.children.forEach((child, i) => {
        const phase = (t * 1.6 - i * 0.35) % 1;
        const scale = 0.8 + 0.4 * Math.max(0, Math.sin(phase * Math.PI));
        child.scale.set(scale, 1, scale);
      });
    }
  });

  // Ground-level diversion chevrons leading into the entrance — the visual
  // cue that this lane forks off the main "river".
  const chevrons = useMemo(() => {
    const items: React.ReactNode[] = [];
    for (let i = 0; i < 4; i++) {
      const z = 4 - i * 1.4; // chevrons stretch out in front of the gate
      items.push(
        <mesh key={`cv${i}`} position={[0, 0.18, z]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
          <ringGeometry args={[0.35, 0.55, 4, 1, 0, Math.PI]} />
          <meshBasicMaterial color={veinColor} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>,
      );
    }
    return items;
  }, [veinColor]);

  return (
    <group position={[laneX, 0, 0]}>
      {/* Diversion chevrons on the ground — "swerve here" */}
      <group ref={chevronGroupRef}>{chevrons}</group>
      {/* Side pillars (taller and chunkier so the gate reads from far) */}
      <mesh castShadow position={[-0.95, 1.7, 0]}>
        <boxGeometry args={[0.5, 3.4, 1.0]} />
        <meshStandardMaterial color={stoneColor} roughness={0.9} />
      </mesh>
      <mesh castShadow position={[0.95, 1.7, 0]}>
        <boxGeometry args={[0.5, 3.4, 1.0]} />
        <meshStandardMaterial color={stoneColor} roughness={0.9} />
      </mesh>
      {/* Top arch */}
      <mesh castShadow position={[0, 3.55, 0]}>
        <boxGeometry args={[2.5, 0.5, 1.05]} />
        <meshStandardMaterial color={stoneColor} roughness={0.9} />
      </mesh>
      {/* Ore-bearing keystone */}
      <mesh castShadow position={[0, 3.55, 0.05]}>
        <boxGeometry args={[0.85, 0.6, 0.7]} />
        <meshStandardMaterial
          color={oreColor}
          emissive={oreEmissive}
          emissiveIntensity={1.4}
          metalness={0.6}
          roughness={0.3}
          toneMapped={false}
        />
      </mesh>
      {/* Glowing portal disc inside the gate */}
      <mesh ref={ringRef} position={[0, 1.6, 0]}>
        <torusGeometry args={[1.0, 0.08, 12, 32]} />
        <meshBasicMaterial color={veinColor} toneMapped={false} />
      </mesh>
      <mesh position={[0, 1.6, -0.05]}>
        <circleGeometry args={[0.92, 24]} />
        <meshBasicMaterial color={oreEmissive} transparent opacity={0.35} toneMapped={false} />
      </mesh>
      {/* Banner stripe above the arch — mine type colour code */}
      <mesh position={[0, 4.25, 0]}>
        <boxGeometry args={[2.6, 0.22, 0.06]} />
        <meshBasicMaterial color={veinColor} toneMapped={false} />
      </mesh>
      {/* Three stacked banner-ribbons echoing the ore colour for visibility */}
      {[0, 1, 2].map((i) => (
        <mesh key={`bn${i}`} position={[0, 4.55 + i * 0.18, 0]}>
          <boxGeometry args={[1.6 - i * 0.4, 0.1, 0.04]} />
          <meshBasicMaterial color={oreColor} toneMapped={false} />
        </mesh>
      ))}
      {/* Side beacons that flank the entrance — make the fork unmissable */}
      <mesh position={[-1.6, 2.4, 0]}>
        <boxGeometry args={[0.12, 0.6, 0.12]} />
        <meshBasicMaterial color={veinColor} toneMapped={false} />
      </mesh>
      <mesh position={[1.6, 2.4, 0]}>
        <boxGeometry args={[0.12, 0.6, 0.12]} />
        <meshBasicMaterial color={veinColor} toneMapped={false} />
      </mesh>
    </group>
  );
}

// ─────────────────── mine exit gate (renders during a run) ───────────────

/**
 * "Daylight" portal that approaches the player as they near `mineExitDistance`.
 * Lives outside the segment slot grid so its world Z can be driven directly
 * from store state each frame — `z = -(mineExitDistance - currentDistance)`.
 *
 * Visually it mirrors the entrance arch but in a bright "surface" palette so
 * the player can read it as "the tributary rejoining the main river".
 */
function MineExitGate() {
  const mineRunActive = useGameStore((s) => s.mineRunActive);
  const mineRunType = useGameStore((s) => s.mineRunType);
  const mineExitDistance = useGameStore((s) => s.mineExitDistance);

  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const chevronGroupRef = useRef<THREE.Group>(null);

  const cfg = mineRunType ? MINE_TYPES[mineRunType] : null;
  const veinColor = useMemo(
    () => new THREE.Color(cfg?.veinColor ?? "#ffffff"),
    [cfg?.veinColor],
  );
  const stoneColor = useMemo(() => new THREE.Color("#2a2a2e"), []);
  const sunColor = useMemo(() => new THREE.Color("#fff6c8"), []);
  const sunCore = useMemo(() => new THREE.Color("#ffffff"), []);

  useFrame((state) => {
    if (!groupRef.current) return;
    if (!mineRunActive) {
      groupRef.current.visible = false;
      return;
    }
    const d = useGameStore.getState().distance;
    const meters = mineExitDistance - d;
    // Position relative to the player at z=0; clamp visibility window so
    // we don't render until it's ~80m out and hide once it's behind us.
    groupRef.current.position.z = -meters;
    groupRef.current.position.x = 0;
    const visible = meters > -3 && meters < 90;
    groupRef.current.visible = visible;
    // Skip per-frame chevron/ring animation when the gate is culled.
    if (!visible) return;

    if (ringRef.current) ringRef.current.rotation.z = state.clock.elapsedTime * 0.8;
    if (chevronGroupRef.current) {
      chevronGroupRef.current.children.forEach((child, i) => {
        const phase = (state.clock.elapsedTime * 1.6 - i * 0.35) % 1;
        const scale = 0.8 + 0.4 * Math.max(0, Math.sin(phase * Math.PI));
        child.scale.set(scale, 1, scale);
      });
    }
  });

  if (!mineRunActive || !cfg) return null;

  return (
    <group ref={groupRef} visible={false}>
      {/* Ground chevrons leading OUT of the gate (point forward toward player) */}
      <group ref={chevronGroupRef}>
        {[0, 1, 2, 3].map((i) => (
          <mesh
            key={`xcv${i}`}
            position={[0, 0.18, -2 + i * 1.4]}
            rotation={[-Math.PI / 2, 0, -Math.PI / 4]}
          >
            <ringGeometry args={[0.35, 0.55, 4, 1, 0, Math.PI]} />
            <meshBasicMaterial color={sunColor} side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
        ))}
      </group>

      {/* Pillars + arch (mirror of entrance but lighter stone) */}
      <mesh castShadow position={[-0.95, 1.7, 0]}>
        <boxGeometry args={[0.5, 3.4, 1.0]} />
        <meshStandardMaterial color={stoneColor} roughness={0.9} />
      </mesh>
      <mesh castShadow position={[0.95, 1.7, 0]}>
        <boxGeometry args={[0.5, 3.4, 1.0]} />
        <meshStandardMaterial color={stoneColor} roughness={0.9} />
      </mesh>
      <mesh castShadow position={[0, 3.55, 0]}>
        <boxGeometry args={[2.5, 0.5, 1.05]} />
        <meshStandardMaterial color={stoneColor} roughness={0.9} />
      </mesh>

      {/* "Daylight" portal — bright sun-like glow */}
      <mesh ref={ringRef} position={[0, 1.6, 0]}>
        <torusGeometry args={[1.05, 0.1, 12, 32]} />
        <meshBasicMaterial color={sunColor} toneMapped={false} />
      </mesh>
      <mesh position={[0, 1.6, -0.05]}>
        <circleGeometry args={[1.0, 28]} />
        <meshBasicMaterial color={sunCore} transparent opacity={0.85} toneMapped={false} />
      </mesh>

      {/* Banner stripe in the mine's own colour so player ties it back to where they are */}
      <mesh position={[0, 4.25, 0]}>
        <boxGeometry args={[2.6, 0.22, 0.06]} />
        <meshBasicMaterial color={veinColor} toneMapped={false} />
      </mesh>
      {/* Up-arrow style stack of bars suggesting "back to surface" */}
      {[0, 1, 2].map((i) => (
        <mesh key={`xa${i}`} position={[0, 4.55 + i * 0.22, 0]}>
          <boxGeometry args={[1.6 - i * 0.5, 0.1, 0.04]} />
          <meshBasicMaterial color={sunCore} toneMapped={false} />
        </mesh>
      ))}
      {/* Bright side beacons */}
      <mesh position={[-1.6, 2.4, 0]}>
        <boxGeometry args={[0.14, 0.7, 0.14]} />
        <meshBasicMaterial color={sunCore} toneMapped={false} />
      </mesh>
      <mesh position={[1.6, 2.4, 0]}>
        <boxGeometry args={[0.14, 0.7, 0.14]} />
        <meshBasicMaterial color={sunCore} toneMapped={false} />
      </mesh>
    </group>
  );
}

// ─────────────────── ore pickup ───────────────────

function OreMesh({ ore }: { ore: OreSpawn }) {
  const cfg = MINE_TYPES[ore.type];
  const collected = useGameStore((s) => s.collectedOreIds.has(ore.id));
  const groupRef = useRef<THREE.Group>(null);
  const oreColor = useMemo(() => new THREE.Color(cfg.oreColor), [cfg.oreColor]);
  const oreEmissive = useMemo(() => new THREE.Color(cfg.oreEmissive), [cfg.oreEmissive]);

  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = state.clock.elapsedTime * 2.4;
      groupRef.current.position.y = 0.85 + Math.sin(state.clock.elapsedTime * 3 + ore.lane) * 0.12;
    }
  });

  if (collected) return null;

  const laneX = LANE_POSITIONS[ore.lane];
  // Diamond is octahedral, gold is faceted nugget, silver is small twin chunks.
  return (
    <group position={[laneX, 0, ore.zOffset]}>
      <group ref={groupRef}>
        {ore.type === "diamond" && (
          <mesh castShadow>
            <octahedronGeometry args={[0.28, 0]} />
            <meshStandardMaterial
              color={oreColor}
              emissive={oreEmissive}
              emissiveIntensity={1.5}
              metalness={0.2}
              roughness={0.1}
              transparent
              opacity={0.85}
              toneMapped={false}
            />
          </mesh>
        )}
        {ore.type === "gold" && (
          <mesh castShadow>
            <dodecahedronGeometry args={[0.24, 0]} />
            <meshStandardMaterial
              color={oreColor}
              emissive={oreEmissive}
              emissiveIntensity={1.0}
              metalness={0.85}
              roughness={0.25}
              toneMapped={false}
            />
          </mesh>
        )}
        {ore.type === "silver" && (
          <>
            <mesh castShadow position={[-0.1, 0, 0]}>
              <boxGeometry args={[0.22, 0.22, 0.22]} />
              <meshStandardMaterial
                color={oreColor}
                emissive={oreEmissive}
                emissiveIntensity={0.6}
                metalness={0.9}
                roughness={0.2}
              />
            </mesh>
            <mesh castShadow position={[0.12, 0.05, 0.08]}>
              <boxGeometry args={[0.18, 0.18, 0.18]} />
              <meshStandardMaterial
                color={oreColor}
                emissive={oreEmissive}
                emissiveIntensity={0.6}
                metalness={0.9}
                roughness={0.2}
              />
            </mesh>
          </>
        )}
      </group>
    </group>
  );
}

// ─────────────────── floor ───────────────────

function SegmentFloor({ biome }: { biome: Biome }) {
  const baseColor = useMemo(() => new THREE.Color(biome.trackBase), [biome.trackBase]);
  const edgeColor = useMemo(() => new THREE.Color(biome.trackEdge), [biome.trackEdge]);
  const laneLineColor = useMemo(() => new THREE.Color(biome.laneLine), [biome.laneLine]);

  const decals = useMemo(() => {
    const items: React.ReactNode[] = [];
    const half = SEGMENT_LENGTH / 2;

    if (biome.id === "ruins") {
      const jointColor = new THREE.Color("#3a2818");
      const stride = 4;
      for (let z = -half + stride / 2; z < half; z += stride) {
        items.push(
          <mesh key={`j${z}`} position={[0, 0.155, z]}>
            <boxGeometry args={[SEGMENT_WIDTH - 0.1, 0.005, 0.08]} />
            <meshLambertMaterial color={jointColor} />
          </mesh>
        );
      }
    } else if (biome.id === "snow") {
      const frostColor = new THREE.Color("#f5fbff");
      for (let i = 0; i < 12; i++) {
        const x = (Math.sin(i * 7.13) * 0.5) * (SEGMENT_WIDTH - 1);
        const z = -half + ((i * 53) % SEGMENT_LENGTH);
        items.push(
          <mesh key={`fr${i}`} position={[x, 0.155, z]}>
            <boxGeometry args={[0.6, 0.005, 0.4]} />
            <meshLambertMaterial color={frostColor} transparent opacity={0.55} />
          </mesh>
        );
      }
    } else if (biome.id === "forest") {
      const mossColor = new THREE.Color("#3a5a22");
      items.push(
        <mesh key="ml" position={[-SEGMENT_WIDTH / 2 + 0.18, 0.155, 0]}>
          <boxGeometry args={[0.28, 0.005, SEGMENT_LENGTH]} />
          <meshLambertMaterial color={mossColor} />
        </mesh>,
        <mesh key="mr" position={[SEGMENT_WIDTH / 2 - 0.18, 0.155, 0]}>
          <boxGeometry args={[0.28, 0.005, SEGMENT_LENGTH]} />
          <meshLambertMaterial color={mossColor} />
        </mesh>
      );
    } else if (biome.id === "coast") {
      const seamColor = new THREE.Color("#6a4a22");
      const stride = 2;
      for (let z = -half + stride / 2; z < half; z += stride) {
        items.push(
          <mesh key={`pl${z}`} position={[0, 0.155, z]}>
            <boxGeometry args={[SEGMENT_WIDTH - 0.1, 0.004, 0.05]} />
            <meshLambertMaterial color={seamColor} />
          </mesh>
        );
      }
    } else if (biome.id === "neon") {
      const dashColor = new THREE.Color("#ffee44");
      const dashEmissive = new THREE.Color("#aa8800");
      const stride = 3;
      for (let z = -half + stride / 2; z < half; z += stride) {
        items.push(
          <mesh key={`dl${z}`} position={[-2, 0.16, z]}>
            <boxGeometry args={[0.06, 0.005, 1.2]} />
            <meshLambertMaterial color={dashColor} emissive={dashEmissive} emissiveIntensity={0.6} />
          </mesh>,
          <mesh key={`dr${z}`} position={[2, 0.16, z]}>
            <boxGeometry args={[0.06, 0.005, 1.2]} />
            <meshLambertMaterial color={dashColor} emissive={dashEmissive} emissiveIntensity={0.6} />
          </mesh>
        );
      }
    }
    return items;
  }, [biome.id]);

  const showSolidLaneLines = biome.id !== "neon";

  return (
    <group>
      <mesh receiveShadow position={[0, 0, 0]}>
        <boxGeometry args={[SEGMENT_WIDTH, 0.3, SEGMENT_LENGTH]} />
        <meshLambertMaterial color={baseColor} />
      </mesh>
      <mesh position={[-SEGMENT_WIDTH / 2 - 0.15, 0.15, 0]}>
        <boxGeometry args={[0.3, 0.3, SEGMENT_LENGTH]} />
        <meshLambertMaterial color={edgeColor} />
      </mesh>
      <mesh position={[SEGMENT_WIDTH / 2 + 0.15, 0.15, 0]}>
        <boxGeometry args={[0.3, 0.3, SEGMENT_LENGTH]} />
        <meshLambertMaterial color={edgeColor} />
      </mesh>
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[0.06, 0.3, SEGMENT_LENGTH]} />
        <meshLambertMaterial color={edgeColor} />
      </mesh>
      {showSolidLaneLines && (
        <>
          <mesh position={[-2, 0.02, 0]}>
            <boxGeometry args={[0.04, 0.3, SEGMENT_LENGTH]} />
            <meshLambertMaterial color={laneLineColor} />
          </mesh>
          <mesh position={[2, 0.02, 0]}>
            <boxGeometry args={[0.04, 0.3, SEGMENT_LENGTH]} />
            <meshLambertMaterial color={laneLineColor} />
          </mesh>
        </>
      )}
      {decals}
    </group>
  );
}

function MineFloor({ mine, segIndex }: { mine: MineType; segIndex: number }) {
  const baseColor = useMemo(() => new THREE.Color(mine.trackBase), [mine.trackBase]);
  const edgeColor = useMemo(() => new THREE.Color(mine.trackEdge), [mine.trackEdge]);
  const laneLineColor = useMemo(() => new THREE.Color(mine.laneLine), [mine.laneLine]);
  const veinColor = useMemo(() => new THREE.Color(mine.veinColor), [mine.veinColor]);
  const veinEmissive = useMemo(() => new THREE.Color(mine.oreEmissive), [mine.oreEmissive]);

  // Glowing zig-zag vein decals along the floor
  const veins = useMemo(() => {
    const items: React.ReactNode[] = [];
    const half = SEGMENT_LENGTH / 2;
    const stride = 2.5;
    for (let z = -half + stride / 2, i = 0; z < half; z += stride, i++) {
      const x = (((segIndex * 31 + i * 17) % 9) - 4) * 0.4;
      items.push(
        <mesh key={`v${i}`} position={[x, 0.16, z]}>
          <boxGeometry args={[0.18, 0.005, 1.6]} />
          <meshStandardMaterial
            color={veinColor}
            emissive={veinEmissive}
            emissiveIntensity={1.4}
            toneMapped={false}
          />
        </mesh>
      );
    }
    return items;
  }, [segIndex, veinColor, veinEmissive]);

  // Tunnel walls — block the sides so it feels enclosed
  const wallColor = useMemo(() => new THREE.Color("#0a0a0e"), []);

  return (
    <group>
      <mesh receiveShadow position={[0, 0, 0]}>
        <boxGeometry args={[SEGMENT_WIDTH, 0.3, SEGMENT_LENGTH]} />
        <meshStandardMaterial color={baseColor} roughness={0.8} />
      </mesh>
      <mesh position={[-SEGMENT_WIDTH / 2 - 0.15, 0.15, 0]}>
        <boxGeometry args={[0.3, 0.3, SEGMENT_LENGTH]} />
        <meshStandardMaterial color={edgeColor} roughness={0.9} />
      </mesh>
      <mesh position={[SEGMENT_WIDTH / 2 + 0.15, 0.15, 0]}>
        <boxGeometry args={[0.3, 0.3, SEGMENT_LENGTH]} />
        <meshStandardMaterial color={edgeColor} roughness={0.9} />
      </mesh>
      <mesh position={[-2, 0.02, 0]}>
        <boxGeometry args={[0.04, 0.3, SEGMENT_LENGTH]} />
        <meshStandardMaterial
          color={laneLineColor}
          emissive={veinEmissive}
          emissiveIntensity={0.4}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[2, 0.02, 0]}>
        <boxGeometry args={[0.04, 0.3, SEGMENT_LENGTH]} />
        <meshStandardMaterial
          color={laneLineColor}
          emissive={veinEmissive}
          emissiveIntensity={0.4}
          toneMapped={false}
        />
      </mesh>
      {/* Cavern walls */}
      <mesh position={[-SEGMENT_WIDTH / 2 - 1.6, 1.5, 0]}>
        <boxGeometry args={[2.4, 4, SEGMENT_LENGTH]} />
        <meshStandardMaterial color={wallColor} roughness={1} />
      </mesh>
      <mesh position={[SEGMENT_WIDTH / 2 + 1.6, 1.5, 0]}>
        <boxGeometry args={[2.4, 4, SEGMENT_LENGTH]} />
        <meshStandardMaterial color={wallColor} roughness={1} />
      </mesh>
      {/* Faint ceiling band so it reads as a tunnel without blocking the camera */}
      <mesh position={[0, 4.2, 0]}>
        <boxGeometry args={[SEGMENT_WIDTH + 3, 0.4, SEGMENT_LENGTH]} />
        <meshStandardMaterial
          color={wallColor}
          emissive={veinEmissive}
          emissiveIntensity={0.18}
          roughness={1}
        />
      </mesh>
      {veins}
    </group>
  );
}

// ─────────────────── segment content variants ───────────────────

function MonsterCreatureMesh({ entity }: { entity: MonsterCreatureEntity }) {
  const groupRef = useRef<THREE.Group>(null);
  const eyeLeftRef = useRef<THREE.Mesh>(null);
  const eyeRightRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Mesh>(null);
  const color = useMemo(() => new THREE.Color(CREATURE_COLOR[entity.kind]), [entity.kind]);
  const bodyMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.18,
        roughness: 0.7,
        metalness: 0.1,
      }),
    [color],
  );
  const laneX = LANE_POSITIONS[entity.lane];

  // Attack cycle: creature lunges forward every ~2.5s. The lunge is a fast
  // scale-up + forward tilt, matching the collision window so the animation
  // reads as the creature snapping at the player.
  const ATTACK_PERIOD = 2.5;
  const LUNGE_WINDOW = 0.35; // fraction of period that is the "snap"

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.elapsedTime;
    const phase = (t % ATTACK_PERIOD) / ATTACK_PERIOD;
    const isLunging = phase < LUNGE_WINDOW;
    const lungeF = isLunging ? Math.sin((phase / LUNGE_WINDOW) * Math.PI) : 0;

    // Bob + lunge forward
    const baseY = 0.8 + Math.sin(t * 2.1 + entity.lane) * 0.08;
    groupRef.current.position.y = baseY + lungeF * 0.35;
    // Lunge tilts the body forward (toward +Z = toward player)
    groupRef.current.rotation.x = -lungeF * 0.7;
    // Idle sway
    groupRef.current.rotation.y = Math.sin(t * 0.7 + entity.lane * 2.3) * 0.3;
    // Scale: swell during lunge so it reads as a "chomp"
    const sc = 1 + lungeF * 0.35;
    groupRef.current.scale.setScalar(sc);

    // Eyes glow red during attack
    if (eyeLeftRef.current && eyeRightRef.current) {
      const eyeMat = eyeLeftRef.current.material as THREE.MeshBasicMaterial;
      eyeMat.color.setStyle(isLunging ? "#ff2200" : "#ffffff");
      (eyeRightRef.current.material as THREE.MeshBasicMaterial).color.setStyle(
        isLunging ? "#ff2200" : "#ffffff",
      );
    }
    // Glow ring pulses brighter during attack
    if (glowRef.current) {
      (glowRef.current.material as THREE.MeshBasicMaterial).opacity = 0.35 + lungeF * 0.5;
    }
    // emissive flare on body
    bodyMat.emissiveIntensity = 0.18 + lungeF * 0.7;
  });
  return (
    <group ref={groupRef} position={[laneX, 0.8, 0]}>
      {/* Body blob */}
      <mesh castShadow material={bodyMat}>
        <sphereGeometry args={[0.45, 10, 10]} />
      </mesh>
      {/* Eyes — ref'd so we can redden them during the lunge */}
      <mesh ref={eyeLeftRef} position={[-0.15, 0.18, 0.38]}>
        <sphereGeometry args={[0.07, 6, 6]} />
        <meshBasicMaterial color="#fff" />
      </mesh>
      <mesh ref={eyeRightRef} position={[0.15, 0.18, 0.38]}>
        <sphereGeometry args={[0.07, 6, 6]} />
        <meshBasicMaterial color="#fff" />
      </mesh>
      {/* Pupil dots */}
      <mesh position={[-0.15, 0.18, 0.45]}>
        <sphereGeometry args={[0.035, 5, 5]} />
        <meshBasicMaterial color="#111" />
      </mesh>
      <mesh position={[0.15, 0.18, 0.45]}>
        <sphereGeometry args={[0.035, 5, 5]} />
        <meshBasicMaterial color="#111" />
      </mesh>
      {/* Glow ring — ref'd for opacity pulse during attack */}
      <mesh ref={glowRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.78, 0]}>
        <ringGeometry args={[0.4, 0.58, 20]} />
        <meshBasicMaterial color={color} transparent opacity={0.35} />
      </mesh>
    </group>
  );
}

function MainSegmentContent({
  data,
  biome,
  mineEntrance,
  aerial,
  traps,
  trackFeatures,
  creatures,
}: {
  data: SegmentData;
  biome: Biome;
  mineEntrance: MineEntranceSpawn | null;
  aerial: AerialEntity[];
  traps: TrapEntity[];
  trackFeatures: TrackFeatureEntity[];
  creatures: MonsterCreatureEntity[];
}) {
  // Read consumed-set so consumed entities (pads/UFOs already triggered) hide.
  const consumedAerialIds = useGameStore((s) => s.consumedAerialIds);
  // Track UFO/airplane drift X for rendering — recomputed each frame via key.
  return (
    <>
      <SegmentFloor biome={biome} />
      {data.obstacles
        .filter((obs) => !mineEntrance || obs.lane !== mineEntrance.lane)
        .map((obs) => (
          <ObstacleMesh key={obs.id} obs={obs} />
        ))}
      {data.relics
        .filter((relic) => !mineEntrance || relic.lane !== mineEntrance.lane)
        .map((relic) => (
          <RelicMesh key={relic.id} relic={relic} />
        ))}
      {mineEntrance && <MineEntranceMesh spawn={mineEntrance} />}
      {aerial
        .filter((e) => !consumedAerialIds.has(e.id))
        .filter((e) => !mineEntrance || e.lane !== mineEntrance.lane)
        .map((e) => (
          <AerialEntityWrapper key={e.id} entity={e} />
        ))}
      {traps
        .filter((t) => !mineEntrance || t.lane !== mineEntrance.lane)
        .map((t) => (
          <group key={t.id} position={[0, 0, t.zOffset - SEGMENT_LENGTH / 2]}>
            <TrapEntityMesh entity={t} />
          </group>
        ))}
      {trackFeatures
        .filter((f) => !mineEntrance || f.lane !== mineEntrance.lane)
        .map((f) => (
          <group key={f.id} position={[0, 0, f.zOffset - SEGMENT_LENGTH / 2]}>
            <TrackFeatureEntityMesh entity={f} />
          </group>
        ))}
      {creatures
        .filter((c) => !mineEntrance || c.lane !== mineEntrance.lane)
        .filter((c) => !useGameStore.getState().killedCreatureIds.has(c.id))
        .map((c) => (
          <group key={c.id} position={[0, 0, c.zOffset - SEGMENT_LENGTH / 2]}>
            <MonsterCreatureMesh entity={c} />
          </group>
        ))}
    </>
  );
}

/**
 * Wraps an aerial entity so flying ones (UFO/airplane) can drift their X
 * each frame using the same deterministic sin curve as the collision pass.
 */
function AerialEntityWrapper({ entity }: { entity: AerialEntity }) {
  const groupRef = useRef<THREE.Group>(null);
  const drifts = !!entity.driftSpeed && entity.driftSpeed > 0;
  useFrame(() => {
    if (!drifts || !groupRef.current) return;
    const t = performance.now() * 0.001;
    groupRef.current.position.x = Math.sin(t * (entity.driftSpeed ?? 0) + entity.lane * 1.7) * 2.5;
  });
  if (!drifts) return <AerialEntityMesh entity={entity} currentX={LANE_POSITIONS[entity.lane]} />;
  return (
    <group ref={groupRef}>
      <AerialEntityMesh entity={entity} currentX={0} />
    </group>
  );
}

function MineSegmentContent({
  mine,
  ores,
  segIndex,
}: {
  mine: MineType;
  ores: OreSpawn[];
  segIndex: number;
}) {
  return (
    <>
      <MineFloor mine={mine} segIndex={segIndex} />
      {ores.map((ore) => (
        <OreMesh key={ore.id} ore={ore} />
      ))}
    </>
  );
}

// ─────────────────── main system ───────────────────

interface TrackSystemProps {
  collisionRef: React.MutableRefObject<CollisionData>;
  biome: Biome;
}

export default function TrackSystem({ collisionRef, biome }: TrackSystemProps) {
  const [slots, setSlots] = useState<SlotState[]>(makeInitialSlots);
  const slotsRef = useRef<SlotState[]>(slots);
  slotsRef.current = slots;

  const slotZPositions = useRef<number[]>(getInitialSegmentPositions());
  const groupRefs = useRef<(THREE.Group | null)[]>(Array(SEGMENT_COUNT).fill(null));
  const nextSegIndex = useRef<number>(SEGMENT_COUNT);

  const phase = useGameStore((s) => s.phase);
  const paused = useGameStore((s) => s.paused);
  const speed = useGameStore((s) => s.speed);
  const collectedRelicIds = useGameStore((s) => s.collectedRelicIds);
  const collectedOreIds = useGameStore((s) => s.collectedOreIds);
  const mineRunActive = useGameStore((s) => s.mineRunActive);
  const mineRunType = useGameStore((s) => s.mineRunType);
  const difficultyTier = useGameStore((s) => s.difficultyTier);
  const mythicalSpawnBoost = useGameStore((s) => s.mythicalSpawnBoost);
  const selectedDifficulty = useGameStore((s) => s.selectedDifficulty);
  // Boss mode doubles trap density on top of the difficulty-based base rate.
  // Super boss triples it — the "ultimate gauntlet" tier.
  const isBossRun = useGameStore((s) => s.isBossRun);
  const isSuperBossRun = useGameStore((s) => s.isSuperBossRun);
  const trapDensityMult = isSuperBossRun ? 3 : isBossRun ? 2 : 1;

  const mine = mineRunActive && mineRunType ? MINE_TYPES[mineRunType] : null;

  useEffect(() => {
    if (phase === "running") {
      slotZPositions.current = getInitialSegmentPositions();
      nextSegIndex.current = SEGMENT_COUNT;
      const fresh = makeInitialSlots();
      slotsRef.current = fresh;
      setSlots(fresh);
    }
  }, [phase]);

  // Pre-compute per-slot mine entrance / ore data, keyed by slot+seg+version+mode
  // so it's stable across frames but refreshes on segment recycle / mode swap.
  const slotData = useMemo(() => {
    return slots.map((slot) => {
      const entrance = mine
        ? null
        : getMineEntranceForSegment(slot.segIndex, difficultyTier);
      const ores = mine
        ? getOresForSegment(`${slot.segIndex}-${slot.version}`, mine.id)
        : [];
      const baseAerial = mine ? [] : getAerialForSegment(slot.segIndex);
      const mythical = mine
        ? []
        : getMythicalForSegment(
            slot.segIndex,
            mythicalSpawnBoost,
            BASE_MYTHICAL_SPAWN_RATE,
          );
      const aerial = baseAerial.concat(mythical);
      const traps = mine
        ? []
        : getTrapsForSegment(
            slot.segIndex,
            selectedDifficulty,
            trapDensityMult,
          );
      const trackFeatures = mine
        ? []
        : getTrackFeaturesForSegment(
            slot.segIndex,
            selectedDifficulty,
            trapDensityMult,
          );
      const creatures = mine || isSuperBossRun ? [] : getCreaturesForSegment(slot.segIndex);
      return { entrance, ores, aerial, traps, trackFeatures, creatures };
    });
    // We intentionally key on slots + mine identity + tier + boost + difficulty
  }, [slots, mine, difficultyTier, mythicalSpawnBoost, selectedDifficulty, trapDensityMult, isSuperBossRun]);

  const consumedAerialIds = useGameStore((s) => s.consumedAerialIds);

  useFrame((_, delta) => {
    if (phase !== "running" || paused) return;

    const dz = speed * delta;
    const recycled: Array<{ slotIdx: number; newSegIndex: number }> = [];

    for (let i = 0; i < SEGMENT_COUNT; i++) {
      slotZPositions.current[i] += dz;
      const group = groupRefs.current[i];
      if (group) group.position.z = slotZPositions.current[i];

      if (slotZPositions.current[i] > RECYCLE_Z) {
        const minZ = Math.min(...slotZPositions.current);
        slotZPositions.current[i] = minZ - SEGMENT_LENGTH;
        recycled.push({ slotIdx: i, newSegIndex: nextSegIndex.current++ });
        if (group) group.position.z = slotZPositions.current[i];
      }
    }

    if (recycled.length > 0) {
      setSlots((prev) => {
        const next = [...prev];
        for (const { slotIdx, newSegIndex } of recycled) {
          next[slotIdx] = { segIndex: newSegIndex, version: prev[slotIdx].version + 1 };
        }
        return next;
      });
    }

    const obstacles: ObstacleCollider[] = [];
    const relics: RelicCollider[] = [];
    const mineEntrances: MineEntranceCollider[] = [];
    const ores: OreCollider[] = [];
    const aerial: AerialCollider[] = [];
    const traps: TrapCollider[] = [];
    const trackFeatures: TrackFeatureCollider[] = [];
    const creatures: CreatureCollider[] = [];

    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const z = slotZPositions.current[i];
      const data = getSegmentData(slotsRef.current[i].segIndex);
      const sd = slotData[i];
      const entrance = sd?.entrance ?? null;

      if (mine) {
        // No obstacles / no normal relics during mine run.
        for (const ore of sd?.ores ?? []) {
          if (collectedOreIds.has(ore.id)) continue;
          ores.push({
            id: ore.id,
            lane: ore.lane,
            worldX: LANE_POSITIONS[ore.lane],
            worldZ: z + ore.zOffset,
            type: ore.type,
          });
        }
      } else {
        for (const obs of data.obstacles) {
          if (entrance && obs.lane === entrance.lane) continue;
          const dims = getObstacleDims(obs.type);
          obstacles.push({
            worldX: LANE_POSITIONS[obs.lane],
            worldZ: z,
            type: obs.type,
            ...dims,
          });
        }
        for (const relic of data.relics) {
          if (entrance && relic.lane === entrance.lane) continue;
          if (!collectedRelicIds.has(relic.id)) {
            relics.push({
              id: relic.id,
              lane: relic.lane,
              worldX: LANE_POSITIONS[relic.lane],
              worldZ: z,
              type: relic.type,
            });
          }
        }
        if (entrance) {
          mineEntrances.push({
            id: entrance.id,
            lane: entrance.lane,
            worldX: LANE_POSITIONS[entrance.lane],
            worldZ: z,
            type: entrance.type,
          });
        }
        // Aerial entities (jump pads, platforms, UFOs, airplanes, lifts).
        // UFOs/airplanes drift sideways using a deterministic time function so
        // their visual mesh and collider stay in sync without extra refs.
        for (const ent of sd?.aerial ?? []) {
          if (consumedAerialIds.has(ent.id)) continue;
          let worldX = LANE_POSITIONS[ent.lane];
          if (ent.driftSpeed && ent.driftSpeed > 0) {
            const t = performance.now() * 0.001;
            // Drift between [-2.5, 2.5] using a sin so the entity passes
            // through every lane during its flyby window.
            worldX = Math.sin(t * ent.driftSpeed + ent.lane * 1.7) * 2.5;
          }
          aerial.push({
            id: ent.id,
            kind: ent.kind,
            worldX,
            worldZ: z + ent.zOffset - SEGMENT_LENGTH / 2,
            y: ent.y,
            length: ent.length ?? 0,
            grantsBoost: ent.grantsBoost ?? false,
            coinReward: ent.coinReward ?? 0,
            liftsPlayer: ent.liftsPlayer ?? false,
          });
        }
        // Trap / pit overlay (per-difficulty hazard).
        for (const t of sd?.traps ?? []) {
          if (entrance && t.lane === entrance.lane) continue;
          traps.push({
            id: t.id,
            kind: t.kind,
            lane: t.lane,
            worldX: LANE_POSITIONS[t.lane],
            worldZ: z + t.zOffset - SEGMENT_LENGTH / 2,
          });
        }
        // Lane infrastructure (travelator / escalator / train).
        for (const f of sd?.trackFeatures ?? []) {
          if (entrance && f.lane === entrance.lane) continue;
          trackFeatures.push({
            id: f.id,
            kind: f.kind,
            lane: f.lane,
            worldX: LANE_POSITIONS[f.lane],
            worldZ: z + f.zOffset - SEGMENT_LENGTH / 2,
            length: f.length,
          });
        }
        // Monster creatures — active hazards in non-boss / non-mine modes.
        const killedCreatureIds = useGameStore.getState().killedCreatureIds;
        for (const c of sd?.creatures ?? []) {
          if (entrance && c.lane === entrance.lane) continue;
          if (killedCreatureIds.has(c.id)) continue;
          creatures.push({
            id: c.id,
            lane: c.lane,
            worldX: LANE_POSITIONS[c.lane],
            worldZ: z + c.zOffset - SEGMENT_LENGTH / 2,
          });
        }
      }
    }

    collisionRef.current = {
      obstacles,
      relics,
      mineEntrances,
      ores,
      aerial,
      traps,
      trackFeatures,
      creatures,
    };
  });

  return (
    <group>
      {slots.map((slot, i) => (
        <group
          key={i}
          ref={(el) => {
            groupRefs.current[i] = el;
          }}
          position={[0, 0, slotZPositions.current[i]]}
        >
          {mine ? (
            <MineSegmentContent
              key={`mine-${slot.segIndex}-${slot.version}`}
              mine={mine}
              ores={slotData[i]?.ores ?? []}
              segIndex={slot.segIndex}
            />
          ) : (
            <MainSegmentContent
              key={`main-${slot.segIndex}-${slot.version}`}
              data={getSegmentData(slot.segIndex)}
              biome={biome}
              mineEntrance={slotData[i]?.entrance ?? null}
              aerial={slotData[i]?.aerial ?? []}
              traps={slotData[i]?.traps ?? []}
              trackFeatures={slotData[i]?.trackFeatures ?? []}
              creatures={slotData[i]?.creatures ?? []}
            />
          )}
        </group>
      ))}
      {/* Lives outside the slot grid — drives its own Z from store state */}
      <MineExitGate />
    </group>
  );
}
