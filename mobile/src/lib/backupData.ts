import { KINDS, type Appointment } from './agenda';
import { sanitize } from './layout';
import type { Data } from './store';
import { CATEGORIES, SEASONS, type Garment, type Look, type Outfit, type Wardrobe, type Wear } from './types';

export type Backup = Pick<Data, 'garments' | 'looks' | 'wears' | 'plan' | 'appointments'>;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

const isNumbers = <K extends string>(v: unknown, keys: K[]): v is Record<K, number> => isObject(v) && keys.every((k) => Number.isFinite(v[k]) && Math.abs(v[k] as number) < 5);

/** A picture name safe to write to disk. */
export const isImageName = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9]{4,40}\.png$/.test(v);

/** Reads a backup made by any copy of the app, dropping whatever does not make sense. */
export function parseBackup(json: string, known: (sample: string) => boolean): Backup {
  const raw: unknown = JSON.parse(json);
  if (!isObject(raw) || raw.app !== 'wardrobe' || !isObject(raw.garments)) throw new Error('Not a WardRobe backup');

  const garments: Wardrobe = {};
  for (const g of Object.values(raw.garments)) {
    if (!isObject(g) || typeof g.id !== 'string' || typeof g.image !== 'string') continue;
    const image = g.image;
    const sample = image.startsWith('sample:') && known(image.slice(7));
    if (!sample && !isImageName(image)) continue;
    if (!CATEGORIES.includes(g.category as Garment['category'])) continue;
    if (typeof g.ratio !== 'number' || !(g.ratio > 0.05 && g.ratio < 20)) continue;
    garments[g.id] = {
      id: g.id,
      name: typeof g.name === 'string' ? g.name.slice(0, 60) : '',
      category: g.category as Garment['category'],
      colors: Array.isArray(g.colors) ? g.colors.filter((c): c is string => typeof c === 'string' && /^#[0-9A-F]{6}$/i.test(c)).slice(0, 3) : [],
      seasons: Array.isArray(g.seasons) ? SEASONS.filter((s) => (g.seasons as unknown[]).includes(s)) : [],
      image,
      ratio: g.ratio,
      ...(typeof g.price === 'number' && g.price >= 0 ? { price: g.price } : {}),
      ...(g.favorite === true ? { favorite: true } : {}),
      ...(isNumbers(g.worn, ['x', 'y', 'w', 'h']) ? { worn: g.worn } : {}),
      ...(isNumbers(g.fit, ['x', 'y', 'k']) ? { fit: g.fit } : {}),
      ...(g.flat === true ? { flat: true } : {}),
      createdAt: typeof g.createdAt === 'number' ? g.createdAt : Date.now(),
    };
  }
  const outfit = (o: unknown): Outfit => (isObject(o) ? sanitize(o as Outfit, garments) : {});
  const looks: Look[] = (Array.isArray(raw.looks) ? raw.looks : []).flatMap((l: unknown) => {
    if (!isObject(l) || typeof l.id !== 'string') return [];
    const o = outfit(l.outfit);
    if (!Object.keys(o).length) return [];
    return [{
      id: l.id,
      name: typeof l.name === 'string' ? l.name.slice(0, 60) : '',
      outfit: o,
      ambient: typeof l.ambient === 'string' ? l.ambient : 'studio',
      ...(l.favorite === true ? { favorite: true } : {}),
      createdAt: typeof l.createdAt === 'number' ? l.createdAt : Date.now(),
    }];
  });
  const wears: Wear[] = (Array.isArray(raw.wears) ? raw.wears : []).flatMap((w: unknown) =>
    isObject(w) && isDay(w.date) ? [{ date: w.date, outfit: outfit(w.outfit) }] : [],
  );
  const ids = new Set(looks.map((l) => l.id));
  const plan = Object.fromEntries(
    Object.entries(isObject(raw.plan) ? raw.plan : {}).filter((e): e is [string, string] => isDay(e[0]) && typeof e[1] === 'string' && ids.has(e[1])),
  );
  const appointments = (Array.isArray(raw.appointments) ? raw.appointments : []).flatMap((a: unknown): Appointment[] => {
    if (!isObject(a) || typeof a.id !== 'string' || typeof a.title !== 'string' || !isDay(a.day)) return [];
    return [{
      id: a.id, title: a.title.slice(0, 120), day: a.day, remind: a.remind !== false,
      kind: KINDS.find((k) => k === a.kind) ?? 'other',
      ...(typeof a.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(a.time) ? { time: a.time } : {}),
      ...(typeof a.lookId === 'string' && ids.has(a.lookId) ? { lookId: a.lookId } : {}),
    }];
  });
  return { garments, looks, wears, plan, appointments };
}

export const writeBackup = (d: Backup): string =>
  JSON.stringify({ app: 'wardrobe', version: 1, garments: d.garments, looks: d.looks, wears: d.wears, plan: d.plan, appointments: d.appointments });
