import type { Category } from './types';

/** Words the phone's own image classifier uses, mapped to our categories. First match wins. */
const WORDS: [Category, RegExp][] = [
  ['shoes', /shoe|sneaker|boot|sandal|footwear|loafer|high.?heel|slipper/],
  ['bag', /\bbag|handbag|backpack|purse|luggage|tote|satchel|briefcase/],
  ['accessory', /sunglass|eyeglass|glasses|goggles|\bhat|\bcap\b|beanie|scarf|\bbelt|\btie\b|necktie|jewel|necklace|bracelet|earring|\bring\b|watch|glove|headgear|helmet/],
  ['top', /dress shirt/],
  ['dress', /dress|gown|sundress|jumpsuit|romper/],
  ['outer', /jacket|\bcoat|blazer|outerwear|parka|raincoat|cardigan|suit\b|vest\b|hoodie/],
  ['bottom', /jeans|denim|trouser|\bpants|shorts|skirt|miniskirt|legging|sweatpants/],
  ['top', /shirt|sweater|sweatshirt|jersey|blouse|sleeve|pullover|\btop\b|\btee\b|polo/],
];

export type Label = { text: string; confidence: number };

/** Best guess, or undefined when the phone saw nothing useful. The person always confirms it. */
export function guessCategory(labels: Label[], ratio: number): Category | undefined {
  const sorted = [...labels].sort((a, b) => b.confidence - a.confidence);
  for (const { text, confidence } of sorted) {
    if (confidence < 0.12) break;
    const word = text.toLowerCase().replace(/_/g, ' ');
    const hit = WORDS.find(([, re]) => re.test(word));
    if (hit) return hit[0];
  }
  // No usable word: a tall narrow outline is nearly always trousers, a flat one is shoes.
  if (ratio < 0.52) return 'bottom';
  if (ratio > 1.7) return 'shoes';
  return undefined;
}
