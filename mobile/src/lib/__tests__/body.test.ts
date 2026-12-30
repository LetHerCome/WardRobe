import { BAND, insideSpot, looksWhole, MASK_H, MASK_W, plainBody, readBody, spotOf, wornSpot } from '../body';
import { CATEGORIES } from '../types';

const RATIO = 0.42;

/** Somebody drawn with rectangles: each part is rows from-to, and columns from-to. */
function person(shift = 0): number[] {
  const mask = new Array<number>(MASK_W * MASK_H).fill(0);
  const fill = (y0: number, y1: number, x0: number, x1: number) => {
    for (let y = y0; y < y1; y++) for (let x = x0 + shift; x < x1 + shift; x++) mask[y * MASK_W + x] = 255;
  };
  fill(0, 12, 19, 29); // head
  fill(12, 16, 21, 27); // neck
  fill(16, 46, 9, 39); // chest and arms
  fill(46, 96, 13, 22); // legs
  fill(46, 96, 26, 35);
  return mask;
}

test('finds the shoulders of somebody standing', () => {
  const b = readBody(person(), RATIO);
  expect(b.axis).toBeCloseTo(RATIO / 2, 2);
  expect(b.shoulderY).toBeCloseTo(16 / 96, 2);
  expect(b.shoulderW).toBeCloseTo((30 / 48) * RATIO, 2);
  expect(b.waistY).toBeGreaterThan(0.36);
});

test('follows a person who is not in the middle of the picture', () => {
  expect(readBody(person(6), RATIO).axis).toBeCloseTo((30 / 48) * RATIO, 2);
});

test('falls back to common proportions when there is no outline', () => {
  expect(readBody(new Array(MASK_W * MASK_H).fill(255), RATIO)).toMatchObject({ shoulderW: 0.255, shoulderY: 0.185 });
  expect(readBody(new Array(MASK_W * MASK_H).fill(0), RATIO)).toEqual(plainBody(RATIO));
  expect(readBody([], RATIO)).toEqual(plainBody(RATIO));
});

test('dresses from the head down, inside the picture', () => {
  const body = plainBody(RATIO);
  const at = (category: (typeof CATEGORIES)[number], ratio: number) => spotOf({ category, ratio }, body);
  const [top, bottom, shoes] = [at('top', 1.05), at('bottom', 0.42), at('shoes', 2.6)];
  expect(top.y).toBeLessThan(bottom.y);
  expect(bottom.y).toBeLessThan(shoes.y);
  // The top covers the waistband, and trousers end at the ankles.
  expect(top.y + top.h / 2).toBeGreaterThan(bottom.y - bottom.h / 2);
  expect(bottom.y + bottom.h / 2).toBeCloseTo(0.965, 3);
  expect(shoes.y + shoes.h / 2).toBeCloseTo(1.005, 3);
  for (const c of CATEGORIES) for (const ratio of [0.4, 0.8, 1.2, 3]) {
    const s = at(c, ratio);
    expect(s.w).toBeGreaterThan(0.02);
    expect(s.h).toBeLessThan(0.8);
  }
});

test('wide shoulders get wider clothes', () => {
  const g = { category: 'top' as const, ratio: 1 };
  expect(spotOf(g, { ...plainBody(RATIO), shoulderW: 0.3 }).w).toBeGreaterThan(spotOf(g, plainBody(RATIO)).w);
});

test('a garment photographed while worn goes back to its place', () => {
  const body = readBody(person(6), RATIO);
  const spot = wornSpot([15 / 48, 16 / 96, 30 / 48, 30 / 96], RATIO, body);
  expect(spot.x).toBeCloseTo(0, 2);
  expect(spot).toMatchObject({ y: expect.closeTo(31 / 96, 3), h: expect.closeTo(30 / 96, 3) });
  expect(spotOf({ category: 'top', ratio: 1, worn: spot, fit: { x: 0.01, y: 0, k: 1 } }, body).x).toBeCloseTo(spot.x + 0.01, 5);
  // Rubbing away the lower half leaves the upper one where it was.
  const half = insideSpot(spot, [0, 0, 1, 0.5]);
  expect(half.y - half.h / 2).toBeCloseTo(spot.y - spot.h / 2, 5);
});

test('knows a portrait from a whole figure', () => {
  expect([looksWhole(0.4), looksWhole(0.9)]).toEqual([true, false]);
  for (const [a, b] of Object.values(BAND)) expect(a < b && b <= 1).toBe(true);
});
