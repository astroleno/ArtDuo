import type { Point, Stroke, Cell } from "./index";

export type Context = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;
export const clamp = (x: number) => Math.max(0, Math.min(1, x));
export type Pen = { move: (point: Point) => void; lift?: () => (() => void)[]; impressions?: () => number };

export type Tip = {
  ctx: Context;
  c: string;
  colors: string[];
  ground: string;
  rand: () => number;
  mode: number;
  // Centre and brush radius in canvas pixels, independent of the CSS size.
  x: number;
  y: number;
  radius: number;
  depth: number;
  i: number;
  angle: number;
  speed: number;
  force: number;
  travel: number;
  stride: number;
  // Previous deposit and its normal in the new tip's local coordinates.
  back: Point;
  normal: Point;
  previousWidth: number;
};
export interface Brush {
  spacing: [number, number, number];
  start?: (tip: Tip) => void;
  step: (tip: Tip) => void;
  // A fixed number of deposits after lift. Playback timing never changes the final image.
  lift?: (tip: Tip, frame: number) => void;
}

export function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function dynamics(length: number, elapsed: number, pressure: number, previousSpeed: number) {
  const velocity = clamp((length * 600) / Math.max(4, elapsed));
  const speed = previousSpeed * 0.65 + velocity * 0.35;
  return { speed, force: (1.23 - speed * 0.87) * (0.55 + 0.9 * clamp(pressure)) };
}

// Measure distance in brush radii. Pointer event density controls neither ink quantity nor seed progression.
export function layStroke(
  ctx: Context,
  stroke: Stroke,
  colors: string[],
  brush: Brush,
  surface: (x: number, y: number) => string,
  bounds?: Cell,
): Pen {
  const w = ctx.canvas.width,
    h = ctx.canvas.height;
  const radius = (stroke.size * Math.min(w, h * 1.45)) / 1000;
  const stride = brush.spacing[stroke.mode]!;
  const spacing = Math.max(1.25, radius * stride);
  const tip: Tip = {
    ctx,
    c: stroke.color,
    colors,
    mode: stroke.mode,
    rand: randomSource(stroke.seed ?? 1),
    x: 0, y: 0, radius,
    depth: 0,
    back: [0, 0],
    normal: [0, 1],
    previousWidth: 0,
    i: 0,
    angle: 0,
    travel: 0,
    stride: spacing / radius,
    speed: 0,
    force: 1,
    ground: stroke.color,
  };
  let last = stroke.points[0]!,
    remaining = spacing,
    pointerIndex = 0;
  let previousX = last[0] * w,
    previousY = last[1] * h,
    heading = 0;
  function apply(x: number, y: number, paint: () => void) {
    tip.x = x; tip.y = y;
    tip.depth = y / h;
    tip.ground = surface(x / w, y / h);
    ctx.save();
    if (bounds) {
      const [l, t, r, b] = bounds;
      ctx.beginPath();
      ctx.rect(l * w, t * h, (r - l) * w, (b - t) * h);
      ctx.clip();
    }
    ctx.translate(x, y);
    ctx.scale(radius, radius);
    ctx.lineCap = ctx.lineJoin = "round";
    paint();
    ctx.restore();
  }
  function emit(x: number, y: number) {
    tip.back = [(previousX - x) / radius, (previousY - y) / radius];
    tip.normal = [-Math.sin(heading), Math.cos(heading)];
    previousX = x;
    previousY = y;
    heading = tip.angle;
    apply(x, y, () => (tip.i === 0 && brush.start ? brush.start : brush.step)(tip));
    tip.i++;
  }
  emit(last[0] * w, last[1] * h);
  return {
    move(p) {
      const [dt, pressure] = stroke.dynamics?.[++pointerIndex] ?? [16, 0.5];
      const dx = (p[0] - last[0]) * w,
        dy = (p[1] - last[1]) * h;
      const d = Math.hypot(dx, dy);
      if (!d) return;
      const a = Math.atan2(dy, dx);
      const delta = a - tip.angle;
      tip.angle =
        tip.travel === 0
          ? a
          : tip.angle + Math.atan2(Math.sin(delta), Math.cos(delta)) * (0.45 + 0.55 * clamp(d / spacing));
      const response = dynamics(d / w, dt, pressure, tip.speed);
      tip.force = tip.force * 0.35 + response.force * 0.65;
      tip.speed = response.speed;
      while (remaining <= d) {
        tip.travel += tip.stride;
        emit(last[0] * w + (dx * remaining) / d, last[1] * h + (dy * remaining) / d);
        remaining += spacing;
      }
      remaining -= d;
      last = p;
    },
    lift() {
      if (!brush.lift) return [];
      return Array.from({ length: 26 }, (_, i) => () => apply(last[0] * w, last[1] * h, () => brush.lift!(tip, i)));
    },
  };
}

export function dot(t: Tip, x: number, y: number, rx: number, ry: number, a: number, c: string, alpha = 1) {
  const g = t.ctx;
  g.globalAlpha = alpha;
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, rx, ry, a, 0, TAU);
  g.fill();
}
export function line(
  t: Tip,
  x: number,
  y: number,
  u: number,
  v: number,
  width: number,
  c: string,
  alpha = 1,
  bend = 0,
) {
  const g = t.ctx;
  g.strokeStyle = c;
  g.lineWidth = width;
  g.globalAlpha = alpha;
  g.beginPath();
  g.moveTo(x, y);
  if (bend) g.quadraticCurveTo((x + u) / 2 - (v - y) * bend, (y + v) / 2 + (u - x) * bend, u, v);
  else g.lineTo(u, v);
  g.stroke();
}
// A loaded brush belly, one curved edge, then the tip comes off the paper.
export function leaf(
  t: Tip,
  x: number,
  y: number,
  length: number,
  angle: number,
  width: number,
  c: string,
  bend = 0.1,
  alpha = 1,
) {
  const g = t.ctx,
    dx = Math.cos(angle),
    dy = Math.sin(angle);
  g.globalAlpha = alpha;
  g.fillStyle = c;
  const bow = bend * length;
  g.beginPath();
  g.moveTo(x, y);
  for (const side of [1, -1]) {
    const b = bow + side * width,
      s = side === 1 ? 0.2 : 0.74,
      e = side === 1 ? 0.74 : 0.2;
    g.bezierCurveTo(
      x + dx * length * s - dy * b,
      y + dy * length * s + dx * b,
      x + dx * length * e - dy * b * 0.6,
      y + dy * length * e + dx * b * 0.6,
      x + (side === 1 ? dx * length : 0),
      y + (side === 1 ? dy * length : 0),
    );
  }
  g.fill();
}

export function haze(t: Tip, x: number, y: number, r: number, c: string, opacity: number) {
  const g = t.ctx;
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, c);
  grad.addColorStop(0.55, c + "88");
  grad.addColorStop(1, c + "00");
  g.globalAlpha = opacity;
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

export function turn(t: Tip, x: number, y: number, a: number, scale: number, render: () => void) {
  const g = t.ctx;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.scale(scale, scale);
  render();
  g.restore();
}
