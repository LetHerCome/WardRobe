import { parseBackup, writeBackup } from '../backupData';
import { sampleGarments, sampleLooks } from '../samples';
import { readTarHeader, TAR_BLOCK, tarEnd, tarHeader, tarPadding } from '../tar';

const known = () => true;
const garments = Object.fromEntries(sampleGarments('it', 1).map((g) => [g.id, g]));
const looks = sampleLooks('it', 1);

test('what goes into a backup comes out the same', () => {
  const own = { ...garments['sample-tee-white']!, id: 'mine', image: 'abc123.png', price: 12.5, favorite: true, fit: { x: 0.02, y: 0, k: 1.1 }, worn: { x: 0, y: 0.3, w: 0.4, h: 0.4 } };
  const data = { garments: { ...garments, mine: own }, looks, wears: [{ date: '2026-12-01', outfit: looks[0]!.outfit }], plan: { '2026-12-24': looks[1]!.id }, appointments: [{ id: 'a', title: 'Cena', kind: 'dinner' as const, day: '2026-12-24', time: '20:30', remind: true, lookId: looks[1]!.id }] };
  expect(parseBackup(writeBackup(data), known)).toEqual(data);
});

test('files that are not backups are refused', () => {
  for (const bad of ['{}', '[]', 'null', '{"app":"other","garments":{}}', 'not json']) expect(() => parseBackup(bad, known)).toThrow();
});

test('a picture name cannot leave the clothes folder', () => {
  const evil = { app: 'wardrobe', garments: { a: { ...garments['sample-tee-white'], id: 'a', image: '../../secret.png' } } };
  expect(parseBackup(JSON.stringify(evil), known).garments).toEqual({});
});

test('looks and plans lose what is missing instead of breaking', () => {
  const r = parseBackup(JSON.stringify({ app: 'wardrobe', garments: {}, looks, wears: 'x', plan: { '2026-12-24': 'gone', nonsense: 1 } }), known);
  expect(r).toEqual({ garments: {}, looks: [], wears: [], plan: {}, appointments: [] });
});

test('tar blocks read back, and damage is noticed', () => {
  const header = tarHeader('clothes/abc123.png', 70_000);
  expect(header.length).toBe(TAR_BLOCK);
  expect(readTarHeader(header)).toEqual({ name: 'clothes/abc123.png', size: 70_000 });
  expect((70_000 + tarPadding(70_000).length) % TAR_BLOCK).toBe(0);
  expect(tarPadding(512).length).toBe(0);
  expect(readTarHeader(tarEnd().slice(0, 512))).toBeNull();
  header[3] = 7;
  expect(() => readTarHeader(header)).toThrow();
});
