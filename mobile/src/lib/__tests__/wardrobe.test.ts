import { ambient, AMBIENTS } from '../ambients';
import { CHALLENGES, challengeOf, streak } from '../challenges';
import { colorName, inkOn, toLch } from '../color';
import { addDays, dayKey, daysBetween, fromDayKey } from '../days';
import { insights } from '../insights';
import { guessCategory } from '../labels';
import { compose, FRAME_RATIO, sanitize } from '../layout';
import { dominantColors } from '../palette';
import { sampleGarments, sampleLooks } from '../samples';
import { countLooks, fillBody, outfitItems, outfitKey, seeded, shuffle } from '../style';
import type { Garment, Wardrobe } from '../types';

const NOW = new Date(2026, 11, 23, 10);
const items = sampleGarments('it', NOW.getTime());
const wardrobe: Wardrobe = Object.fromEntries(items.map((g) => [g.id, g]));

describe('colours', () => {
  test.each([
    ['#000000', 'black'], ['#FFFFFF', 'white'], ['#808080', 'grey'], ['#1B2A4A', 'navy'], ['#D02020', 'red'], ['#2F5FD0', 'blue'],
    ['#2E7D4F', 'green'], ['#F2C230', 'yellow'], ['#F08020', 'orange'], ['#F2A7C0', 'pink'], ['#7A3FA0', 'purple'], ['#6B4226', 'brown'], ['#D9C7A3', 'beige'],
  ])('%s is %s', (hex, name) => expect(colorName(hex)).toBe(name));

  test('text on every room is readable', () => {
    const luminance = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    for (const a of AMBIENTS) {
      for (const [bg, ink] of [[a.bg, a.ink], [a.accent, inkOn(a.accent)]] as const) {
        const [x, y] = [luminance(bg), luminance(ink)].sort((p, q) => q - p) as [number, number];
        expect({ room: a.id, bg, ok: (x + 0.05) / (y + 0.05) >= 4.5 }).toEqual({ room: a.id, bg, ok: true });
      }
    }
  });

  test('a two-colour picture gives two colours, and the soft edge none', () => {
    const px = (r: number, g: number, b: number, a = 255) => [(r * a) / 255, (g * a) / 255, (b * a) / 255, a];
    const picture = [...Array.from({ length: 700 }, () => px(210, 60, 40)), ...Array.from({ length: 300 }, () => px(240, 238, 230)), ...Array.from({ length: 200 }, () => px(0, 255, 0, 90))].flat();
    expect(dominantColors(picture).map(colorName)).toEqual(['red', 'white']);
    expect(dominantColors([])).toEqual([]);
  });

  test('lightness follows the eye', () => expect(toLch('#FFFFFF').l).toBeCloseTo(1, 2));
});

describe('outfits', () => {
  test('a dress and trousers are never worn together', () => {
    const o = sanitize({ dress: 'sample-dress-slip', top: 'sample-shirt-blue', bottom: 'sample-jeans-wide' }, wardrobe);
    expect(o).toEqual({ dress: 'sample-dress-slip' });
  });

  test('garments that are gone, or in the wrong place, are dropped', () => {
    expect(sanitize({ top: 'nope', shoes: 'sample-shirt-blue', bottom: 'sample-jeans-wide' }, wardrobe)).toEqual({ bottom: 'sample-jeans-wide' });
  });

  test('shuffling dresses the whole body, keeps locked pieces and changes something', () => {
    const rnd = seeded(5);
    let current = sampleLooks('it', 0)[0]!.outfit;
    for (let i = 0; i < 200; i++) {
      const locked = new Set(i % 2 ? (['top'] as const) : ([] as const));
      const lockedTop = current.top;
      const next = shuffle(items, { rnd, current, locked, season: 'winter' });
      expect(next.dress ? !next.top && !next.bottom : !!next.top && !!next.bottom).toBe(true);
      expect(next.shoes).toBeTruthy();
      if (locked.has('top') && lockedTop) expect(next.top).toBe(lockedTop);
      expect(outfitKey(next)).not.toBe(outfitKey(current));
      current = next;
    }
  });

  test('a closet with one garment, or none, does not break', () => {
    expect(shuffle([])).toEqual({});
    const only = items.filter((g) => g.category === 'shoes').slice(0, 1);
    expect(shuffle(only, { rnd: seeded(1) })).toEqual({ shoes: only[0]!.id });
    expect(countLooks([])).toBe(0);
  });

  test('half an outfit is completed with the newest clothes', () => {
    const own = { ...wardrobe, mine: { ...wardrobe['sample-jeans-wide']!, id: 'mine', createdAt: NOW.getTime() + 1 } };
    expect(fillBody({ top: 'sample-shirt-blue', shoes: 'sample-sneakers' }, own)).toEqual({ top: 'sample-shirt-blue', shoes: 'sample-sneakers', bottom: 'mine' });
    expect(fillBody({ dress: 'sample-dress-slip', shoes: 'sample-sneakers' }, own)).toEqual({ dress: 'sample-dress-slip', shoes: 'sample-sneakers' });
    expect(fillBody({}, {})).toEqual({});
  });

  test('every garment stays inside the frame', () => {
    const rnd = seeded(9);
    for (let i = 0; i < 100; i++) {
      for (const p of compose(shuffle(items, { rnd }), wardrobe)) {
        expect(p.x - p.w / 2).toBeGreaterThanOrEqual(-0.03);
        expect(p.x + p.w / 2).toBeLessThanOrEqual(1.03);
        expect(p.y - p.h / 2).toBeGreaterThanOrEqual(-0.01);
        expect(p.y + p.h / 2).toBeLessThanOrEqual(FRAME_RATIO + 0.01);
      }
    }
  });
});

