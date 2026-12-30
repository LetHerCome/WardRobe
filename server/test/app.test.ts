import assert from 'node:assert/strict';
import { test } from 'node:test';

import { handle, type Deps } from '../src/app.ts';
import { GoogleStudio } from '../src/google.ts';
import { MemoryMeters } from '../src/meter.ts';
import { active } from '../src/premium.ts';
import { Refused, type Studio } from '../src/studio.ts';
import { simplify } from '../src/weather.ts';

const JPEG = `/9j/${'A'.repeat(200)}`;
const PNG = `iVBORw0KGgo${'A'.repeat(200)}`;
const ID = '$RCAnonymousID:abc123';

const studio = (over: Partial<Studio> = {}): Studio => ({
  check: async () => null,
  avatar: async () => ({ picture: { mime: 'image/png', data: PNG }, transparent: true }),
  dress: async () => ({ picture: { mime: 'image/png', data: PNG }, transparent: true }),
  ...over,
});
const deps = (over: Partial<Deps> = {}): Deps => ({
  studio: studio(),
  meters: new MemoryMeters(),
  isPremium: async () => false,
  forecast: async () => ({ hours: [] }),
  limits: { free: 2, premium: 4, perDay: 100 },
  now: () => new Date('2026-12-23T10:00:00Z'),
  ...over,
});
const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`https://x${path}`, { method: 'POST', headers: { 'x-wardrobe-id': ID, ...headers }, body: JSON.stringify(body) });
const outfit = { adult: true, style: 'woman', person: JPEG, pieces: [{ slot: 'top', image: JPEG }, { slot: 'shoes', image: PNG }] };
const read = async (r: Response) => ({ status: r.status, body: (await r.json()) as Record<string, unknown> });

test('dresses the person and says how many photos are left', async () => {
  const d = deps();
  assert.deepEqual(await read(await handle(post('/v1/dress', outfit), d)), { status: 200, body: { image: PNG, mime: 'image/png', transparent: true, left: 1, premium: false } });
  assert.deepEqual((await read(await handle(new Request('https://x/v1/left', { headers: { 'x-wardrobe-id': ID } }), d))).body, { premium: false, limit: 2, left: 1 });
});

test('stops at the free limit, and Premium starts again every month', async () => {
  let premium = false;
  let now = new Date('2026-12-23T10:00:00Z');
  const d = deps({ isPremium: async () => premium, now: () => now });
  const go = async () => (await handle(post('/v1/dress', outfit), d)).status;
  assert.deepEqual([await go(), await go(), await go()], [200, 200, 402]);
  premium = true;
  assert.deepEqual([await go(), await go(), await go(), await go(), await go()], [200, 200, 200, 200, 402]);
  now = new Date('2027-01-01T10:00:00Z');
  assert.equal(await go(), 200);
});

test('a photo that did not come out is given back', async () => {
  const d = deps({ studio: studio({ dress: async () => { throw new Refused('IMAGE_SAFETY'); } }) });
  for (let i = 0; i < 5; i++) assert.deepEqual(await read(await handle(post('/v1/dress', outfit), d)), { status: 422, body: { error: 'refused' } });
  const broken = deps({ studio: studio({ dress: async () => { throw new Error('down'); } }), meters: d.meters });
  assert.equal((await handle(post('/v1/dress', outfit), broken)).status, 502);
  assert.equal(await d.meters.used(`dress:free:${ID}`), 0);
  assert.equal(await d.meters.used('everyone:2026-12-23'), 0);
});

test('the daily limit holds for everybody together', async () => {
  const d = deps({ limits: { free: 9, premium: 9, perDay: 2 } });
  const go = async (id: string) => (await handle(post('/v1/dress', outfit, { 'x-wardrobe-id': id }), d)).status;
  assert.deepEqual([await go('phone-one'), await go('phone-two'), await go('phone-three')], [200, 200, 503]);
  assert.equal(await d.meters.used('dress:free:phone-three'), 0);
});

test('one address cannot pretend to be many phones', async () => {
  const d = deps();
  const go = async (i: number) => (await handle(post('/v1/dress', outfit, { 'x-wardrobe-id': `phone-number-${i}`, 'cf-connecting-ip': '203.0.113.7' }), d)).status;
  const seen = [];
  for (let i = 0; i < 13; i++) seen.push(await go(i));
  assert.deepEqual(seen, [...Array(12).fill(200), 429]);
});

test('an avatar needs one adult, whole, and dressed', async () => {
  for (const problem of ['nobody', 'many', 'cropped', 'young', 'unsafe'] as const) {
    let drawn = false;
    const d = deps({ studio: studio({ check: async () => problem, avatar: async () => { drawn = true; throw new Error(); } }) });
    assert.deepEqual(await read(await handle(post('/v1/avatar', { adult: true, style: 'man', photo: JPEG }), d)), { status: 422, body: { error: 'photo', problem } });
    assert.equal(drawn, false);
  }
  assert.equal((await handle(post('/v1/avatar', { style: 'man', photo: JPEG }), deps())).status, 403);
});

