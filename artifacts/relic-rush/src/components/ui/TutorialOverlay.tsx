import { useEffect, useMemo, useRef, useState } from "react";
import { useGameStore } from "@/stores/gameStore";

/**
 * First-run "demo" overlay.
 *
 * Shows distance-driven coaching bubbles for the very first run after a fresh
 * install (or after the player explicitly replays the tutorial from the title
 * screen). Designed to dramatically reduce early-quit churn from confused new
 * players: people abandon games they don't understand within 30 seconds.
 *
 * Steps are tied to distance milestones so they appear right when the player
 * needs them. The final step auto-dismisses after a brief pause and persists
 * the "seen" flag so subsequent runs are unobstructed.
 *
 * **Mandatory text + optional voiceover**
 * The text bubble is always shown so the tutorial works in muted/silent
 * environments (mobile auto-mute, accessibility screen-readers, focused
 * offices, etc). A small "🔊 Voice on/off" toggle on the bubble enables
 * Web-Speech-API narration of each step's title + body. The preference is
 * persisted in localStorage so it survives reloads. Falls back gracefully
 * if `speechSynthesis` is unavailable (e.g. SSR / older browsers).
 *
 * **Layout — never hide the feature**
 * All step bubbles are docked to the very TOP of the screen (above the
 * action area), centered, with a capped width. The player ship sits near
 * center-bottom and obstacles enter from the upper-middle horizon: parking
 * the bubble in the top strip leaves the entire gameplay area visible
 * regardless of step.
 */

interface Step {
  /** Distance (m) at which to show this step. */
  at: number;
  /** Distance (m) at which to auto-advance past this step. */
  until: number;
  title: string;
  body: string;
}

/**
 * STEPS — default coaching script (Solo / Race / Multiplayer / Boss).
 *
 * Every step lists every supported control: keyboard, swipe, AND tap, so
 * the same tutorial covers mobile, desktop keyboard, and mouse/touchpad
 * users without forking. Final steps cover the new chrome (camera toggle,
 * pause, breather stretches, mad bull, emote chat).
 */
const STEPS: Step[] = [
  {
    at: 0,
    until: 40,
    title: "Switch lanes",
    body: "Keyboard: A/D or ← →. Touch: swipe left/right. Mouse: click the left/right side of the screen.",
  },
  {
    at: 40,
    until: 90,
    title: "Jump",
    body: "Keyboard: Space / W / ↑. Touch: swipe up. Mouse: click the top of the screen. Leap over low obstacles.",
  },
  {
    at: 90,
    until: 160,
    title: "Slide",
    body: "Keyboard: S / ↓. Touch: swipe down. Mouse: click the bottom of the screen. Slide under arches.",
  },
  {
    at: 160,
    until: 280,
    title: "Grab power-ups",
    body: "Glowing orbs grant Ghost, Speed, Magnet, or Shield. They save lives.",
  },
  {
    at: 280,
    until: 380,
    title: "Watch the sky",
    body: "Hit a glowing jump pad or catch a UFO to launch into a high-speed sky run.",
  },
  {
    at: 380,
    until: 480,
    title: "Camera & pause",
    body: "Press V to flip between 1st-person and 3rd-person view. Press Esc to pause anytime.",
  },
  {
    at: 480,
    until: 600,
    title: "Breather stretches",
    body: "Every 1000m the world bathes in warm light for 200m — a calm window to catch your breath. Then the run ramps back up.",
  },
  {
    at: 600,
    until: 720,
    title: "Beware the bull",
    body: "Once per run a mad bull charges from ahead or behind. Switch lanes fast — Ghost or aerial-boost passes you straight through it.",
  },
  {
    at: 720,
    until: 860,
    title: "You've got this",
    body: "Every meter scores. Tap the chat bubble (top-right) to emote with bots. Good luck, runner!",
  },
];

/**
 * EXPLORE_STEPS — chill-mode tutorial. Players in explore mode don't need
 * the dodge/jump/slide drilldown the same way (no game-over), but they
 * absolutely need to learn about taverns, the no-fail behaviour, and the
 * breather.
 */
