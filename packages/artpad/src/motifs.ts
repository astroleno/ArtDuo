import type { Cell, Point, Stroke, Work } from "./index";

// Source coordinates are normalized to the unmodified scan. Radius is a fraction
// of its width, independent of the size at which the user later prints it.
// Older saves omit the fourth element and refer to their own painting.
export type Motif = [x: number, y: number, radius: number, work?: Work];
export type MotifBank = [Motif, Motif, Motif, Motif];

export function bindBank(bank: MotifBank, origin: Work): MotifBank {
  const bind = ([x, y, r, source]: Motif): Motif => [x, y, r, source ?? origin];
  return [bind(bank[0]), bind(bank[1]), bind(bank[2]), bind(bank[3])];
}

export function sourceWorks(base: Work, bank: MotifBank, style: Work, strokes: Stroke[]) {
  const result = new Set<Work>([base, style]);
  const include = (item: Motif) => result.add(item[3] ?? base);
  bank.forEach(include);
  for (const stroke of strokes) {
    if (stroke.style) result.add(stroke.style);
    stroke.motifs?.forEach(include);
  }
  return [...result];
}
export const motifs: Record<Work, MotifBank> = {
  starry: [
    [0.902, 0.171, 0.088],
    [0.237, 0.175, 0.052],
    [0.519, 0.323, 0.102],
    [0.705, 0.232, 0.054],
  ],
  lilies: [
    [0.604, 0.758, 0.043],
    [0.728, 0.402, 0.079],
    [0.418, 0.795, 0.042],
    [0.679, 0.25, 0.069],
  ],
  wave: [
    [0.38, 0.145, 0.079],
    [0.635, 0.696, 0.071],
    [0.161, 0.55, 0.06],
    [0.515, 0.242, 0.064],
  ],
  grid: [
    [0.245, 0.334, 0.09],
    [0.235, 0.737, 0.109],
    [0.887, 0.849, 0.08],
    [0.26, 0.64, 0.063],
  ],
  willow: [
    [0.817, 0.766, 0.091],
    [0.492, 0.382, 0.085],
    [0.173, 0.201, 0.084],
    [0.348, 0.531, 0.084],
  ],
  bamboo: [
    [0.375, 0.333, 0.078],
    [0.611, 0.666, 0.091],
    [0.817, 0.816, 0.078],
    [0.474, 0.514, 0.064],
  ],
  mist: [
    [0.512, 0.546, 0.086],
    [0.336, 0.391, 0.079],
    [0.625, 0.579, 0.075],
    [0.154, 0.359, 0.075],
  ],
  jatte: [
    [0.486, 0.17, 0.058],
    [0.095, 0.223, 0.04],
    [0.306, 0.408, 0.046],
    [0.439, 0.755, 0.074],
  ],
  petals: [
    [0.475, 0.621, 0.105],
    [0.872, 0.745, 0.084],
    [0.644, 0.438, 0.071],
    [0.791, 0.275, 0.085],
  ],
  geese: [
    [0.513, 0.071, 0.05],
    [0.59, 0.258, 0.072],
    [0.841, 0.382, 0.084],
    [0.163, 0.45, 0.066],
  ],
  wheat: [
    [0.312, 0.169, 0.092],
    [0.839, 0.28, 0.078],
    [0.398, 0.774, 0.073],
    [0.234, 0.633, 0.082],
  ],
  etch: [
    [0.322, 0.186, 0.105],
    [0.157, 0.829, 0.088],
    [0.816, 0.211, 0.073],
    [0.305, 0.436, 0.115],
  ],
};

export function captureMotif([x, y]: Point, size: number, aspect: number, field: Cell = [0, 0, 1, 1]): Motif {
  const [l, t, r, b] = field;
  const radius = Math.min((size * 1.45) / 1000, (r - l) / 2, (b - t) / (2 * aspect));
  return [
    Math.max(l + radius, Math.min(r - radius, x)),
    Math.max(t + radius * aspect, Math.min(b - radius * aspect, y)),
    radius,
  ];
}

export function sequence(bank: MotifBank, slot: number, cycle: boolean): Motif[] {
  return cycle ? [...bank.slice(slot), ...bank.slice(0, slot)] : [bank[slot]!];
}

// Rebuild only the undoable tail. The last entry retains identity for dirty tracking.
export const undoLimit = 80;
export function resumeHistory(strokes: Stroke[]) {
  const count = Math.min(undoLimit, strokes.length);
  const past = Array.from({ length: count }, (_, i) => strokes.slice(0, strokes.length - count + i));
  return [...past, strokes];
}
