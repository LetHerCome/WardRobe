import type { Body } from './body';
import type { Frame } from './drape';

export const CATEGORIES = ['top', 'bottom', 'dress', 'outer', 'shoes', 'bag', 'accessory'] as const;
export type Category = (typeof CATEGORIES)[number];

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Season = (typeof SEASONS)[number];

export type Garment = {
  id: string;
  name: string;
  category: Category;
  /** Up to three hex colours, most present first. */
  colors: string[];
  /** Empty means every season. */
  seasons: Season[];
  /** File name inside the wardrobe folder, or `sample:<id>` for the clothes drawn by us. */
  image: string;
  /** Width divided by height of the trimmed picture. */
  ratio: number;
  price?: number;
  favorite?: boolean;
  /** Its place on the body, when it was photographed while worn. See `body.ts`. */
  worn?: { x: number; y: number; w: number; h: number };
  /** Moved and resized by hand, from the place we would give it. */
  fit?: Fit;
  /** Laid on the person as it is in the photo, without following their body: somebody asked for it. */
  flat?: boolean;
  createdAt: number;
};

/** A garment as it falls on the person: made on the phone from its photo, once. */
export type Shaped = {
  /** The person and the photo it was made from: when either changes, it is made again. */
  from: string;
  /** Missing when the photo could not be shaped, and the garment is laid on as it is. */
  image?: string;
  ratio: number;
  worn: { x: number; y: number; w: number; h: number };
};

/** `x` and `y` in heights of the person, `k` times the size. */
export type Fit = { x: number; y: number; k: number };

/** One garment id per place on the body. A dress takes the place of top and bottom. */
export type Outfit = Partial<Record<Category, string>>;

export type Look = {
  id: string;
  name: string;
  outfit: Outfit;
  ambient: string;
  favorite?: boolean;
  createdAt: number;
};

/** `date` is a local day, `YYYY-MM-DD`. */
export type Wear = { date: string; outfit: Outfit };

export type Wardrobe = Record<string, Garment>;

/** The person, as they stand in the app. */
export type Avatar = {
  /** Changes with every new photo, so that pictures made from the old one are not used. */
  id: string;
  image: string;
  ratio: number;
  /** False when the phone could not take the room away: the whole photo shows. */
  cut: boolean;
  body: Body;
  /** Found once, before the first garment is shaped on them. */
  frame?: Frame;
  /** The photo it came from. */
  photo: string;
  /** Redrawn by the photo service. */
  redrawn?: boolean;
};

export type Style = 'woman' | 'man';

/** A photo of the person wearing one outfit, made by the photo service. */
export type Made = { image: string; ratio: number; cut: boolean; at: number };
