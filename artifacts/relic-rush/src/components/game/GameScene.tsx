import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { KeyboardControls, Clouds, Cloud } from "@react-three/drei";
import {
  EffectComposer,
  Bloom,
  Vignette,
  SMAA,
  N8AO,
  GodRays,
} from "@react-three/postprocessing";
import * as THREE from "three";
import Background from "./Background";
import TrackSystem, { CollisionData } from "./TrackSystem";
import Charger from "./Charger";
import Tavern from "./Tavern";
import TrackEvents from "./TrackEvents";
import Player from "./Player";
import { Controls } from "./controls";
import SniperBeam from "./SniperBeam";
import WebGLErrorBoundary from "./WebGLErrorBoundary";
import SilentBoundary from "./SilentBoundary";
import { SwipeActions } from "@/hooks/useSwipeControls";
import { useGameStore } from "@/stores/gameStore";
import { BIOMES, Biome } from "@/game/biomes";

const KEY_MAP = [
  { name: Controls.left, keys: ["ArrowLeft", "KeyA"] },
  { name: Controls.right, keys: ["ArrowRight", "KeyD"] },
  { name: Controls.jump, keys: ["Space", "ArrowUp", "KeyW"] },
  { name: Controls.slide, keys: ["ArrowDown", "KeyS"] },
  { name: Controls.greet, keys: ["KeyG", "KeyE"] },
];

const EMPTY_COLLISION: CollisionData = { obstacles: [], relics: [], mineEntrances: [], ores: [], aerial: [], traps: [], trackFeatures: [], creatures: [] };

// Sun position per biome — drives both god-ray origin and visual disc
function biomeSunPosition(biomeId: string): [number, number, number] {
  switch (biomeId) {
    case "ruins":  return [38, 28, -55]; // low, behind = dramatic backlight
    case "snow":   return [-30, 45, -40]; // soft cool light
    case "forest": return [22, 40, -50];  // sun through canopy
    case "coast":  return [40, 35, -45];  // sunset over water
    case "neon":   return [0, 80, -60];   // moon — high & cold
    default:       return [30, 50, -50];
  }
}

interface SceneContentProps {
  swipeRef: React.MutableRefObject<SwipeActions>;
  biome: Biome;
  onSun: (m: THREE.Mesh | null) => void;
}

function SceneContent({ swipeRef, biome, onSun }: SceneContentProps) {
  const collisionRef = useRef<CollisionData>(EMPTY_COLLISION);
  const sunPos = biomeSunPosition(biome.id);
  const isNeon = biome.id === "neon";

  return (
    <>
      <color attach="background" args={[biome.skyHorizon]} />
      <fog attach="fog" args={[biome.skyHorizon, biome.fogNear, biome.fogFar]} />

      <ambientLight
        intensity={biome.ambientIntensity * (isNeon ? 0.55 : 0.75)}
        color={biome.ambientColor}
      />
      <hemisphereLight
        args={[biome.skyTop, biome.groundColor, biome.ambientIntensity * 0.55]}
      />
      <directionalLight
        castShadow
        position={[sunPos[0] * 0.25, sunPos[1] * 0.6, sunPos[2] * 0.15 + 4]}
        intensity={biome.sunIntensity * 1.25}
        color={biome.sunColor}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-far={140}
        shadow-camera-near={0.1}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />
      <directionalLight position={[-6, 8, -4]} intensity={biome.rimIntensity} color={biome.rimColor} />

      {/* Breather overlay: a warm sunset-tinted soft light bathes the scene
          for the 200m breather window, signalling "you can relax". Cheap
          (single extra light, no shadows) so it has zero perf impact. */}
      <BreatherWarmLight />
      <DarkStretchTorch />

      {/* Visible sun/moon disc — also acts as the GodRays light source */}
      <mesh
        ref={(m) => { onSun(m); }}
        position={sunPos}
      >
        <sphereGeometry args={[isNeon ? 5.5 : 6.5, 24, 24]} />
        <meshBasicMaterial
          color={isNeon ? "#cfe6ff" : biome.sunColor}
          toneMapped={false}
        />
      </mesh>

      {/* Volumetric atmospheric haze — soft cloud impostors that drift across
          the horizon to give the scene weight & depth. Neon gets denser, lower
          fog tinted by city color; outdoor biomes get airy horizon haze. */}
      <Suspense fallback={null}>
        <Clouds
          material={THREE.MeshBasicMaterial}
          limit={isNeon ? 60 : 40}
          range={isNeon ? 60 : 40}
        >
          <Cloud
            seed={biome.id.length + 7}
            segments={isNeon ? 30 : 22}
            bounds={[40, isNeon ? 8 : 5, 14]}
            volume={isNeon ? 14 : 11}
            color={isNeon ? "#3a1c5c" : biome.skyHorizon}
            opacity={isNeon ? 0.55 : 0.35}
            growth={5}
            speed={0.18}
            position={[0, isNeon ? 4 : 3.5, -42]}
          />
          <Cloud
            seed={biome.id.length + 17}
            segments={16}
            bounds={[28, 3, 8]}
            volume={7}
            color={biome.groundColor ?? biome.skyHorizon}
            opacity={isNeon ? 0.42 : 0.22}
            growth={4}
            speed={0.12}
            position={[0, 1.2, -22]}
          />
        </Clouds>
      </Suspense>

      <Background biome={biome} />
      <TrackSystem collisionRef={collisionRef} biome={biome} />
      <Player collisionRef={collisionRef} swipeRef={swipeRef} />
      <SniperBeam />
      <Charger />
      <Tavern />
      <TrackEvents />
    </>
  );
}

