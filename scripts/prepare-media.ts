import { copyFileSync, constants, existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { runtimeDirectories } from "../apps/api/src/runtime/environment";
import { isGalleryArtwork } from "../apps/web/lib/artwork-eligibility";
import { artworkPreviewHint, prepareArtworkPreview, readArtworkPreview, PREVIEW_RECIPE } from "../apps/web/lib/artwork-preview";
import { savePreviewHints } from "../apps/web/lib/preview-hints";
import { parsePublicMediaManifest, publicMediaId, mediaSha256 } from "../apps/web/lib/public-media-manifest";
import { loadWebReleaseCatalog } from "../apps/web/lib/release-catalog";
import { resolveReleaseAssetPath } from "../apps/web/lib/release-media-path";
import { fetchPublicImage, readCachedPublicImage } from "../packages/corpus/src/public-image-cache";

async function main() {
  const { values } = parseArgs({ args: process.argv.slice(2).filter(arg => arg !== "--"),
    options: { offline: { type: "boolean" }, from: { type: "string" } } });
  const root = process.cwd();
  const catalog = loadWebReleaseCatalog({ rootDir: root });
  const pictures = catalog.artworks.filter(isGalleryArtwork);
  const manifestPath = path.join(catalog.releaseDir, "public-media-manifest.json");
  const manifest = existsSync(manifestPath) ? parsePublicMediaManifest(JSON.parse(readFileSync(manifestPath, "utf8"))) : undefined;
  if (manifest && (manifest.releaseVersion !== catalog.releaseVersion ||
    manifest.sourceManifestSha256 !== mediaSha256(readFileSync(catalog.manifestPath)))) throw new Error("Wrong release media manifest");
  const assets = new Map(manifest?.assets.map(asset => [asset.id, asset]));
  const stoppedHosts = new Set<string>();
  const hints = new Map<string, string>();
  let failed = 0;
  for (const artwork of pictures) {
    const media = catalog.artworkRecordById.get(artwork.id)!.media;
    const fingerprint = media.sourceAssetFingerprint;
    try {
      if (!fingerprint) throw new Error("Missing source fingerprint");
      const asset = assets.get(publicMediaId("preview", artwork.id));
      if (manifest && (!asset || asset.sourceFingerprint !== fingerprint || asset.recipe !== PREVIEW_RECIPE))
        throw new Error("Missing or stale preview entry");
      if (values.from && !await readArtworkPreview(root, fingerprint)) {
        // Copy only these two derivative files. Never import the source environment or runtime state.
        if (!asset) throw new Error("A locked media manifest is required for offline copy");
        const base = fingerprint.slice(7) + "-" + PREVIEW_RECIPE;
        const dir = path.join(runtimeDirectories(root).state, "artwork-previews");
        const source = path.resolve(values.from, base);
        if (mediaSha256(readFileSync(source + ".webp")) !== asset.sha256) throw new Error("Wrong source preview");
        const meta = JSON.parse(readFileSync(source + ".json", "utf8"));
        if (meta.sha256 !== asset.sha256 || meta.sourceFingerprint !== fingerprint || meta.recipe !== PREVIEW_RECIPE ||
            meta.bytes !== asset.bytes || meta.width !== asset.width || meta.height !== asset.height)
          throw new Error("Wrong source metadata");
        mkdirSync(dir, { recursive: true });
        for (const ext of [".webp", ".json"]) {
          const dest = path.join(dir, base + ext);
          if (!existsSync(dest)) copyFileSync(source + ext, dest, constants.COPYFILE_EXCL);
          else if (!readFileSync(dest).equals(readFileSync(source + ext))) throw new Error("Conflicting destination");
        }
      }
      const preview = await prepareArtworkPreview(root, fingerprint, async () => {
        const remote = media.verifiedRemoteImage;
        if (remote) {
          const cached = readCachedPublicImage(root, remote);
          if (cached) return cached;
          if (values.offline || values.from) throw new Error("Original missing offline");
          const { body } = await fetchPublicImage(remote.url, { stoppedHosts, timeoutMs: 90000 });
          if (body.length !== remote.byteLength) throw new Error("Wrong original size");
          return body;
        }
        const file = resolveReleaseAssetPath(catalog.releaseDir, artwork.imageUrl);
        if (!file) throw new Error("Original missing locally");
        return readFileSync(file);
      });
      if (asset && preview.sha256 !== asset.sha256) throw new Error("Preview does not match pinned media");
      if (asset && !hints.has(fingerprint)) hints.set(fingerprint, await artworkPreviewHint(preview.body));
    } catch (error) {
      failed++;
      console.error(artwork.id, error instanceof Error ? error.message : "preview preparation failed");
    }
  }
  if (!failed && manifest && hints.size) savePreviewHints(root, catalog.releaseVersion, mediaSha256(readFileSync(manifestPath)), hints);
  console.log({ release: catalog.releaseVersion, verified: pictures.length - failed, hints: hints.size, failed });
  if (failed) process.exitCode = 1;
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
