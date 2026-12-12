import { dot, haze, leaf, line, turn, TAU, type Tip, type Brush } from "./brush";

// Alternating warm and cool grains mix optically with pigment read beneath the tip.
export const jatte: Brush = {
  spacing: [0.27, 0.33, 0.66],
  step(t) {
    const { mode, c, rand, colors, ground } = t;
    const pigments =
      mode === 0
        ? [c, ground, c, colors[2], colors[1], c, colors[4], colors[3]]
        : mode === 1
          ? [colors[0], colors[0], colors[1], ground, colors[0], c]
          : [colors[3], "#fdf5c0", c, "#ffeaa0", ground];
    const total = (t.i ? [36, 50, 65] : [128, 134, 140])[mode]!;
    for (let j = 0; j < total; j++) {
      const a = rand() * TAU,
        r = Math.sqrt(rand()) * (0.58 + 0.48 * t.force);
      const x = Math.cos(a) * r,
        y = Math.sin(a) * r;
      const size = (0.015 + rand() * 0.042) * (mode === 2 ? 1.35 : 1);
      const col = pigments[Math.floor(rand() * pigments.length)]!;
      if (mode === 2 && Math.sin(x * 8 + y * 3) + Math.sin(y * 7) < -0.2) continue;
      const px = mode === 1 ? x * 1.45 : x,
        py = mode === 1 ? y * 0.42 - x * 0.26 : y;
      dot(t, px, py, size, size * (1 + rand() * 0.48), 0.53 + rand() * 0.66, col, 0.65 + rand() * 0.34);
    }
  },
};

function blossom(t: Tip, size: number, n: number) {
  const a = n * 2.4;
  const color = n % 4 === 0 ? t.colors[2]! : n % 4 === 1 ? t.colors[4]! : t.c;
  const l = (1.12 - n * 0.024) * size * (0.71 + t.rand() * 0.49);
  leaf(t, 0, 0, l, a, 0.27 * size, color, 0.13, 0.66);
  dot(t, Math.cos(a) * l * 0.78, Math.sin(a) * l * 0.78, 0.24 * size, 0.18 * size, a, color, 0.54);
  if (n > 18) {
    dot(t, 0, 0, 0.13 * size, 0.14 * size, 0, t.colors[0]!, 0.79);
    dot(t, 0.14 * size * Math.sin(a), 0.14 * size * Math.cos(a), 0.04 * size, 0.045 * size, 0, "#ffdc68");
  }
}
function butterfly(t: Tip) {
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + s * (0.83 + i * 0.21),
        l = i < 4 ? 0.87 : 0.61;
      leaf(t, 0, 0, l, a, 0.24, t.colors[0]!, 0, 0.78);
      leaf(t, 0, 0, l * 0.8, a, 0.14, i % 3 ? t.c : t.colors[2]!, 0, 0.89);
      dot(t, Math.cos(a) * l * 0.87, Math.sin(a) * l * 0.87, 0.046, 0.033, a, t.colors[4]!);
    }
    line(t, 0, -0.23, s * 0.2, -0.6, 0.017, t.colors[0]!, 0.98, 0.24 * s);
  }
  dot(t, 0, 0, 0.057, 0.45, 0, t.colors[0]!);
}

export const petals: Brush = {
  spacing: [0.11, 1.27, 1.83],
  step(t) {
    if (!t.mode) {
      turn(t, 0, 0, t.angle, 1, () => {
        line(t, -0.15, 0, 0.02, 0, 0.062 * t.force, t.colors[1]!, 0.96);
        if (t.i && t.i % 6 === 2)
          leaf(t, 0, 0, t.rand() * 0.43 + 0.56, t.i % 12 === 2 ? 1 : -1, 0.155, t.colors[1]!, 0.17, 0.95);
        if (t.i % 14 === 4)
          turn(t, 0, 0.18, 0, 0.63, () => {
            for (let j = 0; j < 25; j++) blossom(t, 0.64, j);
          });
      });
    } else if (t.mode === 1) {
      const size = (0.49 + t.rand() * 0.61) * t.force;
      haze(t, 0, 0, size * 1.31, t.c, 0.57);
      for (let n = 0; n < 25; n++) blossom(t, size, n);
    } else {
      turn(t, 0, 0.37 * Math.sin(t.i), t.rand() * 1.4 - 0.55, 0.53 + t.rand() * 0.58, () => butterfly(t));
      for (let j = 0; j < 19; j++) dot(t, t.rand() * 2 - 1, t.rand() * 2 - 1, 0.022, 0.023, 0, t.colors[4]!, 0.72);
    }
  },
  lift(t, k) {
    if (t.mode) return;
    turn(t, 0, 0, t.travel ? t.angle : -0.8, 1, () => {
      const a = Math.min(12, k) * 0.22;
      const x = Math.sin(a) * 0.84,
        y = (1 - Math.cos(a)) * 0.67;
      if (k < 12)
        line(t, x, y, Math.sin(a + 0.22) * 0.84, (1 - Math.cos(a + 0.22)) * 0.67, 0.053 - k * 0.002, t.colors[1]!);
      else
        turn(t, x, y, 0, 1, () => {
          blossom(t, 0.81, (k - 12) * 2);
          blossom(t, 0.81, (k - 12) * 2 + 1);
        });
    });
  },
};

