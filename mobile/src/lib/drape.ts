import type { Body, Spot } from './body';
import type { Category } from './types';

/**
 * Shapes a photo of a garment laid flat on somebody's body, with plain geometry: nothing is drawn or made up.
 * The outline of the garment tells where its sleeves, sides and legs are; the joints and the outline of the person tell where
 * they go. The answer is a net of triangles, which the phone uses to bend the photo.
 *
 * Lengths on the garment are shares of its height, lengths on the person are shares of theirs. `x` on the person starts
 * from the left edge of the picture. Side 0 is the left of the picture, side 1 the right.
 */
export type Grid = { w: number; h: number; ratio: number; a: number[] };
type P = readonly [x: number, y: number];
type Limb = readonly [P, P, P];
export type Joints = { arms: readonly [Limb, Limb]; legs: readonly [Limb, Limb] };
type Arm = { line: P[]; half: number[] };
type Leg = { middle: number[]; half: number[] };
/** `sides` is how far the body reaches from its middle, for every row. All pairs are left, right. */
export type Frame = { joints: Joints; middle: number[]; sides: [number[], number[]]; arms: [Arm, Arm]; legs: [Leg, Leg] };

export type Mesh = {
  /** Where the bent picture goes on the person. */
  spot: Spot;
  ratio: number;
  /** Five numbers each: place in the photo, place in the bent picture (0 to 1), and light (1 is as in the photo). */
  points: number[];
  triangles: number[];
};

/** Asked of the phone for people and for clothes. */
export const PERSON_GRID = { w: 96, h: 192 };
export const GARMENT_GRID = { w: 96, h: 96 };

const ROWS = 200;
const ON = 110;
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (a: number, b: number, n: number) => {
  const k = clamp((n - a) / (b - a || 1e-6), 0, 1);
  return k * k * (3 - 2 * k);
};
const median = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0;
const between = (a: P, b: P, k: number): P => [mix(a[0], b[0], k), mix(a[1], b[1], k)];
const far = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The stretches of picture in a row, in cells. */
function runs(g: Grid, row: number): [number, number][] {
  const out: [number, number][] = [];
  let from = -1;
  for (let x = 0; x <= g.w; x++) {
    const on = x < g.w && g.a[row * g.w + x]! > ON;
    if (on && from < 0) from = x;
    if (on || from < 0) continue;
    out.push([from, x]);
    from = -1;
  }
  return out;
}

/** Averages every value with its neighbours, so cloth has no steps. */
function soft(list: number[], reach: number): number[] {
  return list.map((_, i) => {
    let [sum, n] = [0, 0];
    for (let k = Math.max(0, i - reach); k <= Math.min(list.length - 1, i + reach); k++) [sum, n] = [sum + list[k]!, n + 1];
    return sum / n;
  });
}

// The person ------------------------------------------------------------------

/** Shoulders, elbows, wrists, hips, knees, ankles: left of the body first. `x` and `y` from 0 to 1, then how sure. */
const [SHOULDER, ELBOW, WRIST, HIP, KNEE, ANKLE] = [0, 1, 2, 3, 4, 5];

function jointsFrom(found: number[], ratio: number): Joints | null {
  if (found.length !== 36) return null;
  const at = (joint: number, side: number): P => [found[(joint * 2 + side) * 3]! * ratio, found[(joint * 2 + side) * 3 + 1]!];
  const sure = (joint: number) => Math.min(found[joint * 6 + 2]!, found[joint * 6 + 5]!);
  if (sure(SHOULDER) < 0.3 || sure(HIP) < 0.3) return null;
  // Facing the camera, somebody's left is on the right of the picture. In a mirror photo it is not.
  const [a, b] = at(SHOULDER, 0)[0] < at(SHOULDER, 1)[0] ? [0, 1] : [1, 0];
  const wide = Math.abs(at(SHOULDER, 0)[0] - at(SHOULDER, 1)[0]);
  const upright = at(HIP, a)[1] - at(SHOULDER, a)[1];
  // Seen from the side, or not standing: clothes laid flat cannot follow.
  if (wide < 0.09 || wide > 0.34 || upright < 0.18 || upright > 0.42 || sure(KNEE) < 0.2 || at(KNEE, a)[1] < at(HIP, a)[1] + 0.1) return null;
  const arm = (s: number): Limb => [at(SHOULDER, s), at(ELBOW, s), at(WRIST, s)];
  const leg = (s: number): Limb => [at(HIP, s), at(KNEE, s), at(ANKLE, s)];
  return { arms: [arm(a), arm(b)], legs: [leg(a), leg(b)] };
}

/** Where joints usually are, helped by the outline: for phones that cannot find them. */
function jointsGuess(g: Grid, body: Body): Joints {
  const half = body.shoulderW * 0.39;
  const row = (y: number) => runs(g, clamp(Math.round(y * g.h), 0, g.h - 1));
  const cell = g.ratio / g.w;
  const arm = (side: 0 | 1): Limb => {
    const way = side ? 1 : -1;
    const from: P = [body.axis + way * half, body.shoulderY + 0.012];
    /** The arm is what is furthest from the middle. */
    const edge = (y: number, plain: number): P => {
      const all = row(y);
      if (!all.length) return [body.axis + way * plain, y];
      const x = (side ? all[all.length - 1]![1] : all[0]![0]) * cell;
      return [body.axis + way * clamp(way * (x - body.axis) - 0.026, half * 0.9, 0.34), y];
    };
    return [from, edge(body.shoulderY + 0.175, half + 0.04), edge(body.shoulderY + 0.31, half + 0.06)];
  };
  const leg = (side: 0 | 1): Limb => {
    const way = side ? 1 : -1;
    const hip = body.shoulderY + 0.3;
    const low = (y: number): P => {
      const mine = row(y).map(([a, b]) => ((a + b) / 2) * cell).filter((x) => way * (x - body.axis) > 0.015 && Math.abs(x - body.axis) < 0.2);
      return [mine.length ? (side ? Math.max(...mine) : Math.min(...mine)) : body.axis + way * 0.05, y];
    };
    return [[body.axis + way * body.shoulderW * 0.2, hip], low(0.72), low(0.92)];
  };
  return { arms: [arm(0), arm(1)], legs: [leg(0), leg(1)] };
}

