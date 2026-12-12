import { dot, haze, leaf, line, turn, TAU, type Brush, type Tip } from "./brush";

function reflection(t: Tip, s: number) {
  const { rand, colors, c, ground } = t;
  for (let j = 0; j < 33; j++) {
    const y = rand() * s - 0.25,
      x = (rand() - 0.5) * (0.47 + 0.49 * y);
    const col = j % 5 === 0 ? colors[4]! : j % 3 === 0 ? c : j % 7 === 0 ? colors[0]! : ground;
    dot(t, x, y, 0.08 + rand() * 0.43, 0.018 + rand() * 0.081, rand() * 0.29 - 0.14, col, 0.26 + rand() * 0.44);
  }
}
function ring(t: Tip, r: number) {
  const { rand, colors, c } = t;
  for (let j = 0; j < 27; j++) {
    const a = ((j + rand()) * TAU) / 27;
    const x = Math.cos(a) * r,
      y = Math.sin(a) * r * 0.31;
    const l = 0.059 + rand() * 0.26;
    const angle = Math.atan2(Math.cos(a) * 0.31, -Math.sin(a));
    dot(t, x, y + 0.045, l, 0.034, angle, colors[0]!, 0.59);
    dot(t, x, y, l, 0.025 + rand() * 0.02, angle, j % 3 ? c : colors[4]!, 0.81);
  }
}
function petal(t: Tip, j: number) {
  const a = -Math.PI / 2 + Math.sin(j * 2.4) * 1.43;
  const r = 0.88 - 0.021 * j,
    c = j % 3 ? t.c : t.colors[4]!;
  leaf(t, 0, 0, r, a, 0.142, c, 0.13, 0.9);
  leaf(t, 0, 0, r * 0.76, a + 0.15, 0.055, t.colors[4]!, 0.15, 0.72);
  if (j > 15) dot(t, t.rand() * 0.28 - 0.14, -t.rand() * 0.19, 0.046, 0.047, 0, "#f1bb42");
}
export const lilies: Brush = {
  spacing: [0.65, 0.29, 1.76],
  step(t) {
    if (!t.mode) {
      if (!t.i) ring(t, 0.35);
      else {
        const side = t.i % 2 ? 1 : -1;
        turn(t, 0, side * 0.17, 0, 0.44 + t.rand() * 0.49, () => ring(t, 0.75));
      }
    } else if (t.mode === 1) {
      reflection(t, 1.49 * t.force);
    } else {
      turn(t, 0, 0.15, t.rand() * 0.43 - 0.22, 1, () => {
        for (let j = 0; j < 22; j++) {
          const x = t.rand() * 1.2 - 0.6;
          dot(
            t,
            x,
            t.rand() * 0.3 - 0.15,
            0.24 + t.rand() * 0.43,
            0.05 + t.rand() * 0.14,
            0.04,
            j % 3 ? t.colors[0]! : t.colors[1]!,
            0.77,
          );
        }
      });
      for (let i = 0; i < 22; i++) petal(t, i);
    }
  },
  lift(t, i) {
    if (!t.mode && i % 6 === 1) ring(t, 0.48 + 0.048 * i);
    if (t.mode === 1) {
      turn(t, t.rand() - 0.5, i * 0.055, 0, 1, () => {
        t.ctx.scale(1, 0.37);
        haze(t, 0, 0, 0.54, t.c, 0.086);
      });
    }
    if (t.mode === 2 && i < 18) petal(t, 6 + i);
  },
};

function spray(t: Tip, amount: number) {
  for (let j = 0; j < amount; j++) {
    const r = 0.012 + 0.081 * t.rand() ** 3;
    const x = t.rand() * 1.26 - 0.52,
      y = -(t.rand() ** 2) * (0.96 + t.speed * 1.28);
    dot(t, x, y, r + 0.009, r * 1.33 + 0.009, 0.58, t.colors[0]!, 0.78);
    dot(t, x, y, r, r * 1.33, 0.58, t.c);
  }
}
function breaker(t: Tip, k: number) {
  const a = k * 0.184,
    r = 1.19 - 0.03 * k;
  turn(t, 0, 0, t.travel ? t.angle : -0.72, 1, () => {
    const x = Math.sin(a) * r,
      y = 0.96 - Math.cos(a) * r;
    turn(t, x, y, a + 0.21, 1, () => {
      const w = 0.52 * (1 - k * 0.027);
      for (let j = 0; j < 6; j++) {
        const off = j * w * 0.24;
        line(t, -0.21, off, 0.18, off, w * 0.31, t.colors[j % 3]!, 1, 0.13);
      }
      line(t, -0.19, 0, 0.17, 0, w * 0.54, t.c, 1, 0.12);
      if (k % 2 === 0) {
        const extent = 0.35 + t.rand() * 0.58;
        leaf(t, 0, 0.08, extent, -0.85, w * 0.52, t.colors[0]!, 0.47);
        leaf(t, 0, 0.08, extent, -0.85, w * 0.43, t.c, 0.47);
        for (let j = 0; j < 3; j++) {
          const angle = -1.02 + 0.44 * j;
          const len = extent * (0.49 + t.rand() * 0.4),
            sx = extent * 0.52,
            sy = -extent * 0.38;
          line(t, sx, sy, sx + Math.cos(angle) * len, sy + Math.sin(angle) * len, 0.084, t.colors[0]!, 1, -0.39);
          line(t, sx, sy, sx + Math.cos(angle) * len, sy + Math.sin(angle) * len, 0.058, t.c, 1, -0.39);
          dot(t, sx + Math.cos(angle) * len, sy + Math.sin(angle) * len, 0.048, 0.075, angle, t.c);
        }
      }
      spray(t, 3);
    });
  });
}

export const wave: Brush = {
  spacing: [0.132, 0.31, 0.13],
  step(t) {
    turn(t, 0, 0, t.angle, 1, () => {
      if (t.mode === 1) {
        spray(t, 27);
        return;
      }
      const tide = t.mode === 2;
      for (let j = 0; j < (tide ? 8 : 5); j++) {
        const offset = tide ? Math.sin(t.travel * 1.74 + j * 0.45) * 0.147 : 0.043 * Math.cos(t.i * 0.7 + j * 0.78);
        const y = offset + (j - (tide ? 4 : 0)) * (tide ? 0.145 : 0.085) * t.force;
        const c = j % 3 === 0 ? t.c : t.colors[(j % 3) - 1]!;
        line(t, -0.18, y, 0.062, y, tide ? 0.046 : 0.115, c, 0.97);
      }
      if (!tide && t.i % 3 === 0) {
        leaf(t, -0.11, 0.016, 0.48, -0.74, 0.106, t.c, -0.28);
        spray(t, 5);
      }
      if (tide && !t.i) {
        for (let j = 0; j < 5; j++)
          line(t, -0.87, 0.15 * j, 0.76, 0.15 * j, 0.047, j % 2 ? t.c : t.colors[1]!, 0.94, -0.32);
      }
    });
  },
  lift(t, i) {
    if (!t.mode) breaker(t, i);
  },
};