function ear(t: Tip) {
  const { c, colors, rand } = t;
  line(t, 0.22, 0.8, 0, -0.61, 0.035, colors[0]!, 0.86, -0.096);
  line(t, 0.22, 0.8, 0, -0.61, 0.018, c, 1, -0.096);
  for (let j = 0; j < 12; j++) {
    const s = j % 2 ? 1 : -1,
      y = -0.07 - j * 0.057;
    const x = s * (0.08 + rand() * 0.083);
    line(t, x, y, x * 1.56, y - 0.42, 0.012, colors[4]!, 0.93);
    leaf(t, 0, y, 0.26, -Math.PI / 2 + s * 0.53, 0.067, j % 3 ? c : colors[4]!, s * 0.09, 0.98);
    line(t, 0.021 * s, y, x * 0.9, y - 0.18, 0.011, colors[0]!, 0.65);
  }
}
function cypress(t: Tip, s: number) {
  turn(t, 0, 0, 0, s, () => {
    for (let i = 0; i < 33; i++) {
      const a = 1 - i / 34,
        x = (t.rand() - 0.5) * a * 0.69;
      const y = -i * 0.05;
      leaf(t, x, y, 0.4 + t.rand() * 0.38, -1.6 + x, 0.18 * a + 0.07, t.colors[0]!, 0.25, 0.94);
      leaf(t, x + 0.035, y, 0.33 + t.rand() * 0.38, -1.55 + x, 0.057, i % 3 ? t.colors[1]! : t.c, 0.22, 0.84);
    }
  });
}

function oil(t: Tip, x: number, y: number, a: number, len: number, width: number, c: string, bright: string) {
  leaf(t, x, y, len, a, width, c, 0.095, 0.96);
  const dx = Math.cos(a),
    dy = Math.sin(a);
  for (let j = -2; j <= 2; j++) {
    const z = width * 0.33 * j;
    line(
      t,
      x + dx * len * 0.08 - z * dy,
      y + dy * len * 0.08 + z * dx,
      x + len * 0.92 * dx - z * dy,
      y + len * 0.92 * dy + z * dx,
      width * (0.046 + t.rand() * 0.146),
      j === -1 ? bright : j === 2 ? t.colors[0]! : c,
      0.48,
      0.13,
    );
  }
}
export const wheat: Brush = {
  spacing: [0.32, 0.24, 0.62],
  step(t) {
    if (!t.mode) {
      const wind = t.i ? Math.cos(t.angle) * t.speed * 0.92 : 0.07;
      for (let i = 0; i < (t.i ? 2 : 5); i++) {
        turn(
          t,
          t.rand() * 0.62 - 0.31,
          t.rand() * 0.7 - 0.35,
          wind + t.rand() * 0.39 - 0.21,
          0.61 + t.rand() * 0.6,
          () => ear(t),
        );
      }
    } else if (t.mode === 1) {
      turn(t, 0, 0, t.angle, 1, () => {
        for (let i = 0; i < 6; i++) {
          const y = (i - 3) * 0.17 * t.force;
          oil(
            t,
            -0.48 + t.rand() * 0.3,
            y,
            t.rand() * 0.25 - 0.13,
            0.54 + t.rand() * 0.75,
            0.135 * t.force,
            i % 4 === 1 ? t.ground : t.c,
            t.colors[4]!,
          );
        }
      });
    } else {
      cypress(t, t.i ? 0.4 + t.rand() * 0.23 : 0.95);
    }
  },
  lift(t, i) {
    if (t.mode === 2 && i < 8)
      leaf(
        t,
        0,
        0,
        0.8 + i * 0.08,
        -1.62 + Math.sin(i) * 0.14,
        0.1 - i * 0.008,
        i % 3 ? t.colors[0]! : t.colors[1]!,
        0.12,
        0.86,
      );
  },
};