export function readFrame(g: Grid, found: number[], body: Body): Frame {
  const joints = jointsFrom(found, g.ratio) ?? jointsGuess(g, body);
  const { arms, legs } = joints;
  const cell = g.ratio / g.w;
  const top = between(arms[0][0], arms[1][0], 0.5);
  const hips = between(legs[0][0], legs[1][0], 0.5);
  const feet = between(legs[0][2], legs[1][2], 0.5);
  const js = Math.abs(arms[1][0][0] - arms[0][0][0]) / 2;
  const jh = Math.max(Math.abs(legs[1][0][0] - legs[0][0][0]) / 2, js * 0.42);
  const middle: number[] = [];
  const sides: [number[], number[]] = [[], []];
  const lower: [Leg, Leg] = [{ middle: [], half: [] }, { middle: [], half: [] }];
  for (let i = 0; i < ROWS; i++) {
    const y = (i + 0.5) / ROWS;
    const x = y < hips[1] ? mix(top[0], hips[0], clamp((y - top[1]) / (hips[1] - top[1]), 0, 1)) : mix(hips[0], feet[0], clamp((y - hips[1]) / (feet[1] - hips[1]), 0, 1));
    middle.push(x);
    const down = (y - top[1]) / (hips[1] - top[1]);
    // What a body of these joints is like. Arms against the sides make the outline wider than the body, and are left out.
    const hip = Math.max(jh * 1.85, js * 0.9);
    const plain = down < 0.25 ? js * 1.08 : down < 0.65 ? mix(js * 1.08, js * 0.92, (down - 0.25) / 0.4) : mix(js * 0.92, hip, clamp((down - 0.65) / 0.35, 0, 1));
    const all = runs(g, clamp(Math.floor(y * g.h), 0, g.h - 1));
    const mine = all.find(([a, b]) => a * cell <= x && b * cell >= x);
    const seen = (side: 0 | 1) => {
      if (!mine || down > 1.25) return plain;
      // When the arm shows on its own beside it, the outline is the body's for sure.
      const apart = all.some(([a, b]) => (side ? a > mine[1] : b < mine[0]));
      return clamp(side ? mine[1] * cell - x : x - mine[0] * cell, plain * 0.8, plain * (apart ? 1.6 : 1.14));
    };
    sides[0].push(seen(0));
    sides[1].push(seen(1));
    for (const k of [0, 1] as const) {
      const way = k ? 1 : -1;
      const joint = y < hips[1] ? legs[k][0][0] : limbAt(legs[k], y);
      const usual = mix(jh * 0.95, jh * 0.55, clamp((y - hips[1]) / 0.42, 0, 1));
      const one = y < hips[1] + 0.05 ? undefined : all.find(([a, b]) => a * cell <= joint && b * cell >= joint);
      let [mid, half] = [joint, usual];
      if (one) {
        // Legs that touch are one stretch: this one goes from the outside edge to halfway between the two.
        const beside = limbAt(legs[1 - k]!, y);
        const touch = one[0] * cell <= beside && one[1] * cell >= beside;
        const outside = (k ? one[1] : one[0]) * cell;
        const inside = touch ? (joint + beside) / 2 : (k ? one[0] : one[1]) * cell;
        // Wide trousers in the photo are wider than any leg, and what is worn over them has to cover them.
        half = clamp(Math.abs(outside - inside) / 2, usual * 0.75, usual * 2.2);
        mid = touch ? outside - way * half : (outside + inside) / 2;
      }
      lower[k].middle.push(clamp(mid, joint - 0.05, joint + 0.05));
      lower[k].half.push(half);
    }
  }
  const leg = (k: 0 | 1): Leg => ({ middle: soft(lower[k].middle, 9), half: soft(lower[k].half, 9) });
  return { joints, middle, sides: [soft(sides[0], 7), soft(sides[1], 7)], arms: [armOf(g, arms[0], 0), armOf(g, arms[1], 1)], legs: [leg(0), leg(1)] };
}

/** The joints say where an arm goes; the outline says exactly where it is, and how thick. */
function armOf(g: Grid, [shoulder, elbow, wrist]: Limb, side: 0 | 1): Arm {
  const cell = g.ratio / g.w;
  const on = ([x, y]: P) => {
    const [c, r] = [Math.floor(x / cell), Math.floor(y * g.h)];
    return c >= 0 && r >= 0 && c < g.w && r < g.h && g.a[r * g.w + c]! > ON;
  };
  const line: P[] = [shoulder];
  const half = [0.031];
  for (const [a, b, k] of [[shoulder, elbow, 0.45], [shoulder, elbow, 0.75], [shoulder, elbow, 1], [elbow, wrist, 0.5], [elbow, wrist, 1]] as const) {
    const p = between(a, b, k);
    const len = far(a, b) || 1e-6;
    // Away from the body, across the arm.
    let out: P = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
    if (out[0] * (side ? 1 : -1) - out[1] < 0) out = [-out[0], -out[1]];
    const edge = (way: 1 | -1) => {
      for (let d = 0; d < 0.075; d += 0.002) if (!on([p[0] + out[0] * d * way, p[1] + out[1] * d * way])) return d;
      return null;
    };
    const usual = line.length < 3 ? 0.029 : line.length < 5 ? 0.025 : 0.02;
    const [outer, inner] = on(p) ? [edge(1), edge(-1)] : [null, null];
    const apart = outer !== null && inner !== null && outer + inner < usual * 3.2;
    const thick = apart ? clamp((outer + inner) / 2, usual * 0.75, usual * 1.5) : usual;
    const shift = apart ? (outer - inner) / 2 : outer !== null ? outer - thick : 0;
    line.push([p[0] + out[0] * clamp(shift, -0.03, 0.03), p[1] + out[1] * clamp(shift, -0.03, 0.03)]);
    half.push(thick);
  }
  return { line, half };
}

const limbAt = ([a, b, c]: Limb, y: number) => (y < b[1] ? mix(a[0], b[0], clamp((y - a[1]) / (b[1] - a[1] || 1), 0, 1)) : mix(b[0], c[0], clamp((y - b[1]) / (c[1] - b[1] || 1), 0, 1)));
const rowOf = (list: number[], y: number) => {
  const at = clamp(y * ROWS - 0.5, 0, ROWS - 1);
  const i = Math.floor(at);
  return mix(list[i]!, list[Math.min(ROWS - 1, i + 1)]!, at - i);
};

