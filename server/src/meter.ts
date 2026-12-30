/** Counts what has been used, so that nobody can run up the bill. */
export interface Meters {
  /** Uses one if there is one left. */
  take(key: string, limit: number): Promise<{ ok: boolean; left: number }>;
  /** Puts one back, when the photo did not come out. */
  give(key: string): Promise<void>;
  used(key: string): Promise<number>;
}

export class MemoryMeters implements Meters {
  private counts = new Map<string, number>();
  async take(key: string, limit: number) {
    const n = this.counts.get(key) ?? 0;
    if (n >= limit) return { ok: false, left: 0 };
    this.counts.set(key, n + 1);
    return { ok: true, left: limit - n - 1 };
  }
  async give(key: string) {
    this.counts.set(key, Math.max(0, (this.counts.get(key) ?? 0) - 1));
  }
  async used(key: string) {
    return this.counts.get(key) ?? 0;
  }
}
