import { hexToRgb, inkOn, rgbToHex, toLch } from './color';
import type { Sky } from './sky';

type Rgb3 = readonly [top: string, middle: string, low: string];
/** A sky from the top of the screen to the horizon, and what can be read on it. */
export type Heaven = { colors: Rgb3; ink: string; dark: boolean };

const mix = (a: string, b: string, k: number) => {
  const [x, y] = [hexToRgb(a), hexToRgb(b)];
  return rgbToHex(x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k);
};
const blend = (a: Rgb3, b: Rgb3, k: number): Rgb3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

/** How high the sun is, in degrees: below zero it has set. Good to about a degree, which is all a colour needs. */
export function sunHeight(now: Date, lat: number, lon: number): number {
  const rad = Math.PI / 180;
  const days = now.getTime() / 86400000 - 10957.5;
  const g = (357.529 + 0.98560028 * days) * rad;
  const long = (280.459 + 0.98564736 * days + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const tilt = 23.439 * rad;
  const rise = Math.atan2(Math.cos(tilt) * Math.sin(long), Math.cos(long));
  const decl = Math.asin(Math.sin(tilt) * Math.sin(long));
  const turn = (280.46062 + 360.98564737 * days + lon) * rad - rise;
  return Math.asin(Math.sin(lat * rad) * Math.sin(decl) + Math.cos(lat * rad) * Math.cos(decl) * Math.cos(turn)) / rad;
}

/** A clear sky, by the height of the sun. */
const CLEAR: [number, Rgb3][] = [
  [-13, ['#18203F', '#3B466F', '#7D83A6']],
  [-6, ['#263468', '#5E6699', '#C3A3AC']],
  [0, ['#41619E', '#A698B4', '#F2C6A2']],
  [8, ['#4180BF', '#9CC2E4', '#EFE3D6']],
  [25, ['#3A7AC2', '#8FC0EA', '#DDECF7']],
];
/** The others only have a day and a night. */
const COVERED: Record<Exclude<Sky, 'clear'>, { day: Rgb3; night: Rgb3 }> = {
  cloudy: { day: ['#64788F', '#A3B3C3', '#DDE3E8'], night: ['#1F2638', '#454E65', '#82889C'] },
  fog: { day: ['#A9B2BA', '#CBD1D6', '#E8EBED'], night: ['#2A303E', '#565D6E', '#7A808E'] },
  rain: { day: ['#54667A', '#8B9BAB', '#C8D0D8'], night: ['#19202F', '#3B455B', '#777F95'] },
  snow: { day: ['#A4B5C7', '#CFDAE4', '#F2F5F8'], night: ['#2A344E', '#5E6985', '#8088A0'] },
  storm: { day: ['#414C5C', '#737F8E', '#B0B9C3'], night: ['#141926', '#333B50', '#696F86'] },
};

const seen = (colors: Rgb3): Heaven => ({ colors, ink: toLch(colors[0]).l > 0.66 ? inkOn(colors[0]) : '#FFFFFF', dark: toLch(colors[2]).l < 0.66 });

/** The sky there is outside right now. */
export function heaven(sky: Sky, sun: number): Heaven {
  if (sky !== 'clear') {
    const { day, night } = COVERED[sky];
    return seen(blend(night, day, Math.max(0, Math.min(1, (sun + 9) / 13))));
  }
  const after = CLEAR.findIndex(([at]) => at >= sun);
  if (after === 0) return seen(CLEAR[0]![1]);
  if (after < 0) return seen(CLEAR[CLEAR.length - 1]![1]);
  const [a, from] = CLEAR[after - 1]!;
  const [b, to] = CLEAR[after]!;
  return seen(blend(from, to, (sun - a) / (b - a)));
}

/** A backdrop of one colour, lit from above. */
export const backdrop = (bg: string, ink: string): Heaven => ({ colors: [mix(bg, '#FFFFFF', 0.1), bg, mix(bg, '#FFFFFF', ink === '#FFFFFF' ? 0.1 : 0.34)], ink, dark: ink === '#FFFFFF' });