/** A line with a bend: where it is after `t`, and which way it goes there. */
function along(line: P[], t: number): { at: P; way: P } {
  const point = (d: number): P => {
    let left = d;
    for (let i = 0; i + 1 < line.length; i++) {
      const len = far(line[i]!, line[i + 1]!);
      if (left <= len || i + 2 === line.length) return between(line[i]!, line[i + 1]!, left / (len || 1e-6));
      left -= len;
    }
    return line[0]!;
  };
  // Looking a little ahead and behind rounds the elbow.
  const [a, b] = [point(t - 0.028), point(t + 0.028)];
  const len = far(a, b) || 1e-6;
  const at = between(between(a, b, 0.5), point(t), 0.5);
  return { at, way: [(b[0] - a[0]) / len, (b[1] - a[1]) / len] };
}

// The garment -----------------------------------------------------------------

/** `reach` is how wide it is on both sides of its axis, from the shoulder to the cuff: first the side of the armpit. `hole` is half the armhole. */
type Sleeve = { root: P; way: P; long: number; hole: number; outside: 1 | -1; reach: [number[], number[]] };
type Cloth = {
  /** For every row: the middle of the garment, and how far its body reaches on both sides, sleeves left out. */
  middle: number[];
  sides: [number[], number[]];
  /** Row where the sleeve comes off the body, and where the shoulder is. */
  armpit: [number, number];
  shoulder: number;
  sleeves: [Sleeve | null, Sleeve | null];
  chest: number;
  /** Which cells are sleeve, below the armpits. */
  loose: Uint8Array;
};

/** A sleeve lying close to the body leaves a gap thinner than a cell, which only makes the outline a little fainter there. */
function parted(g: Grid): Grid {
  const a = g.a.map((v, i) => {
    if (v <= ON || v > 235) return v;
    const c = i % g.w;
    const most = (way: 1 | -1) => Math.max(...[1, 2].map((d) => (c + d * way >= 0 && c + d * way < g.w ? g.a[i + d * way]! : 0)));
    return Math.min(most(1), most(-1)) > v + 18 ? ON : v;
  });
  return { ...g, a };
}

/** Finds sleeves by the sudden step they make in the outline. */
function readCloth(g: Grid, long: boolean): Cloth | null {
  const cell = g.ratio / g.w;
  const tall = 1 / g.h;
  const rows = Array.from({ length: g.h }, (_, r) => runs(g, r));
  const low = rows.slice(Math.round(g.h * (long ? 0.45 : 0.7)), Math.round(g.h * 0.95));
  const centre = g.w / 2;
  const main = (all: [number, number][], x: number) => all.find(([a, b]) => a <= x && b >= x);
  const mids = low.flatMap((r) => { const m = main(r, centre); return m ? [(m[0] + m[1]) / 2] : []; });
  if (mids.length < low.length * 0.7) return null;
  const middle = median(mids);
  if (Math.abs(middle - centre) > g.w * 0.16) return null;

  const spans = rows.map((r) => main(r, middle));
  const reach = (row: number, side: 0 | 1) => { const s = spans[row]; return s ? Math.max(0, side ? s[1] - middle : middle - s[0]) : 0; };
  const armpitOf = (side: 0 | 1) => {
    let [best, at] = [0, -1];
    const [from, to] = [Math.round(g.h * 0.1), Math.round(g.h * (long ? 0.45 : 0.72))];
    for (let r = from; r < to; r++) {
      const under = median([2, 3, 4, 5].map((d) => reach(Math.min(g.h - 1, r + d), side)));
      const step = Math.min(reach(r, side), reach(Math.max(0, r - 1), side)) - under;
      // The last row before the step, not the first: the armpit is the bottom of the sleeve's hole.
      if (step > under * 0.14 && step >= best * 0.98) [best, at] = [step, r + 1];
    }
    return at;
  };
  const pits = [armpitOf(0), armpitOf(1)] as [number, number];
  // A sleeve on one side only is a fold in the photo.
  if (pits[0] < 0 !== pits[1] < 0) pits[0] = pits[1] = Math.max(...pits);
  const sleeved = pits[0] >= 0;
  if (sleeved && Math.abs(pits[0] - pits[1]) > g.h * 0.16) return null;

  const under = (side: 0 | 1) => median([2, 3, 4, 5, 6].map((d) => reach(Math.min(g.h - 1, pits[side] + d), side)));
  const chests = [0, 1].map((s) => (sleeved ? under(s as 0 | 1) : median(Array.from({ length: Math.round(g.h * 0.2) }, (_, i) => reach(Math.round(g.h * 0.3) + i, s as 0 | 1))))) as [number, number];
  if (Math.min(...chests) < g.w * 0.08) return null;
  // The shoulder is where the top edge is above the line of the armpits.
  const edge = (x: number) => { for (let r = 0; r < g.h; r++) if (g.a[r * g.w + clamp(Math.round(x), 0, g.w - 1)]! > ON) return r; return g.h; };
  const tops = [edge(middle - chests[0] * 0.86), edge(middle + chests[1] * 0.86)] as const;
  // Without sleeves, what is highest is the straps.
  const shoulder = sleeved ? Math.min(Math.max(...tops), Math.min(...pits) - 2) : rows.findIndex((r) => r.length > 0);
  if (sleeved && Math.min(...pits) - shoulder < g.h * 0.05) return null;

  const sides = ([0, 1] as const).map((side) => {
    let last = chests[side];
    return soft(rows.map((_, r) => {
      // Where a sleeve touches the body the row is suddenly wider: that is not the body.
      const now = Math.min(reach(r, side), last + g.w * 0.014);
      // Rows with a hole in the middle, like the ones under a curved hem, go on as the one above.
      if (r >= (sleeved ? pits[side] : g.h * 0.3) && now > last * 0.6) last = now;
      return last;
    }), 2);
  }) as [number[], number[]];

  const loose = new Uint8Array(g.w * g.h);
  /** From the armpit down, sleeve is what hangs from the shoulder and is not the body. */
  const gather = (side: 0 | 1) => {
    const way = side ? 1 : -1;
    const line = middle + way * chests[side];
    const before = (r: number, x: number) => x >= 0 && x < g.w && !!loose[(r - 1) * g.w + x];
    for (let r = pits[side]; r < g.h; r++) for (const [a, b] of rows[r]!) {
      if (spans[r] && a === spans[r]![0]) {
        // The sleeve touches the body in this row: past the side of the body, what hangs from the sleeve is sleeve.
        const rest = Math.round(middle + way * (sides[side][r]! + 1));
        const [c, d] = side ? [rest, b] : [a, rest];
        if (d - c > 2 && r > pits[side] && Array.from({ length: d - c }, (_, i) => c + i).filter((x) => before(r, x)).length > (d - c) * 0.6) loose.fill(1, r * g.w + c, r * g.w + d);
        continue;
      }
      if (way * ((a + b) / 2 - middle) < 0) continue;
      let joined = false;
      for (let x = Math.max(0, a - 1); x <= Math.min(g.w - 1, b) && !joined; x++) joined = before(r, x) || (r < pits[side] + 4 && way * (x - line) > 0 && g.a[(r - 1) * g.w + x]! > ON);
      if (joined) loose.fill(1, r * g.w + a, r * g.w + b);
    }
  };
  if (sleeved) { gather(0); gather(1); }

  const sleeve = (side: 0 | 1): Sleeve | null => {
    if (!sleeved) return null;
    const way = side ? 1 : -1;
    const line = middle + way * chests[side];
    const root: P = [line * cell, ((tops[side] + pits[side]) / 2) * tall];
    const cells: P[] = [];
    for (let r = 0; r < g.h; r++) for (const [a, b] of rows[r]!) {
      if (r >= pits[side] && !loose[r * g.w + a]) continue;
      for (let x = a; x < b; x++) if (way * (x + 0.5 - line) > 0) cells.push([(x + 0.5) * cell, (r + 0.5) * tall]);
    }
    if (cells.length < 6) return null;
    const most = Math.max(...cells.map((c) => far(c, root)));
    const end = cells.filter((c) => far(c, root) > most * 0.9);
    const cuff: P = [end.reduce((s, c) => s + c[0], 0) / end.length, end.reduce((s, c) => s + c[1], 0) / end.length];
    const len = far(cuff, root) || 1e-6;
    const u: P = [(cuff[0] - root[0]) / len, (cuff[1] - root[1]) / len];
    const long_ = Math.max(...cells.map((c) => (c[0] - root[0]) * u[0] + (c[1] - root[1]) * u[1]));
    const outside = -u[1] * way - u[0] > 0 ? 1 : -1;
    const BINS = 12;
    const reach_ = [new Array<number>(BINS).fill(0), new Array<number>(BINS).fill(0)] as [number[], number[]];
    for (const c of cells) {
      const [dx, dy] = [c[0] - root[0], c[1] - root[1]];
      const bin = clamp(Math.floor(((dx * u[0] + dy * u[1]) / long_) * BINS), 0, BINS - 1);
      const d = (-dx * u[1] + dy * u[0]) * outside;
      const list = reach_[d > 0 ? 1 : 0];
      list[bin] = Math.max(list[bin]!, Math.abs(d) + cell / 2);
    }
    // Near the shoulder and at the very end the sleeve is cut askew: its own width is the one in between.
    for (const list of reach_) {
      const own = Math.max(median(list.slice(3, 10)), cell * 2);
      list.forEach((v, i) => { list[i] = i < 3 ? clamp(v, own, own * 1.35) : i > 9 ? own : clamp(v, own * 0.7, own * 1.4); });
    }
    return { root, way: u, long: long_, hole: ((pits[side] - tops[side]) / 2) * tall, outside, reach: [soft(reach_[0], 1), soft(reach_[1], 1)] };
  };
  return {
    middle: rows.map(() => middle * cell),
    sides: [sides[0].map((v) => v * cell), sides[1].map((v) => v * cell)],
    armpit: [pits[0] * tall, pits[1] * tall],
    shoulder: shoulder * tall,
    sleeves: [sleeve(0), sleeve(1)],
    chest: (chests[0] + chests[1]) * cell,
    loose,
  };
}