/**
 * BreatherWarmLight — extra warm directional + ambient pair that fades in
 * during breather stretches. Pure visual; the breather window is computed
 * deterministically from `distance` in the game store so this just listens.
 */
function BreatherWarmLight() {
  const active = useGameStore((s) => s.breatherActive);
  if (!active) return null;
  return (
    <>
      <ambientLight intensity={0.25} color="#ffb070" />
      <directionalLight
        position={[2, 6, 8]}
        intensity={0.8}
        color="#ffd089"
      />
    </>
  );
}

/**
 * DarkStretchTorch — during dark-stretch windows, mounts a forward-facing
 * spot light that simulates a hand-held torch sweeping the upcoming track.
 * The "darkness" itself is sold by the HUD vignette overlay; this is the
 * positive-space pool of light. Anchored to a fixed scene position above
 * the lanes (cone is wide enough to cover all 3) so we don't have to thread
 * the player's live X through the store every frame.
 */
function DarkStretchTorch() {
  const active = useGameStore((s) => s.darkStretchActive);
  // R3F gotcha: a SpotLight's `target` is a separate Object3D that defaults
  // to the origin. Setting `target-position` declaratively does NOT update
  // the live target. Instead, we create a real Object3D, add it to the
  // scene as a `<primitive>`, and ref it onto the light's `target` so the
  // beam points at our chosen forward point.
  const target = useMemo(() => new THREE.Object3D(), []);
  const lightRef = useRef<THREE.SpotLight>(null);
  useEffect(() => {
    target.position.set(0, 0.5, -20);
    if (lightRef.current) lightRef.current.target = target;
  }, [target, active]);
  if (!active) return null;
  return (
    <group>
      {/* Faint amber fill so silhouettes register outside the cone. */}
      <ambientLight intensity={0.08} color="#332010" />
      <primitive object={target} />
      <spotLight
        ref={lightRef}
        position={[0, 4.5, 2]}
        angle={Math.PI / 4}
        penumbra={0.4}
        distance={45}
        intensity={5}
        color="#ffd28a"
        castShadow={false}
      />
    </group>
  );
}

interface PostFXProps {
  biomeId: string;
  sun: THREE.Mesh | null;
}

function PostFX({ biomeId, sun }: PostFXProps) {
  const isNeon = biomeId === "neon";
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <N8AO
        aoRadius={1.4}
        intensity={isNeon ? 1.8 : 2.4}
        distanceFalloff={0.8}
        quality="medium"
        color="#000000"
      />
      <>{sun ? (
        <GodRays
          sun={sun}
          samples={isNeon ? 24 : 36}
          density={isNeon ? 0.92 : 0.96}
          decay={isNeon ? 0.94 : 0.93}
          weight={isNeon ? 0.25 : 0.4}
          exposure={isNeon ? 0.28 : 0.5}
          clampMax={1.0}
          blur={true}
        />
      ) : null}</>
      <Bloom
        intensity={isNeon ? 1.05 : 0.7}
        luminanceThreshold={isNeon ? 0.4 : 0.78}
        luminanceSmoothing={0.22}
        mipmapBlur
        radius={0.75}
      />
      <Vignette offset={0.22} darkness={isNeon ? 0.72 : 0.6} />
      <SMAA />
    </EffectComposer>
  );
}

interface GameSceneProps {
  swipeRef: React.MutableRefObject<SwipeActions>;
}

function ScenePlusFX({ swipeRef }: { swipeRef: React.MutableRefObject<SwipeActions> }) {
  const biomeIndex = useGameStore((s) => s.biomeIndex);
  const biome = BIOMES[biomeIndex];
  const [sun, setSun] = useState<THREE.Mesh | null>(null);
  return (
    <>
      <SceneContent swipeRef={swipeRef} biome={biome} onSun={setSun} />
      <PostFX biomeId={biome.id} sun={sun} />
    </>
  );
}

export default function GameScene({ swipeRef }: GameSceneProps) {
  return (
    <WebGLErrorBoundary>
      <KeyboardControls map={KEY_MAP}>
        <Canvas
          style={{ position: "absolute", inset: 0 }}
          shadows={{ type: THREE.PCFShadowMap }}
          dpr={[1, 2]}
          camera={{
            position: [0, 6, 9],
            fov: 60,
            near: 0.1,
            far: 200,
          }}
          gl={{
            antialias: false,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.32,
            outputColorSpace: THREE.SRGBColorSpace,
            powerPreference: "high-performance",
          }}
        >
          <ScenePlusFX swipeRef={swipeRef} />
        </Canvas>
      </KeyboardControls>
    </WebGLErrorBoundary>
  );
}
