import { clamp, dot, haze, leaf, line, TAU, turn, type Brush, type Tip } from "./brush";

// A bundle of hairs follows the tangent. Dry gaps widen with both speed and distance.
function dry(t: Tip, width: number) {
  const { rand, c, force, travel, speed } = t;
  const r = width * force * (0.94 + 0.13 * Math.sin(travel * 2));
  const dry = clamp(travel / 14 + speed * 0.47);
  turn(t, 0, 0, t.angle, 1, () => {
    if (dry < 0.78) line(t, -t.stride * 1.25, 0, 0, 0, r * 1.45, c, 0.74 - dry * 0.8);
    for (let j = -7; j <= 7; j++) {
      if (rand() < dry * (0.28 + (0.49 * Math.abs(j)) / 7)) continue;
      const y = (r * (j + rand() * 0.48)) / 7;
      line(
        t,
        -t.stride * (1 + rand() * 0.5),
        y,
        rand() * 0.06,
        y + r * (rand() - 0.5) * 0.14,
        r * (0.07 + rand() * 0.16),
        c,
        0.24 + rand() * 0.67,
      );
    }
  });
}

function wingPair(t: Tip, heron: boolean) {
  const white = heron ? t.colors[4]! : t.c;
  const ink = heron ? t.c : t.colors[0]!;
  const flap = 0.23 + t.rand() * 0.78;
  for (const s of [-1, 1]) {
    for (let i = 0; i < (heron ? 8 : 2); i++) {
      const a = -Math.PI / 2 + s * (flap + i * 0.073);
      leaf(t, 0, 0, (1 - i * 0.046) * (0.93 + t.rand() * 0.15), a, heron ? 0.085 : 0.043, white, s * 0.24, 0.9);
    }
    line(t, 0, 0, s * Math.sin(flap), -Math.cos(flap), 0.025, ink, 0.85, s * 0.37);
  }
  if (heron) {
    leaf(t, -0.43, 0.08, 0.88, -0.18, 0.146, white);
    line(t, -0.4, 0.09, -0.89, 0.19, 0.024, ink);
    line(t, 0.22, 0, 0.57, -0.14, 0.068, white, 1, -0.71);
    dot(t, 0.57, -0.14, 0.12, 0.08, -0.1, white);
    dot(t, 0.61, -0.16, 0.026, 0.024, 0, "#221714");
    leaf(t, 0.63, -0.14, 0.35, -0.1, 0.037, ink);
  }
}
function twig(t: Tip, side: number, scale: number) {
  turn(t, 0, 0, 0, scale, () => {
    line(t, 0, 0, side * 0.22, 0.72, 0.024, t.colors[1]!, 0.82, -side * 0.16);
    for (let n = 0; n < 4; n++) {
      const s = n % 2 ? 1 : -1;
      leaf(
        t,
        side * 0.08 * n,
        0.17 * n,
        0.36 + t.rand() * 0.45,
        1.32 + s * 0.43,
        0.045 + t.rand() * 0.025,
        n % 3 === 0 ? t.colors[2]! : t.c,
        s * 0.14,
        0.76,
      );
    }
  });
}
export const willow: Brush = {
  spacing: [0.11, 0.09, 1.85],
  start(t) {
    if (t.mode === 2) {
      wingPair(t, true);
      return;
    }
    leaf(t, -0.05, 0.07, 0.3, -0.65, 0.09, t.c);
  },
  step(t) {
    if (t.mode === 2) {
      turn(t, 0, -t.rand() * 0.55, t.angle * 0.16, 0.48 + t.rand() * 0.44, () => wingPair(t, true));
      return;
    }
    dry(t, t.mode ? 0.21 : 0.046);
    if (!t.mode && t.i % 8 === 2) twig(t, t.rand() > 0.5 ? 1 : -1, 0.64 + t.rand() * 0.7);
  },
  lift(t, i) {
    if (t.mode === 2) return;
    if (t.mode === 1) {
      if (!i && !t.travel)
        turn(t, 0, 0, -0.55, 1, () => {
          for (let k = 0; k < 25; k++)
            line(
              t,
              -0.72,
              k * 0.019,
              0.65 + t.rand() * 0.36,
              k * 0.019 - 0.21,
              0.009 + t.rand() * 0.02,
              t.c,
              0.65,
              0.1,
            );
        });
      return;
    }
    const a = t.travel ? t.angle : -0.5;
    const pos = (k: number) =>
      [Math.cos(a) * k * 0.089 + 0.13 * Math.sin(k / 5), Math.sin(a) * k * 0.078 + 0.0037 * k * k] as const;
    const [x, y] = pos(i + 1);
    line(t, ...pos(i), x, y, 0.055 * (1 - i / 31), t.c, 0.87);
    if (i % 5 === 3) turn(t, x, y, 0, 1, () => twig(t, i % 2 ? 1 : -1, 0.95 - i * 0.018));
  },
};

