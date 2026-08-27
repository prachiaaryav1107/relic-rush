import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGameStore } from "../../stores/gameStore";

/**
 * TrackEvents — renders the active dramatic set-piece (rope bridge,
 * uphill climb, or volcano) at its world Z, derived from `(distance -
 * trackEventSpawnDistance)`. Spawn / despawn / cycling lives in the game
 * store tick.
 *
 * Set-pieces are purely cinematic — they don't collide with the player or
 * affect speed. Their job is to make every kilometre feel like a journey
 * rather than a treadmill.
 */
const SPAWN_Z = -50;

export default function TrackEvents() {
  const kind = useGameStore((s) => s.trackEventKind);
  const groupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (!kind || !groupRef.current) return;
    const s = useGameStore.getState();
    const z = SPAWN_Z + (s.distance - s.trackEventSpawnDistance);
    groupRef.current.position.set(0, 0, z);
  });

  if (!kind) return null;
  return (
    <group ref={groupRef}>
      {kind === "ropebridge" && <RopeBridge />}
      {kind === "uphill" && <UphillClimb />}
      {kind === "volcano" && <Volcano />}
    </group>
  );
}

/** Rope bridge — two long ropes flanking the lanes plus 12 plank rungs. */
function RopeBridge() {
  const rope = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#5a3a1a"),
        roughness: 0.9,
      }),
    [],
  );
  const plank = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#7a4a22"),
        roughness: 0.85,
      }),
    [],
  );
  const post = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#3a2010"),
        roughness: 0.8,
      }),
    [],
  );
  // 12 planks across 30m of bridge length.
  const planks = useMemo(
    () => Array.from({ length: 12 }, (_, i) => i * 2.4),
    [],
  );

  return (
    <group>
      {/* Anchor posts at front and back */}
      <mesh position={[-3.5, 1.5, 0]} material={post} castShadow>
        <boxGeometry args={[0.5, 3, 0.5]} />
      </mesh>
      <mesh position={[3.5, 1.5, 0]} material={post} castShadow>
        <boxGeometry args={[0.5, 3, 0.5]} />
      </mesh>
      <mesh position={[-3.5, 1.5, 30]} material={post} castShadow>
        <boxGeometry args={[0.5, 3, 0.5]} />
      </mesh>
      <mesh position={[3.5, 1.5, 30]} material={post} castShadow>
        <boxGeometry args={[0.5, 3, 0.5]} />
      </mesh>
      {/* Top rope rails (two long cylinders, rotated to lie along Z) */}
      <mesh position={[-3.2, 2.6, 15]} rotation={[Math.PI / 2, 0, 0]} material={rope}>
        <cylinderGeometry args={[0.08, 0.08, 30, 8]} />
      </mesh>
      <mesh position={[3.2, 2.6, 15]} rotation={[Math.PI / 2, 0, 0]} material={rope}>
        <cylinderGeometry args={[0.08, 0.08, 30, 8]} />
      </mesh>
      {/* Side rope rails at hand height */}
      <mesh position={[-3.2, 1.2, 15]} rotation={[Math.PI / 2, 0, 0]} material={rope}>
        <cylinderGeometry args={[0.06, 0.06, 30, 8]} />
      </mesh>
      <mesh position={[3.2, 1.2, 15]} rotation={[Math.PI / 2, 0, 0]} material={rope}>
        <cylinderGeometry args={[0.06, 0.06, 30, 8]} />
      </mesh>
      {/* Plank rungs */}
      {planks.map((z, i) => (
        <mesh key={i} position={[0, 0.05, z + 1]} material={plank} castShadow>
          <boxGeometry args={[6, 0.08, 1.6]} />
        </mesh>
      ))}
    </group>
  );
}

/** Uphill climb — a stylised stone ramp ramping up then back down so the
 *  player runs through a dramatic incline silhouette. Visual only — the
 *  actual physics lane stays flat under it. */
