import { appPath } from "@artduo/contracts";
import { saveArtworkMemory, type ArtworkMemory } from "./artwork-memories";

export const currentGallery = "https://aitoshuu.art";
export const previousGalleries = ["https://tongye.me", "https://aitoshuu.me"];
export const transferType = "artduo:copy-memories:1";

// A gallery transfer only carries local saved routes. Reconstruct the preview
// from the work, so a message cannot introduce an arbitrary remote resource.
export function transferredMemory(value: unknown): ArtworkMemory | undefined {
  if (!value || typeof value !== "object") return;
  const { id, title, note, href, savedAt, detail } = value as ArtworkMemory;
  if (typeof id !== "string" || id.length > 500 || typeof title !== "string" || title.length > 2000
    || typeof note !== "string" || note.length > 1000 || typeof href !== "string" || href.length > 16000
    || !Number.isSafeInteger(savedAt) || savedAt < 1 || !Number.isFinite(new Date(savedAt).getTime())) return;
  try {
    const path = appPath("/gallery/local/immersive");
    const url = new URL(href, currentGallery);
    const params = url.searchParams;
    const work = params.get("artworkId"), release = params.get("releaseVersion");
    const key = JSON.parse(id);
    if (!href.startsWith(path + "?") || url.pathname !== path || url.origin !== currentGallery || url.hash
      || !Array.isArray(key) || key.length !== 2 || typeof key[0] !== "string" || key[1] !== work || key[0] !== params.get("curationId")
      || !work || !/^[\w-]+$/u.test(work) || !release || !/^[\w.-]+$/u.test(release)
      || params.get("phase") !== "walk" || params.get("view") !== "experience"
      || !/^[a-f0-9]{64}$/u.test(params.get("curationId") ?? "") || params.get("recipeVersion") !== "experience-v2"
      || !params.get("query")) return;
    const clean = new URLSearchParams();
    for (const field of ["query", "view", "releaseVersion", "recipeVersion", "phase", "artworkId", "curationId", "route"]) {
      if (params.has(field)) clean.set(field, params.get(field)!);
    }
    return { id, title, note, savedAt, href: path + "?" + clean,
      detail: typeof detail === "string" ? detail.slice(0, 100) : undefined,
      image: appPath("/artduo-artwork/" + work + "?previewVersion=1&releaseVersion=" + release) };
  } catch { return; }
}

export function copyMemories(storage: Storage, existing: ArtworkMemory[], values: unknown) {
  const known = new Set(existing.map(m => m.id));
  let copied = 0, skipped = 0;
  if (!Array.isArray(values)) throw new TypeError("Invalid gallery");
  for (const value of values) {
    const item = transferredMemory(value);
    if (!item) { skipped++; continue; }
    if (known.has(item.id)) continue;
    saveArtworkMemory(storage, item);
    known.add(item.id);
    copied++;
  }
  return { copied, skipped };
}