function bambooSpray(t: Tip, a: number) {
  turn(t, 0, 0, a, 1, () => {
    line(t, 0, 0, 1, -0.37, 0.035, t.c, 0.82, 0.19);
    for (let i = 0; i < 7; i++) {
      const s = i % 2 ? 1 : -1;
      const x = i * 0.14;
      leaf(
        t,
        x,
        -x * x * 0.37,
        0.53 + t.rand() * 0.63,
        -0.35 + s * (0.2 + t.rand() * 0.8),
        0.078 + t.rand() * 0.084,
        t.c,
        s * 0.24,
        0.54 + t.rand() * 0.46,
      );
    }
  });
}
export const bamboo: Brush = {
  spacing: [0.092, 0.9, 0.4],
  start(t) {
    if (t.mode === 1) bambooSpray(t, -0.58);
    else if (t.mode === 2) haze(t, 0, 0, 0.55, t.c, 0.83);
    else dot(t, 0, 0, 0.17, 0.068, 0, t.c);
  },
  step(t) {
    if (t.mode === 1) {
      leaf(t, 0, 0, 0.9 + t.rand() * 0.89, t.angle + (t.i % 2 ? 1 : -1) * 0.62, 0.147 * t.force, t.c, 0.28, 0.89);
      return;
    }
    if (t.mode === 2) {
      haze(t, 0, 0, 0.96 * t.force, t.c, 0.51);
      for (let j = 0; j < 12; j++) haze(t, t.rand() - 0.5, t.rand() - 0.5, 0.16 + t.rand() * 0.31, t.c, 0.115);
      return;
    }
    const joint = t.i % 18;
    const r = (0.137 + 0.022 * Math.cos((joint * TAU) / 18)) * (0.76 + 0.24 * t.force);
    const previous = t.previousWidth || r;
    const [x, y] = t.back,
      [nx, ny] = t.normal;
    const u = -Math.sin(t.angle),
      v = Math.cos(t.angle);
    const g = t.ctx;
    // The stalk is a single ribbon. The shared edges keep the shading continuous on bends.
    const shade = g.createLinearGradient(-r * u, -r * v, r * u, r * v);
    shade.addColorStop(0, t.c + "ee");
    shade.addColorStop(0.27, t.c + "a7");
    shade.addColorStop(0.67, t.c + "69");
    shade.addColorStop(1, t.c + "dc");
    g.fillStyle = shade;
    g.beginPath();
    g.moveTo(x - previous * nx, y - previous * ny);
    g.lineTo(-r * u, -r * v);
    g.lineTo(r * u, r * v);
    g.lineTo(x + previous * nx, y + previous * ny);
    g.closePath();
    g.fill();
    for (const z of [-1, -0.84, -0.75, 0.36, 0.89]) {
      line(t, x + previous * nx * z, y + previous * ny * z, r * u * z, r * v * z, 0.012, t.c, 0.23 + t.rand() * 0.36);
    }
    t.previousWidth = r;
    turn(t, 0, 0, t.angle, 1, () => {
      if (joint === 0) {
        line(t, 0, -r * 1.47, 0, r * 1.47, 0.066, t.c, 0.95, 0.19);
        const dir = t.i % 36 ? 1 : -1;
        line(t, 0, 0, 0.34, dir * 0.38, 0.054, t.c);
        turn(t, 0.34, dir * 0.38, dir * 1.12, 0.78, () => bambooSpray(t, 0));
      }
    });
  },
  lift(t, i) {
    if (t.mode === 2) {
      const a = i * 2.4;
      haze(t, 0.49 * Math.cos(a), 0.49 * Math.sin(a), 0.42 + t.rand() * 0.22, t.c, 0.16);
      dot(t, 0.84 * Math.cos(a), 0.84 * Math.sin(a), 0.032 * t.rand(), 0.027, 0, t.c, 0.42);
      return;
    }
    if (t.mode !== 0) return;
    if (!t.travel) {
      if (i === 0) {
        for (let j = -6; j <= 6; j++) line(t, j * 0.025, 0.47, 0.23 + j * 0.021, -1.01, 0.027, t.c, 0.47 + j * 0.05);
        line(t, 0.035, -0.98, 0.45, -0.93, 0.064, t.c, 1, -0.1);
      }
    }
    const a = (t.travel ? t.angle : -1.36) + 0.58,
      s = i / 25;
    turn(t, t.travel ? 0 : 0.22, t.travel ? 0 : -1, a, 1, () => {
      line(t, s * 0.98, s * s * 0.29, (s + 0.05) * 0.98, (s + 0.05) ** 2 * 0.29, 0.03 * (1.2 - s), t.c, 0.83);
      if (i % 5 === 2)
        leaf(
          t,
          s,
          s * s * 0.29,
          0.66 + t.rand() * 0.5,
          (i % 2 ? 1 : -1) * (0.45 + t.rand() * 0.46),
          0.1,
          t.c,
          0.25,
          0.8,
        );
    });
  },
};

