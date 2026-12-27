import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { WebReleaseCatalog } from "./release-catalog";
import { FileRevisionCache } from "./file-revision-cache";
import { mediaSha256 } from "./public-media-manifest";

// Optional, local build output. No image processing on the request path.
// Full preview decoding still owns readiness, retry and viewing history.
export const MAX_HINT_BYTES = 1600;
const file = (root: string) => path.join(root, ".cache", "artduo-derived", "preview-hints-v1.json");
const cache = new FileRevisionCache<Map<string, string>>();
const fingerprint = /^sha256:[a-f0-9]{64}$/u;

function validHint(data: string) {
  if (typeof data !== "string" || data.length > Math.ceil(MAX_HINT_BYTES / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/u.test(data)) return false;
  const bytes = Buffer.from(data, "base64");
  return bytes.length <= MAX_HINT_BYTES && bytes.length >= 20 && bytes.toString("ascii", 0, 4) === "RIFF"
    && bytes.readUInt32LE(4) === bytes.length - 8 && bytes.toString("ascii", 8, 12) === "WEBP";
}

/** Record only derivatives of previews already matched to the release manifest. */
export function savePreviewHints(root: string, release: string, mediaManifest: string, hints: Map<string, string>) {
  if (!fingerprint.test(mediaManifest) || !hints.size) throw new TypeError("Missing media binding");
  const rows = [...hints].sort(([a], [b]) => a.localeCompare(b));
  for (const [key, data] of rows) if (!fingerprint.test(key) || !validHint(data)) throw new TypeError("Invalid preview hint");
  const body = { release, mediaManifest, rows };
  const filename = file(root), temporary = filename + "." + randomUUID();
  mkdirSync(path.dirname(filename), { recursive: true, mode: 0o700 });
  writeFileSync(temporary, JSON.stringify({ ...body, checksum: mediaSha256(JSON.stringify(body)) }), { mode: 0o600, flag: "wx" });
  renameSync(temporary, filename);
}

/** Read a handful of data URIs, never the whole index, into the client snapshot.
 * An incomplete deployment, mismatched release or corrupt hint is a soft miss. */
export function previewHints(catalog: Pick<WebReleaseCatalog, "releaseDir" | "releaseVersion">, keys: string[]) {
  const empty = new Map<string, string>();
  if (!catalog.releaseDir || !keys.length) return empty;
  const filename = file(path.resolve(catalog.releaseDir, "../../.."));
  const manifest = path.join(catalog.releaseDir, "public-media-manifest.json");
  try {
    return cache.read(filename + ":" + catalog.releaseVersion, () => [filename, manifest], () => {
      if (statSync(filename).size > 4_000_000 || statSync(manifest).size > 8_000_000) return empty;
      const { release, mediaManifest, rows, checksum } = JSON.parse(readFileSync(filename, "utf8"));
      if (release !== catalog.releaseVersion || !Array.isArray(rows) || mediaSha256(readFileSync(manifest)) !== mediaManifest
        || checksum !== mediaSha256(JSON.stringify({ release, mediaManifest, rows }))) return empty;
      const result = new Map<string, string>();
      for (const [key, data] of rows) {
        if (!fingerprint.test(key) || result.has(key) || !validHint(data)) return empty;
        result.set(key, "data:image/webp;base64," + data);
      }
      return result;
    }, hints => new Map(keys.flatMap(key => hints.has(key) ? [[key, hints.get(key)!] as const] : [])));
  } catch { return empty; }
}