test('turns away what is not a request from the app', async () => {
  const d = deps();
  const status = async (r: Request) => (await handle(r, d)).status;
  assert.equal(await status(new Request('https://x/v1/dress', { method: 'POST', body: '{}' })), 401);
  assert.equal(await status(new Request('https://x/', { headers: { 'x-wardrobe-id': ID } })), 404);
  assert.equal(await status(new Request('https://x/v1/dress', { method: 'POST', headers: { 'x-wardrobe-id': ID }, body: 'null' })), 400);
  assert.equal(await status(post('/v1/dress', { ...outfit, person: 'PHN2Zz4='.repeat(40) })), 400);
  assert.equal(await status(post('/v1/dress', { ...outfit, pieces: [] })), 400);
  assert.equal(await status(post('/v1/dress', { ...outfit, pieces: [outfit.pieces[0], outfit.pieces[0]] })), 400);
  assert.equal(await status(post('/v1/dress', { ...outfit, pieces: [{ slot: 'hat', image: JPEG }] })), 400);
  assert.equal(await d.meters.used(`dress:free:${ID}`), 0);
});

test('says so when a service is not set up yet', async () => {
  const d = deps({ studio: null, forecast: null });
  assert.equal((await handle(post('/v1/dress', outfit), d)).status, 503);
  assert.equal((await handle(new Request('https://x/v1/weather?lat=45&lon=9'), d)).status, 503);
});

test('weather never learns an exact place', async () => {
  let asked: number[] = [];
  const d = deps({ forecast: async (lat, lon) => { asked = [lat, lon]; return { hours: [] }; } });
  assert.equal((await handle(new Request('https://x/v1/weather?lat=45.46421&lon=9.18951'), d)).status, 200);
  assert.deepEqual(asked, [45.5, 9.2]);
  assert.equal((await handle(new Request('https://x/v1/weather?lat=&lon=9'), d)).status, 400);
});

test('reads the forecast of MET Norway', () => {
  const entry = (time: string, next: object) => ({ time, data: { instant: { details: { air_temperature: 9.1, wind_speed: 3 } }, ...next } });
  const hour = { summary: { symbol_code: 'rain' }, details: { precipitation_amount: 1.2 } };
  const { hours } = simplify({ properties: { timeseries: [entry('2026-12-23T10:00:00Z', { next_1_hours: hour }), entry('2026-12-23T11:00:00Z', { next_6_hours: hour }), entry('2026-12-23T12:00:00Z', {})] } });
  assert.deepEqual(hours[0], { at: '2026-12-23T10:00:00Z', temp: 9.1, wind: 3, rain: 1.2, sky: 'rain' });
  assert.equal(hours.length, 2);
});

test('talks to Google the way its guide says', async () => {
  const sent: { url: string; body: any }[] = [];
  const answers: unknown[] = [];
  const google = new GoogleStudio({
    key: 'k', imageModel: 'draw', checkModel: 'look',
    fetch: async (url, init) => {
      sent.push({ url: String(url), body: JSON.parse(String(init?.body)) });
      return Response.json(answers.shift());
    },
  });
  const photo = { mime: 'image/jpeg', data: JPEG };

  answers.push({ candidates: [{ content: { parts: [{ text: 'thinking', thought: true }, { inlineData: { mimeType: 'image/png', data: PNG } }] } }] });
  const made = await google.dress(photo, [{ slot: 'top', picture: photo }, { slot: 'bag', picture: photo }], 'man');
  assert.deepEqual(made, { picture: { mime: 'image/png', data: PNG }, transparent: true });
  assert.match(sent[0]!.url, /models\/draw:generateContent$/);
  assert.equal(sent[0]!.body.contents[0].parts.length, 4);
  assert.match(sent[0]!.body.contents[0].parts[3].text, /Image 2: the top\.\nImage 3: the bag/);
  assert.deepEqual(sent[0]!.body.generationConfig.imageConfig, { aspectRatio: '2:3', imageSize: '1K', background: 'TRANSPARENT' });

  answers.push({ candidates: [{ finishReason: 'IMAGE_SAFETY' }] }, { promptFeedback: { blockReason: 'OTHER' } }, { candidates: [{ finishReason: 'STOP' }] });
  await assert.rejects(google.avatar(photo, 'woman'), Refused);
  await assert.rejects(google.avatar(photo, 'woman'), Refused);
  await assert.rejects(google.avatar(photo, 'woman'), (e) => !(e instanceof Refused));

  const says = (v: object) => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(v) }] } }] });
  answers.push(says({ people: 1, body: 'full', minor: false, unsafe: false }), says({ people: 1, body: 'full', minor: true, unsafe: false }), says({ people: 1, body: 'partial', minor: false, unsafe: false }), { promptFeedback: { blockReason: 'SAFETY' } });
  assert.deepEqual([await google.check(photo), await google.check(photo), await google.check(photo), await google.check(photo)], [null, 'young', 'cropped', 'unsafe']);
});

test('knows an active subscription from an old one', () => {
  const now = new Date('2026-12-23T10:00:00Z');
  const sub = (expires_date: string | null) => ({ subscriber: { entitlements: { premium: { expires_date } } } });
  assert.equal(active(sub('2027-01-01T00:00:00Z'), now), true);
  assert.equal(active(sub(null), now), true);
  assert.equal(active(sub('2026-12-01T00:00:00Z'), now), false);
  assert.equal(active({ subscriber: {} }, now), false);
});
