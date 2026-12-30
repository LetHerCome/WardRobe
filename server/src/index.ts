import { DurableObject } from 'cloudflare:workers';

import { handle } from './app.ts';
import { GoogleStudio } from './google.ts';
import type { Meters } from './meter.ts';
import { premiumCheck } from './premium.ts';
import { forecast } from './weather.ts';

type Env = {
  METERS: DurableObjectNamespace<Meter>;
  FREE_PHOTOS: string;
  PREMIUM_PHOTOS: string;
  PHOTOS_PER_DAY: string;
  IMAGE_MODEL: string;
  CHECK_MODEL: string;
  GOOGLE_API_KEY?: string;
  REVENUECAT_SECRET?: string;
  /** MET Norway wants to know which app is asking and how to reach its owner. */
  WEATHER_AGENT?: string;
};

/** One counter. Requests for the same key wait for each other, so two at once cannot both take the last one. */
export class Meter extends DurableObject {
  async take(limit: number) {
    const n = (await this.ctx.storage.get<number>('n')) ?? 0;
    if (n >= limit) return { ok: false, left: 0 };
    await this.ctx.storage.put('n', n + 1);
    return { ok: true, left: limit - n - 1 };
  }
  async give() {
    const n = (await this.ctx.storage.get<number>('n')) ?? 0;
    if (n > 0) await this.ctx.storage.put('n', n - 1);
  }
  async used() {
    return (await this.ctx.storage.get<number>('n')) ?? 0;
  }
}

const now = () => new Date();
const get: typeof fetch = (input, init) => fetch(input, init);
let premium: ReturnType<typeof premiumCheck> | undefined;

export default {
  fetch(request, env) {
    const meter = (key: string) => env.METERS.get(env.METERS.idFromName(key));
    const meters: Meters = {
      take: (key, limit) => meter(key).take(limit),
      give: (key) => meter(key).give(),
      used: (key) => meter(key).used(),
    };
    premium ??= premiumCheck(env.REVENUECAT_SECRET, get, now);
    const agent = env.WEATHER_AGENT;
    return handle(request, {
      studio: env.GOOGLE_API_KEY ? new GoogleStudio({ key: env.GOOGLE_API_KEY, imageModel: env.IMAGE_MODEL, checkModel: env.CHECK_MODEL }) : null,
      meters,
      isPremium: premium,
      forecast: agent ? (lat, lon) => forecast(lat, lon, agent, get) : null,
      limits: { free: Number(env.FREE_PHOTOS), premium: Number(env.PREMIUM_PHOTOS), perDay: Number(env.PHOTOS_PER_DAY) },
      now,
    });
  },
} satisfies ExportedHandler<Env>;
