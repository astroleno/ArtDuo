import { haze, TAU, turn, type Brush, type Tip } from "./brush";
import type { OilField } from "./oil-flow";

// All source and picked pigments are six-digit scan colours. Mix before
// painting so a bristle carries local pigment instead of cutting a hole.
export function blend(a: string, b: string, amount: number) {
  const u = parseInt(a.slice(1), 16), v = parseInt(b.slice(1), 16);
  const channel = (bit: number) => Math.round(((u >> bit) & 255) * (1 - amount) + ((v >> bit) & 255) * amount);
  return "#" + (0x1000000 + (channel(16) << 16) + (channel(8) << 8) + channel(0)).toString(16).slice(1);
}

// Each dab has a loaded heel, a thinner broken tip, a trough between
// bristles and a lit ridge. The light stays above-left as the hand turns.
function ribbon(t: Tip, x: number, y: number, angle: number, length: number, width: number,
  pigment: string, bend: number, heading = 0) {
  const { ctx: g, rand } = t;
  const c = Math.cos(angle), s = Math.sin(angle);
  const light = Math.cos(angle + heading + .56);
  const side = light > 0 ? -1 : 1;
  const heel = .16 + rand() * .64, end = .05 + rand() * .29;
  g.save();
  g.transform(c * length, s * length, -s * width, c * width, x, y);
  g.globalAlpha = .85 + rand() * .13;
  g.fillStyle = pigment;
  g.beginPath();
  g.moveTo(0, -heel);
  g.bezierCurveTo(.23, bend - 1.32, .71, bend - .76, 1, -end);
  g.lineTo(.95, .04);
  g.lineTo(1.04, end);
  g.bezierCurveTo(.76, bend + .57, .26, bend + 1.62, 0, heel);
  g.quadraticCurveTo(-.09, .14, 0, -heel);
  g.fill();
  // Narrow filled curves taper at both ends, including on a high-DPI export.
  function ridge(start: number, stop: number, offset: number, weight: number, color: string, opacity: number) {
    const yAt = (u: number) => 3 * bend * u * (1 - u) + side * offset * (1 - .55 * u);
    const a = yAt(start), b = yAt(stop);
    const mid = (start + stop) / 2;
    const v = 2 * yAt(mid) - (a + b) * .5;
    g.fillStyle = color;
    g.globalAlpha = opacity;
    g.beginPath();
    g.moveTo(start, a);
    g.quadraticCurveTo(mid, v - weight, stop, b);
    g.quadraticCurveTo(mid, v + weight, start, a);
    g.fill();
  }
  ridge(-.025, .99, -1.06, .46, "#140f24", .41);
  ridge(.02, .9, -.28, .28, "#26172d", .33);
  ridge(.01, 1.08, .64, .32, "#fff6cc", .19 + .29 * Math.abs(light));
  ridge(.04, .58 + rand() * .53, -.71, .12, "#ffefc9", .46);
  ridge(.05, 1.04 + rand() * .17, .97, .135, pigment, .93);
  ridge(.09 + rand() * .17, .5 + rand() * .35, .12, .19, "#fffef2", .18 + .51 * light * light);
  g.restore();
}

function star(t: Tip, field: OilField) {
  const { colors, c, rand } = t;
  const radius = (.75 + .48 * rand()) * Math.sqrt(t.force);
  field.light({ x: t.x, y: t.y, radius: t.radius * radius });
  haze(t, 0, 0, radius * 1.55, c, .55);
  // Overlapping arcs of different lengths leave flecks of sky between rings.
  for (let ring = 4; ring >= 0; ring--) {
    const count = 5 + ring * 5;
    const phase = rand() * TAU;
    for (let i = 0; i < count; i++) {
      const a = phase + ((i + rand() * .35) / count) * TAU;
      const d = radius * (.105 + ring * .224 + rand() * .12);
      const color = ring === 0 ? colors[4]! : blend(c,
        ring === 4 && i % 3 ? colors[2]! : colors[4]!, .08 + rand() ** 2 * .83);
      ribbon(t, Math.cos(a) * d, Math.sin(a) * d, a + 1.72 + rand() * .21,
        (.23 + rand() * .22) * radius, (.061 + rand() * .057) * radius, color, -.31);
    }
  }
  ribbon(t, -.23 * radius, -.025, -.16, .46 * radius, .195 * radius, "#fff9cf", .13);
}

