import { inkOn } from './color';

export type Ambient = { id: string; bg: string; ink: string; soft: string; accent: string; premium: boolean };

const make = (id: string, bg: string, accent: string, premium: boolean): Ambient => {
  const ink = inkOn(bg);
  return { id, bg, accent, premium, ink, soft: ink === '#FFFFFF' ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.55)' };
};

/** On the home this one is the real sky, right now. Looks and videos, which last, get a calm version of it. */
export const SKY = 'sky';

/** What is behind the person, and behind every video. */
export const AMBIENTS: Ambient[] = [
  make(SKY, '#C3D3E3', '#9E1B3C', false),
  make('studio', '#DDDDD9', '#9E1B3C', false),
  make('pearl', '#C7CCD3', '#1D3A4C', false),
  make('sage', '#BCC5B6', '#9E1B3C', false),
  make('blush', '#DEC8C0', '#17181B', true),
  make('butter', '#EADFBE', '#1E4A43', true),
  make('leather', '#8A5338', '#F1E3CC', true),
  make('bordeaux', '#5E1526', '#E9C8BE', true),
  make('petrol', '#1D4148', '#E7C98B', true),
  make('cobalt', '#23408F', '#E5E2D6', true),
  make('night', '#17181B', '#D9B98A', true),
];

export const DEFAULT_AMBIENT = AMBIENTS[0]!;
export const ambient = (id: string): Ambient => AMBIENTS.find((a) => a.id === id) ?? DEFAULT_AMBIENT;
