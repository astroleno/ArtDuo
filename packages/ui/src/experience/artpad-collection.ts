import { isWork, planEncounter, type Encounter, type MotifBank, type Stroke, type Work } from "@artduo/artpad";
import type { ExhibitionSnapshot } from "./types";

const recentKey = "artduo.artpad.recent.v1";
function recent() {
  try {
    const parsed = JSON.parse(localStorage.getItem(recentKey) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isWork).slice(-5) : [];
  } catch { return []; }
}

export function rememberWork(work: Work) {
  try { localStorage.setItem(recentKey, JSON.stringify([...recent().filter(id => id !== work), work].slice(-5))); }
  catch { /* The drawing surface does not require persistence. */ }
}

export function exhibitionWork(snapshot: ExhibitionSnapshot): Encounter | undefined {
  const id = snapshot.curationId ?? snapshot.exhibitionId;
  const key = "artduo.artpad.visit.v1." + id;
  const ids = snapshot.units.map(unit => unit.artwork.id);
  if (!ids.length) return;
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    if (isWork(saved?.work) && Number.isInteger(saved.after) && saved.after > 0 && saved.after <= ids.length) return saved;
  } catch { /* Reconstruct the seeded choice. */ }
  const energy = snapshot.stages.length ? snapshot.stages.reduce((sum, stage) => sum+stage.arousal, 0) / snapshot.stages.length : .5;
  const chosen = planEncounter(id, snapshot.query, ids, energy, recent());
  try { localStorage.setItem(key, JSON.stringify(chosen)); } catch { /* Optional. */ }
  return chosen;
}

export interface Creation {
  id: string;
  work: Work;
  paper?: boolean;
  savedAt: number;
  strokes: Stroke[];
  tools?: {
    bank: MotifBank;
    style?: Work;
    slot: number;
    print: "single" | "cycle" | undefined;
    mode: number;
    color: string;
    size: number;
  };
  preview: string;
}

// Keep drawings on this origin. A failed transaction never replaces a saved piece.
function collection<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("artduo.artpad", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("creations", { keyPath: "id" });
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      try {
        const tx = db.transaction("creations", mode);
        const job = run(tx.objectStore("creations"));
        tx.oncomplete = () => resolve(job.result);
        tx.onabort = () => reject(tx.error);
      } catch (e) { reject(e); }
      finally { db.close(); }
    };
  });
}

export function saveCreation(item: Creation) {
  return collection("readwrite", store => store.put(item));
}
export function removeCreation(id: string) {
  return collection("readwrite", store => store.delete(id));
}
export async function listCreations(): Promise<Creation[]> {
  const rows: Creation[] = await collection("readonly", store => store.getAll());
  return rows.filter(row => isWork(row.work) && Array.isArray(row.strokes) && row.preview.startsWith("data:image/jpeg;"))
    .sort((a,b) => b.savedAt - a.savedAt);
}
