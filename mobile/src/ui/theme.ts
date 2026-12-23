/** A photo studio: grey paper, black ink, and one colour, the bordeaux of a good leather. */
export const C = {
  paper: '#F3F3F1',
  card: '#FFFFFF',
  chip: '#E7E7E4',
  line: '#DBDBD7',
  ink: '#17181B',
  muted: '#5F6267',
  accent: '#741B2F',
  danger: '#A3241C',
} as const;

export const F = {
  display: 'BodoniModa-Medium',
  /** Titles inside the videos, which have to be read in a feed. */
  loud: 'SofiaSansExtraCondensed-Black',
  regular: 'SofiaSans-Regular',
  medium: 'SofiaSans-Medium',
  bold: 'SofiaSans-Bold',
} as const;

/** Springs, by feel: quick to answer, and still in one move. */
export const SPRING = {
  /** Buttons and small things. */
  snappy: { damping: 22, stiffness: 340, mass: 0.7 },
  /** Clothes settling into place. */
  settle: { damping: 22, stiffness: 190, mass: 0.9 },
  /** A garment swinging on its hanger. */
  sway: { damping: 7, stiffness: 95, mass: 0.7 },
  /** Things that land. */
  bouncy: { damping: 19, stiffness: 240, mass: 0.8 },
} as const;
