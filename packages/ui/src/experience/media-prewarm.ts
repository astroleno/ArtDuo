export interface ConnectionHint { saveData?: boolean; effectiveType?: string }

interface WarmMedia {
  previewUrl: string;
  backgroundUrl?: string;
  depthMapUrl?: string;
}

/** Essential images are loaded by the view. Speculative work stays behind them. */
export function adjacentWarmUrls(next: WarmMedia | undefined, previous: WarmMedia | undefined, { currentBackground, connection, reducedMotion, mouseMotion, lookahead, wallPending }: {
  wallPending?: boolean;
  lookahead?: string;
  currentBackground?: string;
  connection?: ConnectionHint;
  reducedMotion: boolean;
  mouseMotion: boolean;
}): string[] {
  if (connection?.saveData || ["slow-2g", "2g"].includes(connection?.effectiveType ?? "")) return [];
  if (connection?.effectiveType === "3g") return next?.previewUrl ? [next.previewUrl] : [];
  // A painting can be visible long before the lighting textures are ready.
  // Spend the two slots on the route first. Hold decor until the wall settles.
  const previews = [next?.previewUrl, lookahead];
  const urls = wallPending ? previews : [...previews, next?.backgroundUrl, previous?.previewUrl, previous?.backgroundUrl];
  if (!wallPending && !reducedMotion && mouseMotion) urls.push(next?.depthMapUrl, previous?.depthMapUrl);
  return [...new Set(urls.filter((url): url is string => Boolean(url && url !== currentBackground)))];
}

export function createPrewarmQueue<T = void>(load: (url: string) => Promise<T>, concurrency = 2, capacity = 8, dispose?: (resource: T) => void) {
  type Entry = { promise: Promise<boolean>; ready: boolean; resource?: T; waitingSignals?: Set<AbortSignal | undefined> };
  const known = new Map<string, Entry>();
  let retained = new Set<string>();
  const waiting: Array<{ start: () => void; decor: boolean }> = [];
  let active = 0;
  let activeDecor = 0;
  // Keep a lane for the next painting even when wall textures stall. Earlier
  // decor may still be in flight when the visitor advances several times.
  const pump = () => {
    while (active < concurrency && waiting.length) {
      const preview = waiting.findIndex(item => !item.decor);
      if (preview < 0 && activeDecor) return;
      waiting.splice(Math.max(0, preview), 1)[0]!.start();
    }
  };
  const trim = () => {
    for (const [key, cached] of known) {
      if (known.size <= capacity) break;
      if (cached.ready && !retained.has(key)) {
        known.delete(key);
        dispose?.(cached.resource as T);
      }
    }
  };
  return {
    has: (url: string) => known.has(url),
    ready: (url: string) => known.get(url)?.ready === true,
    get(url: string): T | undefined {
      const item = known.get(url);
      if (!item?.ready) return;
      known.delete(url); known.set(url, item);
      return item.resource;
    },
    retain(urls: string[]) { retained = new Set(urls); trim(); },
    warm(url: string, signal?: AbortSignal, sourceUrl = url, decor = false): Promise<boolean> {
      if (!url || signal?.aborted) return Promise.resolve(false);
      const existing = known.get(url);
      if (existing) {
        existing.waitingSignals?.add(signal);
        known.delete(url);
        known.set(url, existing);
        return existing.promise;
      }
      let finish!: (ready: boolean) => void;
      const waitingSignals = new Set([signal]);
      const item: Entry = { promise: new Promise<boolean>(resolve => { finish = resolve; }), ready: false, waitingSignals };
      known.set(url, item);
      waiting.push({ decor, start() {
        item.waitingSignals = undefined;
        if ([...waitingSignals].every(request => request?.aborted)) { known.delete(url); finish(false); return; }
        active++;
        if (decor) activeDecor++;
        void load(sourceUrl).then(resource => { item.resource = resource; item.ready = true; finish(true); }, () => { known.delete(url); finish(false); }).finally(() => {
          active--;
          if (decor) activeDecor--;
          trim();
          pump();
        });
      }});
      pump();
      return item.promise;
    },
  };
}

interface PrewarmedImage { url: string; image: HTMLImageElement }

export async function decodeWarmImage(url: string): Promise<PrewarmedImage> {
  const response = await fetch(url, { credentials: "omit", signal: AbortSignal.timeout(15_000), priority: "low" } as RequestInit);
  if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")) throw new Error("Prewarm image unavailable");
  const blob = await response.blob();
  if (blob.size > 8 * 1024 * 1024) throw new Error("Prewarm image exceeds its memory limit");
  const source = URL.createObjectURL(blob);
  const image = new Image();
  image.decoding = "async";
  image.src = source;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([image.decode(), new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("Prewarm decode deadline exceeded")), 5_000);
    })]);
    if (!image.naturalWidth) throw new Error("Prewarm image is empty");
    return { url: source, image };
  } catch (error) { URL.revokeObjectURL(source); image.removeAttribute("src"); throw error; }
  finally { clearTimeout(timer); }
}

// The visible painting uses an anonymous <img>. Give speculative previews
// the same request identity so the browser can adopt a still-pending load.
// Converting a fetch to a blob midway through a turn also used to invalidate
// the current decode proof and restart the reveal.
export async function decodeRoomImage(url: string): Promise<PrewarmedImage> {
  if (!url.includes("/artduo-artwork/")) return decodeWarmImage(url);
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.decoding = "async";
  image.fetchPriority = "low";
  image.src = url;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([image.decode(), new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("Preview deadline exceeded")), 15_000);
    })]);
    if (!image.naturalWidth) throw new Error("Preview is empty");
    return { url, image };
  } catch (error) {
    image.removeAttribute("src");
    throw error;
  } finally { clearTimeout(timer); }
}

export const experiencePrewarm = createPrewarmQueue(decodeRoomImage, 2, 12, resource => {
  resource.image.removeAttribute("src");
  if (resource.url.startsWith("blob:")) URL.revokeObjectURL(resource.url);
});

export function experienceImageSource(url: string): string { return experiencePrewarm.get(url)?.url ?? url; }
