import { readFileSync } from "node:fs";
import { join } from "node:path";
import { appPath } from "@artduo/contracts";

type Entry = "gallery" | "brush";
const known = new Map<Entry,string[]>();

// Only static scripts from this particular build. Prefetching the gallery
// route itself would submit a request, spend quota and affect recent history.
export function entryScripts(entry: Entry, dist?: string): string[] {
  if (!dist && process.env.NODE_ENV !== "production") return [];
  if (!dist && known.has(entry)) return known.get(entry)!;
  const root = dist ?? join(process.cwd(), process.env.ARTDUO_DIST_DIR || ".next");
  try {
    const files: string[] = [];
    if (entry === "gallery") {
      const manifest = JSON.parse(readFileSync(join(root, "app-build-manifest.json"), "utf8"));
      for (const route of ["page","loading","error"]) {
        for (const file of manifest.pages["/gallery/[id]/immersive/" + route] ?? []) {
          if (file.startsWith("static/chunks/app/gallery/[id]/immersive/")) files.push(file);
        }
      }
    } else {
      const manifest = JSON.parse(readFileSync(join(root, "react-loadable-manifest.json"), "utf8"));
      for (const key of Object.keys(manifest)) {
        if (key.endsWith("artpad/src/index.ts -> ./paint")) files.push(...manifest[key].files);
      }
    }
    const urls = [...new Set(files)].filter(file =>
      /^static\/chunks\/[\w./[\]-]+\.js$/u.test(file) && !file.includes("..")
    ).map(file => appPath("/_next/" + file.split("/").map(encodeURIComponent).join("/")));
    if (!dist) known.set(entry, urls);
    return urls;
  } catch {
    // The normal route and dynamic import still work on other bundlers.
    return [];
  }
}