/** Row where trousers split into legs, or null for skirts. */
function crotchOf(g: Grid): number | null {
  const mid = (r: number) => {
    const all = runs(g, r);
    if (all.length < 2) return null;
    const [a, b] = [...all].sort((p, q) => q[1] - q[0] - (p[1] - p[0])).slice(0, 2).sort((p, q) => p[0] - q[0]) as [[number, number], [number, number]];
    const even = (b[1] - b[0]) / (a[1] - a[0]);
    return even > 0.45 && even < 2.2 && Math.abs((a[1] + b[0]) / 2 - g.w / 2) < g.w * 0.22;
  };
  const from = Math.round(g.h * 0.9);
  if (!mid(from) && !mid(Math.round(g.h * 0.8))) return null;
  let at = from;
  let misses = 0;
  for (let r = from; r > g.h * 0.12 && misses < 4; r--) {
    if (mid(r)) [at, misses] = [r, 0];
    else misses++;
  }
  return at / g.h;
}

// The net ---------------------------------------------------------------------

type Spread = (x: number, y: number) => readonly [x: number, y: number, light: number];

/** Cuts the garment in small squares, leaves out the empty ones, and sends their corners through `spread`. */
class Net {
  points: number[] = [];
  triangles: number[] = [];

  constructor(private g: Grid, private step = 2) {}

  /** `mine` tells, cell by cell, what this piece is made of: a square on the border of two pieces is cut in smaller ones. */
  add(spread: Spread, wanted: (x: number, y: number) => boolean, mine?: (c: number, r: number) => boolean) {
    const { g, step } = this;
    const [cols, lines] = [Math.ceil(g.w / step), Math.ceil(g.h / step)];
    const known = new Map<number, number>();
    const corner = (c: number, r: number) => {
      const key = r * (g.w + 1) + c;
      let n = known.get(key);
      if (n === undefined) {
        n = this.points.length / 5;
        const [u, v] = [c / g.w, r / g.h];
        const [x, y, light] = spread(u * g.ratio, v);
        this.points.push(u, v, x, y, light);
        known.set(key, n);
      }
      return n;
    };
    for (let l = 0; l < lines; l++) for (let c = 0; c < cols; c++) {
      let on = false;
      // One cell more on every side keeps the soft edge of the photo.
      for (let y = l * step - 1; y <= l * step + step && !on; y++) for (let x = c * step - 1; x <= c * step + step && !on; x++) {
        on = x >= 0 && y >= 0 && x < g.w && y < g.h && g.a[y * g.w + x]! > 8;
      }
      if (!on || !wanted(((c + 0.5) * step * g.ratio) / g.w, ((l + 0.5) * step) / g.h)) continue;
      const [x0, y0, x1, y1] = [c * step, l * step, Math.min(g.w, (c + 1) * step), Math.min(g.h, (l + 1) * step)];
      const square = (fx: number, fy: number, tx: number, ty: number) => {
        const [a, b, d, e] = [corner(fx, fy), corner(tx, fy), corner(fx, ty), corner(tx, ty)];
        this.triangles.push(a, b, d, b, e, d);
      };
      const cells: [number, number][] = [];
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (!mine || mine(x, y)) cells.push([x, y]);
      if (cells.length === (x1 - x0) * (y1 - y0)) square(x0, y0, x1, y1);
      else for (const [x, y] of cells) square(x, y, x + 1, y + 1);
    }
  }

