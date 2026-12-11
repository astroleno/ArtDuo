import { INTERACTION_PREFERENCES_KEY, readMouseMotionPreference } from "./interaction-preferences";

type Destination = "detail" | "wall";
let departure: { id: string; to: Destination; bounds: DOMRect; at: number } | undefined;

function motionAllowed() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  try { return readMouseMotionPreference(localStorage.getItem(INTERACTION_PREFERENCES_KEY)); }
  catch { return true; }
}

export function clearArtworkDeparture() { departure = undefined; }

export function rememberArtworkDeparture(id: string, to: Destination, image: HTMLImageElement | null) {
  departure = undefined;
  if (!image?.naturalWidth || !motionAllowed()) return;
  const bounds = image.getBoundingClientRect();
  if (bounds.width && bounds.height && bounds.bottom > 0 && bounds.top < window.innerHeight) {
    departure = { id, to, bounds, at: performance.now() };
  }
}

/** Animate only after the matching route and its actual image are ready. */
export function arriveAtArtwork(id: string, to: Destination, image: HTMLImageElement) {
  if (departure?.id !== id || departure.to !== to) return;
  const from = departure;
  departure = undefined;
  if (!motionAllowed() || !image.animate || performance.now() - from.at > 12_000) return;
  moveArtworkImage(image, from.bounds, to);
  if (to === "detail") image.closest(".detail-stage")?.querySelector(".detail-copy")?.animate(
    [{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: 100, fill: "backwards" });
}

/** Move the artwork above the mat and wall frame, whose contents are clipped. */
export function moveArtworkImage(image: HTMLImageElement, from: DOMRect, to: Destination | "reader") {
  const rect = image.getBoundingClientRect();
  if (!rect.width || !rect.height || !from.width || !from.height || !image.animate) return;
  if (!image.complete || !image.naturalWidth) return;
  const copy = document.createElement("canvas");
  const ratio = Math.min(1, Math.max(rect.width, from.width) * Math.min(devicePixelRatio, 2) / image.naturalWidth);
  copy.width = Math.max(1, Math.round(image.naturalWidth * ratio));
  copy.height = Math.max(1, Math.round(image.naturalHeight * ratio));
  const context = copy.getContext("2d");
  if (!context) return;
  context.drawImage(image, 0, 0, copy.width, copy.height);
  copy.setAttribute("aria-hidden", "true");
  Object.assign(copy.style, { position: "fixed", left: rect.left + "px", top: rect.top + "px",
    width: rect.width + "px", height: rect.height + "px", maxWidth: "none", maxHeight: "none",
    pointerEvents: "none", objectFit: "contain", zIndex: "2147483646" });
  (image.closest("dialog[open]") ?? document.body).append(copy);
  const x = from.left + from.width / 2 - rect.left - rect.width / 2;
  const y = from.top + from.height / 2 - rect.top - rect.height / 2;
  const timing = { duration: 380, easing: "cubic-bezier(.2,.75,.2,1)" };
  const flight = copy.animate([{ translate: `${x}px ${y}px`, scale: String(from.width / rect.width) },
    { translate: "0px", scale: "1" }], { ...timing, id: "artduo-arrival-" + to });
  image.animate([{ opacity: 0 }, { opacity: 0 }], timing);
  void flight.finished.then(() => copy.remove(), () => copy.remove());
}
