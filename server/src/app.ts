import type { Meters } from './meter.ts';
import { Refused, SLOTS, type Picture, type Piece, type Portrait, type Slot, type Studio, type Style } from './studio.ts';
import type { Forecast } from './weather.ts';

export type Deps = {
  studio: Studio | null;
  meters: Meters;
  isPremium(id: string): Promise<boolean>;
  forecast: ((lat: number, lon: number) => Promise<Forecast>) | null;
  limits: { free: number; premium: number; perDay: number };
  now(): Date;
};

/** Seven garments and a person, already made small by the phone. */
const MAX_BODY = 9_000_000;
const MAX_PICTURE = 3_000_000;
/** New avatars: more than enough to try again, not enough to use the server as a free photo editor. */
const AVATARS = { free: 2, premium: 6 };
/** One home connection, many made-up phones. */
const FREE_PER_ADDRESS = 12;

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } });
const fail = (status: number, error: string, more: object = {}) => json({ error, ...more }, status);

class Bad extends Error {}

function picture(value: unknown): Picture {
  if (typeof value !== 'string' || value.length < 100 || value.length > MAX_PICTURE || !/^[A-Za-z0-9+/]+=*$/.test(value)) throw new Bad('picture');
  // The first bytes say what a file really is.
  const mime = value.startsWith('/9j/') ? 'image/jpeg' : value.startsWith('iVBORw0KGgo') ? 'image/png' : value.startsWith('UklGR') ? 'image/webp' : null;
  if (!mime) throw new Bad('picture');
  return { mime, data: value };
}

const style = (value: unknown): Style => {
  if (value === 'woman' || value === 'man') return value;
  throw new Bad('style');
};

function pieces(value: unknown): Piece[] {
  if (!Array.isArray(value) || !value.length || value.length > SLOTS.length) throw new Bad('pieces');
  const out = value.map((v): Piece => {
    const { slot, image } = (v ?? {}) as { slot?: unknown; image?: unknown };
    if (!SLOTS.includes(slot as Slot)) throw new Bad('slot');
    return { slot: slot as Slot, picture: picture(image) };
  });
  if (new Set(out.map((p) => p.slot)).size !== out.length) throw new Bad('slot');
  return out;
}

export async function handle(request: Request, deps: Deps): Promise<Response> {
  const url = new URL(request.url);
  const route = `${request.method} ${url.pathname}`;
  try {
    if (route === 'GET /v1/weather') return await weather(url, deps);
    const id = request.headers.get('x-wardrobe-id') ?? '';
    if (!/^[\w$:.-]{8,120}$/.test(id)) return fail(401, 'who');
    if (route === 'GET /v1/left') return json(await left(id, deps));
    if (route === 'POST /v1/avatar') return await photo(request, id, deps, 'avatar');
    if (route === 'POST /v1/dress') return await photo(request, id, deps, 'dress');
    return fail(404, 'route');
  } catch (error) {
    if (error instanceof Bad) return fail(400, 'request', { field: error.message });
    // Never the pictures, only what went wrong.
    console.error(route, error instanceof Error ? error.message : error);
    return fail(502, 'busy');
  }
}

async function weather(url: URL, deps: Deps): Promise<Response> {
  if (!deps.forecast) return fail(503, 'off');
  const near = (name: string, max: number) => {
    const text = url.searchParams.get(name);
    const n = Number(text);
    if (!text || !Number.isFinite(n) || Math.abs(n) > max) throw new Bad(name);
    // One decimal is about ten kilometres: enough for the sky, too little to find a home.
    return Math.round(n * 10) / 10;
  };
  return json(await deps.forecast(near('lat', 90), near('lon', 180)), 200, { 'cache-control': 'public, max-age=1800' });
}

type Kind = 'avatar' | 'dress';

/** Free photos are counted once and for all, Premium ones every month. */
const meterOf = (id: string, kind: Kind, premium: boolean, now: Date) => `${kind}:${premium ? now.toISOString().slice(0, 7) : 'free'}:${id}`;
const limitOf = (kind: Kind, premium: boolean, { limits }: Deps) => (kind === 'avatar' ? AVATARS[premium ? 'premium' : 'free'] : premium ? limits.premium : limits.free);

async function left(id: string, deps: Deps) {
  const premium = await deps.isPremium(id);
  const used = await deps.meters.used(meterOf(id, 'dress', premium, deps.now()));
  const limit = limitOf('dress', premium, deps);
  return { premium, limit, left: Math.max(0, limit - used) };
}

async function photo(request: Request, id: string, deps: Deps, kind: Kind): Promise<Response> {
  const { studio, meters } = deps;
  if (!studio) return fail(503, 'off');
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY) return fail(413, 'request', { field: 'size' });
  const text = await request.text();
  if (text.length > MAX_BODY) return fail(413, 'request', { field: 'size' });
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Bad('json');
  }
  if (!body || typeof body !== 'object') throw new Bad('json');
  // The app asks, and the server does not take it for granted.
  if (body.adult !== true) return fail(403, 'adult');
  const who = style(body.style);
  const person = picture(kind === 'avatar' ? body.photo : body.person);
  const worn = kind === 'dress' ? pieces(body.pieces) : [];

  const now = deps.now();
  const premium = await deps.isPremium(id);
  const taken: string[] = [];
  const take = async (key: string, limit: number) => {
    const r = await meters.take(key, limit);
    if (r.ok) taken.push(key);
    return r;
  };
  const giveBack = () => Promise.all(taken.map((key) => meters.give(key)));

  const mine = await take(meterOf(id, kind, premium, now), limitOf(kind, premium, deps));
  if (!mine.ok) return fail(402, 'quota', { premium, kind });
  const day = now.toISOString().slice(0, 10);
  const address = request.headers.get('cf-connecting-ip');
  if (!premium && address && !(await take(`address:${day}:${await blur(address, day)}`, FREE_PER_ADDRESS)).ok) {
    await giveBack();
    return fail(429, 'busy');
  }
  if (!(await take(`everyone:${day}`, deps.limits.perDay)).ok) {
    await giveBack();
    console.error('The daily limit was reached');
    return fail(503, 'busy');
  }

  try {
    if (kind === 'avatar') {
      const problem = await studio.check(person);
      if (problem) {
        await giveBack();
        return fail(422, 'photo', { problem });
      }
    }
    const made: Portrait = kind === 'avatar' ? await studio.avatar(person, who) : await studio.dress(person, worn, who);
    return json({ image: made.picture.data, mime: made.picture.mime, transparent: made.transparent, left: mine.left, premium });
  } catch (error) {
    await giveBack();
    if (error instanceof Refused) return fail(422, 'refused');
    throw error;
  }
}

/** Counting an address does not need the address itself. The day is part of it, so yesterday's cannot be matched. */
async function blur(address: string, day: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${day} ${address}`));
  return [...new Uint8Array(hash).slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
