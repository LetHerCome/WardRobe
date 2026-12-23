/** Colour maths in OKLCH, where equal steps look equal to the eye. */
export type Lch = { l: number; c: number; h: number };

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

const linear = (v: number) => {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

export function toLch(hex: string): Lch {
  const [r, g, b] = hexToRgb(hex).map(linear) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const h = (Math.atan2(bb, a) * 180) / Math.PI;
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(a, bb), h: (h + 360) % 360 };
}

export const COLOR_NAMES = [
  'black', 'white', 'grey', 'beige', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'navy', 'purple', 'pink',
] as const;
export type ColorName = (typeof COLOR_NAMES)[number];

/** The plain word somebody would use for this colour. */
export function colorName(hex: string): ColorName {
  const { l, c, h } = toLch(hex);
  if (l < 0.27 && c < 0.045) return 'black';
  if (c < 0.022) return l > 0.9 ? 'white' : l < 0.34 ? 'black' : 'grey';
  const warm = h > 35 && h < 112;
  if (warm && l > 0.93 && c < 0.035) return 'white';
  if (warm && c < 0.075 && l > 0.66) return 'beige';
  if (h > 25 && h < 100 && l < 0.7 && c < 0.115) return 'brown';
  if (c < 0.03) return l > 0.85 ? 'white' : 'grey';
  if (h < 14 || h >= 340) return l > 0.62 ? 'pink' : 'red';
  if (h < 36) return l > 0.75 ? 'pink' : 'red';
  if (h < 68) return 'orange';
  if (h < 112) return 'yellow';
  if (h < 185) return 'green';
  if (h < 288) return l < 0.37 ? 'navy' : 'blue';
  if (h < 325) return 'purple';
  return l > 0.6 ? 'pink' : 'purple';
}

const NEUTRALS: ReadonlySet<ColorName> = new Set(['black', 'white', 'grey', 'beige', 'navy', 'brown']);
export const isNeutral = (hex: string) => NEUTRALS.has(colorName(hex));

/** How well two colours sit together, 0 to 1. Neutrals go with anything; hues like being close, or opposite. */
export function harmony(a: string, b: string): number {
  const x = toLch(a);
  const y = toLch(b);
  const contrast = Math.min(1, Math.abs(x.l - y.l) / 0.45);
  const na = isNeutral(a);
  const nb = isNeutral(b);
  if (na && nb) return 0.72 + 0.2 * contrast;
  if (na || nb) return 0.8 + 0.18 * contrast;
  const d = Math.abs(((x.h - y.h + 540) % 360) - 180);
  if (d < 28) return 0.74 + 0.16 * contrast;
  if (d > 145) return 0.66 + 0.14 * contrast;
  if (d < 65) return 0.52;
  return 0.34;
}

/** Black or white, whichever reads better on top of `hex`. */
export function inkOn(hex: string): string {
  return toLch(hex).l > 0.62 ? '#14231D' : '#FFFFFF';
}
