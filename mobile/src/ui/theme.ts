import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/** The system's own greys, so that the only colours on screen are the clothes, the sky and one deep red. */
export const C = {
  paper: '#F2F2F7',
  card: '#FFFFFF',
  chip: '#E6E6EB',
  line: 'rgba(60,60,67,0.16)',
  ink: '#111114',
  muted: '#68686E',
  accent: '#9E1B3C',
  danger: '#C9151B',
  /** Switches that are on. */
  on: '#30B454',
} as const;

const iOS = Platform.OS === 'ios';
const face = (fontWeight: TextStyle['fontWeight'], name: string): TextStyle =>
  // iPhones have San Francisco, and so do browsers on Apple's machines. Everybody else gets its closest relative.
  iOS ? { fontWeight } : Platform.OS === 'web' ? { fontFamily: `-apple-system, BlinkMacSystemFont, "Inter-${name}", system-ui, sans-serif`, fontWeight } : { fontFamily: `Inter-${name}` };

/** Letters, by weight. Spread one into a style. */
export const W = {
  light: face('300', 'Light'),
  regular: face('400', 'Regular'),
  medium: face('500', 'Medium'),
  semibold: face('600', 'SemiBold'),
  bold: face('700', 'Bold'),
} as const;

/** San Francisco spaces itself. Inter needs to be told to sit closer as it grows. */
export const tight = (size: number): number => (iOS ? 0 : Math.round(size * (size > 26 ? -0.026 : size > 18 ? -0.021 : size > 14 ? -0.014 : -0.004) * 100) / 100);

/** Typefaces of the videos, which are drawn letter by letter by the phone and must be the same everywhere. */
export const F = { loud: 'SofiaSansExtraCondensed-Black', film: 'Inter-Medium' } as const;

/** Apple describes a spring by how long it feels and how much it bounces: 0 stops dead, 0.3 is playful. */
export const spring = (duration: number, bounce = 0) => ({ mass: 1, stiffness: (2 * Math.PI / duration) ** 2, damping: (4 * Math.PI * (1 - bounce)) / duration });

export const SPRING = {
  /** Under the finger. */
  touch: spring(0.22),
  /** Switches, selections, small things that move once. */
  snappy: spring(0.34, 0.14),
  /** Clothes settling into place. */
  settle: spring(0.44, 0.14),
  /** Panels and whole screens. */
  sheet: spring(0.46, 0.05),
  /** Things that arrive. */
  smooth: spring(0.55),
  /** Things that land. */
  bouncy: spring(0.5, 0.32),
  /** A garment swinging on its hanger. */
  sway: { mass: 0.7, stiffness: 95, damping: 7 },
} as const;

/** The corner of iPhones and of everything drawn on them: it bends little by little, not all at once. */
export const round = (borderRadius: number) => ({ borderRadius, borderCurve: 'continuous' as const });

/**
 * A shadow under something solid. Android blurs shadows written this way again at every frame, which makes scrolling heavy:
 * there `high` asks for its own kind, which costs nothing but needs a background to fall from.
 */
export const shadow = (boxShadow: string, high: number, shadowColor = 'rgba(17,17,20,0.5)'): ViewStyle => (Platform.OS === 'android' ? { elevation: high, shadowColor } : { boxShadow });

/** Lifts a card off the page, barely. */
export const LIFT = shadow('0 1px 2px rgba(17,17,20,0.04), 0 10px 28px rgba(17,17,20,0.06)', 2);

/** A surface of one colour with light falling on it from above. */
export const shine = (backgroundColor: string) => ({ backgroundColor, backgroundImage: 'linear-gradient(rgba(255,255,255,0.26), rgba(255,255,255,0) 70%)' }) as const;
