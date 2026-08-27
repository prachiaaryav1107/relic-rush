import { useMemo } from "react";
import * as THREE from "three";
import { Biome } from "@/game/biomes";

function seededRandom(seed: number): number {
  const x = Math.sin(seed + 1) * 10000;
  return x - Math.floor(x);
}

interface SceneryProps {
  biome: Biome;
}

// ============ RUINS ============
function RuinsScenery({ biome }: SceneryProps) {
  const sandColor = useMemo(() => new THREE.Color(biome.groundColor), [biome.groundColor]);
  const archColor = useMemo(() => new THREE.Color("#8a6240"), []);
  const stoneColor = useMemo(() => new THREE.Color("#a08060"), []);
  const stoneDark = useMemo(() => new THREE.Color("#6a4830"), []);
  const trunkColor = useMemo(() => new THREE.Color("#7a5230"), []);
  const leafColor = useMemo(() => new THREE.Color("#5a8a3a"), []);

  const dunes = useMemo(() => {
    const items: { x: number; z: number; scale: number }[] = [];
    for (let i = 0; i < 40; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      items.push({
        x: side * (8 + seededRandom(i * 3) * 14),
        z: -i * 18 + seededRandom(i * 5) * 8,
        scale: 1.2 + seededRandom(i * 7) * 2.5,
      });
    }
    return items;
  }, []);

  // Fallen broken pillars (lying on ground)
  const fallenPillars = useMemo(() => {
    const items: { x: number; z: number; rot: number; len: number }[] = [];
    for (let i = 0; i < 14; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      items.push({
        x: side * (9 + seededRandom(i * 31) * 6),
        z: -i * 28 - 14 + seededRandom(i * 37) * 8,
        rot: seededRandom(i * 41) * Math.PI,
        len: 2.0 + seededRandom(i * 43) * 1.5,
      });
    }
    return items;
  }, []);

  // Rock outcrops (clusters of irregular boulders)
  const rocks = useMemo(() => {
    const items: { x: number; z: number; scale: number; rot: number }[] = [];
    for (let i = 0; i < 30; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      items.push({
        x: side * (6 + seededRandom(i * 47) * 14),
        z: -i * 12 + seededRandom(i * 53) * 8,
        scale: 0.4 + seededRandom(i * 59) * 0.7,
        rot: seededRandom(i * 61) * Math.PI,
      });
    }
    return items;
  }, []);

  const arches = useMemo(() => {
    const items: { x: number; z: number; scale: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      items.push({
        x: side * (14 + seededRandom(i * 11) * 10),
        z: -i * 35 - 10 + seededRandom(i * 13) * 12,
        scale: 0.7 + seededRandom(i * 17) * 0.8,
      });
    }
    return items;
  }, []);

  const palms = useMemo(() => {
    const items: { x: number; z: number }[] = [];
    for (let i = 0; i < 16; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      items.push({
        x: side * (10 + seededRandom(i * 19) * 8),
        z: -i * 22 - 5 + seededRandom(i * 23) * 10,
      });
    }
    return items;
  }, []);

  return (
    <group>
      {dunes.map((d, i) => (
        <mesh key={`d${i}`} position={[d.x, -0.3, d.z]}>
          <sphereGeometry args={[d.scale, 6, 4]} />
          <meshLambertMaterial color={sandColor} />
        </mesh>
      ))}
      {arches.map((a, i) => (
        <group key={`a${i}`} position={[a.x, 0, a.z]} scale={[a.scale, a.scale, a.scale]}>
          <mesh position={[-1.2, 1.5, 0]} castShadow>
            <boxGeometry args={[0.6, 3.0, 0.5]} />
            <meshLambertMaterial color={archColor} />
          </mesh>
          <mesh position={[1.2, 1.5, 0]} castShadow>
            <boxGeometry args={[0.6, 3.0, 0.5]} />
            <meshLambertMaterial color={archColor} />
          </mesh>
          <mesh position={[0, 3.15, 0]} castShadow>
            <boxGeometry args={[3.0, 0.6, 0.5]} />
            <meshLambertMaterial color={archColor} />
          </mesh>
        </group>
      ))}
      {palms.map((p, i) => (
        <group key={`p${i}`} position={[p.x, 0, p.z]}>
          <mesh position={[0, 1.5, 0]} castShadow>
            <cylinderGeometry args={[0.15, 0.2, 3, 5]} />
            <meshLambertMaterial color={trunkColor} />
          </mesh>
          <mesh position={[0, 3.0, 0]} castShadow>
            <coneGeometry args={[0.9, 1.2, 5]} />
            <meshLambertMaterial color={leafColor} />
          </mesh>
        </group>
      ))}
      {fallenPillars.map((p, i) => (
        <group
          key={`fp${i}`}
          position={[p.x, 0.25, p.z]}
          rotation={[0, p.rot, Math.PI / 2]}
        >
          <mesh castShadow>
            <cylinderGeometry args={[0.28, 0.3, p.len, 8]} />
            <meshLambertMaterial color={archColor} />
          </mesh>
          {/* Broken end cap */}
          <mesh castShadow position={[0, p.len / 2 + 0.05, 0]}>
            <cylinderGeometry args={[0.32, 0.28, 0.1, 8]} />
            <meshLambertMaterial color={stoneDark} />
          </mesh>
        </group>
      ))}
      {rocks.map((r, i) => (
        <group key={`rk${i}`} position={[r.x, 0, r.z]} rotation={[0, r.rot, 0]}>
          <mesh castShadow position={[0, r.scale * 0.5, 0]}>
            <dodecahedronGeometry args={[r.scale, 0]} />
            <meshLambertMaterial color={stoneColor} />
          </mesh>
          <mesh castShadow position={[r.scale * 0.7, r.scale * 0.3, r.scale * 0.4]}>
            <dodecahedronGeometry args={[r.scale * 0.55, 0]} />
            <meshLambertMaterial color={stoneDark} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// ============ SNOW ============
function SnowScenery() {
  const snowColor = useMemo(() => new THREE.Color("#eaf1f7"), []);
  const pineGreen = useMemo(() => new THREE.Color("#1f3a28"), []);
  const pineDark = useMemo(() => new THREE.Color("#162a1d"), []);
  const trunkBrown = useMemo(() => new THREE.Color("#2a1c12"), []);
  const mountainColor = useMemo(() => new THREE.Color("#6a7a8a"), []);
  const mountainDark = useMemo(() => new THREE.Color("#4a5a6a"), []);
  const snowCap = useMemo(() => new THREE.Color("#f0f6fb"), []);
  const iceColor = useMemo(() => new THREE.Color("#a8d4e8"), []);
  const rockColor = useMemo(() => new THREE.Color("#5a6470"), []);

  const pines = useMemo(() => {
    const items: { x: number; z: number; scale: number }[] = [];
    for (let i = 0; i < 70; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      items.push({
        x: side * (7 + seededRandom(i * 3) * 16),
        z: -i * 9 + seededRandom(i * 5) * 5,
        scale: 0.9 + seededRandom(i * 7) * 1.1,
      });
    }
    return items;
  }, []);

  const drifts = useMemo(() => {
    const items: { x: number; z: number; scale: number }[] = [];
    for (let i = 0; i < 30; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      items.push({
        x: side * (5 + seededRandom(i * 11) * 12),
        z: -i * 16 + seededRandom(i * 13) * 6,
        scale: 0.8 + seededRandom(i * 17) * 1.4,
      });
    }
    return items;
  }, []);

  const mountains = useMemo(() => {
    const items: { x: number; z: number; scale: number }[] = [];
    for (let i = 0; i < 8; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      items.push({
        x: side * (40 + seededRandom(i * 23) * 20),
        z: -i * 50 - 30,
        scale: 14 + seededRandom(i * 29) * 10,
      });
    }
    return items;
  }, []);

  const icePatches = useMemo(() => {
    const items: { x: number; z: number; w: number; d: number }[] = [];
    for (let i = 0; i < 18; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      items.push({
        x: side * (5 + seededRandom(i * 67) * 14),
        z: -i * 22 + seededRandom(i * 71) * 10,
        w: 1.8 + seededRandom(i * 73) * 2.5,
        d: 1.4 + seededRandom(i * 79) * 2.0,
      });
    }
    return items;
  }, []);

  const snowRocks = useMemo(() => {
    const items: { x: number; z: number; scale: number }[] = [];
    for (let i = 0; i < 24; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      items.push({
        x: side * (6 + seededRandom(i * 83) * 12),
        z: -i * 14 + seededRandom(i * 89) * 6,
        scale: 0.45 + seededRandom(i * 97) * 0.6,
      });
    }
    return items;
  }, []);

  return (
    <group>
      {drifts.map((d, i) => (
        <mesh key={`d${i}`} position={[d.x, -0.3, d.z]}>
          <sphereGeometry args={[d.scale, 6, 4]} />
          <meshLambertMaterial color={snowColor} />
        </mesh>
      ))}
      {pines.map((p, i) => (
        <group key={`pi${i}`} position={[p.x, 0, p.z]} scale={[p.scale, p.scale, p.scale]}>
          <mesh position={[0, 0.6, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.18, 1.2, 5]} />
            <meshLambertMaterial color={trunkBrown} />
          </mesh>
          <mesh position={[0, 1.6, 0]} castShadow>
            <coneGeometry args={[0.9, 1.6, 6]} />
            <meshLambertMaterial color={pineGreen} />
          </mesh>
          <mesh position={[0, 2.4, 0]} castShadow>
            <coneGeometry args={[0.65, 1.2, 6]} />
            <meshLambertMaterial color={pineGreen} />
          </mesh>
          <mesh position={[0, 3.05, 0]}>
            <coneGeometry args={[0.4, 0.6, 6]} />
            <meshLambertMaterial color={snowCap} />
          </mesh>
        </group>
      ))}
      {mountains.map((m, i) => (
        <group key={`mt${i}`} position={[m.x, 0, m.z]}>
          {/* Back ridge for depth */}
          <mesh position={[m.scale * 0.4, 0, -m.scale * 0.3]}>
            <coneGeometry args={[m.scale * 0.5, m.scale * 0.85, 6]} />
            <meshLambertMaterial color={mountainDark} />
          </mesh>
          <mesh>
            <coneGeometry args={[m.scale * 0.6, m.scale, 6]} />
            <meshLambertMaterial color={mountainColor} />
          </mesh>
          <mesh position={[0, m.scale * 0.35, 0]}>
            <coneGeometry args={[m.scale * 0.25, m.scale * 0.4, 6]} />
            <meshLambertMaterial color={snowCap} />
          </mesh>
        </group>
      ))}
      {icePatches.map((p, i) => (
        <mesh
          key={`ic${i}`}
          position={[p.x, -0.18, p.z]}
          rotation={[-Math.PI / 2, 0, seededRandom(i * 101) * Math.PI]}
        >
          <planeGeometry args={[p.w, p.d]} />
          <meshLambertMaterial color={iceColor} transparent opacity={0.8} />
        </mesh>
      ))}
      {snowRocks.map((r, i) => (
        <group key={`sr${i}`} position={[r.x, 0, r.z]}>
          <mesh castShadow position={[0, r.scale * 0.5, 0]}>
            <dodecahedronGeometry args={[r.scale, 0]} />
            <meshLambertMaterial color={rockColor} />
          </mesh>
          {/* Snow cap on rock */}
          <mesh position={[0, r.scale * 0.95, 0]}>
            <sphereGeometry args={[r.scale * 0.7, 6, 4]} />
            <meshLambertMaterial color={snowCap} />
          </mesh>
        </group>
      ))}
      {/* Reference unused color to keep var */}
      <mesh visible={false}><boxGeometry args={[0.001, 0.001, 0.001]} /><meshBasicMaterial color={pineDark} /></mesh>
    </group>
  );
}

// ============ FOREST ============
function ForestScenery() {
  const leafDark = useMemo(() => new THREE.Color("#2a4a1c"), []);
  const leafMid = useMemo(() => new THREE.Color("#3d6028"), []);
  const leafLight = useMemo(() => new THREE.Color("#5a8030"), []);
  const trunkBrown = useMemo(() => new THREE.Color("#3a2818"), []);
  const fernColor = useMemo(() => new THREE.Color("#456030"), []);
  const mossRockColor = useMemo(() => new THREE.Color("#4a5538"), []);

  const trees = useMemo(() => {
    const items: { x: number; z: number; scale: number; tall: boolean }[] = [];
    for (let i = 0; i < 80; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      items.push({
        x: side * (6 + seededRandom(i * 3) * 18),
        z: -i * 8 + seededRandom(i * 5) * 6,
        scale: 1.0 + seededRandom(i * 7) * 1.2,
        tall: seededRandom(i * 9) > 0.5,
      });
    }
    return items;
  }, []);

  const bushes = useMemo(() => {
    const items: { x: number; z: number; scale: number }[] = [];
    for (let i = 0; i < 40; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      items.push({
        x: side * (4.5 + seededRandom(i * 11) * 3),
        z: -i * 14 + seededRandom(i * 13) * 6,
        scale: 0.4 + seededRandom(i * 17) * 0.5,
      });
    }
    return items;
  }, []);

  const ferns = useMemo(() => {
    const items: { x: number; z: number; rot: number }[] = [];
    for (let i = 0; i < 50; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      items.push({
        x: side * (4.2 + seededRandom(i * 19) * 6),
        z: -i * 7 + seededRandom(i * 23) * 5,
        rot: seededRandom(i * 29) * Math.PI,
      });
    }
    return items;
  }, []);

  const mossyRocks = useMemo(() => {
    const items: { x: number; z: number; scale: number }[] = [];
    for (let i = 0; i < 22; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      items.push({
        x: side * (5 + seededRandom(i * 31) * 8),
        z: -i * 13 + seededRandom(i * 37) * 6,
        scale: 0.5 + seededRandom(i * 41) * 0.6,
      });
    }
    return items;
  }, []);

  return (
    <group>
      {bushes.map((b, i) => (
        <mesh key={`bu${i}`} position={[b.x, b.scale * 0.4, b.z]} castShadow>
          <sphereGeometry args={[b.scale, 6, 5]} />
          <meshLambertMaterial color={leafMid} />
        </mesh>
      ))}
      {trees.map((t, i) => (
        <group key={`tr${i}`} position={[t.x, 0, t.z]} scale={[t.scale, t.scale, t.scale]}>
          <mesh position={[0, 1.2, 0]} castShadow>
            <cylinderGeometry args={[0.18, 0.25, 2.4, 6]} />
            <meshLambertMaterial color={trunkBrown} />
          </mesh>
          {t.tall ? (
            <>
              <mesh position={[0, 3.0, 0]} castShadow>
                <sphereGeometry args={[1.2, 8, 6]} />
                <meshLambertMaterial color={leafDark} />
              </mesh>
              <mesh position={[0.4, 3.6, 0.2]} castShadow>
                <sphereGeometry args={[0.85, 6, 5]} />
                <meshLambertMaterial color={leafMid} />
              </mesh>
              <mesh position={[-0.45, 3.5, -0.15]} castShadow>
                <sphereGeometry args={[0.7, 6, 5]} />
                <meshLambertMaterial color={leafLight} />
              </mesh>
              <mesh position={[0, 4.2, 0]} castShadow>
                <sphereGeometry args={[0.55, 6, 5]} />
                <meshLambertMaterial color={leafMid} />
              </mesh>
            </>
          ) : (
            <>
              <mesh position={[0, 2.6, 0]} castShadow>
                <sphereGeometry args={[1.5, 8, 6]} />
                <meshLambertMaterial color={leafDark} />
              </mesh>
              <mesh position={[-0.5, 2.9, 0.3]} castShadow>
                <sphereGeometry args={[0.95, 6, 5]} />
                <meshLambertMaterial color={leafMid} />
              </mesh>
              <mesh position={[0.55, 2.95, -0.2]} castShadow>
                <sphereGeometry args={[0.85, 6, 5]} />
                <meshLambertMaterial color={leafLight} />
              </mesh>
              <mesh position={[0, 3.5, 0.1]} castShadow>
                <sphereGeometry args={[0.7, 6, 5]} />
                <meshLambertMaterial color={leafMid} />
              </mesh>
            </>
          )}
        </group>
      ))}
      {ferns.map((f, i) => (
        <group key={`fn${i}`} position={[f.x, 0, f.z]} rotation={[0, f.rot, 0]}>
          {[0, Math.PI / 3, -Math.PI / 3, Math.PI / 1.5, -Math.PI / 1.5].map((rot, j) => (
            <mesh
              key={j}
              position={[Math.sin(rot) * 0.15, 0.3, Math.cos(rot) * 0.15]}
              rotation={[0.6, rot, 0]}
              castShadow
            >
              <coneGeometry args={[0.12, 0.7, 4]} />
              <meshLambertMaterial color={fernColor} />
            </mesh>
          ))}
        </group>
      ))}
      {mossyRocks.map((r, i) => (
        <group key={`mr${i}`} position={[r.x, 0, r.z]}>
          <mesh castShadow position={[0, r.scale * 0.5, 0]}>
            <dodecahedronGeometry args={[r.scale, 0]} />
            <meshLambertMaterial color={mossRockColor} />
          </mesh>
          {/* Moss patch on top */}
          <mesh position={[0, r.scale * 0.95, 0]}>
            <sphereGeometry args={[r.scale * 0.65, 6, 4]} />
            <meshLambertMaterial color={leafMid} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// ============ COAST ============
function CoastScenery({ biome }: SceneryProps) {
  const seaColor = useMemo(() => new THREE.Color(biome.groundColor), [biome.groundColor]);
  const seaDeep = useMemo(() => new THREE.Color("#256886"), []);
  const waveColor = useMemo(() => new THREE.Color("#b8e0f0"), []);
  const sandColor = useMemo(() => new THREE.Color("#e8d8a8"), []);
  const trunkColor = useMemo(() => new THREE.Color("#6a4520"), []);
  const leafColor = useMemo(() => new THREE.Color("#4a8a3a"), []);
  const woodColor = useMemo(() => new THREE.Color("#8a6235"), []);
  const umbrellaRed = useMemo(() => new THREE.Color("#c8442a"), []);
  const umbrellaWhite = useMemo(() => new THREE.Color("#f0eadd"), []);
  const pebbleColor = useMemo(() => new THREE.Color("#a89878"), []);

  const palms = useMemo(() => {
    const items: { x: number; z: number; tilt: number; scale: number }[] = [];
    for (let i = 0; i < 30; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      items.push({
        x: side * (5.5 + seededRandom(i * 3) * 4),
        z: -i * 14 + seededRandom(i * 5) * 8,
        tilt: (seededRandom(i * 7) - 0.5) * 0.4,
        scale: 1.0 + seededRandom(i * 9) * 0.6,
      });
    }
    return items;
  }, []);

  const posts = useMemo(() => {
    const items: { x: number; z: number }[] = [];
    for (let i = 0; i < 30; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      items.push({ x: side * 4.5, z: -i * 6 });
    }
    return items;
  }, []);

  // Beach umbrellas
  const umbrellas = useMemo(() => {
    const items: { x: number; z: number; tilt: number }[] = [];
    for (let i = 0; i < 14; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      items.push({
        x: side * (8 + seededRandom(i * 31) * 3),
        z: -i * 22 + seededRandom(i * 37) * 10,
        tilt: (seededRandom(i * 41) - 0.5) * 0.25,
      });
    }
    return items;
  }, []);

  // Wave strips on the sea
  const waves = useMemo(() => {
    const items: { x: number; z: number; w: number }[] = [];
    for (let i = 0; i < 30; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      items.push({
        x: side * (25 + seededRandom(i * 43) * 35),
        z: -i * 14 + seededRandom(i * 47) * 8,
        w: 4 + seededRandom(i * 53) * 6,
      });
    }
    return items;
  }, []);

  // Pebbles at the shoreline
  const pebbles = useMemo(() => {
    const items: { x: number; z: number; scale: number }[] = [];
    for (let i = 0; i < 36; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      items.push({
        x: side * (10 + seededRandom(i * 59) * 4),
        z: -i * 10 + seededRandom(i * 61) * 6,
        scale: 0.18 + seededRandom(i * 67) * 0.25,
      });
    }
    return items;
  }, []);

  return (
    <group>
      {/* Sand strip near track */}
      <mesh position={[7, -0.18, -100]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[8, 400]} />
        <meshLambertMaterial color={sandColor} />
      </mesh>
      <mesh position={[-7, -0.18, -100]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[8, 400]} />
        <meshLambertMaterial color={sandColor} />
      </mesh>
      {/* Shallow sea band */}
      <mesh position={[18, -0.3, -100]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[14, 400]} />
        <meshLambertMaterial color={seaColor} />
      </mesh>
      <mesh position={[-18, -0.3, -100]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[14, 400]} />
        <meshLambertMaterial color={seaColor} />
      </mesh>
      {/* Distant deep sea */}
      <mesh position={[60, -0.4, -100]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[200, 400]} />
        <meshLambertMaterial color={seaDeep} />
      </mesh>
      <mesh position={[-60, -0.4, -100]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[200, 400]} />
        <meshLambertMaterial color={seaDeep} />
      </mesh>
      {waves.map((w, i) => (
        <mesh
          key={`wv${i}`}
          position={[w.x, -0.25, w.z]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[w.w, 0.3]} />
          <meshLambertMaterial color={waveColor} transparent opacity={0.6} />
        </mesh>
      ))}
      {pebbles.map((p, i) => (
        <mesh key={`pe${i}`} position={[p.x, p.scale * 0.4, p.z]} castShadow>
          <dodecahedronGeometry args={[p.scale, 0]} />
          <meshLambertMaterial color={pebbleColor} />
        </mesh>
      ))}
      {umbrellas.map((u, i) => (
        <group key={`um${i}`} position={[u.x, 0, u.z]} rotation={[u.tilt, 0, 0]}>
          {/* Pole */}
          <mesh castShadow position={[0, 1.0, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 2.0, 6]} />
            <meshLambertMaterial color={woodColor} />
          </mesh>
          {/* Canopy */}
          <mesh castShadow position={[0, 2.0, 0]}>
            <coneGeometry args={[0.95, 0.55, 8]} />
            <meshLambertMaterial color={i % 2 === 0 ? umbrellaRed : umbrellaWhite} />
          </mesh>
          {/* Tip */}
          <mesh position={[0, 2.32, 0]}>
            <sphereGeometry args={[0.06, 6, 6]} />
            <meshLambertMaterial color={woodColor} />
          </mesh>
        </group>
      ))}
      {posts.map((p, i) => (
        <mesh key={`po${i}`} position={[p.x, 0.4, p.z]} castShadow>
          <boxGeometry args={[0.15, 0.8, 0.15]} />
          <meshLambertMaterial color={woodColor} />
        </mesh>
      ))}
      {palms.map((p, i) => (
        <group
          key={`pa${i}`}
          position={[p.x, 0, p.z]}
          rotation={[0, 0, p.tilt]}
          scale={[p.scale, p.scale, p.scale]}
        >
          <mesh position={[0, 1.8, 0]} castShadow>
            <cylinderGeometry args={[0.13, 0.18, 3.6, 5]} />
            <meshLambertMaterial color={trunkColor} />
          </mesh>
          {[0, Math.PI / 2.5, -Math.PI / 2.5, Math.PI, -Math.PI / 1.2].map((rot, j) => (
            <mesh
              key={j}
              position={[Math.sin(rot) * 0.6, 3.6, Math.cos(rot) * 0.6]}
              rotation={[0.3, rot, 0.4]}
              castShadow
            >
              <boxGeometry args={[0.15, 0.05, 1.4]} />
              <meshLambertMaterial color={leafColor} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

// ============ NEON ============
function NeonScenery({ biome }: SceneryProps) {
  const buildingDark = useMemo(() => new THREE.Color("#0a0820"), []);
  const buildingMid = useMemo(() => new THREE.Color("#14102a"), []);
  const windowMagenta = useMemo(() => new THREE.Color("#ff2080"), []);
  const windowCyan = useMemo(() => new THREE.Color("#00ddff"), []);
  const windowYellow = useMemo(() => new THREE.Color("#ffcc00"), []);
  const lampGlow = useMemo(() => new THREE.Color("#ffaa00"), []);
  const lampPole = useMemo(() => new THREE.Color("#22202a"), []);
  const groundDark = useMemo(() => new THREE.Color(biome.groundColor), [biome.groundColor]);
  const palette = useMemo(
    () => [windowMagenta, windowCyan, windowYellow],
    [windowMagenta, windowCyan, windowYellow]
  );

  const buildings = useMemo(() => {
    const items: {
      x: number;
      z: number;
      w: number;
      d: number;
      h: number;
      colorIdx: number;
      glowIdx: number;
    }[] = [];
    for (let i = 0; i < 60; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const w = 3 + seededRandom(i * 7) * 4;
      const d = 3 + seededRandom(i * 11) * 4;
      const h = 6 + seededRandom(i * 13) * 14;
      items.push({
        x: side * (8 + seededRandom(i * 3) * 12),
        z: -i * 11 + seededRandom(i * 5) * 6,
        w,
        d,
        h,
        colorIdx: seededRandom(i * 19) > 0.5 ? 0 : 1,
        glowIdx: Math.floor(seededRandom(i * 23) * palette.length),
      });
    }
    return items;
  }, [palette.length]);

  const lamps = useMemo(() => {
    const items: { x: number; z: number }[] = [];
    for (let i = 0; i < 40; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      items.push({ x: side * 4.2, z: -i * 8 });
    }
    return items;
  }, []);

  return (
    <group>
      {/* Dark asphalt ground */}
      <mesh position={[0, -0.35, -100]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[200, 400]} />
        <meshLambertMaterial color={groundDark} />
      </mesh>
      {buildings.map((b, i) => {
        const color = b.colorIdx === 0 ? buildingDark : buildingMid;
        const glow = palette[b.glowIdx];
        // Window grid: rows × cols of small emissive tiles
        const rows = Math.max(3, Math.floor(b.h / 1.4));
        const cols = Math.max(2, Math.floor(b.w / 1.0));
        const winW = (b.w * 0.85) / cols * 0.55;
        const winH = (b.h * 0.85) / rows * 0.45;
        const colStep = (b.w * 0.85) / cols;
        const rowStep = (b.h * 0.85) / rows;
        const windows: React.ReactNode[] = [];
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            // Skip ~25% of windows for variation (dark windows)
            if (seededRandom(i * 991 + r * 31 + c * 7) < 0.25) continue;
            const wx = -((b.w * 0.85) / 2) + colStep / 2 + c * colStep;
            const wy = -((b.h * 0.85) / 2) + rowStep / 2 + r * rowStep;
            const winGlow = palette[Math.floor(seededRandom(i * 13 + r * 5 + c * 3) * palette.length)];
            windows.push(
              <mesh key={`w${r}_${c}`} position={[wx, wy, b.d / 2 + 0.02]}>
                <planeGeometry args={[winW, winH]} />
                <meshBasicMaterial color={winGlow} />
              </mesh>
            );
          }
        }
        return (
          <group key={`bd${i}`} position={[b.x, b.h / 2, b.z]}>
            <mesh castShadow>
              <boxGeometry args={[b.w, b.h, b.d]} />
              <meshLambertMaterial color={color} />
            </mesh>
            {/* Roof rim glow strip */}
            <mesh position={[0, b.h / 2 - 0.2, b.d / 2 + 0.01]}>
              <boxGeometry args={[b.w * 0.95, 0.18, 0.02]} />
              <meshBasicMaterial color={glow} />
            </mesh>
            {/* Window grid */}
            {windows}
          </group>
        );
      })}
      {/* Distant skyline silhouette for depth */}
      {Array.from({ length: 20 }).map((_, i) => {
        const side = i % 2 === 0 ? 1 : -1;
        const w = 4 + seededRandom(i * 113) * 6;
        const h = 12 + seededRandom(i * 127) * 24;
        const x = side * (45 + seededRandom(i * 131) * 18);
        const z = -i * 28 - 60;
        return (
          <mesh key={`sk${i}`} position={[x, h / 2, z]}>
            <boxGeometry args={[w, h, w]} />
            <meshBasicMaterial color={buildingDark} />
          </mesh>
        );
      })}
      {lamps.map((l, i) => (
        <group key={`lp${i}`} position={[l.x, 0, l.z]}>
          <mesh position={[0, 1.8, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.08, 3.6, 6]} />
            <meshLambertMaterial color={lampPole} />
          </mesh>
          <mesh position={[0, 3.6, 0]}>
            <sphereGeometry args={[0.18, 8, 8]} />
            <meshBasicMaterial color={lampGlow} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// ============ MAIN ============
export default function Background({ biome }: { biome: Biome }) {
  const skyColor = useMemo(() => new THREE.Color(biome.skyTop), [biome.skyTop]);
  const groundColor = useMemo(() => new THREE.Color(biome.groundColor), [biome.groundColor]);
  const renderFullGround = biome.id !== "coast" && biome.id !== "neon";

  return (
    <group>
      <mesh position={[0, -100, 0]}>
        <sphereGeometry args={[200, 16, 8]} />
        <meshBasicMaterial color={skyColor} side={THREE.BackSide} />
      </mesh>
      {renderFullGround && (
        <mesh position={[0, -0.2, -100]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[200, 400]} />
          <meshLambertMaterial color={groundColor} />
        </mesh>
      )}
      {biome.id === "ruins" && <RuinsScenery biome={biome} />}
      {biome.id === "snow" && <SnowScenery />}
      {biome.id === "forest" && <ForestScenery />}
      {biome.id === "coast" && <CoastScenery biome={biome} />}
      {biome.id === "neon" && <NeonScenery biome={biome} />}
    </group>
  );
}