export const etch: Brush = {
  spacing: [0.105, 0.12, 1.56],
  step(t) {
    const { mode, c, force, rand } = t;
    if (mode === 2) {
      const paper = t.colors[4]!;
      for (let i = 0; i < 71; i++) {
        const a = (i * TAU) / 71,
          len = 0.37 + rand() * 0.77;
        line(t, 0, 0, Math.cos(a) * len, Math.sin(a) * len, i % 2 ? 0.017 : 0.032, i % 2 ? c : paper, 0.94);
      }
      dot(t, 0, 0, 0.159, 0.159, 0, paper);
      return;
    }
    turn(t, 0, 0, t.angle, 1, () => {
      for (let i = t.i ? 0 : -7; i <= (t.i ? 0 : 7); i++) {
        const x = i * 0.105,
          r = (0.68 + rand() * 0.17) * force * (1 - Math.abs(i) * 0.07);
        for (let j = 0; j <= mode; j++) {
          const slant = (j ? -0.65 : 0.65) * r;
          line(t, x - slant + 0.045, -r, x + slant + 0.045, r, 0.039, t.colors[4]!, 0.87, 0.085);
          line(t, x - slant, -r, x + slant, r, 0.048 * (0.8 + 0.2 * force), c, 1, 0.085);
        }
      }
    });
  },
};

function vortex(t: Tip, k: number) {
  turn(t, 0, 0, t.angle, 1, () => {
    const a = k * 0.408,
      r = 1.14 - k * 0.04;
    for (let j = -3; j <= 3; j++) {
      const off = r + 0.079 * j;
      const c = j % 3 === 0 ? t.colors[2]! : j === -1 ? t.colors[4]! : t.c;
      oil(t, Math.sin(a) * off, 0.99 - Math.cos(a) * off, a + 0.14, Math.max(0.119, r * 0.53), 0.059, c, t.colors[4]!);
    }
  });
}
export const starry: Brush = {
  spacing: [0.22, 1.66, 0.23],
  start(t) {
    if (!t.mode) oil(t, -0.4, 0, 0.06, 0.74, 0.147, t.c, t.colors[4]!);
    else starry.step(t);
  },
  step(t) {
    if (t.mode === 1) {
      const r = 0.64 + t.rand() * 0.52;
      haze(t, 0, 0, r * 1.5, t.c, 0.86);
      for (let i = 0; i < 58; i++) {
        const a = i * 2.4,
          d = (0.31 + t.rand() * 0.73) * r;
        oil(t, Math.cos(a) * d, Math.sin(a) * d, a + 1.6, 0.29 * r, 0.058, i % 4 ? t.c : t.colors[2]!, t.colors[4]!);
      }
      dot(t, 0, 0, 0.32 * r, 0.31 * r, 0, t.c);
      dot(t, -0.05, 0, 0.18 * r, 0.2 * r, 0, t.colors[4]!);
    } else
      turn(t, 0, 0, t.angle, 1, () => {
        for (let i = -4; i <= 4; i++) {
          const y = i * 0.096 * t.force;
          const phase = t.travel * 1.37 + y;
          const c = i === 3 ? t.colors[0]! : i === -2 ? t.colors[4]! : i === 1 ? t.colors[2]! : t.c;
          const flow = t.mode === 2 ? 0.43 : 0.063;
          oil(
            t,
            -0.32 + t.rand() * 0.21,
            y + Math.sin(phase) * flow,
            Math.cos(phase) * flow,
            0.21 + t.rand() * 0.46,
            0.051 * t.force,
            c,
            t.colors[4]!,
          );
        }
      });
  },
  lift(t, i) {
    if (!t.mode) vortex(t, i);
  },
};
