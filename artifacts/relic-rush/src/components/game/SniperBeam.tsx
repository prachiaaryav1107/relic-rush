import { useMemo } from "react";
import * as THREE from "three";
import { useGameStore } from "@/stores/gameStore";
import { LANE_POSITIONS } from "@/game/constants";

/**
 * Visual sniper indicator (T03, hard-mode only).
 *
 * Renders three lane-aligned warning rectangles. The targeted lane fades in
 * during the warning phase (`sniperWarningTimer > 0`) and a brighter muzzle
 * flash plays for the brief `sniperFireFlashTimer` window after the shot.
 * Driven entirely by the gameStore so no per-frame ref work is required —
 * React selectors are sufficient since the relevant timers are updated each
 * tick anyway.
 */
export default function SniperBeam() {
  const lane = useGameStore((s) => s.sniperLane);
  const warning = useGameStore((s) => s.sniperWarningTimer);
  const flash = useGameStore((s) => s.sniperFireFlashTimer);
  // Boss mode: a second parallel sniper renders alongside the first.
  const isBossRun = useGameStore((s) => s.isBossRun);
  const laneB = useGameStore((s) => s.sniperLaneB);
  const warningB = useGameStore((s) => s.sniperWarningTimerB);
  const flashB = useGameStore((s) => s.sniperFireFlashTimerB);
  // Super boss: a THIRD sniper, tinted gold, layers on top of A + B.
  const isSuperBossRun = useGameStore((s) => s.isSuperBossRun);
  const laneC = useGameStore((s) => s.sniperLaneC);
  const warningC = useGameStore((s) => s.sniperWarningTimerC);
  const flashC = useGameStore((s) => s.sniperFireFlashTimerC);

  // Warning intensity ramps up as the timer winds down (1.4s → 0).
  const warningIntensity = lane >= 0 ? Math.max(0, 1 - warning / 1.4) : 0;
  const flashIntensity = flash > 0 ? flash / 0.35 : 0;

  const warnMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color("#ff2244"),
        transparent: true,
        opacity: 0.35,
        toneMapped: false,
        depthWrite: false,
      }),
    [],
  );
  const flashMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color("#ffe6c0"),
        transparent: true,
        opacity: 0.85,
        toneMapped: false,
        depthWrite: false,
      }),
    [],
  );

  if (lane < 0 && flash <= 0) return null;

  // Sync per-frame opacity off the store-driven intensity values.
  warnMat.opacity = 0.18 + warningIntensity * 0.55;
  flashMat.opacity = 0.7 * flashIntensity;

  return (
    <group>
      {lane >= 0 && (
        <mesh
          position={[LANE_POSITIONS[lane], 1.0, 12]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          {/* Long thin strip along the lane: 0.9 wide, 24 deep. */}
          <planeGeometry args={[0.9, 24]} />
          <primitive object={warnMat} attach="material" />
        </mesh>
      )}
      {flash > 0 && lane < 0 && (
        // After-fire flash: a wider but shorter splash on the LAST lane.
        // We don't track lastLane separately — the flash is just a screen-edge
        // brightener, so anchor it well off-screen behind the player.
        <mesh position={[0, 4, -8]}>
          <planeGeometry args={[40, 18]} />
          <primitive object={flashMat} attach="material" />
        </mesh>
      )}
      {lane >= 0 && (
        // Tracer beam from the sky toward the targeted lane — a thin red
        // cylinder that sells the "sight-on" feeling without a particle rig.
        <mesh position={[LANE_POSITIONS[lane], 8, 14]}>
          <cylinderGeometry args={[0.04, 0.04, 16, 6]} />
          <meshBasicMaterial
            color="#ff3344"
            toneMapped={false}
            transparent
            opacity={0.45 + warningIntensity * 0.5}
          />
        </mesh>
      )}
      {isBossRun && <BossSecondSniper lane={laneB} warning={warningB} flash={flashB} />}
      {isSuperBossRun && (
        <SuperBossThirdSniper lane={laneC} warning={warningC} flash={flashC} />
      )}
    </group>
  );
}

