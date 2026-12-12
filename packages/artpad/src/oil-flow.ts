import { clamp } from "./brush";

export type Star = { x: number; y: number; radius: number };
export type Guide = (x: number, y: number, heading: number, radius: number) => { offset: number; turn: number };

// A structure tensor gives an axis, not an arrow. Project the hand's direction
// onto the local tangent without ever turning a stroke back on itself.
export function contourTurn(pixels: Uint8ClampedArray, side: number, aspect: number, x: number, y: number, heading: number) {
  const luma = (p: number) => (pixels[p]! * 3 + pixels[p + 1]! * 6 + pixels[p + 2]!) / 10;
  const edge = (n: number) => Math.max(2, Math.min(side - 3, Math.floor(n * side)));
  const cx = edge(x), cy = edge(y), row = side * 4;
  let xx = 0, yy = 0, xy = 0;
  for (let j = cy - 1; j <= cy + 1; j++) {
    for (let i = cx - 1; i <= cx + 1; i++) {
      const p = j * row + i * 4;
      const dx = (luma(p + 4) - luma(p - 4)) / aspect;
      const dy = luma(p + row) - luma(p - row);
      xx += dx * dx;
      yy += dy * dy;
      xy += dx * dy;
    }
  }
  // sin(2 * (tangent - heading)), attenuated on flat or noisy ground.
  return ((xx - yy) * Math.sin(2 * heading) - 2 * xy * Math.cos(2 * heading)) / (xx + yy + 360);
}

// Luminous centres in ArtDuo's specific Starry Night scan. Do not transfer
// these coordinates when borrowing the brush on another painting or on paper.
const sky = [
  [.107,.046,.042], [.232,.034,.027], [.346,.042,.035], [.416,.068,.027],
  [.611,.087,.046], [.905,.17,.098], [.237,.177,.045], [.327,.326,.026],
  [.047,.453,.024], [.133,.48,.034], [.358,.533,.059],
] as const;

export function oilField(width: number, height: number, ground: Uint8ClampedArray, starry: boolean, paper: boolean) {
  const fixed = starry && !paper ? sky.map(([x,y,r]) => ({ x:x*width, y:y*height, radius:r*width })) : [];
  const stars: Star[] = [];
  return {
    clear() { stars.length = 0; },
    light(star: Star) {
      // Old marks are already painted. Bound work per deposit even for a
      // very long string of stars. Replay visits the same centres in order.
      if (stars.length === 48) stars.shift();
      stars.push(star);
    },
    guide(wind: boolean): Guide {
      const obstacles = wind ? fixed.concat(stars) : [];
      const sides = new Map<Star, number>();
      return (x, y, angle, radius) => {
        const texture = paper ? 0 : contourTurn(ground, 128, width / height, x / width, y / height, angle);
        let offset = 0, slope = 0;
        const cos = Math.cos(angle), sin = Math.sin(angle);
        for (const star of obstacles) {
          const dx = x - star.x, dy = y - star.y;
          const reach = Math.min(star.radius + radius * .48, radius * 2.4);
          const along = (dx * cos + dy * sin) / reach;
          const across = (dy * cos - dx * sin) / reach;
          if (Math.abs(along) > 2.6 || Math.abs(across) >= 1) continue;
          // Choose one side on entry. A small pointer wobble across the
          // centre line must not switch sides halfway around the star.
          const sign = sides.get(star) ?? (across > 0 ? 1 : -1);
          sides.set(star, sign);
          const bend = sign * (1 - clamp(across * sign)) * Math.exp(-.82 * along * along);
          if (Math.abs(bend * reach) > Math.abs(offset)) {
            offset = bend * reach;
            slope = -1.64 * along * bend;
          }
        }
        return { offset: offset / radius, turn: Math.atan(slope) + texture * (wind ? .36 : .51) };
      };
    },
  };
}

export type OilField = ReturnType<typeof oilField>;
