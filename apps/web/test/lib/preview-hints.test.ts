import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import sharp from "sharp";
import { artworkPreviewHint } from "../../lib/artwork-preview";
import { MAX_HINT_BYTES, previewHints, savePreviewHints } from "../../lib/preview-hints";
import { mediaSha256 } from "../../lib/public-media-manifest";

const sample = () => sharp({ create: { width: 320, height: 480, channels: 3, background: "#a64930" } }).webp().toBuffer();

test("a wall hint is a bounded, uncropped WebP", async () => {
  const bytes = Buffer.from(await artworkPreviewHint(await sample()), "base64");
  const { width, height, format } = await sharp(bytes).metadata();
  assert.ok(bytes.length <= MAX_HINT_BYTES);
  assert.equal(format, "webp");
  assert.equal(height, 112);
  assert.equal(width, 75);
});

test("hints are bound to the release, manifest, and requested fingerprints", async t => {
  const root = mkdtempSync(path.join(os.tmpdir(), "artduo-hints-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const catalog = { releaseDir: path.join(root, "data/releases/example"), releaseVersion: "example" };
  mkdirSync(catalog.releaseDir, { recursive: true });
  const filename = path.join(root, ".cache/artduo-derived/preview-hints-v1.json");
  const manifest = path.join(catalog.releaseDir, "public-media-manifest.json");
  writeFileSync(manifest, "pinned");
  const image = await sample(), key = mediaSha256(image), other = mediaSha256("another");
  const text = await artworkPreviewHint(image);
  assert.equal(previewHints(catalog, [key]).size, 0);
  const save = (value: string) => savePreviewHints(root, "example", mediaSha256("pinned"), new Map([[key, value], [other, text]]));
  assert.throws(() => save("data:image/svg+xml,<svg>"), /Invalid/);
  assert.throws(() => save("A".repeat(3000)), /Invalid/);
  save(text);
  const expected = new Map([[key, "data:image/webp;base64," + text]]);
  const first = previewHints(catalog, [key, "missing", key]);
  assert.deepEqual(first, expected);
  first.clear();
  assert.deepEqual(previewHints(catalog, [key]), expected);
  assert.equal(previewHints({ ...catalog, releaseVersion: "other" }, [key]).size, 0);
  writeFileSync(manifest, "changed");
  assert.equal(previewHints(catalog, [key]).size, 0);
  writeFileSync(manifest, "pinned");
  assert.deepEqual(previewHints(catalog, [key]), expected);
  const broken = JSON.parse(readFileSync(filename, "utf8"));
  broken.rows.pop();
  writeFileSync(filename, JSON.stringify(broken));
  assert.equal(previewHints(catalog, [key, other]).size, 0);
  writeFileSync(filename, "partial");
  assert.equal(previewHints(catalog, [key]).size, 0);
  save(text);
  assert.deepEqual(previewHints(catalog, [key]), expected);
});
