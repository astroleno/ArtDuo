"use client";

import { useRef, type MouseEvent, type TouchEvent } from "react";

interface Stroke {
  id: number;
  seq: number;
  x: number;
  y: number;
  start: number;
  blocked: boolean;
}

/** Keep swiping on the frame separate from dragging the wall or zooming a
 * detail. Use the ordinary navigation actions so the session stays in sync. */
export function useArtworkSwipe({ enabled, seq, index, count, onPrevious, onNext }: {
  enabled: boolean; seq: number; index: number; count: number;
  onPrevious: () => void; onNext: () => void;
}) {
  const stroke = useRef<Stroke | null>(null);
  const ignoreClickUntil = useRef(0);
  return {
    onTouchStart(event: TouchEvent<HTMLDivElement>) {
      ignoreClickUntil.current = 0;
      const finger = event.touches[0];
      stroke.current = enabled && finger && event.touches.length === 1 && count > 1
        && finger.clientX > 24 && finger.clientX < window.innerWidth - 24
        && (event.target as Element).closest(".immersive-lightbox-trigger")
        ? { id: finger.identifier, seq, x: finger.clientX, y: finger.clientY, start: event.timeStamp, blocked: false }
        : null;
    },
    onTouchMove(event: TouchEvent<HTMLDivElement>) {
      const start = stroke.current, finger = event.touches[0];
      if (!start) return;
      if (event.touches.length !== 1 || finger?.identifier !== start.id) {
        stroke.current = null;
        return;
      }
      const dy = Math.abs(finger.clientY - start.y);
      if (dy > 16 && dy > Math.abs(finger.clientX - start.x)) start.blocked = true;
    },
    onTouchCancel() { stroke.current = null; },
    onTouchEnd(event: TouchEvent<HTMLDivElement>) {
      const start = stroke.current, end = event.changedTouches[0];
      stroke.current = null;
      if (!start || !end || start.id !== end.identifier || event.touches.length) return;
      const dx = end.clientX - start.x, dy = end.clientY - start.y;
      if (Math.hypot(dx, dy) < 14) return; // taps still enter the artwork
      if (event.cancelable) event.preventDefault();
      ignoreClickUntil.current = performance.now() + 450;
      const distance = Math.min(70, Math.max(42, event.currentTarget.clientWidth * .17));
      if (!enabled || start.seq !== seq || start.blocked || event.timeStamp - start.start > 1000
        || Math.abs(dx) < distance || Math.abs(dx) < Math.abs(dy) * 1.55) return;
      if (dx > 0 && index > 0) onPrevious();
      // Reaching the closing is an explicit action, never a stray gesture.
      if (dx < 0 && index < count - 1) onNext();
    },
    onClickCapture(event: MouseEvent<HTMLDivElement>) {
      if (event.detail > 0 && performance.now() < ignoreClickUntil.current) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
  };
}
