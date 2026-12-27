"use client";

import { useEffect, useRef, useState } from "react";

export function nearGalleryControls(x: number, y: number, width: number, height: number): boolean {
  return x <= 48 || x >= width - 48 || y <= 72 || y >= height - 88;
}

/** Pointer stillness quiets the room; keyboard users and open readers retain controls. */
export function useIdleChrome(enabled: boolean, protectedState: boolean): boolean {
  const [visible, setVisible] = useState(true);
  const keyboard = useRef(false);
  useEffect(() => {
    setVisible(true);
    if (!enabled || protectedState) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const navButton = ".experience-walk-controls button:enabled";
    let mouse: { x: number; y: number } | undefined;
    // Moving between works can briefly protect the controls and restart
    // this effect without generating a new pointerover.
    let hoveringButton = window.matchMedia("(any-hover: hover)").matches && !!document.querySelector(navButton + ":hover");
    const schedule = () => {
      clearTimeout(timer);
      if (keyboard.current || hoveringButton) return;
      timer = setTimeout(() => {
        const focused = document.activeElement;
        if (document.querySelector("dialog[open]") || focused instanceof HTMLElement && focused.matches(":focus-visible")) return;
        // A fast move can land on the wall before the hidden button becomes
        // interactive. Browsers need not emit another pointerover on reveal.
        if (mouse && document.elementFromPoint(mouse.x, mouse.y)?.closest(navButton)) {
          hoveringButton = true;
          return;
        }
        setVisible(false);
      }, 3_000);
    };
    const show = () => { setVisible(true); schedule(); };
    // A visitor can pause over "next" while still looking at the work.
    // Keep that target clickable until they move away, even after a turn.
    const hover = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const target = event.type === "pointerout" ? event.relatedTarget : event.target;
      if (!target) mouse = undefined;
      const next = target instanceof Element && !!target.closest(navButton);
      if (next === hoveringButton) return;
      hoveringButton = next;
      if (next) show();
      else schedule();
    };
    const pointerMove = (event: PointerEvent) => {
      mouse = event.pointerType === "mouse" ? { x: event.clientX, y: event.clientY } : undefined;
      // A target found by hit testing may have no matching pointerout.
      if (hoveringButton) hover(event);
      // Moving over the artwork is a viewing gesture, not a request for chrome.
      const control = event.target instanceof Element ? event.target.closest("button, a, input, summary, [data-gallery-control]") : null;
      if (nearGalleryControls(event.clientX, event.clientY, innerWidth, innerHeight)
        || control && !control.matches(".immersive-lightbox-trigger")) show();
    };
    const pointerDown = (event: PointerEvent) => {
      keyboard.current = false;
      mouse = undefined;
      hoveringButton = event.pointerType === "mouse" && event.target instanceof Element && !!event.target.closest(navButton);
      show();
    };
    const keyDown = () => { keyboard.current = true; clearTimeout(timer); setVisible(true); };
    const focusIn = () => { setVisible(true); schedule(); };
    const visibility = () => { if (document.visibilityState === "visible") show(); else clearTimeout(timer); };
    schedule();
    window.addEventListener("pointermove", pointerMove, { passive: true });
    window.addEventListener("pointerover", hover, { passive: true });
    window.addEventListener("pointerout", hover, { passive: true });
    window.addEventListener("pointerdown", pointerDown, { passive: true });
    window.addEventListener("keydown", keyDown);
    window.addEventListener("focusin", focusIn);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointermove", pointerMove);
      window.removeEventListener("pointerover", hover);
      window.removeEventListener("pointerout", hover);
      window.removeEventListener("pointerdown", pointerDown);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("focusin", focusIn);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [enabled, protectedState]);
  return visible || !enabled || protectedState;
}
