type Subscriber = { subscriber?: { entitlements?: Record<string, { expires_date: string | null; grace_period_expires_date?: string | null } | undefined> } };

export function active(answer: Subscriber, now: Date): boolean {
  const e = answer.subscriber?.entitlements?.premium;
  if (!e) return false;
  // No date means forever.
  return e.expires_date === null || [e.expires_date, e.grace_period_expires_date].some((d) => !!d && new Date(d) > now);
}

/** Asks RevenueCat whether this phone has Premium, and remembers it for five minutes. */
export function premiumCheck(secret: string | undefined, get: typeof fetch, now: () => Date) {
  const known = new Map<string, { yes: boolean; until: number }>();
  return async (id: string): Promise<boolean> => {
    if (!secret) return false;
    const old = known.get(id);
    if (old && old.until > now().getTime()) return old.yes;
    const r = await get(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(id)}`, { headers: { authorization: `Bearer ${secret}` } });
    if (!r.ok) throw new Error(`RevenueCat answered ${r.status}`);
    const yes = active((await r.json()) as Subscriber, now());
    if (known.size > 5000) known.clear();
    known.set(id, { yes, until: now().getTime() + 300_000 });
    return yes;
  };
}
