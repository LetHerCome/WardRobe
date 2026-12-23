import { AMBIENTS, type Ambient } from './ambients';
import { inkOn, toLch } from './color';
import { compose, DRAW_ORDER, FRAME_RATIO, onPerson, PERSON, type Person, type Placed } from './layout';
import { seeded } from './style';
import type { Category, Garment, Outfit, Wardrobe } from './types';

/**
 * A reel is a list of sprites, each with its position written down for every frame.
 * The preview, the web export and the two native encoders all read the same numbers,
 * so what people see on the phone is what lands on TikTok.
 */
export const WIDTH = 1080;
export const HEIGHT = 1920;
export const FPS = 30;
/** x, y, scale, rotation in degrees, opacity. */
export const STRIDE = 5;

export type Sprite =
  | { kind: 'image'; garment: string; w: number; h: number }
  | { kind: 'text'; text: string; size: number; color: string; font: 'display' | 'body'; anchor: 'left' | 'center' }
  | { kind: 'rect'; color: string; w: number; h: number; radius: number };

export type Scene = {
  frames: number;
  background: string[];
  sprites: (Sprite & { track: number[] })[];
};

export const REEL_STYLES = ['slot', 'versus', 'build', 'runway', 'recap'] as const;
export type ReelStyle = (typeof REEL_STYLES)[number];
export const FREE_STYLES: ReadonlySet<ReelStyle> = new Set(['slot', 'versus']);

export type ReelLook = { outfit: Outfit; ambient: Ambient };

export type ReelInput = {
  style: ReelStyle;
  looks: ReelLook[];
  wardrobe: Wardrobe;
  /** Wears the clothes, when people choose to appear in the video. */
  person?: Person;
  hook: string;
  bpm: number;
  watermark: string | null;
  /** Only for the recap. */
  stats?: { clothes: number; looks: number; clothesLabel: string; looksLabel: string; palette: string[]; closing: string; number: (n: number) => string };
  seed?: number;
};

type State = [x: number, y: number, scale: number, rot: number, alpha: number];

// TikTok draws its buttons on the right and its caption at the bottom: keep the clothes clear of both.
const CX = 525;
const OUTFIT_W = 740;
const OUTFIT_TOP = 370;
const HIDDEN: State = [0, 0, 0, 0, 0];

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const outCubic = (k: number) => 1 - (1 - k) ** 3;
const outQuint = (k: number) => 1 - (1 - k) ** 5;
const inCubic = (k: number) => k ** 3;
const outBack = (k: number) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
/** A quick swell at `at` that dies away. */
const pulse = (t: number, at: number, len = 0.32) => (t < at || t > at + len ? 0 : Math.sin((Math.PI * (t - at)) / len));

class Stage {
  sprites: { sprite: Sprite; at: (t: number) => State }[] = [];
  bg: (t: number) => string = () => '#000000';

  add(sprite: Sprite, at: (t: number) => State) {
    this.sprites.push({ sprite, at });
  }

  render(seconds: number): Scene {
    const frames = Math.round(seconds * FPS);
    const background: string[] = [];
    const tracks = this.sprites.map(() => new Array<number>(frames * STRIDE));
    for (let f = 0; f < frames; f++) {
      const t = f / FPS;
      background.push(this.bg(t));
      this.sprites.forEach(({ at }, i) => {
        const s = at(t);
        for (let k = 0; k < STRIDE; k++) tracks[i]![f * STRIDE + k] = Math.round(s[k]! * 1000) / 1000;
      });
    }
    return { frames, background, sprites: this.sprites.map(({ sprite }, i) => ({ ...sprite, track: tracks[i]! })) };
  }
}

