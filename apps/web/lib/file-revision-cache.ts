import { realpathSync, statSync } from "node:fs";

export function fileRevision(files: readonly string[]): string {
  return JSON.stringify(files.map((file) => {
    try {
      const stat = statSync(file, { bigint: true });
      return [file, realpathSync.native(file), stat.dev, stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].map(String);
    } catch { return [file, "unavailable"]; }
  }));
}

/** Cache validated local data, never a caller's mutable copy or a stale file identity. */
export class FileRevisionCache<T> {
  private entries = new Map<string, { files: string[]; revision: string; value: T }>();
  constructor(private readonly capacity = 2) {}

  read(key: string, dependencies: () => string[], load: () => T): T;
  read<S>(key: string, dependencies: () => string[], load: () => T, select: (value: Readonly<T>) => S): S;
  read<S>(key: string, dependencies: () => string[], load: () => T, select?: (value: Readonly<T>) => S): T | S {
    const cached = this.entries.get(key);
    if (cached && fileRevision(cached.files) === cached.revision) {
      this.entries.delete(key);
      this.entries.set(key, cached);
      // A selector is a pure read. Copy its result, not unrelated catalog data.
      return structuredClone(select ? select(cached.value) : cached.value);
    }
    this.entries.delete(key);
    const files = [...new Set(dependencies())];
    const before = fileRevision(files);
    const value = load();
    // A concurrent edit must not turn a mixed read into a reusable snapshot.
    if (fileRevision(files) === before) {
      this.entries.set(key, { files, revision: before, value: structuredClone(value) });
      while (this.entries.size > this.capacity) this.entries.delete(this.entries.keys().next().value!);
    }
    return select ? select(value) : value;
  }
}