const EXPLORE_STEPS: Step[] = [
  {
    at: 0,
    until: 60,
    title: "Welcome to Explore",
    body: "No game-over here. Bumps just give you a brief shield. Wander, sightsee, take it easy.",
  },
  {
    at: 60,
    until: 140,
    title: "Move around",
    body: "Same controls: A/D or arrows or swipe to switch lanes. Space/W/↑ to jump. S/↓ to slide.",
  },
  {
    at: 140,
    until: 260,
    title: "Look for taverns",
    body: "Cosy timber lodges (🍻) appear in the side lanes every ~250m. Side lanes never block the path — you can run past anytime.",
  },
  {
    at: 260,
    until: 400,
    title: "Stop in for a drink",
    body: "When you're near a tavern, press E (or tap the glowing button) to enter. Pick from 4 free drinks and 4 free foods — each grants a buff.",
  },
  {
    at: 400,
    until: 540,
    title: "Menu shortcuts",
    body: "In the tavern menu, keys 1–8 pick items instantly. Esc walks past without ordering.",
  },
  {
    at: 540,
    until: 700,
    title: "Breather stretches",
    body: "Every 1000m the world warms with sunset light for 200m. Pure vibes — relax, sip, watch the world roll by.",
  },
];

const TUTORIAL_DISMISS_AT = 860;
const VOICE_PREF_KEY = "relicRush.tutorial.voice.v1";

/** Read the persisted voice-on preference. Defaults to OFF so we never
 *  surprise the user with audio on a fresh install. */
function loadVoicePref(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(VOICE_PREF_KEY) === "1";
  } catch {
    return false;
  }
}

function saveVoicePref(on: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(VOICE_PREF_KEY, on ? "1" : "0");
  } catch {
    // ignore (private mode / quota)
  }
}

/** True if this browser exposes the Web Speech Synthesis API. */
function hasSpeech(): boolean {
  return typeof window !== "undefined" && typeof window.speechSynthesis !== "undefined";
}

