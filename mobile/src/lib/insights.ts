import { colorName, type ColorName } from './color';
import { daysBetween, fromDayKey } from './days';
import type { Garment, Wear } from './types';

export type Insights = {
  total: number;
  /** Share of clothes worn in the last 30 days, 0 to 1. */
  active: number;
  wearsThisMonth: number;
  mostWorn: { garment: Garment; times: number }[];
  forgotten: { garment: Garment; days: number }[];
  value: number;
  bestValue: { garment: Garment; perWear: number; times: number }[];
  palette: { name: ColorName; hex: string; share: number }[];
};

export function timesWorn(wears: Wear[]): Map<string, number> {
  const n = new Map<string, number>();
  for (const w of wears) for (const id of Object.values(w.outfit)) if (id) n.set(id, (n.get(id) ?? 0) + 1);
  return n;
}

export function insights(items: Garment[], wears: Wear[], now: Date): Insights {
  const times = timesWorn(wears);
  const last = new Map<string, string>();
  for (const w of wears) for (const id of Object.values(w.outfit)) if (id && w.date > (last.get(id) ?? '')) last.set(id, w.date);

  const idle = (g: Garment) => daysBetween(last.has(g.id) ? fromDayKey(last.get(g.id)!) : new Date(g.createdAt), now);
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const groups = new Map<ColorName, { hex: string; n: number }>();
  for (const g of items) {
    const hex = g.colors[0];
    if (!hex) continue;
    const name = colorName(hex);
    const group = groups.get(name) ?? { hex, n: 0 };
    group.n++;
    groups.set(name, group);
  }
  const colored = [...groups.values()].reduce((s, g) => s + g.n, 0);

  return {
    total: items.length,
    active: items.length ? items.filter((g) => last.has(g.id) && idle(g) <= 30).length / items.length : 0,
    wearsThisMonth: wears.filter((w) => w.date.startsWith(month)).length,
    mostWorn: items
      .map((garment) => ({ garment, times: times.get(garment.id) ?? 0 }))
      .filter((x) => x.times > 0)
      .sort((a, b) => b.times - a.times)
      .slice(0, 5),
    forgotten: items
      .map((garment) => ({ garment, days: idle(garment) }))
      .filter((x) => x.days >= 30)
      .sort((a, b) => b.days - a.days)
      .slice(0, 6),
    value: items.reduce((s, g) => s + (g.price ?? 0), 0),
    bestValue: items
      .flatMap((garment) => {
        const n = times.get(garment.id) ?? 0;
        return garment.price && n ? [{ garment, perWear: garment.price / n, times: n }] : [];
      })
      .sort((a, b) => a.perWear - b.perWear)
      .slice(0, 5),
    palette: [...groups.entries()].map(([name, g]) => ({ name, hex: g.hex, share: g.n / colored })).sort((a, b) => b.share - a.share),
  };
}
