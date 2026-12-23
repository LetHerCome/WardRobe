import type { Category, Garment, Look, Season } from './types';

type Sample = { source: number; category: Category; ratio: number; it: string; en: string; colors: string[]; seasons: Season[] };

const cold: Season[] = ['autumn', 'winter'];
const warm: Season[] = ['spring', 'summer'];

/** Clothes drawn for WardRobe (see /art), so the app is fun from the first second. */
export const SAMPLES: Record<string, Sample> = {
  'knit-stripe': { source: require('@/assets/samples/knit-stripe.webp'), category: 'top', ratio: 0.944, it: 'Maglione a righe', en: 'Striped jumper', colors: ['#D24A28', '#E9D3C2'], seasons: cold },
  'tee-white': { source: require('@/assets/samples/tee-white.webp'), category: 'top', ratio: 1.089, it: 'T-shirt bianca', en: 'White tee', colors: ['#F0EDE6'], seasons: [] },
  'tee-ochre': { source: require('@/assets/samples/tee-ochre.webp'), category: 'top', ratio: 1.089, it: 'T-shirt ocra', en: 'Ochre tee', colors: ['#D8A636'], seasons: warm },
  'shirt-blue': { source: require('@/assets/samples/shirt-blue.webp'), category: 'top', ratio: 1.015, it: 'Camicia a righe', en: 'Striped shirt', colors: ['#A9C6E8', '#E6EEF7'], seasons: [] },
  'jeans-wide': { source: require('@/assets/samples/jeans-wide.webp'), category: 'bottom', ratio: 0.422, it: 'Jeans larghi', en: 'Wide jeans', colors: ['#3A5C92'], seasons: [] },
  'trousers-sand': { source: require('@/assets/samples/trousers-sand.webp'), category: 'bottom', ratio: 0.422, it: 'Pantaloni sabbia', en: 'Sand trousers', colors: ['#CDB899'], seasons: [] },
  'skirt-pleat': { source: require('@/assets/samples/skirt-pleat.webp'), category: 'bottom', ratio: 0.693, it: 'Gonna a pieghe', en: 'Pleated skirt', colors: ['#26252C'], seasons: cold },
  'skirt-satin': { source: require('@/assets/samples/skirt-satin.webp'), category: 'bottom', ratio: 0.507, it: 'Gonna in raso', en: 'Satin skirt', colors: ['#B9C7A0'], seasons: warm },
  'dress-slip': { source: require('@/assets/samples/dress-slip.webp'), category: 'dress', ratio: 0.415, it: 'Abito rosso', en: 'Red slip dress', colors: ['#A3172E'], seasons: [] },
  'dress-dots': { source: require('@/assets/samples/dress-dots.webp'), category: 'dress', ratio: 0.592, it: 'Abito a pois', en: 'Polka dot dress', colors: ['#1F2B4D', '#F4EFE4'], seasons: warm },
  'blazer-green': { source: require('@/assets/samples/blazer-green.webp'), category: 'outer', ratio: 0.871, it: 'Blazer verde', en: 'Green blazer', colors: ['#2B4A3D'], seasons: [] },
  'coat-camel': { source: require('@/assets/samples/coat-camel.webp'), category: 'outer', ratio: 0.581, it: 'Cappotto cammello', en: 'Camel coat', colors: ['#BE8C58'], seasons: cold },
  'jacket-leather': { source: require('@/assets/samples/jacket-leather.webp'), category: 'outer', ratio: 1.01, it: 'Chiodo nero', en: 'Biker jacket', colors: ['#232126'], seasons: [] },
  loafers: { source: require('@/assets/samples/loafers.webp'), category: 'shoes', ratio: 2.862, it: 'Mocassini bordeaux', en: 'Burgundy loafers', colors: ['#5C1F1C'], seasons: [] },
  sneakers: { source: require('@/assets/samples/sneakers.webp'), category: 'shoes', ratio: 2.54, it: 'Sneakers bianche', en: 'White sneakers', colors: ['#EDEAE3', '#2E6B4F'], seasons: [] },
  'boots-black': { source: require('@/assets/samples/boots-black.webp'), category: 'shoes', ratio: 1.198, it: 'Stivaletti neri', en: 'Black boots', colors: ['#1E1C20'], seasons: cold },
  'bag-black': { source: require('@/assets/samples/bag-black.webp'), category: 'bag', ratio: 0.945, it: 'Borsa nera', en: 'Black handbag', colors: ['#211E20'], seasons: [] },
  'bag-lime': { source: require('@/assets/samples/bag-lime.webp'), category: 'bag', ratio: 1.072, it: 'Baguette lime', en: 'Lime baguette', colors: ['#C6DB4A'], seasons: [] },
  cap: { source: require('@/assets/samples/cap.webp'), category: 'accessory', ratio: 1.769, it: 'Cappellino blu', en: 'Blue cap', colors: ['#2F5FD0'], seasons: [] },
  sunglasses: { source: require('@/assets/samples/sunglasses.webp'), category: 'accessory', ratio: 2.932, it: 'Occhiali da sole', en: 'Sunglasses', colors: ['#17151A', '#6B3A1D'], seasons: warm },
};

export const isSample = (g: Garment) => g.image.startsWith('sample:');

export function sampleGarments(language: 'it' | 'en', now: number): Garment[] {
  return Object.entries(SAMPLES).map(([id, s]) => ({
    id: `sample-${id}`, name: s[language], category: s.category, colors: s.colors, seasons: s.seasons, image: `sample:${id}`, ratio: s.ratio, createdAt: now,
  }));
}

const s = (id: string) => `sample-${id}`;

export function sampleLooks(language: 'it' | 'en', now: number): Look[] {
  const name = (it: string, en: string) => (language === 'it' ? it : en);
  return [
    { id: 'sample-look-1', name: name('Domenica', 'Sunday'), ambient: 'studio', createdAt: now, outfit: { top: s('knit-stripe'), bottom: s('jeans-wide'), shoes: s('sneakers'), bag: s('bag-lime') } },
    { id: 'sample-look-2', name: name('In ufficio', 'Office'), ambient: 'pearl', createdAt: now - 1, outfit: { top: s('shirt-blue'), bottom: s('trousers-sand'), outer: s('blazer-green'), shoes: s('loafers') } },
    { id: 'sample-look-3', name: name('Cena fuori', 'Dinner'), ambient: 'sage', createdAt: now - 2, outfit: { dress: s('dress-slip'), outer: s('jacket-leather'), shoes: s('boots-black'), bag: s('bag-black') } },
  ];
}
