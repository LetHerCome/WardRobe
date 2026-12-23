import { inkOn } from './color';

export type Ambient = { id: string; bg: string; ink: string; soft: string; accent: string; premium: boolean };

const make = (id: string, bg: string, accent: string, premium: boolean): Ambient => {
  const ink = inkOn(bg);
  return { id, bg, accent, premium, ink, soft: ink === '#FFFFFF' ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.55)' };
};

/** The rooms a look can hang in. They colour the dressing room and every video. */
export const AMBIENTS: Ambient[] = [
  make('sky', '#C9D8E6', '#E4512B', false),
  make('sage', '#C6D6BE', '#A3172E', false),
  make('peach', '#F4C7AE', '#2B58D9', false),
  make('chalk', '#EDECE6', '#E4512B', true),
  make('butter', '#F3DF8E', '#2F6B4F', true),
  make('lime', '#CDE25A', '#C2331B', true),
  make('lilac', '#CDBFF0', '#D13B1A', true),
  make('coral', '#EE5A34', '#F6E27A', true),
  make('cobalt', '#2B50D8', '#CDE25A', true),
  make('night', '#14231D', '#F4C7AE', true),
];

export const DEFAULT_AMBIENT = AMBIENTS[0]!;
export const ambient = (id: string): Ambient => AMBIENTS.find((a) => a.id === id) ?? DEFAULT_AMBIENT;