describe('daily challenge', () => {
  test('is the same all day, can always be won, and changes the day after', () => {
    let same = 0;
    for (let d = 0; d < 60; d++) {
      const day = addDays(NOW, d);
      const c = challengeOf(day, items)!;
      expect(challengeOf(new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59), items)!.id).toBe(c.id);
      expect(c.possible(items, day)).toBe(true);
      const rnd = seeded(d);
      let winnable = false;
      for (let i = 0; i < 400 && !winnable; i++) winnable = c.won(outfitItems(shuffle(items, { rnd }), wardrobe), { wears: [], now: day });
      expect({ id: c.id, winnable }).toEqual({ id: c.id, winnable: true });
      if (challengeOf(addDays(day, 1), items)!.id === c.id) same++;
    }
    expect(same).toBeLessThan(5);
    expect(challengeOf(NOW, [])).toBeUndefined();
  });

  test('all of them can be reached', () => expect(new Set(CHALLENGES.map((c) => c.id)).size).toBe(9));

  test('a streak survives until the end of the next day', () => {
    const days = [0, 1, 2].map((n) => dayKey(addDays(NOW, -n)));
    expect(streak(days, NOW)).toBe(3);
    expect(streak(days, addDays(NOW, 1))).toBe(3);
    expect(streak(days, addDays(NOW, 2))).toBe(0);
    expect(streak([], NOW)).toBe(0);
  });
});

describe('days', () => {
  test('survive the clock change and the new year', () => {
    expect(daysBetween(new Date(2026, 2, 28, 23), new Date(2026, 2, 30, 1))).toBe(2);
    expect(dayKey(addDays(new Date(2026, 11, 31), 1))).toBe('2027-01-01');
    expect(dayKey(fromDayKey('2026-03-29'))).toBe('2026-03-29');
  });
});

describe('numbers', () => {
  const day = (n: number) => dayKey(addDays(NOW, -n));
  const old: Garment[] = items.map((g) => ({ ...g, createdAt: addDays(NOW, -90).getTime() }));

  test('count wears, forgotten clothes and cost per wear', () => {
    const priced = old.map((g) => (g.id === 'sample-jeans-wide' ? { ...g, price: 90 } : g));
    const wears = [1, 5, 40].map((n) => ({ date: day(n), outfit: { bottom: 'sample-jeans-wide', top: n === 40 ? 'sample-shirt-blue' : 'sample-knit-stripe' } }));
    const r = insights(priced, wears, NOW);
    expect(r.mostWorn[0]).toMatchObject({ garment: { id: 'sample-jeans-wide' }, times: 3 });
    expect(r.bestValue).toEqual([expect.objectContaining({ perWear: 30, times: 3 })]);
    expect(r.active).toBeCloseTo(2 / items.length);
    expect(r.forgotten.map((f) => f.garment.id)).not.toContain('sample-knit-stripe');
    expect(r.forgotten[0]!.days).toBe(90);
    expect(r.palette.reduce((s, p) => s + p.share, 0)).toBeCloseTo(1);
  });

  test('an empty closet has no numbers and no errors', () => {
    expect(insights([], [], NOW)).toMatchObject({ total: 0, active: 0, value: 0, palette: [] });
  });
});

test('labels from the phone become categories', () => {
  const one = (text: string, ratio = 0.9) => guessCategory([{ text, confidence: 0.8 }], ratio);
  expect(one('Jeans')).toBe('bottom');
  expect(one('high_heel')).toBe('shoes');
  expect(one('Handbag')).toBe('bag');
  expect(one('Blazer')).toBe('outer');
  expect(one('Dress shirt')).toBe('top');
  expect(one('Sun hat')).toBe('accessory');
  expect(guessCategory([], 0.4)).toBe('bottom');
  expect(guessCategory([], 0.9)).toBeUndefined();
});

test('an unknown room falls back to the first one', () => expect(ambient('gone').id).toBe('studio'));