function curl(t: Tip, frame: number) {
  // The outer turn starts tangent to the drag. Increase curvature towards
  // the eye and let the innermost streaks converge instead of closing a ring.
  const scale = .83 + t.force * .25;
  const { width, height } = t.ctx.canvas;
  const margin = (dir: number) => {
    const x = t.x - Math.sin(t.angle) * dir, y = t.y + Math.cos(t.angle) * dir;
    return Math.min(x, width - x, y, height - y);
  };
  const distance = t.radius * scale * 1.32;
  const flip = margin(distance) < distance && margin(-distance) > margin(distance);
  turn(t, 0, 0, t.angle, scale, () => {
    t.ctx.scale(1.22, flip ? -.9 : .9);
    if (!t.travel) t.ctx.translate(0, -1.38);
    for (let pass = 0; pass < 2; pass++) {
      const u = (frame * 2 + pass) / 52;
      const a = u * TAU * 1.74;
      const r = 1.38 - 1.28 * u;
      for (let lane = -3; lane <= 3; lane++) {
        const jitter = t.rand() - .5;
        const d = r + (lane * .139 + jitter * .1) * Math.sqrt(r * .78);
        const angle = a + .13 + Math.atan2(.117, r) + jitter * .12;
        const tint = lane === -2 ? t.colors[2]! : lane === 2 ? t.colors[4]! : lane < 0 ? t.colors[0]! : t.colors[2]!;
        const color = blend(t.c, tint, Math.abs(lane) === 2 ? .65 + jitter * .58 : .18 + jitter * .29);
        ribbon(t, Math.sin(a) * d, 1.38 - Math.cos(a) * d, angle,
          (.32 + t.rand() * .29) * r + .052, (.039 + t.rand() * .068) * Math.sqrt(r), color, -.36, t.angle);
      }
    }
  });
}

export function impasto(field: OilField, wheat: boolean, mode: number): Brush {
  const guide = field.guide(!wheat && mode !== 1);
  let endOffset = 0, endHeading = 0;
  return {
    spacing: wheat ? [.32, .34, .62] : [.29, 1.94, .32],
    step(t) {
      if (!wheat && t.mode === 1) return star(t, field);
      const { offset, turn: deflection } = guide(t.x, t.y, t.angle, t.radius);
      const wind = !wheat && t.mode === 2;
      const { force, rand, colors } = t;
      const swell = wind ? .22 * Math.sin(t.travel * .84) : 0;
      const sweep = t.angle + deflection + (wind ? .18 * Math.cos(t.travel * .84) : 0);
      const y = offset + swell * Math.max(0, 1 - Math.abs(offset));
      endOffset = y;
      endHeading = sweep;
      // Shorten the bristles while rounding a light. A long straight tip
      // would overshoot the turn and create spikes across the next layer.
      const strand = (wind ? 1.31 : 1.06) / (1 + Math.abs(deflection) * .83 + Math.abs(offset) * .14);
      turn(t, -Math.sin(t.angle) * y, Math.cos(t.angle) * y, sweep, 1, () => {
        const count = wheat ? 3 : 4;
        for (let lane = -count; lane <= count; lane++) {
          const phase = t.travel * .79 + lane * .4;
          const edge = Math.abs(lane) === count;
          if (edge && rand() < .27) continue;
          const length = (.51 + rand() * .76) * (wheat ? 1.21 : strand) * (.94 + t.speed * .33);
          const width = (edge ? .024 : .056) + rand() * .072;
          const lateral = lane * (wheat ? .20 : .15) + .09 * Math.sin(phase) + (rand() - .5) * .19;
          const skew = .12 * Math.cos(phase) + (rand() - .5) * (wheat ? .44 : .23);
          const tint = lane === -3 ? colors[2]! : lane === 2 ? colors[4]! : lane < 0 ? colors[0]! : colors[2]!;
          const pigment = wheat
            ? blend(t.c, lane === -2 ? colors[4]! : t.ground, .13 + rand() * .52)
            : blend(t.c, tint, (lane === -3 || lane === 2 ? .52 : .045) + rand() * .35);
          ribbon(t, -.35 + rand() * .31, lateral * force, skew, length,
            width * force * (wheat ? 1.46 : wind ? .83 : 1), pigment, .63 * Math.sin(phase) + rand() * .38, sweep);
        }
      });
    },
    lift: !wheat && mode === 0 ? (t, frame) => {
      // Join the curl to the deflected end of the wet trail.
      const x = -Math.sin(t.angle) * endOffset, y = Math.cos(t.angle) * endOffset;
      turn(t, x, y, 0, 1, () => curl({ ...t, x:t.x + x*t.radius, y:t.y + y*t.radius, angle:endHeading }, frame));
    } : undefined,
  };
}