  done(axis: number): Mesh | null {
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    const { points } = this;
    for (let i = 0; i < points.length; i += 5) {
      [x0, x1] = [Math.min(x0, points[i + 2]!), Math.max(x1, points[i + 2]!)];
      [y0, y1] = [Math.min(y0, points[i + 3]!), Math.max(y1, points[i + 3]!)];
    }
    const [w, h] = [x1 - x0, y1 - y0];
    if (!(w > 0.02 && h > 0.02 && w < 1.2 && h < 1.1)) return null;
    const out = points.map((n, i) => {
      const v = i % 5 === 2 ? (n - x0) / w : i % 5 === 3 ? (n - y0) / h : n;
      return Math.round(v * 1e4) / 1e4;
    });
    return { spot: { x: (x0 + x1) / 2 - axis, y: (y0 + y1) / 2, w, h }, ratio: w / h, points: out, triangles: this.triangles };
  }
}

const ease = { top: 0.55, outer: 0.75, dress: 0.6 } as const;

function upper(photo: Grid, slot: 'top' | 'outer' | 'dress', f: Frame, body: Body): Mesh | null {
  const g = parted(photo);
  const cloth = readCloth(g, slot === 'dress');
  if (!cloth) return null;
  const { sleeves } = cloth;
  // No sleeves found and yet as wide as if there were: they lie on the body, and cannot be told apart.
  if (!sleeves[0] && slot !== 'dress' && g.ratio > 0.95) return null;
  const { arms, legs } = f.joints;
  const joint = (arms[0][0][1] + arms[1][0][1]) / 2;
  const js = Math.abs(arms[1][0][0] - arms[0][0][0]);
  const hipY = (legs[0][0][1] + legs[1][0][1]) / 2;
  const wide = clamp(body.shoulderW, js * 1.12, js * 1.4);
  const room = slot === 'outer' ? 1.16 : slot === 'dress' ? 0.96 : 1.06;
  // Flat, a garment is as wide as the shoulders and a bit more. Its length follows, within reason.
  const below = 1 - cloth.shoulder;
  const [short, tall] = slot === 'dress' ? [0.4, 0.7] : slot === 'outer' ? [0.32, 0.7] : [0.24, 0.4];
  const s = clamp(clamp((wide * room) / cloth.chest, short / below, tall / below), 0.2, 1.4);
  // The top of the shoulder is a little above the joint.
  const lift = joint - 0.028 - (slot === 'outer' ? 0.006 : 0);
  const rowsN = cloth.sides[0].length;
  const side = (x: number, y: number) => {
    const mid = cloth.middle[0]!;
    const k = x < mid ? 0 : 1;
    const at = clamp(y * rowsN - 0.5, 0, rowsN - 1);
    const i = Math.floor(at);
    const list = cloth.sides[k];
    return { k: k as 0 | 1, off: Math.abs(x - mid), half: mix(list[i]!, list[Math.min(rowsN - 1, i + 1)]!, at - i) };
  };
  const goes = (y: number) => lift + (y - cloth.shoulder) * s;
  /** Half the width the garment takes on the person at a row, for a natural half width. */
  const hug = (k: 0 | 1, y: number, natural: number) => {
    const skin = rowOf(f.sides[k], y) * (slot === 'outer' ? 1.12 : 1.05);
    const loose = mix(ease[slot], 0.95, smooth(hipY - 0.04, hipY + 0.12, y));
    const cloth_ = natural * 0.94;
    return cloth_ > skin ? skin + (cloth_ - skin) * loose : mix(skin, cloth_, 0.12);
  };
  const torso: Spread = (x, y) => {
    const { k, off, half } = side(x, y);
    const to = goes(y);
    const mid = rowOf(f.middle, to);
    const u = off / half;
    // Around the collar the garment keeps its own width: it is the neck in there, not the chest.
    const wideAt = mix(half * s, hug(k, Math.max(to, lift), half * s), smooth(cloth.shoulder - 0.1, cloth.shoulder + 0.12, y));
    return [mid + (k ? 1 : -1) * u * wideAt, to, 1 - 0.2 * smooth(0.55, 1.05, u)];
  };
  if (!sleeves[0] || !sleeves[1]) {
    const net = new Net(g);
    net.add(torso, () => true);
    return net.done(body.axis);
  }
  const arm = ([0, 1] as const).map((k): Spread => {
    const { root, way, long, hole, outside, reach: wide_ } = sleeves[k]!;
    const [rx, ry] = torso(root[0], root[1]);
    const { line: limb, half: thick } = f.arms[k];
    const whole_ = limb.slice(1).reduce((sum, p, i) => sum + far(limb[i]!, p), 0);
    // The sleeve starts from the point of the arm next to the armhole.
    let [start, near] = [0, Infinity];
    for (let t = 0; t < whole_ * 0.4; t += 0.004) {
      const gone = far(along(limb, t).at, [rx, ry]);
      if (gone < near) [start, near] = [t, gone];
    }
    const reach = whole_ - start;
    // Long sleeves end at the wrists. Short ones keep their length.
    const plain = (long * s) / reach;
    const len = plain > 0.7 ? reach * (slot === 'outer' ? 1.1 : 1.06) : long * s;
    return (x, y) => {
      const [dx, dy] = [x - root[0], y - root[1]];
      const share = (dx * way[0] + dy * way[1]) / long;
      const t = share * len;
      const d = -dx * way[1] + dy * way[0];
      const go = along(limb, start + t);
      const at = clamp((start + t) / whole_, 0, 1) * (thick.length - 1);
      const skin = mix(thick[Math.floor(at)]!, thick[Math.ceil(at)]!, at % 1) * (slot === 'outer' ? 1.3 : 1.14);
      const out = d * outside > 0;
      const list = wide_[out ? 1 : 0];
      const bin = clamp(share, 0, 1) * (list.length - 1);
      const own = mix(list[Math.floor(bin)]!, list[Math.ceil(bin)]!, bin % 1);
      // Cloth lies on the outside of an arm, and what is too much hangs under it.
      const rest = skin + Math.max(0, own * s * 0.9 - skin) * (out ? 0.25 : 0.6);
      // The armhole stands upright: a raised arm shows all of it, one along the body only its edge.
      const up = Math.abs(go.way[0]) * hole * s * (out ? 0.85 : 0.7);
      const to = mix(Math.max(rest, up), rest, smooth(0, 0.4, t / reach));
      const u = Math.min(1.15, Math.abs(d) / own);
      const off = Math.sign(d) * u * to;
      return [go.at[0] - go.way[1] * off, go.at[1] + go.way[0] * off, 1 - 0.17 * smooth(0.45, 1.1, u)];
    };
  }) as [Spread, Spread];
  /** Above the armpits, body turns into sleeve little by little. */
  const whole: Spread = (x, y) => {
    const a = torso(x, y);
    const { k, off } = side(x, y);
    const pit = cloth.armpit[k];
    const { root, hole } = sleeves[k]!;
    const line = Math.abs(root[0] - cloth.middle[0]!);
    const band = hole * 0.7 * clamp((pit - y) / (pit - cloth.shoulder), 0, 1) + 0.004;
    const w = y > pit + 2.2 / g.h ? 0 : smooth(-band * 0.1, band * 1.1, off - line);
    if (!w) return a;
    const b = arm[k](x, y);
    return [mix(a[0], b[0], w), mix(a[1], b[1], w), mix(1 - (1 - a[2]) * (1 - w), b[2], w)];
  };
  /** Sleeve (1), body (0) or nothing (-1). An empty cell goes with what is next to it: cloth has a soft edge. */
  const part = (c: number, r: number) => {
    const on = (j: number, i: number) => i >= 0 && j >= 0 && i < g.h && j < g.w && g.a[i * g.w + j]! > ON;
    if (on(c, r)) return cloth.loose[r * g.w + c]!;
    for (const d of [1, 2]) {
      let found = -1;
      for (let i = r - d; i <= r + d; i++) for (let j = c - d; j <= c + d; j++) {
        // Next to both, it goes with the body, which is drawn on top.
        if (on(j, i)) found = found === 0 ? 0 : cloth.loose[i * g.w + j]!;
      }
      if (found >= 0) return found;
    }
    return -1;
  };
  /** Sleeve and body share two rows where they are sewn together, so no gap shows. */
  const isSleeve = (c: number, r: number) => part(c, r) === 1 || (part(c, r) === 0 && part(c, r + 1) + part(c, r + 2) > 0 && g.a[r * g.w + c]! > ON);
  const isBody = (c: number, r: number) => part(c, r) === 0 || (part(c, r) === 1 && r > 1 && (part(c, r - 1) === 0 || part(c, r - 2) === 0) && g.a[r * g.w + c]! > ON);
  const outer = (x: number, y: number) => {
    const { k, off } = side(x, y);
    return y < cloth.armpit[k] + 3 / g.h && off > Math.abs(sleeves[k]!.root[0] - cloth.middle[0]!);
  };
  // Sleeves first: with the arms down the body covers the cloth that gathers in the armpit.
  const net = new Net(g);
  for (const k of [0, 1] as const) net.add(arm[k], (x, y) => side(x, y).k === k && y > cloth.armpit[k] - 3 / g.h, isSleeve);
  net.add(whole, (x, y) => outer(x, y), (c, r) => (r + 1) / g.h < cloth.armpit[side(((c + 0.5) / g.w) * g.ratio, 0).k] + 2.2 / g.h && isBody(c, r));
  // Under the armpits, what is further out than the body is a crumb of the sleeve's edge.
  const near = (x: number, y: number) => { const { k, off, half } = side(x, y); return y < cloth.armpit[k] || off < half * 1.15; };
  net.add(torso, (x, y) => !outer(x, y) && near(x, y), isBody);
  return net.done(body.axis);
}

