import { create } from 'zustand';

import { DEMO } from './premium';
import { call, hasServer } from './server';
import type { Hour } from './sky';
import { useStore } from './store';

type State = { hours: Hour[]; for: string; at: number; failed: boolean };
export const useForecast = create<State>(() => ({ hours: [], for: '', at: 0, failed: false }));

/** Test copies have no server: they show a made-up winter day, and say so. */
export const madeUp = DEMO && !hasServer;

function example(now: Date): Hour[] {
  const start = new Date(now);
  start.setMinutes(0, 0, 0);
  return Array.from({ length: 30 }, (_, i) => {
    const at = new Date(start.getTime() + i * 3600000);
    const h = at.getHours();
    const rain = h >= 18 && h < 22 ? 0.9 : 0;
    return { at: at.toISOString(), temp: 7 + 5 * Math.max(0, Math.sin(((h - 7) / 13) * Math.PI)), wind: 2, rain, sky: rain ? 'rain' : h >= 15 ? 'cloudy' : 'fair_day' };
  });
}

let asking = false;

/** Asks again when the place changed or half an hour went by. */
export async function refreshForecast(): Promise<void> {
  const { place } = useStore.getState();
  const now = Date.now();
  if (madeUp) return useForecast.setState({ hours: example(new Date()), for: 'example', at: now, failed: false });
  if (!place || !hasServer || asking) return;
  const key = `${place.lat},${place.lon}`;
  const old = useForecast.getState();
  if (old.for === key && now - old.at < 1800000 && !old.failed) return;
  asking = true;
  try {
    const { hours } = await call<{ hours: Hour[] }>(`weather?lat=${place.lat}&lon=${place.lon}`, { nameless: true });
    useForecast.setState({ hours, for: key, at: now, failed: false });
    useStore.getState().keepForecast({ hours, for: key, at: now });
  } catch {
    useForecast.setState({ failed: true });
  } finally {
    asking = false;
  }
}
