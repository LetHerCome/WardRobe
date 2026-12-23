export const C = {
  paper: '#F5F7F4',
  card: '#FFFFFF',
  chip: '#E6EBE7',
  line: '#DCE2DD',
  ink: '#14231D',
  muted: '#56645D',
  accent: '#E4512B',
  danger: '#B3261E',
} as const;

export const F = {
  display: 'SofiaSansExtraCondensed-Black',
  regular: 'SofiaSans-Regular',
  medium: 'SofiaSans-Medium',
  bold: 'SofiaSans-Bold',
} as const;

/** Springs, by feel. */
export const SPRING = {
  /** Buttons and small things. */
  snappy: { damping: 16, stiffness: 320, mass: 0.7 },
  /** Clothes settling into place. */
  settle: { damping: 17, stiffness: 170, mass: 0.9 },
  /** A garment swinging on its hanger. */
  sway: { damping: 3.6, stiffness: 95, mass: 0.7 },
  /** Things that land with a hop. */
  bouncy: { damping: 11, stiffness: 210, mass: 0.8 },
} as const;
