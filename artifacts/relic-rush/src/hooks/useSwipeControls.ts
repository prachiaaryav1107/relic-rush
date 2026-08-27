import { useEffect, useRef } from "react";
import { useGameStore } from "@/stores/gameStore";

export interface SwipeActions {
  left: boolean;
  right: boolean;
  jump: boolean;
  slide: boolean;
}

const MIN_SWIPE_DISTANCE_BASE = 30;

export function useSwipeControls(
  targetRef: React.RefObject<HTMLElement | null>
): React.MutableRefObject<SwipeActions> {
  const swipeRef = useRef<SwipeActions>({
    left: false,
    right: false,
    jump: false,
    slide: false,
  });

  useEffect(() => {
    const el = targetRef.current;
    if (!el) return;

    // ── Touch controls ──────────────────────────────────────────────
    let startX = 0;
    let startY = 0;

    const onTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      startX = touch.clientX;
      startY = touch.clientY;
    };

    const onTouchEnd = (e: TouchEvent) => {
      const touch = e.changedTouches[0];
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);

      // cursorSpeed > 1 → smaller swipes register (twitchier). Inverse-scale
      // the threshold so a 2x sensitivity halves the required swipe length.
      const cursorSpeed = useGameStore.getState().userSettings.cursorSpeed;
      const minDist = MIN_SWIPE_DISTANCE_BASE / Math.max(0.25, cursorSpeed);
      if (absDx < minDist && absDy < minDist) return;

      if (absDx > absDy) {
        if (dx < 0) swipeRef.current.left = true;
        else swipeRef.current.right = true;
      } else {
        if (dy < 0) swipeRef.current.jump = true;
        else swipeRef.current.slide = true;
      }
    };

    const onTouchCancel = () => {
      startX = 0;
      startY = 0;
    };

    // ── Mouse controls ───────────────────────────────────────────────
    // Zones: left 30% → left, right 30% → right,
    //        centre top 50% → jump, centre bottom 50% → slide
    const onMouseDown = (e: MouseEvent) => {
      // Ignore right/middle clicks
      if (e.button !== 0) return;

      const rect = el.getBoundingClientRect();
      const rx = (e.clientX - rect.left) / rect.width;
      const ry = (e.clientY - rect.top) / rect.height;

      if (rx < 0.30) {
        swipeRef.current.left = true;
      } else if (rx > 0.70) {
        swipeRef.current.right = true;
      } else {
        if (ry < 0.50) swipeRef.current.jump = true;
        else swipeRef.current.slide = true;
      }
    };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    el.addEventListener("touchcancel", onTouchCancel, { passive: true });
    el.addEventListener("mousedown", onMouseDown);

    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchCancel);
      el.removeEventListener("mousedown", onMouseDown);
    };
  }, [targetRef]);

  return swipeRef;
}
