import type { BackgroundSceneRecord, NormalizedPoint, NormalizedRect, NormalizedZone } from "@artduo/contracts";

export interface RoomLayoutInput {
  viewport: { width: number; height: number };
  sceneSize: { width: number; height: number };
  mountZone?: NormalizedZone;
  artworkAspectRatio: number;
  /** Combined mat and border on each edge, outside the artwork image. */
  frameInset?: number;
  navigationHeight?: number;
  plaqueHeight?: number;
  /** Fixed rendered label; hover and focus never change its typography. */
  plaqueSize?: RoomPlaqueSize;
  safeArea?: { top?: number; right?: number; bottom?: number; left?: number };
}

/** All returned bounds are viewport CSS pixels, not normalized scene coordinates. */
export interface RoomRect { x: number; y: number; width: number; height: number }
export interface RoomPlaqueSize { width: number; height: number }

export interface RoomLayout {
  frame: RoomRect;
  frameInset: number;
  plaque: RoomRect;
  plaquePlacement: "right" | "left" | "below";
  compactPlaqueWidth: number;
  mount: RoomRect;
  mobilePlaque: boolean;
  staticFallback: boolean;
}

function pointInside(point: NormalizedPoint, polygon: NormalizedPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]!;
    const b = polygon[j]!;
    if ((a.y > point.y) !== (b.y > point.y) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function polygonInteriorRect(points: NormalizedPoint[]): NormalizedRect | undefined {
  if (points.length < 3) return undefined;
  const minX = Math.min(...points.map((point) => point.x));
  const maxX = Math.max(...points.map((point) => point.x));
  const minY = Math.min(...points.map((point) => point.y));
  const maxY = Math.max(...points.map((point) => point.y));
  let center: NormalizedPoint | undefined;
  let bestDistance = -1;
  for (let y = minY; y <= maxY; y += 1 / 48) {
    for (let x = minX; x <= maxX; x += 1 / 48) {
      const candidate = { x, y };
      if (!pointInside(candidate, points)) continue;
      const distance = Math.min(x - minX, maxX - x, y - minY, maxY - y);
      if (distance > bestDistance) {
        center = candidate;
        bestDistance = distance;
      }
    }
  }
  if (!center) return undefined;
  const base = { x: center.x - (maxX - minX) / 2, y: center.y - (maxY - minY) / 2, width: maxX - minX, height: maxY - minY };
  let low = 0;
  let high = 1;
  for (let i = 0; i < 24; i += 1) {
    const scale = (low + high) / 2;
    const rect = { x: center.x + (base.x - center.x) * scale, y: center.y + (base.y - center.y) * scale, width: base.width * scale, height: base.height * scale };
    const corners = [
      { x: rect.x, y: rect.y }, { x: rect.x + rect.width, y: rect.y },
      { x: rect.x, y: rect.y + rect.height }, { x: rect.x + rect.width, y: rect.y + rect.height },
    ];
    if (corners.every((point) => pointInside(point, points))) low = scale;
    else high = scale;
  }
  return low > 0.05 ? {
    x: center.x + (base.x - center.x) * low,
    y: center.y + (base.y - center.y) * low,
    width: base.width * low,
    height: base.height * low,
  } : undefined;
}

function validNormalizedRect(rect: NormalizedRect | undefined): rect is NormalizedRect {
  return Boolean(rect && [rect.x, rect.y, rect.width, rect.height].every(Number.isFinite)
    && rect.x >= 0 && rect.y >= 0 && rect.width > 0 && rect.height > 0
    && rect.x + rect.width <= 1 && rect.y + rect.height <= 1);
}

export function sceneMountZone(scene: BackgroundSceneRecord | null): NormalizedZone | undefined {
  return scene?.stage_profile.primary_mount_zone;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

/** Measure the actual label at its final width before deciding where to hang it. */
export function roomPlaqueWidth({ width, height }: RoomLayoutInput["viewport"]) {
  const short = height <= 500 && width > height;
  const preferred = short ? clamp(width * .23, 152, 182)
    : Math.max(clamp(width * .53, 176, 208), Math.min(width * .15, 236));
  return Math.max(1, Math.min(Math.round(preferred), width - 40));
}

export function calculateRoomLayout(input: RoomLayoutInput): RoomLayout {
  const { viewport, sceneSize } = input;
  const safe = input.safeArea ?? {};
  const safeLeft = Math.max(0, safe.left ?? 0);
  const safeTop = Math.max(0, safe.top ?? 0) + (input.navigationHeight ?? 72);
  const safeRight = Math.max(0, safe.right ?? 0);
  const safeBottom = Math.max(0, safe.bottom ?? 0) + 24;
  const safeWidth = Math.max(1, viewport.width - safeLeft - safeRight);
  const safeHeight = Math.max(1, viewport.height - safeTop - safeBottom);
  const preferBelow = safeWidth <= 900 && viewport.height >= viewport.width;
  const scale = Math.max(viewport.width / Math.max(sceneSize.width, 1), viewport.height / Math.max(sceneSize.height, 1));
  const offsetX = (viewport.width - sceneSize.width * scale) / 2;
  const offsetY = (viewport.height - sceneSize.height * scale) / 2;
  const zone = input.mountZone;
  let projected: RoomRect | undefined;
  if (zone?.shape === "rect" && validNormalizedRect(zone.rect)) {
    projected = {
      x: offsetX + zone.rect.x * sceneSize.width * scale,
      y: offsetY + zone.rect.y * sceneSize.height * scale,
      width: zone.rect.width * sceneSize.width * scale,
      height: zone.rect.height * sceneSize.height * scale,
    };
  } else if (zone?.shape === "polygon" && zone.points?.every((point) =>
    Number.isFinite(point.x) && Number.isFinite(point.y) && point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1)) {
    const inside = polygonInteriorRect(zone.points);
    if (inside) projected = {
      x: offsetX + inside.x * sceneSize.width * scale,
      y: offsetY + inside.y * sceneSize.height * scale,
      width: inside.width * sceneSize.width * scale,
      height: inside.height * sceneSize.height * scale,
    };
  }
  const x1 = Math.max(safeLeft, projected?.x ?? safeLeft);
  const y1 = Math.max(safeTop, projected?.y ?? safeTop);
  const x2 = Math.min(viewport.width - safeRight, (projected?.x ?? safeLeft + safeWidth) + (projected?.width ?? safeWidth));
  const y2 = Math.min(viewport.height - safeBottom, (projected?.y ?? safeTop + safeHeight) + (projected?.height ?? safeHeight));
  const candidate = { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
  const contentBottom = Math.max(safeTop + 1, viewport.height - Math.max(0, safe.bottom ?? 0) - 88);
  const contentHeight = Math.max(1, contentBottom - safeTop);
  const plaqueWidth = Math.max(1, Math.min(input.plaqueSize?.width ?? 188, safeWidth - 40));
  let plaqueHeight = Math.max(1, Math.min(input.plaqueSize?.height ?? input.plaqueHeight ?? 76, contentHeight));
  let staticFallback = !projected || !Object.values(candidate).every(Number.isFinite) || candidate.width < 96 || candidate.height < 96;
  let mount = staticFallback ? { x: safeLeft, y: safeTop, width: safeWidth, height: safeHeight } : candidate;
  const aspect = Number.isFinite(input.artworkAspectRatio) && input.artworkAspectRatio > 0 ? input.artworkAspectRatio : 1.2;
  const edge = Math.min(clamp(safeWidth * .046, 20, 88), (safeWidth - plaqueWidth) / 2);
  const labelLeft = safeLeft + edge;
  const labelRight = viewport.width - safeRight - edge;
  const sideGap = clamp(safeWidth * .036, 24, 60);
  const stackGap = clamp(contentHeight * .047, 16, 34);

  // The mat lives outside the image. Thin scrolls and panoramas should not
  // lose most of their short edge to the same mat used for a square print.
  function fit(maxWidth: number, maxHeight: number) {
    const width = Math.max(1, maxWidth), height = Math.max(1, maxHeight);
    const shortSide = Math.min(width, height * aspect) / Math.max(1, aspect);
    const inset = clamp(input.frameInset ?? 0, 0, Math.min((Math.min(width, height) - 1) / 2, Math.max(4, shortSide * .12)));
    const imageWidth = Math.min(width - inset * 2, (height - inset * 2) * aspect);
    return { width: imageWidth + inset * 2, height: imageWidth / aspect + inset * 2, inset };
  }
  const result = (frame: RoomRect, frameInset: number, plaque: RoomRect, plaquePlacement: RoomLayout["plaquePlacement"]): RoomLayout => ({
    frame, frameInset, plaque, plaquePlacement, mount, mobilePlaque: plaquePlacement === "below", staticFallback,
    compactPlaqueWidth: Math.min(plaque.width, Math.max(100, Math.min(124, frame.width * .26))),
  });

  const wallHeight = Math.min(mount.y + mount.height, contentBottom) - mount.y;
  if (!preferBelow && wallHeight >= 96) {
    // Reserve space for both the label and the outside margin. Choose the
    // side requiring the least displacement from the wall's optical centre.
    const maxWidth = Math.min(mount.width * .84, safeWidth * .64);
    const maxHeight = Math.min(wallHeight * .82, viewport.height * .55);
    const natural = fit(maxWidth, maxHeight);
    const left = Math.max(labelLeft, mount.x);
    const right = Math.min(labelRight, mount.x + mount.width);
    const space = plaqueWidth + sideGap;
    // A label straddling the photographed corner looks detached. Prefer the
    // projected wall whenever that preserves at least 80% of the frame width.
    const onWall = right - left - space >= natural.width * .8;
    const rightLimit = Math.min(right, (onWall ? right : labelRight) - space);
    const leftLimit = Math.max(left, (onWall ? left : labelLeft) + space);
    const sideWidth = Math.max(rightLimit - left, right - leftLimit);
    // Short landscape screens cannot stack a measured label and a frame.
    // Allow a narrower side-by-side panorama before clipping the label.
    const canStack = contentHeight - plaqueHeight - stackGap >= Math.min(96, contentHeight * .35);
    if (sideWidth >= natural.width * .8 || (!canStack && sideWidth >= 96)) {
      const { width, height, inset } = fit(Math.min(maxWidth, sideWidth), maxHeight);
      const centerX = mount.x + (mount.width - width) / 2;
      const xRight = clamp(centerX, left, rightLimit - width);
      const xLeft = clamp(centerX, leftLimit, right - width);
      const toRight = xRight + width <= rightLimit + .001
        && (xLeft + width > right + .001 || Math.abs(xRight - centerX) <= Math.abs(xLeft - centerX) + .001);
      const x = toRight ? xRight : xLeft;
      const y = mount.y + (wallHeight - height) / 2;
      const labelY = clamp(y + height - plaqueHeight, safeTop, contentBottom - plaqueHeight);
      return result({ x, y, width, height }, inset, {
        x: toRight ? x + width + sideGap : x - space, y: labelY, width: plaqueWidth, height: plaqueHeight,
      }, toRight ? "right" : "left");
    }
  }

  const minimumFrameHeight = Math.min(96, contentHeight * .35);
  let areaHeight = Math.min(mount.y + mount.height, contentBottom - plaqueHeight - stackGap) - mount.y;
  if (areaHeight < minimumFrameHeight) {
    staticFallback = true;
    mount = { x: safeLeft, y: safeTop, width: safeWidth, height: contentHeight };
    plaqueHeight = Math.min(plaqueHeight, Math.max(1, contentHeight - minimumFrameHeight - stackGap));
    areaHeight = Math.max(1, contentHeight - plaqueHeight - stackGap);
  }
  // Hang the frame and label as one group. A wide picture on a tall phone
  // can move down the wall, while the image itself stays inside the mount.
  const { width, height, inset } = fit(Math.min(mount.width * .88, safeWidth - 2 * edge),
    Math.min(areaHeight * .9, viewport.height * .54));
  const x = mount.x + (mount.width - width) / 2;
  const groupHeight = height + stackGap + plaqueHeight;
  const y = clamp(safeTop + (contentHeight - groupHeight) * .40, mount.y, mount.y + areaHeight - height);
  const labelX = width > plaqueWidth + stackGap ? x + width - plaqueWidth : x + (width - plaqueWidth) / 2;
  return result({ x, y, width, height }, inset, {
    x: clamp(labelX, labelLeft, labelRight - plaqueWidth),
    y: y + height + stackGap, width: plaqueWidth, height: plaqueHeight,
  }, "below");
}
