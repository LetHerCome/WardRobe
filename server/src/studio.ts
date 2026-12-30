export const SLOTS = ['top', 'bottom', 'dress', 'outer', 'shoes', 'bag', 'accessory'] as const;
export type Slot = (typeof SLOTS)[number];
export type Style = 'woman' | 'man';

/** `data` is base64. */
export type Picture = { mime: string; data: string };
export type Piece = { slot: Slot; picture: Picture };
export type Portrait = { picture: Picture; transparent: boolean };

/** Why a photo cannot become an avatar. */
export type Problem = 'nobody' | 'many' | 'cropped' | 'young' | 'unsafe';

/** The service that makes the photos. Swapping it means writing another one of these. */
export interface Studio {
  check(photo: Picture): Promise<Problem | null>;
  avatar(photo: Picture, style: Style): Promise<Portrait>;
  dress(person: Picture, pieces: Piece[], style: Style): Promise<Portrait>;
}

/** The service looked at the pictures and said no. */
export class Refused extends Error {}