function pine(t: Tip, s: number) {
  turn(t, 0, 0, t.rand() * 0.12 - 0.06, s, () => {
    line(t, 0, 0, 0.06, -1.37, 0.034, t.c, 0.92, 0.09);
    for (let i = 0; i < 17; i++) {
      const side = i % 2 ? 1 : -1;
      const y = -0.43 - i * 0.058,
        x = side * (1 - i / 18) * (0.3 + t.rand() * 0.33);
      line(t, 0, y - 0.11, x, y, 0.027, t.c, 0.73, 0.2);
      for (let j = 0; j < 11; j++) {
        const a = t.rand() * Math.PI;
        line(t, x, y, x + 0.139 * Math.cos(a), y - t.rand() * 0.16 * Math.sin(a), 0.012, t.c, 0.79);
      }
    }
  });
}
function ridge(t: Tip, x: number, y: number, s: number, alpha: number) {
  const g = t.ctx,
    c = t.c;
  const grad = g.createLinearGradient(x, y, x, y + 1.32 * s);
  grad.addColorStop(0, c);
  grad.addColorStop(0.32, c + "6a");
  grad.addColorStop(1, c + "00");
  g.globalAlpha = alpha;
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(x - s, y + 0.6 * s);
  g.quadraticCurveTo(x - 0.15 * s, y + 0.22 * s, x, y);
  g.quadraticCurveTo(x + 0.15 * s, y + 0.36 * s, x + s, y + 0.77 * s);
  g.lineTo(x + s, y + 1.4 * s);
  g.lineTo(x - s, y + 1.4 * s);
  g.fill();
  for (let i = 0; i < 9; i++) {
    const off = (t.rand() - 0.5) * 0.54 * s;
    line(t, x + off, y + Math.abs(off), x + off + 0.13, y + s * (0.32 + t.rand() * 0.5), 0.013, c, alpha * 0.5, 0.16);
  }
}
export const mist: Brush = {
  spacing: [0.18, 0.36, 0.25],
  step(t) {
    if (t.mode === 0) {
      ridge(t, 0, -t.rand() * 0.095, t.i === 0 ? 1.25 : 0.8 + t.rand() * 0.33, t.i === 0 ? 0.64 : 0.19);
    } else if (t.mode === 1) {
      pine(t, (0.32 + t.depth) * (0.39 + t.rand() * 0.83));
    } else {
      turn(t, 0, t.rand() * 0.23, 0, 1, () => {
        t.ctx.scale(1.75, 0.45);
        haze(t, 0, 0, 1.37, t.colors[4]!, 0.6);
        haze(t, 0, -0.23, 0.97, t.c, 0.23);
      });
    }
  },
  lift(t, i) {
    if (t.mode === 0 && i % 5 === 0) ridge(t, (i - 12) * 0.109, 0.25 + t.rand() * 0.31, 0.53, 0.17);
    if (t.mode === 2)
      turn(t, (i - 10) * 0.12, Math.sin(i * 0.3) * 0.19, 0, 0.56, () => {
        t.ctx.scale(1, 0.31);
        haze(t, 0, 0, 1, t.colors[4]!, 0.24);
      });
  },
};

