import type { Category, Fit, Garment } from './types';

/** The silhouette the phone gives us: 48 wide, 96 tall. */
export const MASK_W = 48;
export const MASK_H = 96;

/**
 * Where the body is in a cut out photo of a person. Every measure is a share of the person's height,
 * and `axis` is the middle of the body, from the left edge of the picture.
 */
export type Body = { axis: number; shoulderY: number; shoulderW: number; waistY: number };

/** Common proportions, for when the silhouette says nothing sensible. */
export const plainBody = (ratio: number): Body => ({ axis: ratio / 2, shoulderY: 0.185, shoulderW: 0.255, waistY: 0.4 });

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));

/** Reads head, neck and shoulders from the outline of somebody standing in front of the camera. */
export function readBody(mask: number[], ratio: number): Body {
  const plain = plainBody(ratio);
  if (mask.length !== MASK_W * MASK_H) return plain;
  /** The stretch of person around `x` in a row, in cells. */
  const run = (row: number, x: number) => {
    const on = (i: number) => i >= 0 && i < MASK_W && mask[row * MASK_W + i]! > 110;
    let c = Math.round(x);
    if (!on(c)) c = [1, -1, 2, -2, 3, -3].map((d) => c + d).find(on) ?? -1;
    if (c < 0) return null;
    let [a, b] = [c, c];
    while (on(a - 1)) a--;
    while (on(b + 1)) b++;
    return { from: a, to: b + 1, middle: (a + b + 1) / 2, width: b + 1 - a };
  };
  // The head: rows near the top, where there is nothing but it.
  const heads: number[] = [];
  for (let row = 3; row <= 9; row++) {
    let [sum, n] = [0, 0];
    for (let x = 0; x < MASK_W; x++) if (mask[row * MASK_W + x]! > 110) { sum += x + 0.5; n++; }
    if (n) heads.push(sum / n);
  }
  if (heads.length < 4) return plain;
  const middle = heads.sort((a, b) => a - b)[heads.length >> 1]!;
  const cell = ratio / MASK_W;

  // The neck is the narrowest place below the head; from there the outline opens up into the shoulders.
  let neck = 0;
  let thin = Infinity;
  for (let row = 9; row <= 19; row++) {
    const r = run(row, middle);
    if (r && r.width < thin) [neck, thin] = [row, r.width];
  }
  const below = Array.from({ length: 9 }, (_, i) => run(neck + 1 + i, middle)?.width ?? 0);
  const wide = Math.max(...below);
  if (!neck || wide < thin * 1.3) return { ...plain, axis: middle * cell };
  const at = neck + 1 + below.findIndex((w) => w >= wide * 0.88);
  const shoulders = run(at, middle)!;
  return {
    axis: ((middle + shoulders.middle) / 2) * cell,
    shoulderY: clamp(at / MASK_H, 0.15, 0.23),
    // Arms held away from the body make the row wider than the shoulders are.
    shoulderW: clamp(shoulders.width * cell, 0.2, 0.32),
    waistY: clamp(at / MASK_H + 0.215, 0.36, 0.45),
  };
}

/** A picture of somebody standing is much taller than wide: otherwise the legs are missing. */
export const looksWhole = (ratio: number) => ratio < 0.66;

/** Centre and size, in heights of the person, from the middle of the body and the top of the head. */
export type Spot = { x: number; y: number; w: number; h: number };

/** Where a garment goes on this body. One photographed while worn already knows its place. */
export function spotOf(garment: Pick<Garment, 'category' | 'ratio' | 'fit' | 'worn'>, body: Body): Spot {
  const base = garment.worn ? { ...garment.worn } : flat(garment.category, garment.ratio, body);
  const { fit } = garment;
  return fit ? { x: base.x + fit.x, y: base.y + fit.y, w: base.w * fit.k, h: base.h * fit.k } : base;
}

function flat(slot: Category, ratio: number, body: Body): Spot {
  // Clothes laid flat are sized for average shoulders, then for these ones.
  const k = body.shoulderW / 0.255;
  const hang = (top: number, w: number, h: number): Spot => ({ x: 0, y: top + h / 2, w, h });
  switch (slot) {
    case 'top': {
      const h = clamp(0.4 / ratio, 0.3, 0.42);
      return hang(body.shoulderY - 0.045, h * ratio * k, h);
    }
    case 'outer': {
      const h = clamp(0.43 / ratio, 0.4, 0.7);
      return hang(body.shoulderY - 0.05, h * ratio * k, h);
    }
    case 'dress': {
      const h = clamp(0.31 / ratio, 0.44, 0.76);
      return hang(body.shoulderY - 0.04, h * ratio * k, h);
    }
    case 'bottom': {
      // Trousers reach the ankles; skirts and shorts keep their own shape.
      const h = ratio < 0.56 ? 0.965 - body.waistY : clamp(0.27 / ratio, 0.2, 0.5);
      return hang(body.waistY, h * ratio * k, h);
    }
    case 'shoes': {
      const w = 0.2 * k;
      const h = Math.min(w / ratio, 0.2);
      return { x: 0, y: 1.005 - h / 2, w: h * ratio, h };
    }
    case 'bag': {
      const w = Math.min(0.16, 0.2 * ratio);
      // On the hand away from the buttons.
      return { x: -(body.shoulderW * 0.5 + 0.075), y: 0.5 + w / ratio / 2, w, h: w / ratio };
    }
    case 'accessory': {
      // Glasses are long and thin, caps less so, and what is left hangs from the neck.
      if (ratio > 2.2) return { x: 0, y: 0.066, w: 0.08, h: 0.08 / ratio };
      if (ratio > 1.15) return { x: 0, y: 0.022, w: 0.125, h: 0.125 / ratio };
      return { x: 0, y: body.shoulderY + 0.07, w: 0.17 * ratio, h: 0.17 };
    }
  }
}

/** The part of a worn photo each garment usually takes, from the top of the head to the soles. */
export const BAND: Record<Category, [from: number, to: number]> = {
  top: [0.135, 0.52], outer: [0.13, 0.62], dress: [0.135, 0.82], bottom: [0.4, 0.955], shoes: [0.925, 1], bag: [0.4, 0.72], accessory: [0, 0.14],
};

/** What is left of a worn garment after trimming: `box` is its place in the picture of the whole person. */
export const wornSpot = (box: [number, number, number, number], ratio: number, body: Body): Spot => {
  const [left, top, w, h] = box;
  return { x: (left + w / 2) * ratio - body.axis, y: top + h / 2, w: w * ratio, h };
};

/** Cutting a worn garment again moves its centre along with what was taken away. */
export const insideSpot = (spot: Spot, [left, top, w, h]: [number, number, number, number]): Spot => ({
  x: spot.x + (left + w / 2 - 0.5) * spot.w, y: spot.y + (top + h / 2 - 0.5) * spot.h, w: spot.w * w, h: spot.h * h,
});

/** How far a garment may be moved or resized by hand. */
export const limitFit = (f: Fit): Fit => ({ x: clamp(f.x, -0.4, 0.4), y: clamp(f.y, -0.4, 0.4), k: clamp(f.k, 0.4, 2.2) });
