import { useRef, useEffect, lazy, Suspense } from "react";
import { useGameStore } from "@/stores/gameStore";
import HUD from "@/components/ui/HUD";
import TitleScreen from "@/components/ui/TitleScreen";
import MouseControls from "@/components/ui/MouseControls";
import MilestoneToast from "@/components/ui/MilestoneToast";
import RewardToast from "@/components/ui/RewardToast";
import QuestLogPanel from "@/components/ui/QuestLogPanel";
import BossEncounterOverlay from "@/components/ui/BossEncounterOverlay";
import QuestToast from "@/components/ui/QuestToast";
import AuthChip from "@/components/ui/AuthChip";
import { useSwipeControls } from "@/hooks/useSwipeControls";
import { useGyroControls } from "@/hooks/useGyroControls";

/**
 * Heavy components are code-split so the title-screen first paint stays
 * small. GameScene drags in three.js + R3F + drei + postprocessing
 * (~600KB gzipped); none of it is needed until the player presses Start.
 * Overlays that only show on rare phases are split similarly.
 */
const GameScene = lazy(() => import("@/components/game/GameScene"));
const GameOverScreen = lazy(() => import("@/components/ui/GameOverScreen"));
const PauseOverlay = lazy(() => import("@/components/ui/PauseOverlay"));
const TutorialOverlay = lazy(() => import("@/components/ui/TutorialOverlay"));
const ModeCompleteOverlay = lazy(() => import("@/components/ui/ModeCompleteOverlay"));
const GhostShroudOverlay = lazy(() => import("@/components/ui/GhostShroudOverlay"));
const PodiumOverlay = lazy(() => import("@/components/ui/PodiumOverlay"));

/**
 * SceneLoadingSplash — branded dark splash shown while the (lazy) 3D
 * engine chunk resolves. The idle prefetch usually loads it before the
 * player presses Start, but on slow connections this avoids a raw black
 * flash between the title screen and the running scene.
 */
function SceneLoadingSplash() {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background:
          "radial-gradient(ellipse at center, #2a1810 0%, #1a0e08 70%)",
        color: "#ffd700",
        fontFamily: "'Segoe UI', system-ui, sans-serif",
        letterSpacing: 4,
        fontSize: 14,
        fontWeight: 700,
        textTransform: "uppercase",
        zIndex: 1,
      }}
    >
      <div style={{ opacity: 0.85, animation: "rrSplashPulse 1.4s ease-in-out infinite" }}>
        Preparing the run…
      </div>
      <style>{`
        @keyframes rrSplashPulse {
          0%, 100% { opacity: 0.55; }
          50% { opacity: 1; }
        }
      `}</style>
    </div>
  );
}

export default function GamePage() {
  const phase = useGameStore((s) => s.phase);
  const paused = useGameStore((s) => s.paused);
  const togglePause = useGameStore((s) => s.togglePause);
  const toggleCameraMode = useGameStore((s) => s.toggleCameraMode);
  const tavernMenuOpen = useGameStore((s) => s.tavernMenuOpen);
  const audioRef = useRef<HTMLAudioElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const swipeRef = useSwipeControls(containerRef);
  useGyroControls(swipeRef);

  // Prefetch the 3D engine while the user reads the title screen so the
  // press-to-start feels instant. requestIdleCallback keeps it off the
  // critical path.
  useEffect(() => {
    if (phase !== "title") return;
    const ric =
      (window as Window & {
        requestIdleCallback?: (cb: () => void) => number;
      }).requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 800));
    const id = ric(() => {
      void import("@/components/game/GameScene");
    });
    return () => {
      const cic = (window as Window & {
        cancelIdleCallback?: (id: number) => void;
      }).cancelIdleCallback;
      if (cic) cic(id as number);
      else clearTimeout(id as unknown as number);
    };
  }, [phase]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (phase === "running" && !paused) {
      if (audio.paused) {
        audio.volume = 0.6;
        audio.play().catch(() => {});
      }
    } else if (phase === "running" && paused) {
      audio.pause();
    } else if (phase === "dead" || phase === "completed" || phase === "raceComplete") {
      audio.pause();
    } else if (phase === "title") {
      audio.pause();
      audio.currentTime = 0;
    }
  }, [phase, paused]);

  // Reset audio to start when a new run begins
  useEffect(() => {
    if (phase === "running" && !paused) {
      const audio = audioRef.current;
      if (audio && audio.currentTime === 0) {
        audio.play().catch(() => {});
      }
    }
  }, [phase, paused]);

  // Keyboard: P to pause/resume, V to toggle camera. Skip when a tavern
  // menu is open (its own keys take precedence).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (tavernMenuOpen) return;
      if (e.key === "p" || e.key === "P") {
        if (phase === "running") togglePause();
      } else if (e.key === "v" || e.key === "V") {
        if (phase === "running") toggleCameraMode();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, togglePause, toggleCameraMode, tavernMenuOpen]);

  // Audio is large (~1.5MB wav). preload="none" keeps it off the critical
  // path; the browser fetches it lazily when .play() is first called.
  return (
    <div
      ref={containerRef}
      style={{
        width: "100vw",
        height: "100vh",
        position: "relative",
        overflow: "hidden",
        // Transparent so the body's themed cavern / parchment wash
        // shows through on the title screen. During gameplay the 3D
        // <Canvas> covers this entirely, so no flash either way.
        background: "transparent",
        userSelect: "none",
        touchAction: "none",
      }}
    >
      {/* preload="metadata" lets the browser warm the connection and
       * fetch headers without committing to the full ~1.5MB download.
       * Combined with the idle prefetch + the user-gesture requirement
       * for autoplay, music starts smoothly when a run begins. */}
      <audio
        ref={audioRef}
        src={`${import.meta.env.BASE_URL}audio/background.wav`}
        loop
        preload="metadata"
      />

      {/* GameScene only mounts once the player leaves the title — defers
       * the entire three.js bundle off first paint. The fallback is a
       * branded dark splash so users on slow connections don't see a
       * raw black flash if their click beats the idle prefetch. */}
      {phase !== "title" && (
        <Suspense fallback={<SceneLoadingSplash />}>
          <GameScene swipeRef={swipeRef} />
        </Suspense>
      )}

      {phase === "running" && <HUD />}
      {phase === "running" && <BossEncounterOverlay />}
      {phase === "running" && <MilestoneToast />}
      <RewardToast />
      <QuestToast />
      <QuestLogPanel />
      {phase === "running" && !paused && (
        <Suspense fallback={null}>
          <TutorialOverlay />
        </Suspense>
      )}
      {phase === "running" && !paused && (
        <Suspense fallback={null}>
          <GhostShroudOverlay />
        </Suspense>
      )}
      {phase === "running" && !paused && <MouseControls swipeRef={swipeRef} />}
      {phase === "running" && paused && (
        <Suspense fallback={null}>
          <PauseOverlay />
        </Suspense>
      )}
      {phase === "title" && <TitleScreen />}
      {phase === "dead" && (
        <Suspense fallback={null}>
          <GameOverScreen />
        </Suspense>
      )}
      {phase === "completed" && (
        <Suspense fallback={null}>
          <ModeCompleteOverlay />
        </Suspense>
      )}
      {phase === "raceComplete" && (
        <Suspense fallback={null}>
          <PodiumOverlay />
        </Suspense>
      )}
      {/* Floating top-right auth chip. Optional sign-in for cloud-save
       * / leaderboard groundwork. Game is fully playable signed-out. */}
      {(phase === "title" || phase === "dead" || phase === "completed" || phase === "raceComplete") && (
        <AuthChip />
      )}
    </div>
  );
}
