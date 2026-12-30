import { colorName, isNeutral, toLch } from './color';
import { addDays, dayKey, daysBetween, fromDayKey } from './days';
import { byCategory, seeded } from './style';
import type { Garment, Wear } from './types';

export type Challenge = {
  id: string;
  /** Whether this wardrobe can win it at all. */
  possible: (items: Garment[], now: Date) => boolean;
  won: (outfit: Garment[], context: { wears: Wear[]; now: Date }) => boolean;
};

const names = (o: Garment[]) => o.flatMap((g) => (g.colors[0] ? [colorName(g.colors[0])] : []));
const has = (o: Garment[], c: Garment['category']) => o.some((g) => g.category === c);
const dressed = (o: Garment[]) => (has(o, 'dress') || (has(o, 'top') && has(o, 'bottom'))) && has(o, 'shoes');
const body = (items: Garment[]) => {
  const n = byCategory(items);
  return (n.dress.length > 0 || (n.top.length > 0 && n.bottom.length > 0)) && n.shoes.length > 0;
};

export function lastWorn(id: string, wears: Wear[]): Wear | undefined {
  let last: Wear | undefined;
  for (const w of wears) if (Object.values(w.outfit).includes(id) && (!last || w.date > last.date)) last = w;
  return last;
}

export const CHALLENGES: Challenge[] = [
  { id: 'three-colors', possible: body, won: (o) => dressed(o) && new Set(names(o)).size <= 3 && o.length >= 3 },
  {
    id: 'one-pop',
    possible: (items) => body(items) && items.some((g) => g.colors[0] && !isNeutral(g.colors[0])),
    won: (o) => dressed(o) && o.filter((g) => g.colors[0] && !isNeutral(g.colors[0])).length === 1,
  },
  {
    id: 'layers',
    possible: (items) => body(items) && byCategory(items).outer.length > 0,
    won: (o) => dressed(o) && has(o, 'outer'),
  },
  {
    id: 'full-set',
    possible: (items) => { const n = byCategory(items); return body(items) && n.bag.length > 0 && n.accessory.length > 0; },
    won: (o) => dressed(o) && has(o, 'bag') && has(o, 'accessory'),
  },
  {
    id: 'no-black',
    possible: (items) => body(items.filter((g) => g.colors[0] && colorName(g.colors[0]) !== 'black')),
    won: (o) => dressed(o) && !names(o).includes('black'),
  },
  {
    id: 'light-dark',
    possible: body,
    won: (o) => {
      const l = o.flatMap((g) => (g.colors[0] ? [toLch(g.colors[0]).l] : []));
      return dressed(o) && Math.max(...l) - Math.min(...l) > 0.5;
    },
  },
  {
    id: 'forgotten',
    possible: (items, now) => body(items) && items.some((g) => daysBetween(new Date(g.createdAt), now) >= 14),
    won: (o, { wears, now }) =>
      dressed(o) &&
      o.some((g) => {
        const last = lastWorn(g.id, wears);
        const since = last ? fromDayKey(last.date) : new Date(g.createdAt);
        return daysBetween(since, now) >= 14;
      }),
  },
  { id: 'dress-day', possible: (items) => body(items) && byCategory(items).dress.length > 0, won: (o) => dressed(o) && has(o, 'dress') },
  {
    id: 'two-brights',
    possible: (items) => body(items) && items.filter((g) => g.colors[0] && !isNeutral(g.colors[0])).length >= 2,
    won: (o) => dressed(o) && o.filter((g) => g.colors[0] && !isNeutral(g.colors[0])).length >= 2,
  },
];

/** The same challenge all day, a different one tomorrow, and only ones this wardrobe can win. */
export function challengeOf(now: Date, items: Garment[]): Challenge | undefined {
  const n = CHALLENGES.length;
  const day = Math.max(0, daysBetween(new Date(2026, 0, 1), now));
  // One shuffled order per round, so nothing repeats until every challenge has had a day.
  const rnd = seeded(Math.floor(day / n) * 7919);
  const order = [...CHALLENGES];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  // When today's cannot be won with these clothes, jump well ahead, not to tomorrow's.
  for (let i = 0; i < n; i++) {
    const c = order[(day + i * 4) % n]!;
    if (c.possible(items, now)) return c;
  }
  return undefined;
}

/** Days in a row, ending today or yesterday. */
export function streak(days: string[], now: Date): number {
  const done = new Set(days);
  let n = 0;
  for (let back = 0; ; back++) {
    if (done.has(dayKey(addDays(now, -back)))) n++;
    else if (back > 0) return n;
  }
}
