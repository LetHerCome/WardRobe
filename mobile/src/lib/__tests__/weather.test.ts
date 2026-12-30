import { findCities, nearestCity } from '../cities';
import { words } from '../i18n';
import { readToday, seasonFor, skyOf, type Hour } from '../sky';

const NOW = new Date(2026, 11, 23, 10, 20);
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@/modules/studio', () => ({}));

const day = (make: (hour: number) => Partial<Hour>): Hour[] =>
  Array.from({ length: 40 }, (_, i) => {
    const at = new Date(2026, 11, 23, 9 + i);
    return { at: at.toISOString(), temp: 9, rain: 0, wind: 2, sky: 'cloudy', ...make(at.getHours()) };
  });

test('says when the rain comes and what to take', () => {
  const d = readToday(day((h) => (h >= 18 ? { sky: 'rain', rain: 1 } : {})), NOW)!;
  expect(d).toMatchObject({ temp: 9, sky: 'cloudy', change: { to: 'wet', sky: 'rain', hour: 18 }, wear: { umbrella: true, layer: 'coat' } });
  expect(d.hours[0]!.hour).toBe(10);
  expect(d.hours).toHaveLength(14);
  expect(words('it').sky(d)).toEqual({ title: '9°, nuvoloso', name: 'Nuvoloso', detail: 'Pioggia dalle 18.', wear: 'Servono cappotto e ombrello.' });
  expect(words('en').sky(d).detail).toBe('Rain from 18.');
});

test('says when it stops', () => {
  const d = readToday(day((h) => (h < 14 ? { sky: 'lightrainshowers_day', rain: 0.4, temp: 16 } : { temp: 16 })), NOW)!;
  expect(d).toMatchObject({ sky: 'rain', change: { to: 'dry', hour: 14 }, wear: { umbrella: true, layer: 'jacket' } });
});

test('late at night it looks past midnight', () => {
  const d = readToday(day(() => ({})), new Date(2026, 11, 23, 22, 5))!;
  expect(d.hours).toHaveLength(8);
});

test('an old forecast is not today’s weather', () => {
  expect(readToday(day(() => ({})), new Date(2026, 11, 26, 10))).toBeNull();
  expect(readToday([], NOW)).toBeNull();
});

test('understands the codes of MET Norway', () => {
  expect(['clearsky_day', 'fair_night', 'partlycloudy_day', 'fog', 'heavyrain', 'lightsleet', 'rainandthunder', 'snowshowers_day'].map(skyOf)).toEqual(['clear', 'clear', 'cloudy', 'fog', 'rain', 'snow', 'storm', 'snow']);
  expect([5, 14, 20, 30].map(seasonFor)).toEqual(['winter', 'autumn', 'spring', 'summer']);
});

test('finds cities however they are typed', () => {
  expect(findCities('forli')[0]!.name).toBe('Forlì');
  expect(findCities('aquila')[0]!.name).toBe("L'Aquila");
  expect(findCities('emilia')[0]!.name).toBe('Reggio Emilia');
  expect(findCities('zzz')).toEqual([]);
  expect(nearestCity(45.46, 9.19).name).toBe('Milano');
  expect(nearestCity(-33.8, 151.1).name).toBe('Sydney');
});

test('names days the way people do', () => {
  const { when, dayName } = words('it');
  const now = new Date(2026, 11, 23, 18, 30);
  expect(when({ day: '2026-12-23', time: '20:30' }, now)).toBe('Stasera alle 20:30');
  expect(when({ day: '2026-12-24', time: '09:05' }, now)).toBe('Domani alle 9:05');
  expect(when({ day: '2026-12-24', time: '21:00' }, now)).toBe('Domani sera alle 21:00');
  expect(when({ day: '2026-12-25', time: '01:00' }, now)).toBe('Venerdì all’1:00');
  expect(when({ day: '2027-06-12' }, now)).toBe('Sabato 12 giugno');
  expect(dayName('2026-12-30', now)).toBe('Mercoledì 30 dicembre');
});