function lower(g: Grid, f: Frame, body: Body): Mesh | null {
  const cell = g.ratio / g.w;
  const spans = Array.from({ length: g.h }, (_, r) => runs(g, r));
  const across_ = spans.map((r) => (r.length ? (r[r.length - 1]![1] - r[0]![0]) * cell : 0));
  const waist = median(across_.slice(Math.round(g.h * 0.03), Math.round(g.h * 0.12)));
  // Nobody lays trousers down perfectly straight: at the very top there may be only a corner of the waist.
  const belt = across_.findIndex((w) => w > waist * 0.85);
  if (belt < 0 || belt > g.h * 0.2) return null;
  if (waist < g.ratio * 0.2) return null;
  const { legs } = f.joints;
  const hipY = (legs[0][0][1] + legs[1][0][1]) / 2;
  const top = hipY - 0.07;
  // Twice as long as wide at the waist: trousers, even when the legs lie one against the other in the photo.
  const long = 1 / waist > 1.9;
  const found = crotchOf(g);
  const crotch = found === null ? (long && g.ratio < 0.47 ? 0.32 : null) : long ? Math.min(found, 0.36) : found;
  const hipW = rowOf(f.sides[0], hipY) + rowOf(f.sides[1], hipY);
  const waistW = (rowOf(f.sides[0], top) + rowOf(f.sides[1], top)) * 1.05;
  const s = clamp((waistW / waist) * 1.02, 0.15, 1.6);
  const outer = soft(spans.map((r, i) => (i < belt ? spans[belt]! : r)).map((r) => (r.length ? r[0]![0] * cell : -1)).map((v, i, all) => (v < 0 ? (all.find((x, j) => j > i && x >= 0) ?? 0) : v)), 2);
  const other = soft(spans.map((r, i) => (i < belt ? spans[belt]! : r)).map((r) => (r.length ? r[r.length - 1]![1] * cell : -1)).map((v, i, all) => (v < 0 ? (all.find((x, j) => j > i && x >= 0) ?? g.ratio) : v)), 2);
  const at = (list: number[], y: number) => {
    const n = clamp(y * g.h - 0.5, 0, g.h - 1);
    return mix(list[Math.floor(n)]!, list[Math.min(g.h - 1, Math.floor(n) + 1)]!, n - Math.floor(n));
  };
  // The top edge, column by column, so that a crooked or curved waist goes straight around the person.
  const [from, to_] = [spans[belt]![0]![0] + 1, spans[belt]![spans[belt]!.length - 1]![1] - 2];
  const rim = soft(Array.from({ length: g.w }, (_, x) => {
    const r = spans.findIndex((_all, i) => g.a[i * g.w + clamp(x, from, to_)]! > ON);
    return clamp(r / g.h, 0, 0.16);
  }), 2);
  /** The row as if the waist were straight. Further down nothing changes. */
  const level = (x: number, y: number, until: number) => {
    const e = rim[clamp(Math.floor(x / cell), 0, g.w - 1)]!;
    return y >= until ? y : (Math.max(y - e, -0.01) / (until - e)) * until;
  };
  const hug = (k: 0 | 1, y: number, natural: number) => {
    const skin = rowOf(f.sides[k], y) * 1.05;
    return natural > skin ? skin + (natural - skin) * 0.8 : skin;
  };

  if (crotch === null) {
    const length = clamp(s, 0.16, 0.46);
    const net = new Net(g);
    net.add((x, y) => {
      const [a, b] = [at(outer, y), at(other, y)];
      const mid = (a + b) / 2;
      const half = Math.max((b - a) / 2, 1e-3);
      const to = top + level(x, y, 0.4) * length;
      const k = x < mid ? 0 : 1;
      const u = Math.abs(x - mid) / half;
      return [rowOf(f.middle, to) + (k ? 1 : -1) * u * hug(k, to, half * s), to, 1 - 0.18 * smooth(0.55, 1.05, u)];
    }, () => true);
    return net.done(body.axis);
  }

  // The two legs of the trousers, row by row: from outside to inside.
  const split = Math.round(crotch * g.h);
  const gapAt = (r: number): [number, number] => {
    const all = spans[clamp(r, 0, g.h - 1)]!;
    if (all.length < 2) return [NaN, NaN];
    const two = [...all].sort((p, q) => q[1] - q[0] - (p[1] - p[0])).slice(0, 2).sort((p, q) => p[0] - q[0]);
    return [two[0]![1] * cell, two[1]![0] * cell];
  };
  // A leg that lies askew has a slanted hem: below its last whole row the sides go on straight, and the hem is levelled.
  const hem = ([0, 1] as const).map((k) => {
    const wideAt = (r: number) => { const gap = gapAt(r); const all = spans[r]!; return Number.isNaN(gap[0]) || !all.length ? 0 : k ? all[all.length - 1]![1] * cell - gap[1] : gap[0] - all[0]![0] * cell; };
    const usual = median(Array.from({ length: Math.round(g.h * 0.2) }, (_, i) => wideAt(Math.round(g.h * 0.72) + i)));
    let r = g.h - 1;
    while (r > g.h * 0.8 && wideAt(r) < usual * 0.88) r--;
    const side = k ? other : outer;
    for (let i = r + 1; i < g.h; i++) side[i] = side[r]!;
    return r;
  });
  const soles = soft(Array.from({ length: g.w }, (_, x) => {
    let r = g.h - 1;
    while (r > 0 && g.a[r * g.w + x]! <= ON) r--;
    return clamp((r + 1) / g.h, 0.84, 1);
  }), 1);
  const low = (x: number, y: number, k: 0 | 1) => {
    if (y <= 0.8) return y;
    const [a, b] = [at(k ? inner[1] : outer, 0.9) / cell + 1.5, at(k ? other : inner[0], 0.9) / cell - 1.5];
    const e = soles[clamp(Math.floor(clamp(x / cell, a, b)), 0, g.w - 1)]!;
    return Math.min(1, 0.8 + ((y - 0.8) / (e - 0.8)) * 0.2);
  };
  const inner: [number[], number[]] = [[], []];
  let last: [number, number] = gapAt(split);
  // Legs that touch part in the middle.
  if (Number.isNaN(last[0])) last = [(outer[split]! + other[split]!) / 2, (outer[split]! + other[split]!) / 2];
  const start = (last[0] + last[1]) / 2;
  for (let r = 0; r < g.h; r++) {
    const gap = r < split ? [start, start] as [number, number] : gapAt(r);
    if (!Number.isNaN(gap[0])) last = gap;
    inner[0].push(r > hem[0]! ? inner[0][hem[0]!]! : last[0]);
    inner[1].push(r > hem[1]! ? inner[1][hem[1]!]! : last[1]);
  }
  // Jeans are cut on the hips more than on the waist.
  const seat = at(other, crotch * 0.85) - at(outer, crotch * 0.85);
  const across = Math.min(s, (hipW * 1.12) / (seat || 1));
  const fork = Math.max(hipY + 0.03, top + 0.1);
  const ankle = (legs[0][2][1] + legs[1][2][1]) / 2;
  const down = 1 - crotch;
  // Trousers end at the ankles. Shorts keep their own length.
  const natural = down * s;
  // Wide trousers in the photo fall on the shoes, further down than the ankles.
  const baggy = smooth(0.026, 0.04, (rowOf(f.legs[0].half, ankle - 0.04) + rowOf(f.legs[1].half, ankle - 0.04)) / 2);
  const leg = long ? Math.min(ankle + mix(0.012, 0.055, baggy), 0.965) - fork : natural;
  const goes = (y: number) => (y < crotch ? top + (y / crotch) * (fork - top) : fork + ((y - crotch) / down) * leg);
  const one = (k: 0 | 1): Spread => (x, y) => {
    const to = goes(low(x, level(x, y, crotch), k));
    const way = k ? 1 : -1;
    const [out, inn] = [at(k ? other : outer, y), at(inner[k], y)];
    const u = clamp((x - inn) / (out - inn || 1e-3), -0.12, 1.15); // 0 inside, 1 outside
    const mid = rowOf(f.middle, to);
    const edge = hug(k, Math.min(to, fork), Math.abs(out - inn) * across);
    // Around the hips both halves are one piece; lower down each follows its leg.
    const w = smooth(fork - 0.005, fork + 0.13, to);
    const own = rowOf(f.legs[k].middle, to);
    const skin = rowOf(f.legs[k].half, to) * 1.12;
    const cloth = (Math.abs(out - inn) / 2) * across * 0.88;
    const half = cloth > skin ? skin + (cloth - skin) * 0.8 : skin;
    const [x0, x1] = [mix(mid, own - way * half, w), mix(mid + way * edge, own + way * half, w)];
    const shade = y < crotch ? smooth(0.6, 1.05, u) : Math.max(smooth(0.6, 1.05, u), smooth(0.4, 0, u) * w);
    return [mix(x0, x1, u), to, 1 - 0.2 * shade];
  };
  if (hipW < 0.06) return null;
  const net = new Net(g);
  net.add(one(0), (x, y) => x < (at(inner[0], y) + at(inner[1], y)) / 2);
  net.add(one(1), (x, y) => x >= (at(inner[0], y) + at(inner[1], y)) / 2);
  return net.done(body.axis);
}

