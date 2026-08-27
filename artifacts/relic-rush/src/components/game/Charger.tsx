import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { LANE_POSITIONS } from "../../game/constants";
import { useGameStore } from "../../stores/gameStore";

/**
 * Charger — one charging-animal mini-encounter at a time. Successor to
 * the original MadBull; now dispatches between three silhouettes (bull,
 * elephant, dinosaur) chosen randomly at spawn.
 *
 * State (active flag, kind, lane, world-Z, direction, effect) lives in
 * the game store and is advanced each frame by Player.tsx, which also
 * resolves the collision. This component is purely visual: it
 * subscribes and renders the appropriate beast at its current world
 * position.
 *
 * Surprise mechanic: the visible silhouette deliberately does NOT
 * encode the outcome — `madBullEffect` (push back vs propel forward)
 * is decided independently at spawn and not telegraphed to the player.
 */
export default function Charger() {
  const active = useGameStore((s) => s.madBullActive);
  const lane = useGameStore((s) => s.madBullLane);
  const direction = useGameStore((s) => s.madBullDirection);
  const kind = useGameStore((s) => s.madBullKind);
  const groupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (!active || !groupRef.current) return;
    const z = useGameStore.getState().madBullZ;
    groupRef.current.position.set(LANE_POSITIONS[lane] ?? 0, 0, z);
    // Front-charge: face +z (toward player at z=0). Rear-charge: face -z.
    groupRef.current.rotation.y = direction === "front" ? 0 : Math.PI;
  });

  if (!active) return null;
  return (
    <group ref={groupRef}>
      {kind === "bull" && <BullBody />}
      {kind === "elephant" && <ElephantBody />}
      {kind === "dino" && <DinoBody />}
    </group>
  );
}

/** ── Bull: stout angry bovine (original MadBull design preserved). */
function BullBody() {
  const body = useMemo(
    () => new THREE.MeshStandardMaterial({ color: new THREE.Color("#3a1a10"), roughness: 0.7 }),
    [],
  );
  const horn = useMemo(
    () => new THREE.MeshStandardMaterial({ color: new THREE.Color("#e8d8b0"), roughness: 0.4 }),
    [],
  );
  const eye = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#ff2020"),
        emissive: new THREE.Color("#ff4444"),
        emissiveIntensity: 1.5,
      }),
    [],
  );
  return (
    <group>
      <mesh position={[0, 1.0, 0]} material={body} castShadow>
        <boxGeometry args={[1.4, 1.2, 2.2]} />
      </mesh>
      <mesh position={[0, 1.3, 1.2]} material={body} castShadow>
        <boxGeometry args={[1.0, 0.9, 0.9]} />
      </mesh>
      <mesh position={[-0.55, 1.65, 1.45]} material={horn} castShadow>
        <coneGeometry args={[0.12, 0.55, 8]} />
      </mesh>
      <mesh position={[0.55, 1.65, 1.45]} material={horn} castShadow>
        <coneGeometry args={[0.12, 0.55, 8]} />
      </mesh>
      <mesh position={[-0.25, 1.4, 1.66]} material={eye}>
        <sphereGeometry args={[0.09, 8, 8]} />
      </mesh>
      <mesh position={[0.25, 1.4, 1.66]} material={eye}>
        <sphereGeometry args={[0.09, 8, 8]} />
      </mesh>
      {[
        [-0.5, 0.35, -0.7],
        [0.5, 0.35, -0.7],
        [-0.5, 0.35, 0.7],
        [0.5, 0.35, 0.7],
      ].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} material={body} castShadow>
          <boxGeometry args={[0.28, 0.7, 0.28]} />
        </mesh>
      ))}
    </group>
  );
}

/** ── Elephant: bulkier grey body + trunk + tusks + flapping ears. */
function ElephantBody() {
  const body = useMemo(
    () => new THREE.MeshStandardMaterial({ color: new THREE.Color("#7a7e84"), roughness: 0.85 }),
    [],
  );
  const tusk = useMemo(
    () => new THREE.MeshStandardMaterial({ color: new THREE.Color("#f4ecd8"), roughness: 0.3 }),
    [],
  );
  const eye = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#ff8800"),
        emissive: new THREE.Color("#ff6600"),
        emissiveIntensity: 1.2,
      }),
    [],
  );
  return (
    <group>
      {/* Bigger torso than bull */}
      <mesh position={[0, 1.4, 0]} material={body} castShadow>
        <boxGeometry args={[1.8, 1.6, 2.6]} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 1.65, 1.5]} material={body} castShadow>
        <boxGeometry args={[1.3, 1.2, 1.0]} />
      </mesh>
      {/* Trunk — three tapered segments */}
      <mesh position={[0, 1.3, 2.05]} material={body} castShadow>
        <cylinderGeometry args={[0.28, 0.24, 0.5, 8]} />
      </mesh>
      <mesh position={[0, 0.9, 2.2]} rotation={[Math.PI / 6, 0, 0]} material={body} castShadow>
        <cylinderGeometry args={[0.22, 0.18, 0.5, 8]} />
      </mesh>
      <mesh position={[0, 0.55, 2.4]} rotation={[Math.PI / 4, 0, 0]} material={body} castShadow>
        <cylinderGeometry args={[0.16, 0.12, 0.45, 8]} />
      </mesh>
      {/* Tusks */}
      <mesh position={[-0.35, 1.35, 2.0]} rotation={[Math.PI / 2.3, 0, 0]} material={tusk} castShadow>
        <coneGeometry args={[0.09, 0.7, 8]} />
      </mesh>
      <mesh position={[0.35, 1.35, 2.0]} rotation={[Math.PI / 2.3, 0, 0]} material={tusk} castShadow>
        <coneGeometry args={[0.09, 0.7, 8]} />
      </mesh>
      {/* Ears — big flat slabs angled outward */}
      <mesh position={[-0.85, 2.1, 1.4]} rotation={[0, 0, Math.PI / 8]} material={body} castShadow>
        <boxGeometry args={[0.12, 1.1, 1.0]} />
      </mesh>
      <mesh position={[0.85, 2.1, 1.4]} rotation={[0, 0, -Math.PI / 8]} material={body} castShadow>
        <boxGeometry args={[0.12, 1.1, 1.0]} />
      </mesh>
      {/* Glowing eyes */}
      <mesh position={[-0.32, 1.85, 1.96]} material={eye}>
        <sphereGeometry args={[0.08, 8, 8]} />
      </mesh>
      <mesh position={[0.32, 1.85, 1.96]} material={eye}>
        <sphereGeometry args={[0.08, 8, 8]} />
      </mesh>
      {/* Stocky pillar legs */}
      {[
        [-0.6, 0.45, -0.8],
        [0.6, 0.45, -0.8],
        [-0.6, 0.45, 0.8],
        [0.6, 0.45, 0.8],
      ].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} material={body} castShadow>
          <cylinderGeometry args={[0.32, 0.32, 0.9, 8]} />
        </mesh>
      ))}
    </group>
  );
}

