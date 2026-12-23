import { toLch } from '../color';
import { backdrop, heaven, sunHeight } from '../heaven';
import type { Sky } from '../sky';

const ROME = [41.9, 12.5] as const;
const at = (iso: string) => sunHeight(new Date(iso), ...ROME);

test('the sun is where almanacs say it is', () => {
  // Noon in Rome: 90 - 41.9 + 23.4 at midsummer, 90 - 41.9 - 23.4 at midwinter.
  expect(at('2026-06-21T11:12:00Z')).toBeCloseTo(71.5, 0);
  expect(at('2026-12-21T11:08:00Z')).toBeCloseTo(24.7, 0);
  // Sunset on 23 December is at 16:43.
  expect(Math.abs(at('2026-12-23T15:43:00Z'))).toBeLessThan(1.5);
  expect(at('2026-12-23T20:00:00Z')).toBeLessThan(-30);
});

test('nights are dark, days are light, and nothing jumps in between', () => {
  for (const sky of ['clear', 'cloudy', 'fog', 'rain', 'snow', 'storm'] as Sky[]) {
    expect(heaven(sky, -40).dark).toBe(true);
    expect(heaven(sky, 40).dark).toBe(false);
    expect(heaven(sky, -40).ink).toBe('#FFFFFF');
    for (let h = -20; h < 40; h++) {
      const [a, b] = [heaven(sky, h), heaven(sky, h + 1)];
      a.colors.forEach((c, i) => expect(Math.abs(toLch(c).l - toLch(b.colors[i]!).l)).toBeLessThan(0.05));
    }
  }
});

test('a backdrop keeps its own colour in the middle', () => {
  expect(backdrop('#5E1526', '#FFFFFF').colors[1]).toBe('#5E1526');
  expect(backdrop('#5E1526', '#FFFFFF').dark).toBe(true);
});