/** Two shoes side by side go one on each foot. */
function shoes(g: Grid, f: Frame, body: Body): Mesh | null {
  const cell = g.ratio / g.w;
  const full = Array.from({ length: g.w }, (_, x) => { for (let y = 0; y < g.h; y++) if (g.a[y * g.w + x]! > ON) return true; return false; });
  const gap = full.findIndex((on, x) => !on && x > g.w * 0.3 && x < g.w * 0.7);
  if (gap < 0) return null;
  const { legs } = f.joints;
  const k = body.shoulderW / 0.255;
  const s = Math.min((0.2 * k) / g.ratio, 0.2);
  const net = new Net(g);
  for (const side of [0, 1] as const) {
    const [from, to] = side ? [gap, g.w] : [0, gap];
    let [a, b] = [to, from];
    for (let x = from; x < to; x++) if (full[x]) [a, b] = [Math.min(a, x), Math.max(b, x + 1)];
    const mid = ((a + b) / 2) * cell;
    const foot = legs[side][2][0] + (side ? 1 : -1) * 0.006;
    net.add((x, y) => [foot + (x - mid) * s, 1.005 - (1 - y) * s, 1], (x) => (side ? x >= gap * cell : x < gap * cell));
  }
  return net.done(body.axis);
}

/** How crooked the garment lies in the photo, in radians: the tilt at which its two halves mirror each other best. */
function tiltOf(g: Grid): number {
  const cell = g.ratio / g.w;
  const cells: P[] = [];
  for (let r = 0; r < g.h; r++) for (let c = r % 2; c < g.w; c += 2) if (g.a[r * g.w + c]! > ON) cells.push([(c + 0.5) * cell, (r + 0.5) / g.h]);
  if (cells.length < 40) return 0;
  const [mx, my] = [cells.reduce((s, c) => s + c[0], 0) / cells.length, cells.reduce((s, c) => s + c[1], 0) / cells.length];
  const even = (angle: number) => {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    let n = 0;
    for (const [x, y] of cells) {
      // How far it is from the axis, twice over: on the other side should be cloth as well.
      const d = 2 * ((x - mx) * cos + (y - my) * sin);
      const [c, r] = [Math.floor((x - d * cos) / cell), Math.floor((y - d * sin) * g.h)];
      if (c >= 0 && r >= 0 && c < g.w && r < g.h && g.a[r * g.w + c]! > ON) n++;
    }
    return n / cells.length;
  };
  const straight = even(0);
  let [best, at] = [straight + 0.012, 0];
  for (let d = -20; d <= 20; d++) {
    const angle = (d * Math.PI) / 180;
    const now = even(angle) - Math.abs(d) * 0.001;
    if (now > best) [best, at] = [now, angle];
  }
  return Math.abs(at) < 0.02 ? 0 : at;
}

