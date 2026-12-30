import { kindOf, readQuick, remindAt, upcoming, type Appointment } from '../agenda';

/** A Wednesday, 23 December 2026, at 18:30. */
const NOW = new Date(2026, 11, 23, 18, 30);
const read = (text: string, now = NOW) => {
  const r = readQuick(text, now)!;
  return [r.title, r.kind, r.day, r.time];
};

test.each([
  ['cena con Marta venerdì alle 20', 'Cena con Marta', 'dinner', '2026-12-25', '20:00'],
  ['Cena con Marta stasera', 'Cena con Marta', 'dinner', '2026-12-23', '20:30'],
  ['cena alle 8', 'Cena', 'dinner', '2026-12-23', '20:00'],
  ['aperitivo domani', 'Aperitivo', 'drinks', '2026-12-24', '19:00'],
  ['domani mattina dentista alle 9 e mezza', 'Dentista', 'health', '2026-12-24', '09:30'],
  ['riunione lunedì ore 10:15', 'Riunione', 'work', '2026-12-28', '10:15'],
  ['matrimonio di Luca il 12 giugno', 'Matrimonio di Luca', 'ceremony', '2027-06-12', undefined],
  ['volo per Parigi 3/1 alle 7.40', 'Volo per Parigi', 'travel', '2027-01-03', '07:40'],
  ['palestra tra due ore', 'Palestra', 'sport', '2026-12-23', '20:30'],
  ['festa di Anna sabato sera', 'Festa di Anna', 'party', '2026-12-26', '22:00'],
  ['pranzo dai nonni a Natale', 'Pranzo dai nonni', 'lunch', '2026-12-25', '13:00'],
  ['mercoledì prossimo teatro alle 21', 'Teatro', 'show', '2026-12-30', '21:00'],
  ['venerdì 8 cinema', 'Cinema', 'show', '2027-01-08', '21:00'],
  ['call con il cliente dalle 15 alle 16', 'Call con il cliente', 'work', '2026-12-24', '15:00'],
  ['parrucchiere dopodomani alle 17', 'Parrucchiere', 'beauty', '2026-12-25', '17:00'],
  ['caffè con Giulia alle 4', 'Caffè con Giulia', 'drinks', '2026-12-24', '16:00'],
  ['esame il 15', 'Esame', 'study', '2027-01-15', undefined],
  ['Dinner with Tom on Friday at 8pm', 'Dinner with Tom', 'dinner', '2026-12-25', '20:00'],
  ['job interview tomorrow at 9:30', 'Job interview', 'work', '2026-12-24', '09:30'],
  ['birthday party January 9th', 'Birthday party', 'party', '2027-01-09', '22:00'],
  ['brunch next Sunday', 'Brunch', 'lunch', '2026-12-27', '13:00'],
  ['lunch in 3 days at noon', 'Lunch', 'lunch', '2026-12-26', '12:00'],
  ['comprare il regalo', 'Comprare il regalo', 'shopping', '2026-12-23', undefined],
])('reads «%s»', (text, title, kind, day, time) => {
  expect(read(text)).toEqual([title, kind, day, time]);
});

test('keeps numbers that are not times or days', () => {
  expect(read('cena in 6 da Gino stasera')[0]).toBe('Cena in 6 da Gino');
  expect(read('cena al Bistrot 64 domani')).toEqual(['Cena al Bistrot 64', 'dinner', '2026-12-24', '20:30']);
});

test('impossible dates and times are left in the title', () => {
  expect(read('riunione 31/2')).toEqual(['Riunione 31/2', 'work', '2026-12-23', undefined]);
  expect(read('riunione alle 29')).toEqual(['Riunione alle 29', 'work', '2026-12-23', undefined]);
});

test('says what was written and what is a guess', () => {
  expect(readQuick('cena', NOW)).toMatchObject({ saidDay: false, saidTime: false, time: '20:30', day: '2026-12-23' });
  expect(readQuick('cena domani alle 21', NOW)).toMatchObject({ saidDay: true, saidTime: true });
  expect(readQuick('   ', NOW)).toBeNull();
});

test('a time gone by, with no day, is tomorrow', () => {
  expect(read('pranzo')).toEqual(['Pranzo', 'lunch', '2026-12-24', '13:00']);
  expect(read('riunione alle 10')).toEqual(['Riunione', 'work', '2026-12-24', '10:00']);
});

test('never crashes on odd text', () => {
  for (const text of ['🎉', 'alle', '20', '///', 'cena 🍕 alle 20 🎉', 'İstanbul domani', '\u0000', 'ﬁlm stasera']) expect(readQuick(text, NOW)?.title).toBeTruthy();
});

test('reminds with time left to get dressed', () => {
  const at = (day: string, time?: string) => remindAt({ day, time }, NOW);
  expect(at('2026-12-25', '20:00')).toEqual(new Date(2026, 11, 25, 17, 30));
  expect(at('2026-12-25', '09:00')).toEqual(new Date(2026, 11, 24, 20, 30));
  expect(at('2026-12-25')).toEqual(new Date(2026, 11, 24, 20, 30));
  expect(at('2026-12-23', '20:00')).toEqual(new Date(2026, 11, 23, 19, 30));
  expect(at('2026-12-23', '18:45')).toBeNull();
  expect(at('2026-12-23')).toBeNull();
});

test('lists what is still to come, first things first', () => {
  const make = (id: string, day: string, time?: string): Appointment => ({ id, title: id, kind: 'other', day, time, remind: true });
  const list = [make('late', '2026-12-23', '21:00'), make('now', '2026-12-23', '17:00'), make('gone', '2026-12-23', '16:00'), make('all day', '2026-12-23'), make('old', '2026-12-22', '23:00'), make('next', '2026-12-24', '08:00')];
  expect(upcoming(list, NOW).map((a) => a.id)).toEqual(['all day', 'now', 'late', 'next']);
});

test('knows what words are about', () => {
  expect([kindOf('Visita dal medico'), kindOf('Appuntamento con Sara'), kindOf('boh')]).toEqual(['health', 'date', 'other']);
});
