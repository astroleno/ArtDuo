import { isWork, works } from "@artduo/artpad";
import { appPath } from "@artduo/contracts";
import { preload } from "react-dom";
import type { ExperienceUnit } from "./types";

// Match the editor's direct Image requests. No scans for a gallery visit.
export function preloadPainting(piece: unknown, from: unknown) {
  const donor = isWork(from) ? from : undefined;
  const work = piece === "paper" ? donor ?? "starry" : piece;
  if (!isWork(work)) return false;
  for (const id of new Set([work, donor])) {
    if (id) preload(appPath("/artpad/" + works[id].file), { as:"image", fetchPriority:"high" });
  }
  return true;
}

// React shares the same hint between the server stream and a client-side
// return to the preface, including a restored, reordered first room.
export function preloadFirstRoom({ previewUrl, backgroundUrl, backgroundUrlSmall }: ExperienceUnit["media"]) {
  const image = { as: "image", crossOrigin: "anonymous", fetchPriority: "high" } as const;
  preload(previewUrl, image);
  if (backgroundUrl) preload(backgroundUrl, {
    ...image, imageSrcSet: roomImageSrcSet(backgroundUrl, backgroundUrlSmall), imageSizes: ROOM_IMAGE_SIZES,
  });
}

/** Both variants preserve the photographed room's complete projection. */
export const ROOM_IMAGE_SIZES = "(max-width: 767px) 960px, 1600px";

export function roomImageSrcSet(url?: string, smallUrl?: string): string | undefined {
  if (!url) return undefined;
  const small = smallUrl ?? (url.startsWith("/") && !url.startsWith("//") && url.endsWith("-1600.webp") ? url.replace(/-1600\.webp$/u, "-960.webp") : undefined);
  return small ? `${small} 960w, ${url} 1600w` : undefined;
}

export function roomImageCandidate(url: string, viewportWidth: number, pixelRatio = 1, smallUrl?: string): string {
  return viewportWidth <= 767 && pixelRatio <= 1 && roomImageSrcSet(url, smallUrl)
    ? smallUrl ?? url.replace(/-1600\.webp$/u, "-960.webp") : url;
}
