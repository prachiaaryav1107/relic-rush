import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { LANE_POSITIONS } from "../../game/constants";
import { useGameStore } from "../../stores/gameStore";

/**
 * Tavern — explore-mode rest stop.
 *
 * Spawns at world Z = -25 (well ahead of the player) and scrolls toward
 * the player at +1m per meter of run distance. Position is derived from
 * `(distance - tavernSpawnDistance)` so we don't need any per-frame
 * mutation other than syncing the mesh transform.
 *
 * Renders as a cosy timber lodge with a hanging sign and warm hearth glow
 * out the front door — visible at distance so the player has time to
 * decide whether to swing by.
 */
export default function Tavern() {
  const lane = useGameStore((s) => s.tavernLane);
  const groupRef = useRef<THREE.Group>(null);

  const wood = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#6b3a1a"),
        roughness: 0.85,
        metalness: 0.05,
      }),
    [],
  );
  const roof = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#3a1f12"),
        roughness: 0.7,
        metalness: 0.1,
      }),
    [],
  );
  const sign = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#d4a96a"),
        roughness: 0.4,
        metalness: 0.2,
        emissive: new THREE.Color("#ffb060"),
        emissiveIntensity: 0.4,
      }),
    [],
  );
  const hearth = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#ffb060"),
        emissive: new THREE.Color("#ffb060"),
        emissiveIntensity: 2.0,
      }),
    [],
  );

  useFrame(() => {
    if (lane < 0 || !groupRef.current) return;
    const s = useGameStore.getState();
    // Derive z from distance — spawned at z = -25, scrolls toward 0.
    const z = -25 + (s.distance - s.tavernSpawnDistance);
    // Park the tavern just outside the lane so it doesn't physically
    // block the runner. Side-lane = ±1 LANE_POSITIONS unit further out.
    const baseX = LANE_POSITIONS[lane] ?? 0;
    const offsetX = lane === 0 ? -2.4 : lane === 2 ? 2.4 : 0;
    groupRef.current.position.set(baseX + offsetX, 0, z);
    // Face the path so the door points toward the player.
    groupRef.current.rotation.y = lane === 0 ? -Math.PI / 6 : Math.PI / 6;
  });

  if (lane < 0) return null;
  return (
    <group ref={groupRef}>
      {/* Main hall */}
      <mesh position={[0, 1.6, 0]} material={wood} castShadow>
        <boxGeometry args={[3.2, 3.2, 3.2]} />
      </mesh>
      {/* Pitched roof */}
      <mesh position={[0, 3.7, 0]} rotation={[0, Math.PI / 4, 0]} material={roof} castShadow>
        <coneGeometry args={[2.6, 1.6, 4]} />
      </mesh>
      {/* Door */}
      <mesh position={[0, 0.8, 1.61]} material={hearth}>
        <boxGeometry args={[1.0, 1.6, 0.05]} />
      </mesh>
      {/* Hanging sign */}
      <mesh position={[0, 2.7, 1.7]} material={sign} castShadow>
        <boxGeometry args={[1.6, 0.6, 0.1]} />
      </mesh>
      {/* Sign emoji billboard — uses HTML-via-canvas would be heavy; stick
          with shape language: a tankard cutout (cylinder) on the sign. */}
      <mesh position={[0, 2.7, 1.76]} rotation={[0, 0, 0]} material={hearth}>
        <cylinderGeometry args={[0.18, 0.18, 0.35, 12]} />
      </mesh>
      {/* Warm point light from the hearth */}
      <pointLight
        position={[0, 1.4, 1.8]}
        intensity={2.0}
        distance={10}
        color="#ffb060"
      />
    </group>
  );
}
