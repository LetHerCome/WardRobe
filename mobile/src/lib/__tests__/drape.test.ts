import { plainBody } from '../body';
import { drape, GARMENT_GRID, PERSON_GRID, readFrame, type Grid, type Mesh } from '../drape';
import { nextToShape, onBody, shapeKey } from '../tailor';
import type { Avatar, Garment, Shaped } from '../types';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@/modules/studio', () => ({}));

type Shape = (x: number, y: number) => boolean;
const paint = ({ w, h }: { w: number; h: number }, ratio: number, inside: Shape): Grid => ({
  w, h, ratio, a: Array.from({ length: w * h }, (_, i) => (inside((((i % w) + 0.5) / w) * ratio, (Math.floor(i / w) + 0.5) / h) ? 255 : 0)),
});
const strip = (x: number, y: number, [ax, ay]: number[], [bx, by]: number[], half: number) => {
  const [dx, dy] = [bx! - ax!, by! - ay!];
  const t = Math.max(0, Math.min(1, ((x - ax!) * dx + (y - ay!) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax! - dx * t, y - ay! - dy * t) < half;
};

const RATIO = 0.44;
const M = RATIO / 2;
/** Somebody standing, with the hands this far from the middle. */
const person = (hand: number) => paint(PERSON_GRID, RATIO, (x, y) => {
  const d = Math.abs(x - M);
  return Math.hypot(d, (y - 0.07) * 0.8) < 0.05 || (d < 0.03 && y > 0.05 && y < 0.2) || (d < 0.095 && y > 0.18 && y < 0.5)
    || strip(d, y, [0.1, 0.205], [hand, 0.48], 0.022) || strip(d, y, [0.05, 0.48], [0.06, 0.96], 0.035);
});
const body = plainBody(RATIO);
const bodyOf = (hand: number) => readFrame(person(hand), [], body);

const SHIRT = 1.1;
/** A long sleeved shirt laid flat, sleeves open. */
const shirt = paint(GARMENT_GRID, SHIRT, (x, y) => {
  const d = Math.abs(x - SHIRT / 2);
  return (d < 0.26 && y > 0.04) || strip(d, y, [0.24, 0.12], [0.47, 0.8], 0.07);
});
const trousers = paint(GARMENT_GRID, 0.45, (x, y) => {
  const d = Math.abs(x - 0.225);
  return d < 0.17 + y * 0.04 && !(y > 0.3 && d < (y - 0.3) * 0.12);
});
const box = (m: Mesh) => ({ left: m.spot.x - m.spot.w / 2, right: m.spot.x + m.spot.w / 2, top: m.spot.y - m.spot.h / 2, bottom: m.spot.y + m.spot.h / 2 });
/** Where a place in the photo ends up on the person, from their middle. */
const lands = (m: Mesh, u: number, v: number) => {
  const n = [...Array(m.points.length / 5).keys()].sort((i, j) => Math.hypot(m.points[i * 5]! - u, m.points[i * 5 + 1]! - v) - Math.hypot(m.points[j * 5]! - u, m.points[j * 5 + 1]! - v))[0]!;
  const b = box(m);
  return { x: b.left + m.points[n * 5 + 2]! * m.spot.w, y: b.top + m.points[n * 5 + 3]! * m.spot.h };
};

test('sleeves follow the arms, wherever they are', () => {
  const close = drape(shirt, 'top', bodyOf(0.125), body)!;
  const open = drape(shirt, 'top', bodyOf(0.2), body)!;
  const cuff = [(SHIRT / 2 + 0.47) / SHIRT, 0.8] as const;
  expect(lands(close, ...cuff).x).toBeLessThan(0.17);
  expect(lands(open, ...cuff).x).toBeGreaterThan(0.17);
  // Long sleeves end at the wrists.
  for (const m of [close, open]) expect(lands(m, ...cuff).y).toBeCloseTo(0.48, 1);
  // The same on both sides.
  expect(Math.abs(box(open).left + box(open).right)).toBeLessThan(0.02);
});

test('a shirt covers the chest and starts from the shoulders', () => {
  const m = drape(shirt, 'top', bodyOf(0.2), body)!;
  expect(box(m).top).toBeGreaterThan(0.12);
  expect(box(m).top).toBeLessThan(0.2);
  const chest = lands(m, (SHIRT / 2 + 0.26) / SHIRT, 0.7);
  expect(chest.x).toBeGreaterThan(0.09);
  expect(chest.x).toBeLessThan(0.14);
});

test('trousers go down both legs, to the ankles', () => {
  const m = drape(trousers, 'bottom', bodyOf(0.2), body)!;
  expect(box(m).bottom).toBeGreaterThan(0.9);
  expect(box(m).bottom).toBeLessThan(0.97);
  expect(lands(m, 0.25, 0.95).x).toBeLessThan(-0.02);
  expect(lands(m, 0.75, 0.95).x).toBeGreaterThan(0.02);
});

/** The same thing photographed crooked. */
const crooked = (g: Grid, degrees: number): Grid => {
  const [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  const [w, h] = [g.ratio * cos + Math.abs(sin), cos + g.ratio * Math.abs(sin)];
  return paint(GARMENT_GRID, w / h, (x, y) => {
    const [a, b] = [x * h - w / 2, y * h - h / 2];
    const [c, r] = [Math.floor(((a * cos + b * sin + g.ratio / 2) / g.ratio) * g.w), Math.floor((b * cos - a * sin + 0.5) * g.h)];
    return c >= 0 && r >= 0 && c < g.w && r < g.h && g.a[r * g.w + c]! > 0;
  });
};

test.each([-9, -4, 4, 9])('clothes photographed %s degrees crooked still go straight on the body', (degrees) => {
  const legs = box(drape(crooked(trousers, degrees), 'bottom', bodyOf(0.2), body)!);
  expect(legs.bottom).toBeGreaterThan(0.9);
  expect(Math.abs(legs.left + legs.right)).toBeLessThan(0.04);
  const sleeves = box(drape(crooked(shirt, degrees), 'top', bodyOf(0.2), body)!);
  expect(Math.abs(sleeves.left + sleeves.right)).toBeLessThan(0.05);
});

test('trousers cover the wide ones already worn in the photo', () => {
  const baggy = paint(PERSON_GRID, RATIO, (x, y) => {
    const d = Math.abs(x - M);
    return Math.hypot(d, (y - 0.07) * 0.8) < 0.05 || (d < 0.03 && y > 0.05 && y < 0.2) || (d < 0.095 && y > 0.18 && y < 0.5) || strip(d, y, [0.055, 0.48], [0.075, 0.93], 0.052);
  });
  const m = box(drape(trousers, 'bottom', readFrame(baggy, [], body), body)!);
  expect(m.right).toBeGreaterThan(0.12);
  expect(m.left).toBeLessThan(-0.12);
  expect(m.bottom).toBeGreaterThan(0.93);
});

test('joints seen by the phone win over the guess', () => {
  // Arms open wide, seen by the phone: left and right as they are on somebody facing the camera.
  const side = (d: number, y: number) => [(M + d) / RATIO, y, 0.9, (M - d) / RATIO, y, 0.9];
  const seen = [side(0.09, 0.2), side(0.16, 0.33), side(0.21, 0.46), side(0.05, 0.48), side(0.055, 0.71), side(0.06, 0.93)].flat();
  const f = readFrame(person(0.21), seen, body);
  expect(f.joints.arms[0][2][0]).toBeCloseTo(M - 0.21, 3);
  expect(f.joints.arms[1][2][0]).toBeCloseTo(M + 0.21, 3);
});

test.each([['nothing', () => false], ['a full picture', () => true], ['a speck', (x: number, y: number) => x < 0.05 && y < 0.05]] as [string, Shape][])('%s never breaks it', (_, inside) => {
  for (const slot of ['top', 'outer', 'dress', 'bottom', 'shoes', 'bag'] as const) {
    const m = drape(paint(GARMENT_GRID, 1, inside), slot, bodyOf(0.2), body);
    if (m) expect(m.points.every(Number.isFinite)).toBe(true);
  }
});

test('a garment is shaped once for every person and photo', () => {
  const g = { id: 'a', image: 'one.png', category: 'top', ratio: 1, createdAt: 1 } as Garment;
  const avatar = { id: 'me', cut: true } as Avatar;
  const done: Shaped = { from: shapeKey(avatar, g), image: 'two.png', ratio: 0.8, worn: { x: 0, y: 0.3, w: 0.3, h: 0.3 } };
  expect(onBody(g, avatar, done)).toMatchObject({ id: 'a', image: 'two.png', ratio: 0.8 });
  expect(onBody(g, avatar, done)).toBe(onBody(g, avatar, done));
  expect(onBody(g, { ...avatar, id: 'other' }, done)).toBe(g);
  expect(onBody({ ...g, flat: true }, avatar, done).image).toBe('one.png');

  const state = { avatar, garments: { a: g, b: { ...g, id: 'b', image: 'three.png', createdAt: 5 } }, shaped: {}, outfit: { top: 'a' } };
  expect(nextToShape(state, new Set())?.id).toBe('a');
  expect(nextToShape({ ...state, shaped: { a: done } }, new Set())?.id).toBe('b');
  expect(nextToShape({ ...state, shaped: { a: done } }, new Set([shapeKey(avatar, state.garments.b)]))).toBeUndefined();
});