function roof(t: Tip) {
  for (let i = 0; i < 3; i++) {
    const x = i * 0.47 - 0.63,
      y = t.rand() * 0.4;
    line(t, x, y, x, y + 0.34, 0.02, t.c);
    line(t, x + 0.44, y, x + 0.44, y + 0.34, 0.024, t.c);
    line(t, x, y + 0.34, x + 0.44, y + 0.34, 0.015, t.c);
    for (let j = 0; j < 6; j++) line(t, x - 0.1, y + j * 0.025, x + 0.55, y + j * 0.025, 0.016, t.c, 0.92, 0.21);
    line(t, x - 0.1, y, x + 0.21, y - 0.21, 0.021, t.c);
    line(t, x + 0.55, y, x + 0.21, y - 0.21, 0.021, t.c);
    for (let j = 0; j < 3; j++) line(t, x + 0.1 + j * 0.042, y + 0.2, x + 0.1 + j * 0.042, y + 0.34, 0.023, t.c);
  }
}
export const geese: Brush = {
  spacing: [0.91, 0.38, 1.23],
  step(t) {
    if (t.mode === 0) {
      turn(t, 0, Math.sin(t.i * 1.4) * 0.25, Math.sin(t.angle) * 0.36, 0.23 + t.rand() * 0.26, () =>
        wingPair(t, false),
      );
    } else if (t.mode === 1) {
      if (!t.i) {
        dot(t, 0, 0, 0.63, 0.63, 0, t.colors[4]!, 0.92);
        const g = t.ctx;
        g.strokeStyle = t.c;
        g.lineWidth = 0.02;
        g.beginPath();
        g.arc(0, 0, 0.63, -0.55, 5.2);
        g.stroke();
      } else {
        for (let j = 0; j < 10; j++) {
          const y = t.rand() * 0.57;
          line(t, -t.rand() * 0.68, y, t.rand() * 0.51, y, 0.009 + t.rand() * 0.019, j % 3 ? t.colors[4]! : t.c, 0.71);
        }
      }
    } else turn(t, 0, 0, 0, 0.44 + t.depth, () => roof(t));
  },
  lift(t, i) {
    if (t.mode || i % 4 !== 1) return;
    const n = Math.ceil(i / 4),
      a = t.travel ? t.angle : -0.27;
    const dy = Math.abs(n - 3) * 0.25 - 0.47;
    turn(t, n * 0.65 * Math.cos(a), n * 0.65 * Math.sin(a) + dy, Math.sin(a) * 0.2, 0.36 - 0.029 * n, () =>
      wingPair(t, false),
    );
  },
};
