import { rgbToHex, toLch } from './color';

type Cluster = { l: number; a: number; b: number; r: number; g: number; bl: number; n: number };

/** Main colours of a cutout, most present first. `pixels` is premultiplied RGBA. */
export function dominantColors(pixels: number[]): string[] {
  const points: { l: number; a: number; b: number; rgb: [number, number, number] }[] = [];
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const alpha = pixels[i + 3]!;
    // Half transparent pixels are the soft edge, mixed with whatever was behind.
    if (alpha < 200) continue;
    const rgb = [0, 1, 2].map((k) => Math.min(255, (pixels[i + k]! * 255) / alpha)) as [number, number, number];
    const { l, c, h } = toLch(rgbToHex(...rgb));
    const rad = (h * Math.PI) / 180;
    // Folds and shadows change lightness far more than hue, so lightness counts for less.
    points.push({ l: l * 0.6, a: c * Math.cos(rad), b: c * Math.sin(rad), rgb });
  }
  if (!points.length) return [];

  const dist = (p: { l: number; a: number; b: number }, q: { l: number; a: number; b: number }) => Math.hypot(p.l - q.l, p.a - q.a, p.b - q.b);
  // Start from points far apart from each other, so the result does not depend on luck.
  const centers = [points[Math.floor(points.length / 2)]!];
  while (centers.length < Math.min(4, points.length)) {
    let far = points[0]!;
    let best = -1;
    for (const p of points) {
      const d = Math.min(...centers.map((c) => dist(p, c)));
      if (d > best) [best, far] = [d, p];
    }
    if (best < 0.05) break;
    centers.push(far);
  }
  let clusters: Cluster[] = centers.map((c) => ({ l: c.l, a: c.a, b: c.b, r: 0, g: 0, bl: 0, n: 0 }));
  for (let round = 0; round < 8; round++) {
    const next: Cluster[] = clusters.map(() => ({ l: 0, a: 0, b: 0, r: 0, g: 0, bl: 0, n: 0 }));
    for (const p of points) {
      let k = 0;
      for (let i = 1; i < clusters.length; i++) if (dist(p, clusters[i]!) < dist(p, clusters[k]!)) k = i;
      const c = next[k]!;
      c.l += p.l;
      c.a += p.a;
      c.b += p.b;
      c.r += p.rgb[0];
      c.g += p.rgb[1];
      c.bl += p.rgb[2];
      c.n++;
    }
    clusters = next.filter((c) => c.n > 0).map((c) => ({ ...c, l: c.l / c.n, a: c.a / c.n, b: c.b / c.n }));
  }

  // Two shades of the same cloth are one colour to the person wearing it.
  const merged: Cluster[] = [];
  for (const c of clusters.sort((x, y) => y.n - x.n)) {
    const same = merged.find((m) => dist(m, c) < 0.11);
    if (same) {
      same.r += c.r;
      same.g += c.g;
      same.bl += c.bl;
      same.n += c.n;
    } else merged.push({ ...c });
  }
  return merged
    .sort((x, y) => y.n - x.n)
    .filter((c, i) => i === 0 || c.n / points.length > 0.14)
    .slice(0, 3)
    .map((c) => rgbToHex(c.r / c.n, c.g / c.n, c.bl / c.n));
}
