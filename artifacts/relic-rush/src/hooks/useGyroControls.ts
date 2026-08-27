import { useEffect } from "react";
import type { SwipeActions } from "@/hooks/useSwipeControls";
import { useGameStore } from "@/stores/gameStore";

/**
 * Gyro / device-tilt controls (smartphones).
 *
 * Maps the device's pitch (front-back tilt) and roll (side-to-side tilt) to
 * the same SwipeActions consumed by Player.tsx, so the rest of the game is
 * blissfully unaware of input source. Active only when the user enabled
 * gyroEnabled in settings AND the device exposes deviceorientation.
 *
 *   pitch forward (top of phone tilts down) → slide
 *   pitch back    (top of phone tilts up)   → jump
 *   roll left  (phone tilts left)           → lane-left
 *   roll right (phone tilts right)          → lane-right
 *
 * We use a calibrated baseline (the orientation at the moment gyro was
 * enabled) and a debounce so a single decisive tilt fires once, not on
 * every frame. Re-calibrates whenever the user toggles gyro back on.
 */

const TILT_THRESHOLD = 18; // degrees from baseline before we fire
const REPEAT_DEBOUNCE_MS = 350;

export function useGyroControls(swipeRef: React.MutableRefObject<SwipeActions>): void {
  const gyroEnabled = useGameStore((s) => s.userSettings.gyroEnabled);

  useEffect(() => {
    if (!gyroEnabled) return;
    if (typeof window === "undefined") return;
    if (typeof window.DeviceOrientationEvent === "undefined") return;

    let baseBeta: number | null = null;
    let baseGamma: number | null = null;
    let lastFire = 0;

    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      // First sample = baseline (whatever pose the player is holding right now).
      if (baseBeta === null || baseGamma === null) {
        baseBeta = e.beta;
        baseGamma = e.gamma;
        return;
      }
      const dBeta = e.beta - baseBeta;
      const dGamma = e.gamma - baseGamma;
      const now = performance.now();
      if (now - lastFire < REPEAT_DEBOUNCE_MS) return;

      // Pick the dominant axis so a slight twist doesn't register as both
      // a lane swap AND a jump on the same frame.
      if (Math.abs(dBeta) > Math.abs(dGamma)) {
        if (dBeta > TILT_THRESHOLD) {
          swipeRef.current.slide = true;
          lastFire = now;
        } else if (dBeta < -TILT_THRESHOLD) {
          swipeRef.current.jump = true;
          lastFire = now;
        }
      } else {
        if (dGamma > TILT_THRESHOLD) {
          swipeRef.current.right = true;
          lastFire = now;
        } else if (dGamma < -TILT_THRESHOLD) {
          swipeRef.current.left = true;
          lastFire = now;
        }
      }
    };

    // iOS 13+ requires an explicit permission grant. We attempt it silently;
    // if it throws (no user gesture yet) we just skip and the listener won't
    // fire — the user can re-enable gyro after their first tap on the page.
    type OrientationCtor = typeof DeviceOrientationEvent & {
      requestPermission?: () => Promise<"granted" | "denied">;
    };
    const Ctor = window.DeviceOrientationEvent as OrientationCtor;
    if (typeof Ctor.requestPermission === "function") {
      Ctor.requestPermission()
        .then((res) => {
          if (res === "granted") window.addEventListener("deviceorientation", onOrient);
        })
        .catch(() => {
          // user-gesture required — silently no-op.
        });
    } else {
      window.addEventListener("deviceorientation", onOrient);
    }

    return () => {
      window.removeEventListener("deviceorientation", onOrient);
    };
  }, [gyroEnabled, swipeRef]);
}
