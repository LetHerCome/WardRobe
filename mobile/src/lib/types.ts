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
  createdAt: number;
};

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
