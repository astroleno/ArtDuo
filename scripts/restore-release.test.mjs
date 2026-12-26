import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fingerprint, restore } from "./restore-release.mjs";

function fixture(t) {
  const root = realpathSync(mkdtempSync(path.join(tmpdir(), "artduo-restore-")));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const source = path.join(root, "source"), target = path.join(root, "target");
  mkdirSync(path.join(source, "data"), { recursive: true });
  mkdirSync(target);
  writeFileSync(path.join(source, "data/a"), "original");
  writeFileSync(path.join(source, "data/manifest.json"), "{}");
  writeFileSync(path.join(source, "data/media.upload.json"), "local receipt");
  return { source, target, groups: { data: fingerprint(source, "data").digest } };
}

test("restoring a pinned snapshot is repeatable and excludes upload receipts", t => {
  const { source, target, groups } = fixture(t);
  assert.equal(restore(source, target, groups), 2);
  assert.equal(restore(source, target, groups), 0);
  assert.equal(restore(target, target, groups, true), 0);
  assert.equal(existsSync(path.join(target, "data/media.upload.json")), false);
});

test("corruption and existing edits abort before any copy", t => {
  const { source, target, groups } = fixture(t);
  mkdirSync(path.join(target, "data"));
  const manifest = path.join(target, "data/manifest.json");
  writeFileSync(manifest, "local");
  assert.throws(() => restore(source, target, groups), /Refusing to replace/);
  assert.equal(readFileSync(manifest, "utf8"), "local");
  assert.equal(existsSync(path.join(target, "data/a")), false);
  writeFileSync(path.join(source, "data/a"), "changed");
  assert.throws(() => restore(source, target, groups), /Snapshot mismatch/);
});

test("links cannot redirect a restore", t => {
  const { source, target, groups } = fixture(t);
  symlinkSync(source, path.join(target, "data"), "dir");
  assert.throws(() => restore(source, target, groups), /destination link/);
  symlinkSync(target, path.join(source, "data/link"), "dir");
  assert.throws(() => restore(source, target, groups), /Unexpected link/);
});

test("ignore paired AppleDouble metadata but reject an ordinary hidden file", t => {
  const { source, target, groups } = fixture(t);
  const metadata = Buffer.alloc(4096);
  metadata.writeUInt32BE(0x00051607);
  writeFileSync(path.join(source, "data/._a"), metadata);
  assert.equal(restore(source, target, groups), 2);
  assert.ok(!existsSync(path.join(target, "data/._a")));
  writeFileSync(path.join(source, "data/._a"), "unexpected file");
  assert.throws(() => restore(source, target, groups), /Snapshot mismatch/);
});
