import { divide, type Cell, type Point, type Stroke } from "./index";
import type { Context, Pen } from "./brush";

// Only subdivide an existing open rectangle. New bars become real boundaries for later gestures.
export function layGrid(ctx: Context, cells: Cell[], stroke: Stroke, colors: string[]): Pen | undefined {
  const { size, mode, color } = stroke;
  const { width: w, height: h } = ctx.canvas;
  const gap = size / 4600,
    interval = 0.054 + size / 740;
  const paint = ([l, t, r, b]: Cell, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(l * w, t * h, (r - l) * w, (b - t) * h);
  };
  let last = stroke.points[0]!;
  const initial = divide(cells, last, mode, gap);
  if (!initial) return;
  paint(initial, mode ? "#19191b" : color);
  const rhythm = [colors[3]!, colors[1]!, colors[3]!, color, colors[0]!, colors[3]!];
  let count = 0,
    axis: 0 | 1 | undefined = mode === 0 ? undefined : mode === 1 ? 1 : 0;
  return {
    move(p) {
      const dx = p[0] - last[0],
        dy = p[1] - last[1];
      if (axis === undefined) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < interval) return;
        axis = Math.abs(dx) > Math.abs(dy) ? 0 : 1;
      }
      const step = axis === 0 ? dx : dy;
      const n = Math.floor(Math.abs(step) / interval);
      if (!n) return;
      const unit = interval / Math.abs(step);
      for (let j = 0; j < n; j++) {
        last = [last[0] + dx * unit, last[1] + dy * unit];
        const stripe = divide(cells, last, axis === 0 ? 2 : 1, gap);
        if (!stripe) continue;
        paint(stripe, "#19191b");
        if (mode === 0) {
          const next: Point = [...last];
          next[axis] += (gap + 0.005) * Math.sign(step);
          const fill = divide(cells, next, 0, 0);
          if (fill) paint(fill, rhythm[count++ % rhythm.length]!);
        }
      }
    },
  };
}
