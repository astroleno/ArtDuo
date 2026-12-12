import { loadPainter, works, type Work } from "@artduo/artpad";
import { appPath } from "@artduo/contracts";
import { createPrewarmQueue, decodeWarmImage, type ConnectionHint } from "./media-prewarm";

const path = (work: Work) => appPath("/artpad/" + works[work].file);

export function canWarmArtpad(connection?: ConnectionHint) {
  return !connection?.saveData && !["slow-2g", "2g", "3g"].includes(connection?.effectiveType ?? "");
}

async function direct(url: string) {
  const image = new Image();
  image.fetchPriority = "high";
  image.src = url;
  await image.decode();
  return image;
}

// The viewing queue can evict an image while turning a page. Keep the one
// selected scan separately, and share its blob URL with DOM images and CSS.
export function createArtLoader(decode = decodeWarmImage, fallback = direct) {
  const selected = createPrewarmQueue(decode, 1, 1, scan => URL.revokeObjectURL(scan.url));
  async function load(work: Work) {
    const url = path(work);
    if (selected.has(url)) {
      await selected.warm(url);
      const scan = selected.get(url);
      if (scan) return scan.image;
    }
    return fallback(url);
  }
  return {
    async warm(work: Work) {
      const url = path(work);
      selected.retain([url]);
      return selected.warm(url);
    },
    load,
    url: (work: Work) => selected.get(path(work))?.url ?? path(work),
    // While a fetch is pending the hidden frame must not issue a competing
    // <img> request. The painter becoming ready renders the decoded URL.
    drawingUrl: (work: Work) => selected.has(path(work)) ? selected.get(path(work))?.url : path(work),
  };
}
const scans = createArtLoader();
export const { load: loadArt, url: artUrl, drawingUrl } = scans;

function allowed() {
  const connection = (navigator as Navigator & { connection?: ConnectionHint }).connection;
  return !document.hidden && navigator.onLine && canWarmArtpad(connection);
}

export function prepareBrushes() {
  if (allowed()) void loadPainter().catch(() => {});
}

export function prepareArtpad(work: Work) {
  if (!allowed()) return;
  void scans.warm(work);
  void loadPainter().catch(() => {});
}