/** The same outline turned upright, and the way back from there to the photo (both from 0 to 1). */
function upright(g: Grid, angle: number): { grid: Grid; back: (u: number, v: number) => P } {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const cell = g.ratio / g.w;
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let r = 0; r < g.h; r++) for (let c = 0; c < g.w; c++) {
    if (g.a[r * g.w + c]! <= ON) continue;
    const [x, y] = [(c + 0.5) * cell, (r + 0.5) / g.h];
    const [a, b] = [x * cos + y * sin, y * cos - x * sin];
    [x0, x1, y0, y1] = [Math.min(x0, a), Math.max(x1, a), Math.min(y0, b), Math.max(y1, b)];
  }
  const rim = 0.7 / g.h;
  [x0, x1, y0, y1] = [x0 - rim, x1 + rim, y0 - rim, y1 + rim];
  const back = (u: number, v: number): P => {
    const [a, b] = [mix(x0, x1, u), mix(y0, y1, v)];
    return [(a * cos - b * sin) / g.ratio, a * sin + b * cos];
  };
  const a: number[] = [];
  const near = (c: number, r: number) => (c >= 0 && r >= 0 && c < g.w && r < g.h ? g.a[r * g.w + c]! : 0);
  for (let r = 0; r < g.h; r++) for (let c = 0; c < g.w; c++) {
    const [u, v] = back((c + 0.5) / g.w, (r + 0.5) / g.h);
    const [x, y] = [u * g.w - 0.5, v * g.h - 0.5];
    const [i, j] = [Math.floor(x), Math.floor(y)];
    a.push(mix(mix(near(i, j), near(i + 1, j), x - i), mix(near(i, j + 1), near(i + 1, j + 1), x - i), y - j));
  }
  return { grid: { w: g.w, h: g.h, ratio: (x1 - x0) / (y1 - y0), a }, back };
}

function cutFor(garment: Grid, slot: Category, frame: Frame, body: Body): Mesh | null {
  if (slot === 'bottom') return lower(garment, frame, body);
  if (slot === 'top' || slot === 'outer' || slot === 'dress') return upper(garment, slot, frame, body);
  return null;
}

/** Null when the outline says too little: the garment is then laid on the person as it is. */
export function drape(garment: Grid, slot: Category, frame: Frame, body: Body): Mesh | null {
  if (garment.a.length !== garment.w * garment.h) return null;
  if (slot === 'shoes') return shoes(garment, frame, body);
  const angle = tiltOf(garment);
  if (!angle) return cutFor(garment, slot, frame, body);
  const { grid, back } = upright(garment, angle);
  const mesh = cutFor(grid, slot, frame, body);
  if (!mesh) return cutFor(garment, slot, frame, body);
  const points = [...mesh.points];
  for (let i = 0; i < points.length; i += 5) {
    const [u, v] = back(points[i]!, points[i + 1]!);
    [points[i], points[i + 1]] = [Math.round(u * 1e4) / 1e4, Math.round(v * 1e4) / 1e4];
  }
  return { ...mesh, points };
}