function UphillClimb() {
  const stone = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#6b6b72"),
        roughness: 0.95,
      }),
    [],
  );
  const grass = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#3a6a2c"),
        roughness: 0.85,
      }),
    [],
  );
  // Side cliffs giving the impression of climbing through a gorge.
  return (
    <group>
      {/* Left cliff face — climbs from 1m to 8m height across 35m */}
      <mesh position={[-7, 4, 17.5]} material={stone} castShadow>
        <boxGeometry args={[2, 8, 35]} />
      </mesh>
      {/* Right cliff face */}
      <mesh position={[7, 4, 17.5]} material={stone} castShadow>
        <boxGeometry args={[2, 8, 35]} />
      </mesh>
      {/* A peaked stone arch midway through, like a mountain summit gate */}
      <mesh position={[0, 5, 17.5]} material={stone} castShadow>
        <boxGeometry args={[14, 1, 2]} />
      </mesh>
      {/* Grass-capped ledges on either side, suggesting elevation */}
      <mesh position={[-7, 8.05, 17.5]} material={grass}>
        <boxGeometry args={[2.2, 0.2, 35]} />
      </mesh>
      <mesh position={[7, 8.05, 17.5]} material={grass}>
        <boxGeometry args={[2.2, 0.2, 35]} />
      </mesh>
      {/* Distant peak at the far end to anchor the climb visually */}
      <mesh position={[0, 6, 35]} material={stone} castShadow>
        <coneGeometry args={[7, 12, 6]} />
      </mesh>
    </group>
  );
}

/** Volcano — a glowing cone with an emissive crater and a cluster of
 *  ember motes drifting upward on either side of the path. */
function Volcano() {
  const rock = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#3a1a10"),
        roughness: 0.95,
      }),
    [],
  );
  const lava = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#ff5a18"),
        emissive: new THREE.Color("#ff5a18"),
        emissiveIntensity: 2.5,
      }),
    [],
  );
  const ember = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color("#ffb060"),
      }),
    [],
  );
  const emberRefs = useRef<(THREE.Mesh | null)[]>([]);

  // Drift embers upward, looping.
  useFrame((_, delta) => {
    for (const m of emberRefs.current) {
      if (!m) continue;
      m.position.y += delta * 2.0;
      if (m.position.y > 12) m.position.y = 4;
    }
  });

  const embers = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) => ({
        x: (i % 2 === 0 ? -1 : 1) * (8 + Math.random() * 2),
        y: 4 + Math.random() * 6,
        z: 5 + Math.random() * 30,
      })),
    [],
  );

  return (
    <group>
      {/* Twin volcano cones flanking the path */}
      <mesh position={[-10, 5, 20]} material={rock} castShadow>
        <coneGeometry args={[5, 10, 8]} />
      </mesh>
      <mesh position={[10, 5, 20]} material={rock} castShadow>
        <coneGeometry args={[5, 10, 8]} />
      </mesh>
      {/* Glowing craters */}
      <mesh position={[-10, 9.6, 20]} material={lava}>
        <cylinderGeometry args={[1.4, 1.4, 0.3, 12]} />
      </mesh>
      <mesh position={[10, 9.6, 20]} material={lava}>
        <cylinderGeometry args={[1.4, 1.4, 0.3, 12]} />
      </mesh>
      {/* Lava streaks on the slopes */}
      <mesh position={[-9, 6, 21]} rotation={[0, 0, Math.PI / 6]} material={lava}>
        <boxGeometry args={[0.4, 4, 0.2]} />
      </mesh>
      <mesh position={[9, 6, 21]} rotation={[0, 0, -Math.PI / 6]} material={lava}>
        <boxGeometry args={[0.4, 4, 0.2]} />
      </mesh>
      {/* Glow lights from the craters */}
      <pointLight position={[-10, 10, 20]} intensity={3} distance={20} color="#ff5a18" />
      <pointLight position={[10, 10, 20]} intensity={3} distance={20} color="#ff5a18" />
      {/* Drifting embers */}
      {embers.map((e, i) => (
        <mesh
          key={i}
          ref={(m) => {
            emberRefs.current[i] = m;
          }}
          position={[e.x, e.y, e.z]}
          material={ember}
        >
          <sphereGeometry args={[0.12, 6, 6]} />
        </mesh>
      ))}
    </group>
  );
}