/** ── Dinosaur: stylised T-Rex — small arms, big head, long tail, spines. */
function DinoBody() {
  const body = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#3d6b3a"),
        roughness: 0.75,
      }),
    [],
  );
  const belly = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#7aa66c"),
        roughness: 0.8,
      }),
    [],
  );
  const tooth = useMemo(
    () => new THREE.MeshStandardMaterial({ color: new THREE.Color("#fff3d6"), roughness: 0.3 }),
    [],
  );
  const eye = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#ffd000"),
        emissive: new THREE.Color("#ffaa00"),
        emissiveIntensity: 1.6,
      }),
    [],
  );
  return (
    <group>
      {/* Crouched body, leaning forward */}
      <mesh position={[0, 1.3, -0.2]} rotation={[Math.PI / 14, 0, 0]} material={body} castShadow>
        <boxGeometry args={[1.2, 1.4, 2.4]} />
      </mesh>
      {/* Belly highlight */}
      <mesh position={[0, 0.8, -0.15]} material={belly}>
        <boxGeometry args={[1.05, 0.5, 1.8]} />
      </mesh>
      {/* Massive head */}
      <mesh position={[0, 2.0, 1.3]} material={body} castShadow>
        <boxGeometry args={[1.0, 0.95, 1.4]} />
      </mesh>
      {/* Lower jaw */}
      <mesh position={[0, 1.55, 1.35]} material={body} castShadow>
        <boxGeometry args={[0.9, 0.35, 1.2]} />
      </mesh>
      {/* Teeth — a row on each side */}
      {[-0.3, -0.1, 0.1, 0.3].map((x, i) => (
        <mesh key={`upper-${i}`} position={[x, 1.65, 1.95]} material={tooth}>
          <coneGeometry args={[0.05, 0.18, 4]} />
        </mesh>
      ))}
      {/* Glowing eyes */}
      <mesh position={[-0.28, 2.15, 1.95]} material={eye}>
        <sphereGeometry args={[0.1, 8, 8]} />
      </mesh>
      <mesh position={[0.28, 2.15, 1.95]} material={eye}>
        <sphereGeometry args={[0.1, 8, 8]} />
      </mesh>
      {/* Tiny arms */}
      <mesh position={[-0.6, 1.4, 0.4]} material={body} castShadow>
        <boxGeometry args={[0.18, 0.5, 0.18]} />
      </mesh>
      <mesh position={[0.6, 1.4, 0.4]} material={body} castShadow>
        <boxGeometry args={[0.18, 0.5, 0.18]} />
      </mesh>
      {/* Long tail — three segments tapering back */}
      <mesh position={[0, 1.2, -1.6]} rotation={[Math.PI / 18, 0, 0]} material={body} castShadow>
        <boxGeometry args={[0.7, 0.7, 1.4]} />
      </mesh>
      <mesh position={[0, 1.0, -2.5]} rotation={[Math.PI / 9, 0, 0]} material={body} castShadow>
        <boxGeometry args={[0.45, 0.45, 1.0]} />
      </mesh>
      <mesh position={[0, 0.75, -3.2]} rotation={[Math.PI / 6, 0, 0]} material={body} castShadow>
        <boxGeometry args={[0.25, 0.25, 0.7]} />
      </mesh>
      {/* Back spines */}
      {[0.4, -0.2, -0.8, -1.4].map((z, i) => (
        <mesh key={`spine-${i}`} position={[0, 2.0, z]} material={body} castShadow>
          <coneGeometry args={[0.12, 0.4, 4]} />
        </mesh>
      ))}
      {/* Powerful hind legs */}
      <mesh position={[-0.45, 0.55, 0.0]} material={body} castShadow>
        <boxGeometry args={[0.4, 1.1, 0.5]} />
      </mesh>
      <mesh position={[0.45, 0.55, 0.0]} material={body} castShadow>
        <boxGeometry args={[0.4, 1.1, 0.5]} />
      </mesh>
    </group>
  );
}
