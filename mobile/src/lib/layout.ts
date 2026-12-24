import { spotOf, type Body } from './body';
import { CATEGORIES, type Category, type Outfit, type Wardrobe } from './types';

/** Centre, width and height in a frame that is 1 wide and `FRAME_RATIO` tall. */
export type Box = { x: number; y: number; w: number; h: number; rot: number };

export const FRAME_RATIO = 1.62;

/** Back to front. */
export const DRAW_ORDER: Category[] = ['shoes', 'bottom', 'dress', 'top', 'outer', 'bag', 'accessory'];

/** The space each garment may fill, given what else is worn. */
export function slotBox(slot: Category, outfit: Outfit): Box {
  const layered = !!outfit.outer;
  switch (slot) {
    case 'top':
      return layered ? { x: 0.7, y: 0.32, w: 0.46, h: 0.5, rot: 5 } : { x: 0.5, y: 0.3, w: 0.62, h: 0.56, rot: 0 };
    case 'outer':
      return outfit.dress ? { x: 0.27, y: 0.46, w: 0.5, h: 0.84, rot: -4 } : { x: 0.32, y: 0.34, w: 0.58, h: 0.66, rot: -4 };
    case 'dress':
      return { x: layered ? 0.66 : 0.5, y: 0.66, w: 0.66, h: 1.24, rot: 0 };
    case 'bottom':
      return { x: 0.5, y: 0.94, w: 0.56, h: 0.78, rot: 0 };
    case 'shoes':
      return { x: 0.5, y: 1.47, w: 0.42, h: 0.24, rot: 0 };
    case 'bag':
      return { x: 0.87, y: 0.92, w: 0.26, h: 0.34, rot: 0 };
    case 'accessory':
      return { x: 0.13, y: 0.94, w: 0.24, h: 0.2, rot: -6 };
  }
}

/** Largest size with this width/height ratio that still fits the box. */
export function contain(ratio: number, box: { w: number; h: number }): { w: number; h: number } {
  return ratio > box.w / box.h ? { w: box.w, h: box.w / ratio } : { w: box.h * ratio, h: box.h };
}

export type Placed = Box & { slot: Category | 'person'; id: string };

/** Somebody wearing the clothes, instead of clothes laid side by side. */
export type Person = { ratio: number; body: Body };
/** Stands for the person wherever a picture is asked for by garment. */
export const PERSON = 'person';
/** The person's share of the frame's height. */
const TALL = FRAME_RATIO * 0.97;

/** Where a garment goes on a person who stands in the middle of the frame. */
export function onPerson(garment: Wardrobe[string], { body }: Person): Box {
  const spot = spotOf(garment, body);
  return { x: 0.5 + spot.x * TALL, y: spot.y * TALL, w: spot.w * TALL, h: spot.h * TALL, rot: 0 };
}

/** Where the person, if there is one, and every garment of an outfit go, back to front. */
export function compose(outfit: Outfit, wardrobe: Wardrobe, person?: Person): Placed[] {
  if (person) {
    const { ratio, body } = person;
    const worn = DRAW_ORDER.flatMap((slot): Placed[] => (outfit[slot] && wardrobe[outfit[slot]] ? [{ ...onPerson(wardrobe[outfit[slot]]!, person), slot, id: outfit[slot] }] : []));
    return [{ x: 0.5 + (ratio / 2 - body.axis) * TALL, y: TALL / 2, w: ratio * TALL, h: TALL, rot: 0, slot: PERSON, id: PERSON }, ...worn];
  }
  return DRAW_ORDER.flatMap((slot) => {
    const id = outfit[slot];
    const g = id ? wardrobe[id] : undefined;
    if (!g) return [];
    const box = slotBox(slot, outfit);
    return [{ ...box, ...contain(g.ratio, box), slot, id: g.id }];
  });
}

/** Drops garments that no longer exist, and keeps dress and top+bottom from being worn together. */
export function sanitize(outfit: Outfit, wardrobe: Wardrobe): Outfit {
  const out: Outfit = {};
  for (const c of CATEGORIES) {
    const id = outfit[c];
    if (id && wardrobe[id]?.category === c) out[c] = id;
  }
  if (out.dress) {
    delete out.top;
    delete out.bottom;
  }
  return out;
}