/** Breaks a title into lines that fit the frame at the display size. */
export function wrap(text: string, max = 17): string[] {
  const lines: string[] = [];
  for (const word of text.trim().split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && `${last} ${word}`.length <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines.filter(Boolean).slice(0, 3);
}

function title(stage: Stage, text: string, color: (t: number) => [string, boolean], from: number, to: number, colors: string[]) {
  const lines = wrap(text);
  // More lines, smaller letters: the last one always ends above the clothes.
  const size = [132, 116, 92][lines.length - 1] ?? 132;
  const top = (lines.length > 1 ? 230 : 250) - ((lines.length - 1) * size * 0.88) / 2;
  lines.forEach((line, i) => {
    for (const c of colors) {
      stage.add({ kind: 'text', text: line, size, color: c, font: 'display', anchor: 'center' }, (t) => {
        const [now, on] = color(t);
        if (now !== c || !on || t < from || t > to) return HIDDEN;
        const k = outBack(span(t, from + i * 0.08, from + 0.36 + i * 0.08));
        return [CX, top + i * size * 0.88 + (1 - k) * 60, lerp(0.8, 1, k), 0, clamp(k * 1.6) * (1 - span(t, to - 0.15, to))];
      });
    }
  });
}

const place = (p: Omit<Placed, 'slot' | 'id'>, cx = CX, top = OUTFIT_TOP, w = OUTFIT_W) => ({
  x: cx + (p.x - 0.5) * w,
  y: top + p.y * w,
  w: p.w * w,
  h: p.h * w,
  rot: p.rot,
});

/** The person, who is there all the time, and the clothes, which come and go. */
function apartFrom(parts: Placed[]): [Placed | undefined, (Placed & { slot: Category })[]] {
  return [parts.find((p) => p.slot === PERSON), parts.filter((p): p is Placed & { slot: Category } => p.slot !== PERSON)];
}

const image = (id: string, box: { w: number; h: number }): Sprite => ({ kind: 'image', garment: id, w: Math.round(box.w), h: Math.round(box.h) });

function watermark(stage: Stage, text: string | null, ink: (t: number) => string, inks: string[], end: number) {
  if (!text) return;
  for (const color of new Set(inks)) {
    stage.add({ kind: 'text', text, size: 46, color, font: 'display', anchor: 'left' }, (t) =>
      ink(t) === color && t <= end ? [64, 1500, 1, 0, 0.85] : HIDDEN,
    );
  }
}

/** Whether a garment of this colour still stands out on top of `bg`. */
function apart(bg: string, garment: string | undefined): boolean {
  if (!garment) return true;
  const [p, q] = [toLch(bg), toLch(garment)];
  const [hp, hq] = [(p.h * Math.PI) / 180, (q.h * Math.PI) / 180];
  return Math.hypot(p.l - q.l, p.c * Math.cos(hp) - q.c * Math.cos(hq), p.c * Math.sin(hp) - q.c * Math.sin(hq)) > 0.15;
}

/** Where the soles of the shoes touch the ground. */
const FLOOR = OUTFIT_TOP + OUTFIT_W * FRAME_RATIO;

/** Keeps a finished look alive on the beat: it swells and leans on its feet, to one side and then the other. */
function dance(t: number, from: number, beat: number, box: { x: number; y: number; rot: number }): State {
  const since = t - from;
  const k = since < 0 ? 0 : pulse(since % beat, 0, beat * 0.85);
  const lean = k * (Math.floor(since / beat) % 2 ? -2.4 : 2.4);
  const grow = 1 + k * 0.025;
  const [sin, cos] = [Math.sin((lean * Math.PI) / 180), Math.cos((lean * Math.PI) / 180)];
  const [dx, dy] = [(box.x - CX) * grow, (box.y - FLOOR) * grow];
  return [CX + dx * cos - dy * sin, FLOOR + dx * sin + dy * cos, grow, box.rot + lean, 1];
}

const PARTS_LAST: Placed['slot'][] = ['outer', 'bag', 'accessory'];

/** The wardrobe spins like a fruit machine and stops on the outfit, one row per beat. */
function slot({ looks, wardrobe, person, hook, bpm, watermark: mark, seed = 1 }: ReelInput): Scene {
  const stage = new Stage();
  const beat = 60 / bpm;
  const look = looks[0]!;
  const { ambient: amb } = look;
  const [wearer, placed] = apartFrom(compose(look.outfit, wardrobe, person));
  const rnd = seeded(seed);
  const rows = placed.filter((p) => !PARTS_LAST.includes(p.slot)).sort((a, b) => a.y - b.y);
  const extras = placed.filter((p) => PARTS_LAST.includes(p.slot));
  const firstStop = 5;
  const stopOf = (i: number) => (firstStop + i * 1.5) * beat;
  const extraAt = (i: number) => stopOf(rows.length - 1) + (1 + i * 0.5) * beat;
  const reveal = extraAt(Math.max(0, extras.length - 1)) + beat;
  const end = reveal + 6 * beat;

  stage.bg = () => amb.bg;
  // A disc of the accent colour bursts from behind on the reveal.
  const disc = [amb.accent, '#FFFFFF', amb.ink].find((c) => rows.every((r) => apart(c, wardrobe[r.id]!.colors[0]))) ?? amb.accent;
  stage.add({ kind: 'rect', color: disc, w: 900, h: 900, radius: 450 }, (t) => {
    const k = span(t, reveal, reveal + 0.5);
    return k <= 0 ? HIDDEN : [CX, OUTFIT_TOP + 600, lerp(0.1, 1, outBack(k)), 0, 1];
  });

  if (wearer) {
    const box = place(wearer);
    stage.add(image(PERSON, box), (t) => [box.x, box.y, 1 + (t > reveal ? pulse((t - reveal) % (2 * beat), 0, beat) * 0.018 : 0), 0, 1]);
  }
  for (const slotName of DRAW_ORDER) {
    const i = rows.findIndex((r) => r.slot === slotName);
    if (i >= 0) {
      const row = rows[i]!;
      const others = Object.values(wardrobe).filter((g) => g.category === row.slot && g.id !== row.id);
      const strip: Garment[] = [];
      const passes = others.length ? 9 + i * 2 : 0;
      for (let k = 0; k < passes; k++) {
        const free = others.filter((g) => g !== strip[strip.length - 1]);
        strip.push((free.length ? free : others)[Math.floor(rnd() * (free.length || others.length))]!);
      }
      const stop = stopOf(i);
      const gap = 640;
      const box = place(row);
      const slotArea = { w: row.w / Math.max(row.w, 0.01), h: 1 };
      const steps = [...strip, wardrobe[row.id]!];
      steps.forEach((g, k) => {
        const isLast = k === steps.length - 1;
        // Every garment in the strip fills the same space as the one it stops on.
        const area = box.w * box.h;
        const h = Math.sqrt(area / g.ratio) * slotArea.h;
        const size = isLast ? box : person ? place(onPerson(g, person)) : { ...box, w: h * g.ratio, h };
        stage.add(image(g.id, size), (t) => {
          const pos = (steps.length - 1) * outQuint(span(t, -0.4, stop));
          // Once the row has stopped, the garment next to it leaves the stage.
          const d = k - pos - (isLast ? 0 : inCubic(span(t, stop - 0.1, stop + 0.4)));
          if (Math.abs(d) > 1.6) return HIDDEN;
          const settled = isLast ? pulse(t, stop - 0.16) * 0.09 + (t > reveal ? pulse((t - reveal) % (2 * beat), 0, beat) * 0.018 : 0) : 0;
          return [size.x + d * gap, size.y, 1 + settled - Math.min(0.14, Math.abs(d) * 0.1), person ? 0 : box.rot - d * 9, 1];
        });
      });
      continue;
    }
    const e = extras.findIndex((x) => x.slot === slotName);
    if (e >= 0) {
      const box = place(extras[e]!);
      const at = extraAt(e);
      stage.add(image(extras[e]!.id, box), (t) => {
        const k = span(t, at - 0.12, at + 0.24);
        if (k <= 0) return HIDDEN;
        return [box.x, box.y, outBack(k) * (1 + (t > reveal ? pulse((t - reveal) % (2 * beat), 0, beat) * 0.018 : 0)), box.rot + (1 - outCubic(k)) * 24, 1];
      });
    }
  }
  title(stage, hook, () => [amb.ink, true], 0, end + 1, [amb.ink]);
  watermark(stage, mark, () => amb.ink, [amb.ink], end);
  return stage.render(end);
}

/** Two looks take turns, then stand side by side and ask people to choose. */
function versus({ looks, wardrobe, person, hook, bpm, watermark: mark }: ReelInput): Scene {
  const stage = new Stage();
  const beat = 60 / bpm;
  const [a, b] = [looks[0]!, looks[1] ?? looks[0]!];
  const turn = 5 * beat;
  const split = 2 * turn;
  const end = split + 8 * beat;
  // Two looks in the same room would melt together: give the second one its own colour.
  const roomB = b.ambient.bg === a.ambient.bg ? AMBIENTS[(AMBIENTS.indexOf(a.ambient) + 1) % 3]! : b.ambient;
  const rooms = [a.ambient, roomB];
  stage.bg = (t) => (t < turn ? rooms[0]!.bg : t < split ? rooms[1]!.bg : rooms[0]!.bg);
  stage.add({ kind: 'rect', color: roomB.bg, w: WIDTH / 2, h: HEIGHT, radius: 0 }, (t) =>
    t < split ? HIDDEN : [lerp(WIDTH * 1.25, WIDTH * 0.75, outQuint(span(t, split, split + 0.4))), HEIGHT / 2, 1, 0, 1],
  );

  [a, b].forEach((look, n) => {
    const from = n * turn;
    const ink = rooms[n]!.ink;
    const half = { cx: n ? 795 : 285, top: 560, w: 470 };
    stage.add({ kind: 'text', text: String(n + 1), size: 900, color: ink, font: 'display', anchor: 'center' }, (t) => {
      if (t < from || t >= from + turn) return HIDDEN;
      const k = outBack(span(t, from, from + 0.4));
      return [CX, 960, k, 0, 0.12];
    });
    const parts = compose(look.outfit, wardrobe, person);
    parts.forEach((p, i) => {
      const full = place(p);
      const small = place(p, half.cx, half.top, half.w);
      const ratio = small.w / full.w;
      const at = from + i * 0.25 * beat;
      stage.add(image(p.id, full), (t) => {
        if (t < at || (t >= from + turn && t < split)) return HIDDEN;
        if (t < split) {
          const k = outBack(span(t, at, at + 0.34));
          return [full.x, full.y + (1 - k) * 120, k * (1 + pulse(t, from + 3 * beat) * 0.03), full.rot, clamp(k * 2)];
        }
        const k = outQuint(span(t, split, split + 0.5));
        // Each side takes a turn to bounce, one beat apart.
        const since = t - split - 1.5 * beat;
        const mine = since > 0 && Math.floor(since / beat) % 2 === n;
        const swell = mine ? pulse(since % beat, 0, beat * 0.7) * 0.05 : 0;
        const s = ratio * (1 + swell);
        return [
          lerp(n ? WIDTH + 400 : -400, small.x, k) + (small.x - half.cx) * swell,
          small.y + (small.y - (half.top + half.w * 0.8)) * swell,
          s, small.rot, 1,
        ];
      });
    });
    stage.add({ kind: 'text', text: String(n + 1), size: 190, color: ink, font: 'display', anchor: 'center' }, (t) => {
      const k = outBack(span(t, split + beat, split + beat + 0.35));
      return t < split + beat ? HIDDEN : [half.cx, 1420, k, 0, 1];
    });
  });
  const inkAt = (t: number) => (t >= turn && t < split ? rooms[1]!.ink : rooms[0]!.ink);
  const inks = [...new Set(rooms.map((r) => r.ink))];
  // While split, the title crosses both colours, so it sits on its own band.
  stage.add({ kind: 'rect', color: '#17181B', w: 900, h: 300, radius: 36 }, (t) =>
    t < split ? HIDDEN : [WIDTH / 2, 246, outBack(span(t, split + 0.1, split + 0.45)), 0, 1],
  );
  title(stage, hook, (t) => [inkAt(t), t < split], 0, split, inks);
  title(stage, hook, () => ['#FFFFFF', true], split + 0.15, end + 1, ['#FFFFFF']);
  watermark(stage, mark, inkAt, inks, end);
  return stage.render(end);
}

/** The finished look first, so people know what they are waiting for. Then it falls apart and comes back on the beat, piece by piece. */
function build({ looks, wardrobe, person, hook, bpm, watermark: mark }: ReelInput): Scene {
  const stage = new Stage();
  const beat = 60 / bpm;
  const look = looks[0]!;
  const amb = look.ambient;
  const [wearer, parts] = apartFrom(compose(look.outfit, wardrobe, person));
  const order = [...parts].sort((p, q) => dropRank(p.slot) - dropRank(q.slot));
  const intro = 2 * beat;
  const landing = (id: string) => intro + (order.findIndex((p) => p.id === id) + 1) * 1.5 * beat;
  const done = intro + (order.length + 1) * 1.5 * beat;
  const end = done + 6 * beat;
  // The room changes colour for the finished look, to one that none of its clothes melts into.
  const finale = [amb.accent, ...AMBIENTS.flatMap((x) => [x.accent, x.bg])]
    .find((c) => c !== amb.bg && parts.every((p) => apart(c, wardrobe[p.id]!.colors[0]))) ?? amb.accent;
  const finaleInk = inkOn(finale);
  stage.bg = (t) => (t < done ? amb.bg : finale);
  const ink = (t: number) => (t < done ? amb.ink : finaleInk);

  if (wearer) {
    const box = place(wearer);
    stage.add(image(PERSON, box), (t) => (t >= done ? dance(t, done, beat, box) : [box.x, box.y, 1, 0, 1]));
  }
  parts.forEach((p) => {
    const box = place(p);
    const at = landing(p.id);
    const tilt = p.slot === 'shoes' ? 14 : p.x < 0.5 ? -26 : 26;
    stage.add(image(p.id, box), (t) => {
      if (t < intro) {
        const out = inCubic(span(t, intro - 0.36, intro));
        return [box.x + (box.x - CX) * out, box.y + out * 1800, 1 + pulse(t, 0, 0.3) * 0.05, box.rot + tilt * out * 1.5, 1];
      }
      const fall = span(t, at - 0.34, at);
      if (fall <= 0) return HIDDEN;
      if (t >= done) return dance(t, done, beat, box);
      const hop = pulse(t, at, 0.22) * -34 + pulse(t, at + 0.22, 0.14) * -10;
      return [
        box.x,
        lerp(-500, box.y, inCubic(fall) * 0.35 + fall * 0.65) + hop,
        1 + pulse(t, at, 0.18) * 0.05,
        box.rot + tilt * (1 - fall),
        1,
      ];
    });
  });
  order.forEach((p) => {
    const at = landing(p.id);
    wrap(wardrobe[p.id]!.name, 18).slice(0, 1).forEach((line) => {
      stage.add({ kind: 'text', text: line, size: 132, color: amb.ink, font: 'display', anchor: 'center' }, (t) => {
        if (t < at || t >= at + 1.5 * beat || t >= done) return HIDDEN;
        const k = outBack(span(t, at, at + 0.26));
        return [CX, 250 + (1 - k) * 50, lerp(0.8, 1, k), 0, clamp(k * 2)];
      });
    });
  });
  title(stage, hook, () => [amb.ink, true], 0, landing(order[0]?.id ?? '') - 0.05, [amb.ink]);
  title(stage, hook, () => [finaleInk, true], done, end + 1, [finaleInk]);
  watermark(stage, mark, ink, [amb.ink, finaleInk], end);
  return stage.render(end);
}

const dropRank = (c: Category) => ['shoes', 'bottom', 'dress', 'top', 'outer', 'bag', 'accessory'].indexOf(c);

/** Look after look walks through, the room changing colour each time, then all of them together. */
function runway({ looks, wardrobe, person, hook, bpm, watermark: mark }: ReelInput): Scene {
  const stage = new Stage();
  const beat = 60 / bpm;
  const show = looks.slice(0, 7);
  const each = 2 * beat;
  const intro = 2 * beat;
  const finale = intro + show.length * each;
  const end = finale + 6 * beat;
  // Neighbouring looks never share a colour, whatever room they were saved in.
  const rooms: Ambient[] = [];
  show.forEach((l, i) => {
    const taken = new Set([rooms[i - 1]?.bg, i === show.length - 1 ? rooms[0]?.bg : undefined]);
    rooms.push(taken.has(l.ambient.bg) ? (AMBIENTS.find((a, k) => k >= i % AMBIENTS.length && !taken.has(a.bg)) ?? AMBIENTS[0]!) : l.ambient);
  });
  const last = rooms[0]!;
  const index = (t: number) => Math.floor((t - intro) / each);
  const room = (t: number) => (t < intro || t >= finale ? last : rooms[Math.min(show.length - 1, index(t))]!);
  stage.bg = (t) => room(t).bg;

  show.forEach((look, n) => {
    const from = intro + n * each;
    const to = from + each;
    const amb = rooms[n]!;
    stage.add({ kind: 'text', text: String(n + 1), size: 1100, color: amb.ink, font: 'display', anchor: 'center' }, (t) =>
      t < from || t >= to ? HIDDEN : [CX, 960, lerp(1.25, 1, outCubic(span(t, from, from + 0.4))), 0, 0.12],
    );
    const cols = show.length <= 4 ? 2 : 3;
    const rowsN = Math.ceil(show.length / cols);
    const cellW = 880 / cols;
    const cellH = 1130 / rowsN;
    const miniW = Math.min(cellW * 0.86, (cellH * 0.94) / FRAME_RATIO);
    const row = Math.floor(n / cols);
    const inRow = Math.min(cols, show.length - row * cols);
    const cx = CX + (n % cols - (inRow - 1) / 2) * cellW;
    const cy = OUTFIT_TOP + 40 + row * cellH;
    compose(look.outfit, wardrobe, person).forEach((p, i) => {
      const box = place(p);
      const mini = place(p, cx, cy, miniW);
      stage.add(image(p.id, box), (t) => {
        if (t >= finale) {
          const k = outBack(span(t, finale + n * 0.09, finale + n * 0.09 + 0.36));
          // Once they are all there, each look takes its turn to jump.
          const since = t - finale - 2 * beat;
          const mine = since > 0 && Math.floor(since / (beat / 2)) % show.length === n;
          const hop = mine ? pulse(since % (beat / 2), 0, beat / 2) * -36 : 0;
          return k <= 0 ? HIDDEN : [cx + (mini.x - cx) * k, mini.y + hop, (miniW / OUTFIT_W) * k, mini.rot, 1];
        }
        if (t < intro - 0.05) {
          // All the looks rush past once, starting from one that is already there for the cover.
          const ahead = n * 860 - inCubic(span(t, 0.2, intro - 0.05)) * show.length * 860;
          return Math.abs(ahead) > 1100 ? HIDDEN : [box.x + ahead, box.y, 1, box.rot, 1];
        }
        if (t < from - 0.05 || t >= to) return HIDDEN;
        const come = outQuint(span(t, from - 0.05, from + 0.34 + i * 0.03));
        const go = n === show.length - 1 && t > to - 0.12 ? 0 : inCubic(span(t, to - 0.14, to));
        return [box.x + (1 - come) * 1100 - go * 1200, box.y, 1, box.rot + (1 - come) * 16 - go * 10, 1];
      });
    });
  });
  const inks = [...new Set([last.ink, ...rooms.map((r) => r.ink)])];
  title(stage, hook, (t) => [room(t).ink, true], 0, end + 1, inks);
  watermark(stage, mark, (t) => room(t).ink, inks, end);
  return stage.render(end);
}

/** The whole wardrobe in numbers: how many clothes, how many outfits, which colours. */
function recap({ looks, wardrobe, person, hook, bpm, watermark: mark, stats, seed = 1 }: ReelInput): Scene {
  const stage = new Stage();
  const beat = 60 / bpm;
  const amb = looks[0]!.ambient;
  const s = stats ?? { clothes: 0, looks: 0, clothesLabel: '', looksLabel: '', palette: [], closing: hook, number: String };
  const a = 3 * beat; // clothes rain
  const b = a + 6 * beat; // number of looks
  const c = b + 6 * beat; // palette
  const d = c + 5 * beat; // favourite look
  const end = d + 6 * beat;
  const second = AMBIENTS.find((x) => x.bg === amb.accent) ?? { ...amb, bg: amb.accent, ink: inkOn(amb.accent) };
  const room = (t: number) => (t < b || t >= c ? amb : second);
  stage.bg = (t) => room(t).bg;

  const rnd = seeded(seed);
  const pile = Object.values(wardrobe).sort((x, y) => (x.id < y.id ? -1 : 1)).slice(0, 14);
  pile.forEach((g, i) => {
    const h = Math.sqrt(62000 / g.ratio);
    const x = 150 + ((i * 383) % 780);
    const y = 900 + ((i * 251) % 560);
    // The clothes start raining at once: the first second decides who stays.
    const at = i * 0.12 - 0.2;
    const spin = (rnd() - 0.5) * 50;
    stage.add(image(g.id, { w: h * g.ratio, h }), (t) => {
      const k = span(t, at, at + 0.42);
      if (k <= 0 || t >= b) return HIDDEN;
      return [x, lerp(-300, y, outBack(k)), 1, spin * (1 + (1 - k) * 3), 1];
    });
  });

  const counter = (value: number, label: string, from: number, to: number, color: string, y: number) => {
    const steps = Math.min(12, Math.max(1, value));
    for (let i = 1; i <= steps; i++) {
      const start = from + ((i - 1) / steps) * 1.1;
      const stop = i === steps ? to : from + (i / steps) * 1.1;
      const text = s.number(Math.round((value * i) / steps));
      stage.add({ kind: 'text', text, size: text.length > 5 ? 330 : 430, color, font: 'display', anchor: 'center' }, (t) =>
        t < start || t >= stop ? HIDDEN : [CX, y, i === steps ? 1 + pulse((t - start) % beat, 0, beat * 0.6) * (t < start + beat ? 0.1 : 0.04) : 0.94, 0, 1],
      );
    }
    stage.add({ kind: 'text', text: label, size: 96, color, font: 'display', anchor: 'center' }, (t) =>
      t < from + 0.2 || t >= to ? HIDDEN : [CX, y + 260, outBack(span(t, from + 0.2, from + 0.5)), 0, 1],
    );
  };
  counter(s.clothes, s.clothesLabel, a, b, amb.ink, 420);
  counter(s.looks, s.looksLabel, b, c, second.ink, 800);

  const bars = s.palette.slice(0, 6);
  bars.forEach((color, i) => {
    const w = 900 / bars.length;
    stage.add({ kind: 'rect', color, w: Math.ceil(w), h: 1020, radius: 0 }, (t) => {
      if (t < c || t >= d) return HIDDEN;
      const k = outQuint(span(t, c + i * 0.1, c + 0.6 + i * 0.1));
      // Once up, the stripes jump on the beat like piano keys, odd ones and then even ones.
      const since = t - c - 2 * beat;
      const mine = since > 0 && Math.floor(since / beat) % 2 === i % 2;
      const hop = mine ? pulse(since % beat, 0, beat * 0.8) * -46 : 0;
      return [CX - 450 + w * (i + 0.5), 440 + 510 + (1 - k) * 1500 + hop, 1, 0, 1];
    });
  });
  const favourite = compose(looks[0]!.outfit, wardrobe, person);
  // The first beat after the last piece has landed.
  const whole = d + Math.ceil((0.36 + favourite.length * 0.1) / beat) * beat;
  favourite.forEach((p, i) => {
    const box = place(p);
    stage.add(image(p.id, box), (t) => {
      const k = outBack(span(t, d + i * 0.1, d + 0.36 + i * 0.1));
      if (t >= whole) return dance(t, whole, beat, box);
      return t < d + i * 0.1 ? HIDDEN : [box.x, box.y + (1 - k) * 200, k, box.rot, 1];
    });
  });
  title(stage, hook, () => [amb.ink, true], 0, a, [amb.ink]);
  title(stage, s.closing, () => [amb.ink, true], c, end + 1, [amb.ink]);
  watermark(stage, mark, (t) => room(t).ink, [amb.ink, second.ink], end);
  return stage.render(end);
}

const BUILDERS: Record<ReelStyle, (input: ReelInput) => Scene> = { slot, versus, build, runway, recap };

export const buildReel = (input: ReelInput): Scene => BUILDERS[input.style](input);

/** How many looks each style needs before it makes sense. */
export const LOOKS_NEEDED: Record<ReelStyle, number> = { slot: 1, versus: 2, build: 1, runway: 3, recap: 1 };
