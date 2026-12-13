import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { appPath } from "@artduo/contracts";
import { entryScripts } from "../../lib/entry-chunks";

test("warm only build-local scripts for the selected entry", t => {
  const root = mkdtempSync(join(tmpdir(), "artduo-manifests-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.deepEqual(entryScripts("gallery", root), []);
  const route = "/gallery/[id]/immersive/page";
  const file = "static/chunks/app" + route + "-abc.js";
  writeFileSync(join(root, "app-build-manifest.json"), JSON.stringify({
    pages: { [route]: [file, file, "static/chunks/framework.js", file + "/../invalid.js"] },
  }));
  writeFileSync(join(root, "react-loadable-manifest.json"), JSON.stringify({
    "artpad/src/index.ts -> ./paint": { files: ["static/chunks/42.js", "https://example.org/a.js", "static/chunks/test.css"] },
    other: { files: ["static/chunks/other.js"] },
  }));
  assert.deepEqual(entryScripts("gallery", root), [appPath("/_next/static/chunks/app/gallery/%5Bid%5D/immersive/page-abc.js")]);
  assert.deepEqual(entryScripts("brush", root), [appPath("/_next/static/chunks/42.js")]);
});