/**
 * Super-boss third sniper. Same shape as the boss B sniper but tinted
 * molten-gold so the player can distinguish all three threats at a glance.
 */
function SuperBossThirdSniper({
  lane,
  warning,
  flash,
}: {
  lane: number;
  warning: number;
  flash: number;
}) {
  const warningIntensity = lane >= 0 ? Math.max(0, 1 - warning / 1.4) : 0;
  const flashIntensity = flash > 0 ? flash / 0.35 : 0;
  const warnMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color("#ffb020"),
        transparent: true,
        opacity: 0.35,
        toneMapped: false,
        depthWrite: false,
      }),
    [],
  );
  const flashMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color("#fff0c8"),
        transparent: true,
        opacity: 0.85,
        toneMapped: false,
        depthWrite: false,
      }),
    [],
  );
  if (lane < 0 && flash <= 0) return null;
  warnMat.opacity = 0.18 + warningIntensity * 0.55;
  flashMat.opacity = 0.7 * flashIntensity;
  return (
    <group>
      {lane >= 0 && (
        <mesh
          position={[LANE_POSITIONS[lane], 1.05, 12]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[0.9, 24]} />
          <primitive object={warnMat} attach="material" />
        </mesh>
      )}
      {flash > 0 && lane < 0 && (
        <mesh position={[0, 4, -8]}>
          <planeGeometry args={[40, 18]} />
          <primitive object={flashMat} attach="material" />
        </mesh>
      )}
      {lane >= 0 && (
        <mesh position={[LANE_POSITIONS[lane], 8, 14]}>
          <cylinderGeometry args={[0.04, 0.04, 16, 6]} />
          <meshBasicMaterial
            color="#ffb020"
            toneMapped={false}
            transparent
            opacity={0.45 + warningIntensity * 0.5}
          />
        </mesh>
      )}
    </group>
  );
}

/**
 * Boss-mode second sniper. Identical visual treatment to the primary sniper
 * but tinted purple so the player can immediately tell two threats apart on
 * screen.
 */
function BossSecondSniper({
  lane,
  warning,
  flash,
}: {
  lane: number;
  warning: number;
  flash: number;
}) {
  const warningIntensity = lane >= 0 ? Math.max(0, 1 - warning / 1.4) : 0;
  const flashIntensity = flash > 0 ? flash / 0.35 : 0;
  const warnMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color("#c084fc"),
        transparent: true,
        opacity: 0.35,
        toneMapped: false,
        depthWrite: false,
      }),
    [],
  );
  const flashMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color("#f0d8ff"),
        transparent: true,
        opacity: 0.85,
        toneMapped: false,
        depthWrite: false,
      }),
    [],
  );
  if (lane < 0 && flash <= 0) return null;
  warnMat.opacity = 0.18 + warningIntensity * 0.55;
  flashMat.opacity = 0.7 * flashIntensity;
  return (
    <group>
      {lane >= 0 && (
        <mesh
          position={[LANE_POSITIONS[lane], 1.0, 12]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[0.9, 24]} />
          <primitive object={warnMat} attach="material" />
        </mesh>
      )}
      {flash > 0 && lane < 0 && (
        <mesh position={[0, 4, -8]}>
          <planeGeometry args={[40, 18]} />
          <primitive object={flashMat} attach="material" />
        </mesh>
      )}
      {lane >= 0 && (
        <mesh position={[LANE_POSITIONS[lane], 8, 14]}>
          <cylinderGeometry args={[0.04, 0.04, 16, 6]} />
          <meshBasicMaterial
            color="#c084fc"
            toneMapped={false}
            transparent
            opacity={0.45 + warningIntensity * 0.5}
          />
        </mesh>
      )}
    </group>
  );
}