export default function TutorialOverlay() {
  const phase = useGameStore((s) => s.phase);
  const distance = useGameStore((s) => s.distance);
  const tutorialActive = useGameStore((s) => s.tutorialActive);
  const completeTutorial = useGameStore((s) => s.completeTutorial);
  const selectedRunMode = useGameStore((s) => s.selectedRunMode);
  // Pick the script that matches the active run mode. Explore mode swaps
  // in tavern/chill-vibe coaching; everything else uses the default
  // dodge/jump/slide flow.
  const activeSteps = selectedRunMode === "explore" ? EXPLORE_STEPS : STEPS;
  const [dismissed, setDismissed] = useState(false);
  const [voiceOn, setVoiceOn] = useState<boolean>(() => loadVoicePref());
  // Track which step has already been spoken so we don't re-narrate every
  // frame (useFrame-driven distance updates trigger many renders).
  const spokenStepRef = useRef<string | null>(null);

  // Persist completion once the player runs past the tutorial range.
  useEffect(() => {
    if (!tutorialActive) return;
    if (phase !== "running") return;
    if (distance >= TUTORIAL_DISMISS_AT) {
      completeTutorial();
    }
  }, [tutorialActive, phase, distance, completeTutorial]);

  // Reset local dismiss flag when a new tutorial run starts.
  useEffect(() => {
    if (phase === "running" && tutorialActive) {
      setDismissed(false);
      spokenStepRef.current = null;
    }
  }, [phase, tutorialActive]);

  const step = useMemo<Step | null>(() => {
    if (!tutorialActive) return null;
    if (phase !== "running") return null;
    if (dismissed) return null;
    if (distance >= TUTORIAL_DISMISS_AT) return null;
    return activeSteps.find((s) => distance >= s.at && distance < s.until) ?? null;
  }, [tutorialActive, phase, distance, dismissed, activeSteps]);

  // Speak the current step exactly once per step transition. Cancels any
  // in-flight utterance so rapid step changes don't queue up overlapping
  // narration.
  useEffect(() => {
    if (!voiceOn || !step || !hasSpeech()) return;
    const stepKey = `${step.at}-${step.title}`;
    if (spokenStepRef.current === stepKey) return;
    spokenStepRef.current = stepKey;
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(`${step.title}. ${step.body}`);
      utter.rate = 1.05;
      utter.pitch = 1.0;
      utter.volume = 0.9;
      synth.speak(utter);
    } catch {
      // ignore — non-fatal, text remains visible
    }
  }, [voiceOn, step]);

  // Always cancel any pending speech when the tutorial closes (game over,
  // skip, pause-then-quit, etc). Otherwise the bubble disappears but the
  // narrator keeps reading into the next screen.
  useEffect(() => {
    if (step) return;
    if (!hasSpeech()) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
    spokenStepRef.current = null;
  }, [step]);

  // Cleanup on unmount — same reason as above, plus React StrictMode safety.
  useEffect(() => {
    return () => {
      if (!hasSpeech()) return;
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    };
  }, []);

  const toggleVoice = () => {
    setVoiceOn((prev) => {
      const next = !prev;
      saveVoicePref(next);
      // If turning OFF mid-utterance, stop immediately. If turning ON, the
      // current step will be re-narrated by the speak effect above (the
      // spokenStepRef is reset so the guard doesn't suppress it).
      if (!next && hasSpeech()) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      } else if (next) {
        spokenStepRef.current = null;
      }
      return next;
    });
  };

  if (!step) return null;

  const speechSupported = hasSpeech();

  return (
    <div
      style={{
        position: "absolute",
        // Pinned to the very top so the bubble never overlaps the player
        // (center-bottom) or the obstacle approach lane (upper-middle and
        // below). The HUD score chip lives at top:16/left:16, so we sit
        // beside it horizontally centered.
        top: 12,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        // Wrapper itself is non-interactive so taps fall through to the
        // canvas; the bubble re-enables pointer events for its buttons.
        pointerEvents: "none",
        zIndex: 8,
        padding: "0 16px",
      }}
    >
      <div
        style={{
          pointerEvents: "auto",
          // Cap width to a slim banner — the goal is "always readable, never
          // a wall." The bubble is also semi-transparent so anything that
          // happens to render under it remains partially visible.
          maxWidth: 520,
          width: "100%",
          background: "rgba(8,16,30,0.82)",
          border: "2px solid rgba(124,224,255,0.55)",
          boxShadow: "0 0 22px rgba(124,224,255,0.3), 0 4px 14px rgba(0,0,0,0.5)",
          borderRadius: 14,
          padding: "10px 14px 12px",
          color: "#eaf6ff",
          fontFamily: "'Segoe UI', sans-serif",
          textAlign: "center",
          animation: "rrTutPulse 1.6s ease-in-out infinite",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            marginBottom: 4,
          }}
        >
          <div
            style={{
              fontSize: 10,
              letterSpacing: 3,
              color: "#7ce0ff",
              textTransform: "uppercase",
              flex: 1,
              textAlign: "left",
            }}
          >
            Tutorial · {Math.min(activeSteps.length, activeSteps.indexOf(step) + 1)}/{activeSteps.length}
          </div>
          {/* Voice toggle (optional). Hidden entirely if the browser has
              no SpeechSynthesis support — text still works. */}
          {speechSupported && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleVoice();
              }}
              onPointerDown={(e) => e.stopPropagation()}
              aria-label={voiceOn ? "Turn voiceover off" : "Turn voiceover on"}
              title={voiceOn ? "Voiceover ON — click to mute" : "Voiceover OFF — click to enable"}
              style={{
                background: voiceOn ? "rgba(124,224,255,0.22)" : "rgba(255,255,255,0.06)",
                color: voiceOn ? "#7ce0ff" : "#aaa",
                border: `1px solid ${voiceOn ? "rgba(124,224,255,0.55)" : "rgba(255,255,255,0.18)"}`,
                borderRadius: 6,
                padding: "3px 9px",
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: 1.5,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              {voiceOn ? "🔊 VOICE ON" : "🔇 VOICE OFF"}
            </button>
          )}
        </div>
        {/* TITLE + BODY are always rendered — text is the mandatory layer
            so deaf, muted, or audio-disabled players get the full lesson. */}
        <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 3 }}>
          {step.title}
        </div>
        <div style={{ fontSize: 12.5, color: "#cfe6ff", lineHeight: 1.35 }}>
          {step.body}
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            setDismissed(true);
            completeTutorial();
            if (hasSpeech()) {
              try {
                window.speechSynthesis.cancel();
              } catch {
                // ignore
              }
            }
          }}
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            marginTop: 6,
            background: "transparent",
            color: "#7ce0ff99",
            border: "1px solid rgba(124,224,255,0.3)",
            borderRadius: 8,
            padding: "3px 12px",
            fontSize: 10.5,
            letterSpacing: 2,
            textTransform: "uppercase",
            cursor: "pointer",
          }}
        >
          Skip tutorial
        </button>
      </div>
      <style>{`
        @keyframes rrTutPulse {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-2px); }
        }
      `}</style>
    </div>
  );
}
