import { AMBIENTS } from '../ambients';
import { plainBody } from '../body';
import { PERSON } from '../layout';
import { buildReel, FPS, HEIGHT, LOOKS_NEEDED, REEL_STYLES, STRIDE, WIDTH, wrap, type Scene } from '../reel';
import { sampleGarments, sampleLooks } from '../samples';
import { seeded, shuffle } from '../style';
import type { Outfit, Wardrobe } from '../types';

const items = sampleGarments('it', 1);
const wardrobe: Wardrobe = Object.fromEntries(items.map((g) => [g.id, g]));
const looks = sampleLooks('it', 1).map((l, i) => ({ outfit: l.outfit, ambient: AMBIENTS[i]! }));
const stats = { clothes: 20, looks: 216, clothesLabel: 'capi', looksLabel: 'look possibili', palette: ['#112233', '#AABBCC'], closing: 'E tu quanti ne hai?', number: String };
const make = (style: (typeof REEL_STYLES)[number], over = {}) =>
  buildReel({ style, looks, wardrobe, hook: 'Quale metto stasera?', bpm: 120, watermark: 'WardRobe', stats, ...over });

const at = (s: Scene, sprite: number, frame: number) => s.sprites[sprite]!.track.slice(frame * STRIDE, frame * STRIDE + STRIDE);
/** Garments on screen in a frame, with their boxes. */
const shown = (s: Scene, frame: number) =>
  s.sprites.flatMap((sp, i) => {
    const [x, y, k, , alpha] = at(s, i, frame) as [number, number, number, number, number];
    if (sp.kind !== 'image' || alpha < 0.05 || k < 0.05) return [];
    const [w, h] = [sp.w * k, sp.h * k];
    return x + w / 2 < 0 || x - w / 2 > WIDTH || y + h / 2 < 0 || y - h / 2 > HEIGHT ? [] : [{ id: sp.garment, x, y, w, h }];
  });

describe.each(REEL_STYLES)('%s, with the person in it', (style) => {
  const person = { ratio: 0.42, body: plainBody(0.42) };
  const scene = make(style, { person });

  test('ends on the person wearing the whole look, clear of the TikTok buttons', () => {
    const last = shown(scene, scene.frames - 1);
    expect(last.map((g) => g.id)).toEqual(expect.arrayContaining([PERSON, ...Object.values(looks[0]!.outfit)]));
    for (const g of last) {
      expect(g.x - g.w / 2).toBeGreaterThan(-10);
      expect(g.x + g.w / 2).toBeLessThan(WIDTH + 10);
      expect(g.y + g.h / 2).toBeLessThan(1620);
    }
  });

  test('draws the person behind the clothes', () => {
    const first = scene.sprites.findIndex((s) => s.kind === 'image' && s.garment === PERSON);
    const top = scene.sprites.findIndex((s) => s.kind === 'image' && s.garment === looks[0]!.outfit.top);
    expect(first).toBeGreaterThanOrEqual(0);
    // The closet recap rains clothes long before the person comes in.
    if (style !== 'recap') expect(first).toBeLessThan(top);
  });
});

describe.each(REEL_STYLES)('%s', (style) => {
  const scene = make(style);

  test('has a position for every sprite in every frame', () => {
    expect(scene.background).toHaveLength(scene.frames);
    for (const s of scene.sprites) {
      expect(s.track).toHaveLength(scene.frames * STRIDE);
      expect(s.track.every(Number.isFinite)).toBe(true);
    }
    expect(scene.background.every((c) => /^#[0-9A-F]{6}$/i.test(c))).toBe(true);
  });

  test('lasts as long as people watch', () => {
    const seconds = scene.frames / FPS;
    expect(seconds).toBeGreaterThan(5);
    expect(seconds).toBeLessThan(16);
  });

  test('shows something from the first frame, for the cover', () => {
    const visible = scene.sprites.some((_, i) => {
      const [, , k, , alpha] = at(scene, i, 6) as [number, number, number, number, number];
      return alpha > 0.3 && k > 0.3;
    });
    expect(visible).toBe(true);
  });

  test('ends on the whole look, clear of the TikTok buttons', () => {
    const last = shown(scene, scene.frames - 1);
    const wanted = Object.values(looks[0]!.outfit).sort();
    expect(last.map((g) => g.id)).toEqual(expect.arrayContaining(wanted));
    if (style === 'slot' || style === 'build' || style === 'recap') expect(last.map((g) => g.id).sort()).toEqual(wanted);
    for (const g of last) {
      expect(g.x - g.w / 2).toBeGreaterThan(-10);
      expect(g.x + g.w / 2).toBeLessThan(WIDTH + 10);
      expect(g.y + g.h / 2).toBeLessThan(1620);
    }
  });

  test.each([100, 120, 140])('never stands still for more than a second and a half at %i beats a minute', (bpm) => {
    const moving = make(style, { bpm });
    let still = 0;
    let longest = 0;
    for (let f = 1; f < moving.frames; f++) {
      const same = moving.background[f] === moving.background[f - 1]
        && moving.sprites.every((_, i) => at(moving, i, f).every((v, k) => v === at(moving, i, f - 1)[k]));
      still = same ? still + 1 : 0;
      longest = Math.max(longest, still);
    }
    expect(longest / FPS).toBeLessThan(1.5);
  });

  test('the mark is only there when asked for', () => {
    const marks = (s: Scene) => s.sprites.filter((x) => x.kind === 'text' && x.text === 'WardRobe').length;
    expect(marks(scene)).toBeGreaterThan(0);
    expect(marks(make(style, { watermark: null }))).toBe(0);
  });

  test('works with any outfit and tempo', () => {
    const rnd = seeded(3);
    for (let i = 0; i < 12; i++) {
      const outfit: Outfit = shuffle(items, { rnd });
      const s = make(style, { bpm: [100, 120, 140][i % 3], looks: Array.from({ length: Math.max(LOOKS_NEEDED[style], (i % 7) + 1) }, () => ({ outfit, ambient: AMBIENTS[i % 10]! })) });
      expect(s.sprites.every((x) => x.track.every(Number.isFinite))).toBe(true);
    }
  });

  test('works with a closet of a single outfit and no title', () => {
    const small = Object.fromEntries(Object.values(looks[0]!.outfit).map((id) => [id, wardrobe[id]!]));
    const s = make(style, { wardrobe: small, hook: '', looks: [looks[0]!] });
    expect(shown(s, s.frames - 1).length).toBeGreaterThan(0);
  });
});

test('titles break into lines that fit', () => {
  expect(wrap('Lascio scegliere al mio armadio')).toEqual(['Lascio scegliere', 'al mio armadio']);
  expect(wrap('   ')).toEqual([]);
  expect(wrap('a b c d e f g h i j k l m n o p q r s t u v w x y z a b c d e f g h i j k l').length).toBeLessThanOrEqual(3);
});
