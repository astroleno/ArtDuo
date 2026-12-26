import { createHash } from "node:crypto";
import { constants, copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";

const root = realpathSync(fileURLToPath(new URL("../", import.meta.url)));
const sha256 = file => createHash("sha256").update(readFileSync(file)).digest("hex");

// The lock covers file names and bytes. Keep local environment, runtime state,
// unrelated model files and upload receipts outside the restore operation.
function files(base, relative) {
  const name = path.join(base, relative);
  const stat = lstatSync(name);
  if (stat.isFile()) {
    // macOS stores resource forks alongside originals on exFAT. An unrelated
    // hidden file must still change the snapshot digest.
    const file = path.basename(name);
    if (file.startsWith("._") && file.length > 2 && stat.size >= 26 && stat.size <= 65536
      && existsSync(path.join(path.dirname(name), file.slice(2)))
      && readFileSync(name).readUInt32BE(0) === 0x00051607) return [];
    return [relative];
  }
  if (!stat.isDirectory()) throw new Error("Unexpected link or special file: " + relative);
  return readdirSync(name).filter(entry => entry !== ".DS_Store" && !entry.endsWith(".upload.json"))
    .flatMap(entry => files(base, relative + "/" + entry));
}

export function fingerprint(base, relative) {
  const entries = files(base, relative).sort().map(file => [file, sha256(path.join(base, file))]);
  return { entries, digest: createHash("sha256").update(JSON.stringify(entries)).digest("hex") };
}

export function restore(source, target, groups, check) {
  const missing = [];
  for (const [relative, expected] of Object.entries(groups)) {
    const { entries, digest } = fingerprint(source, relative);
    if (digest !== expected) throw new Error("Snapshot mismatch: " + relative);
    if (check) continue;
    for (const [file, hash] of entries) {
      const dest = path.join(target, file);
      let existing = dest;
      while (!existsSync(existing)) existing = path.dirname(existing);
      if (realpathSync(existing) !== existing) throw new Error("Refusing destination link: " + file);
      if (!existsSync(dest)) missing.push([file, hash]);
      else if (sha256(dest) !== hash) throw new Error("Refusing to replace different file: " + file);
    }
  }
  // Validate every source and destination before writing. Copy manifests last
  // so an interrupted initial restore cannot advertise a complete release.
  missing.sort(([a], [b]) => Number(a.endsWith("/manifest.json")) - Number(b.endsWith("/manifest.json")));
  for (const [file, hash] of missing) {
    const dest = path.join(target, file);
    mkdirSync(path.dirname(dest), { recursive: true });
    copyFileSync(path.join(source, file), dest, constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE);
    if (sha256(dest) !== hash) throw new Error("Copy mismatch: " + file);
  }
  return missing.length;
}

function main() {
  const { values } = parseArgs({ args: process.argv.slice(2).filter(arg => arg !== "--"), options: {
    from: { type: "string" }, check: { type: "boolean" }, "with-tests": { type: "boolean" }
  } });
  if (Boolean(values.from) === Boolean(values.check))
    throw new Error("Use --from /trusted/ArtDuo or --check, optionally with --with-tests");
  const lock = JSON.parse(readFileSync(new URL("./release-data.lock.json", import.meta.url), "utf8"));
  const groups = { ...lock.runtime, ...(values["with-tests"] ? lock.tests : {}) };
  const copied = restore(values.check ? root : realpathSync(values.from), root, groups, values.check);
  console.log("Verified " + Object.keys(groups).length + " data groups, copied " + copied + " missing files.");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
