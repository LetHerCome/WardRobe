import type { Season } from './types';

export type Hour = { at: string; temp: number; rain: number; wind: number; sky: string };
export type Sky = 'clear' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'storm';

export function skyOf(code: string): Sky {
  if (code.includes('thunder')) return 'storm';
  if (/snow|sleet/.test(code)) return 'snow';
  if (/rain/.test(code)) return 'rain';
  if (code.startsWith('fog')) return 'fog';
  return /^(clearsky|fair)/.test(code) ? 'clear' : 'cloudy';
}

const wet = (h: Hour) => ['rain', 'snow', 'storm'].includes(skyOf(h.sky)) && h.rain >= 0.1;

export type Today = {
  temp: number;
  high: number;
  low: number;
  sky: Sky;
  /** Next change between dry and wet: when it starts raining, or when it stops. */
  change?: { to: 'wet' | 'dry'; sky: Sky; hour: number };
  /** What the weather asks to wear. */
  wear: { umbrella: boolean; layer: 'coat' | 'jacket' | 'none' };
  hours: { hour: number; temp: number; sky: Sky; rain: number }[];
};

/** Turns the forecast into what matters before going out: until tonight, or the next eight hours when it is late. */
export function readToday(hours: Hour[], now: Date): Today | null {
  const from = new Date(now);
  from.setMinutes(0, 0, 0);
  const night = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 24);
  const until = Math.max(night.getTime(), from.getTime() + 8 * 3600000);
  const day = hours.filter((h) => new Date(h.at).getTime() >= from.getTime() && new Date(h.at).getTime() < until);
  const first = day[0];
  // An old forecast says nothing about now.
  if (!first || new Date(first.at).getTime() - from.getTime() > 2 * 3600000) return null;
  const temps = day.map((h) => h.temp);
  const turn = day.find((h) => wet(h) !== wet(first));
  const low = Math.min(...temps);
  const feels = Math.min(first.temp, (first.temp + low) / 2) - (first.wind > 8 ? 2 : 0);
  return {
    temp: Math.round(first.temp),
    high: Math.round(Math.max(...temps)),
    low: Math.round(low),
    sky: skyOf(first.sky),
    change: turn && { to: wet(turn) ? 'wet' : 'dry', sky: skyOf(turn.sky), hour: new Date(turn.at).getHours() },
    wear: { umbrella: day.some((h) => wet(h) && h.rain >= 0.3), layer: feels < 12 ? 'coat' : feels < 19 ? 'jacket' : 'none' },
    hours: day.map((h) => ({ hour: new Date(h.at).getHours(), temp: Math.round(h.temp), sky: skyOf(h.sky), rain: h.rain })),
  };
}

/** Clothes follow the thermometer more than the calendar. */
export const seasonFor = (temp: number): Season => (temp < 11 ? 'winter' : temp < 17 ? 'autumn' : temp < 24 ? 'spring' : 'summer');
