export interface ArtworkMemory {
  id: string;
  title: string;
  note: string;
  detail?: string;
  image: string;
  href: string;
  savedAt: number;
}

const prefix = "artduo:artwork-memory:v1:";

// Separate keys let tabs save different works without overwriting a collection.
export function saveArtworkMemory(storage: Storage, memory: ArtworkMemory) {
  storage.setItem(prefix + memory.id, JSON.stringify(memory));
}

export function removeArtworkMemory(storage: Storage, id: string) {
  storage.removeItem(prefix + id);
}

export function readArtworkMemories(storage: Storage): ArtworkMemory[] {
  const memories: ArtworkMemory[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(prefix)) continue;
    try {
      const item = JSON.parse(storage.getItem(key) ?? "null");
      if (!item || key !== prefix + item.id || typeof item.title !== "string" || typeof item.note !== "string"
        || typeof item.image !== "string" || typeof item.href !== "string" || !Number.isFinite(item.savedAt) || !Number.isFinite(new Date(item.savedAt).getTime())
        || !/^\/(?:ArtDuo\/)?gallery\/[^/?#\\]+\/immersive\?/u.test(item.href)) continue;
      memories.push(item);
    } catch { /* One damaged entry should not hide the other artworks. */ }
  }
  return memories.sort((a, b) => b.savedAt - a.savedAt);
}
