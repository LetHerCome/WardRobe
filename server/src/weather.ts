export type Hour = { at: string; temp: number; rain: number; wind: number; sky: string };
export type Forecast = { hours: Hour[] };

type Met = {
  properties: {
    timeseries: {
      time: string;
      data: {
        instant: { details: { air_temperature: number; wind_speed: number } };
        next_1_hours?: { summary: { symbol_code: string }; details: { precipitation_amount?: number } };
        next_6_hours?: { summary: { symbol_code: string }; details: { precipitation_amount?: number } };
      };
    }[];
  };
};

/** The next two days, hour by hour. Data: MET Norway, CC BY 4.0. */
export function simplify(met: Met): Forecast {
  return {
    hours: met.properties.timeseries.slice(0, 48).flatMap(({ time, data }) => {
      const next = data.next_1_hours ?? data.next_6_hours;
      if (!next) return [];
      const { air_temperature: temp, wind_speed: wind } = data.instant.details;
      return [{ at: time, temp, wind, rain: next.details.precipitation_amount ?? 0, sky: next.summary.symbol_code }];
    }),
  };
}

export async function forecast(lat: number, lon: number, agent: string, get: typeof fetch): Promise<Forecast> {
  const r = await get(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat}&lon=${lon}`, {
    headers: { 'user-agent': agent },
    // Cloudflare keeps one copy per place for half an hour: MET Norway asks for it, and it is faster.
    cf: { cacheTtl: 1800, cacheEverything: true },
  } as RequestInit);
  if (!r.ok) throw new Error(`MET Norway answered ${r.status}`);
  return simplify((await r.json()) as Met);
}
