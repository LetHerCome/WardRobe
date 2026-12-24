import { harmony, isNeutral } from './color';
import { CATEGORIES, type Category, type Garment, type Outfit, type Season, type Wardrobe } from './types';

export type Random = () => number;

/** Small seeded generator, so a day's challenge and the tests are repeatable. */
export function seeded(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function byCategory(items: Garment[]): Record<Category, Garment[]> {
  const out = Object.fromEntries(CATEGORIES.map((c) => [c, [] as Garment[]])) as Record<Category, Garment[]>;
  for (const g of items) out[g.category].push(g);
  return out;
}

export function seasonOf(date: Date): Season {
  const m = date.getMonth();
  return m < 2 || m === 11 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn';
}

export const outfitItems = (outfit: Outfit, wardrobe: Wardrobe): Garment[] =>
  CATEGORIES.flatMap((c) => {
    const g = outfit[c] ? wardrobe[outfit[c]] : undefined;
    return g ? [g] : [];
  });

/** Average colour match of every pair, 0 to 1. */
export function outfitScore(items: Garment[]): number {
  let sum = 0;
  let n = 0;
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i]!.colors[0];
      const b = items[j]!.colors[0];
      if (!a || !b) continue;
      sum += harmony(a, b);
      n++;
    }
  }
  return n ? sum / n : 0.5;
}

export const outfitKey = (o: Outfit) => CATEGORIES.map((c) => o[c] ?? '').join('|');

type ShuffleOptions = {
  season?: Season;
  /** Slots that must stay as they are. */
  locked?: ReadonlySet<Category>;
  current?: Outfit;
  recent?: string[];
  /** What the weather asks for over the rest. Without it, the season decides. */
  layer?: 'coat' | 'jacket' | 'none';
  /** How dressed up the occasion is, 0 to 3. */
  formal?: number;
  rnd?: Random;
};

/** Dark and quiet colours, a dress or a jacket are what people reach for when the evening matters. */
function dressiness(items: Garment[]): number {
  if (!items.length) return 0;
  const quiet = items.filter((g) => g.colors[0] && isNeutral(g.colors[0])).length / items.length;
  return quiet + (items.some((g) => g.category === 'dress' || g.category === 'outer') ? 0.6 : 0);
}

/**
 * Picks an outfit that goes together: draws many at random and keeps one of the best,
 * so it is never the same "perfect" answer twice in a row.
 */
export function shuffle(items: Garment[], { season, locked, current = {}, recent = [], layer, formal = 1, rnd = Math.random }: ShuffleOptions = {}): Outfit {
  const all = byCategory(items);
  const pool = (c: Category) => {
    const inSeason = season ? all[c].filter((g) => !g.seasons.length || g.seasons.includes(season)) : all[c];
    return inSeason.length ? inSeason : all[c];
  };
  const pick = (c: Category) => {
    const p = pool(c);
    return p.length ? p[Math.floor(rnd() * p.length)] : undefined;
  };
  const isLocked = (c: Category) => !!locked?.has(c) && !!current[c];
  const wardrobe: Wardrobe = Object.fromEntries(items.map((g) => [g.id, g]));

  const lockedBody = isLocked('top') || isLocked('bottom');
  const canSplit = all.top.length > 0 && all.bottom.length > 0;
  const draw = (): Outfit => {
    const o: Outfit = {};
    const dressTurn = all.dress.length > 0 && (!canSplit || rnd() < Math.min(0.35, all.dress.length / (all.dress.length + all.top.length)));
    const useDress = isLocked('dress') || (!lockedBody && dressTurn);
    for (const c of CATEGORIES) {
      if (isLocked(c)) {
        o[c] = current[c];
        continue;
      }
      if (useDress ? c === 'top' || c === 'bottom' : c === 'dress') continue;
      const chance = c === 'outer' ? (layer ? { coat: 1, jacket: 0.7, none: 0 }[layer] : season === 'summer' ? 0.1 : 0.5) : c === 'bag' ? 0.6 : c === 'accessory' ? 0.35 : 1;
      if (chance < 1 && rnd() > chance) continue;
      const g = pick(c);
      if (g) o[c] = g.id;
    }
    return o;
  };

  const now = outfitKey(current);
  const seen = new Set(recent);
  const drawn = Array.from({ length: 36 }, () => {
    const outfit = draw();
    const key = outfitKey(outfit);
    const penalty = key === now ? 1 : seen.has(key) ? 0.4 : 0;
    return { outfit, score: outfitScore(outfitItems(outfit, wardrobe)) + dressiness(outfitItems(outfit, wardrobe)) * (formal - 1) * 0.2 - penalty };
  }).sort((a, b) => b.score - a.score);
  return drawn[Math.floor(rnd() * 6)]!.outfit;
}

/** Nobody goes out with half an outfit: empty places on the body get the newest garment there is. */
export function fillBody(outfit: Outfit, wardrobe: Wardrobe): Outfit {
  const all = byCategory(Object.values(wardrobe));
  const newest = (c: Category) => all[c].reduce<Garment | undefined>((a, b) => (a && a.createdAt >= b.createdAt ? a : b), undefined)?.id;
  const out = { ...outfit };
  const put = (c: Category) => {
    const id = out[c] ?? newest(c);
    if (id) out[c] = id;
  };
  if (!out.dress && !out.top && !out.bottom && !(all.top.length && all.bottom.length)) put('dress');
  if (!out.dress) {
    put('top');
    put('bottom');
  }
  put('shoes');
  return out;
}

/** How many different outfits the wardrobe can make, counting only the parts that always show. */
export function countLooks(items: Garment[]): number {
  const n = byCategory(items);
  const bodies = n.top.length * n.bottom.length + n.dress.length;
  return bodies * Math.max(1, n.shoes.length) * (1 + n.outer.length);
}
