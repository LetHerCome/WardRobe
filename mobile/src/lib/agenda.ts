import { addDays, dayKey, fromDayKey } from './days';

/** What an appointment is about. It picks the icon, the reminder and the clothes. */
export const KINDS = ['dinner', 'lunch', 'drinks', 'date', 'party', 'ceremony', 'show', 'work', 'study', 'sport', 'health', 'beauty', 'travel', 'shopping', 'family', 'other'] as const;
export type Kind = (typeof KINDS)[number];

export type Appointment = {
  id: string;
  title: string;
  kind: Kind;
  /** Local day, `YYYY-MM-DD`. */
  day: string;
  /** Local time, `HH:mm`. Missing when it lasts all day. */
  time?: string;
  remind: boolean;
  /** The look chosen for it. */
  lookId?: string;
  /** The copy in the phone's own calendar. */
  calendarId?: string;
  /** Read from the phone's calendar, so it is changed there and not here. */
  fromPhone?: boolean;
};

export type Quick = Pick<Appointment, 'title' | 'kind' | 'day' | 'time'> & {
  /** Whether the day and the time were in the text, or are our guess. */
  saidDay: boolean;
  saidTime: boolean;
};

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'");

/** First match wins, so the more precise ones come first. */
const KIND_WORDS: [Kind, RegExp][] = [
  ['ceremony', /matrimoni|\bnozze\b|battesim|cresim|comunione|laurea|wedding|baptism|christening|graduation|\bgala\b|funeral|cerimoni|ceremony/],
  ['health', /medic[oai]\b|dottor|dentist|visita|analisi|ospedal|fisioterap|psicolog|oculist|vaccin|doctor|\bgp\b|hospital|check.?up|physio|therap/],
  ['beauty', /parrucchier|barbiere|estetist|manicure|unghie|ceretta|massaggi|tatuag|hairdresser|haircut|barber|nails|\bspa\b|massage|tattoo/],
  ['sport', /palestra|allenament|partita|calcetto|calcio|tennis|padel|yoga|pilates|corsa\b|correre|piscina|nuoto|\bgym\b|workout|training|football|soccer|\brun\b|running|swim|match\b|crossfit|\bsci\b|sciare|skiing/],
  ['travel', /\bvolo\b|\btreno\b|aeroport|stazione|viaggio|partenza|vacanz|weekend a\b|flight|\btrain\b|airport|\btrip\b|travel|holiday/],
  ['work', /riunion|\bcall\b|colloqui|lavoro|ufficio|client[ei]\b|presentazion|conferenz|meeting|interview|\bwork\b|office|pitch|conference|workshop|scadenza|deadline/],
  ['study', /\besam[ei]\b|lezion|universita|scuola|corso\b|studiar|\bexam|lesson|class\b|\bschool|universit|study/],
  ['party', /\bfesta|complean|discoteca|ballare|\bclub\b|veglione|capodanno|\bparty\b|birthday|dancing|new year/],
  ['date', /appuntamento con|\bdate\b|san valentino|anniversar|valentine/],
  ['show', /cinema|\bfilm\b|teatro|concert|mostra|museo|spettacol|opera\b|stadio|theatre|theater|movie|\bgig\b|exhibition|museum|\bshow\b/],
  ['drinks', /aperitiv|\bspritz|\bdrink|\bbirr|cocktail|\bpub\b|\bbeers?\b|happy hour|caffe\b|coffee/],
  ['dinner', /\bcen[ae]\b|cenone|pizz|ristorant|sushi|dinner|restaurant|supper/],
  ['lunch', /pranz|brunch|colazion|lunch|breakfast|grigliat|barbecue|\bbbq\b/],
  ['shopping', /shopping|negozi|comprare|saldi|spesa\b|mercato|\bshop|\bbuy\b|\bsales\b/],
  ['family', /\bmamma|\bpapa\b|nonn[aoi]\b|\bzi[ao]\b|parenti|famiglia|suocer|cugin|\bmum\b|\bmom\b|\bdad\b|grandm|grandp|family|parents|cousin/],
];

export function kindOf(text: string): Kind {
  const s = plain(text);
  return KIND_WORDS.find(([, words]) => words.test(s))?.[0] ?? 'other';
}

/** When nobody says a time: people have dinner in the evening. */
const USUAL: Partial<Record<Kind, string>> = { dinner: '20:30', lunch: '13:00', drinks: '19:00', date: '20:30', party: '22:00', show: '21:00' };

const DAYS: [RegExp, number][] = [
  [/domenica|sunday/, 0], [/lunedi|monday/, 1], [/martedi|tuesday/, 2], [/mercoledi|wednesday/, 3], [/giovedi|thursday/, 4], [/venerdi|friday/, 5], [/sabato|saturday/, 6],
];
const DAY_NAMES = 'domenica|lunedi|martedi|mercoledi|giovedi|venerdi|sabato|sunday|monday|tuesday|wednesday|thursday|friday|saturday';
const MONTHS = [/^gen|^jan/, /^feb/, /^mar/, /^apr/, /^mag|^may/, /^giu|^jun/, /^lug|^jul/, /^ago|^aug/, /^set|^sep/, /^ott|^oct/, /^nov/, /^dic|^dec/];
const MONTH_NAMES =
  'gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre|january|february|march|april|may|june|july|august|september|october|november|december|gen|feb|mar|apr|mag|giu|lug|ago|set|sett|ott|nov|dic|jan|jun|jul|aug|sep|sept|oct|dec';
const NUMBERS: Record<string, number> = {
  un: 1, uno: 1, una: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9, dieci: 10, undici: 11, dodici: 12,
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
};
const NUM = `\\d{1,3}|${Object.keys(NUMBERS).filter((k) => k.length > 1).join('|')}|a`;
const count = (s: string) => NUMBERS[s] ?? Number(s);

const pad = (n: number) => String(n).padStart(2, '0');
const clock = (h: number, m = 0) => `${pad(h)}:${pad(m)}`;

/**
 * Reads «cena con Marta venerdì alle 20» on the phone itself, in Italian or English.
 * Every piece that means a day or a time is taken out, and what is left is the title.
 */
export function readQuick(text: string, now: Date): Quick | null {
  const original = text.replace(/\s+/g, ' ').trim();
  if (!original) return null;
  // Same length as the original, letter by letter, so that positions match when cutting pieces out.
  let s = [...original].map((c) => plain(c).charAt(0) || c.charAt(0)).join('');
  if (s.length !== original.length) s = original.toLowerCase();
  const cut: [number, number][] = [];
  const find = (re: RegExp, use: (m: RegExpExecArray) => boolean | void) => {
    const m = re.exec(s);
    if (!m || use(m) === false) return false;
    cut.push([m.index, m.index + m[0].length]);
    s = s.slice(0, m.index) + '\u0000'.repeat(m[0].length) + s.slice(m.index + m[0].length);
    return true;
  };

  let date: Date | undefined;
  let hour: number | undefined;
  let minute = 0;
  let part: 'morning' | 'afternoon' | 'evening' | 'night' | undefined;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const setDate = (y: number, m: number, d: number) => {
    const made = new Date(y, m, d);
    if (made.getMonth() !== m || made.getDate() !== d) return false;
    date = made;
    return true;
  };
  /** A date without a year is the next one to come. */
  const nextDate = (d: number, m: number, y?: string) => {
    if (d < 1 || d > 31 || m < 0 || m > 11) return false;
    if (y) return setDate(y.length === 2 ? 2000 + Number(y) : Number(y), m, d);
    const year = now.getFullYear();
    return setDate(new Date(year, m, d) < today ? year + 1 : year, m, d);
  };

  // Times first, so that «alle 20» is not taken for the 20th.
  const inHours = find(new RegExp(`\\b(?:tra|fra|in) (${NUM}) (or[ae]|minut[oi]|hours?|minutes?)\\b`), (m) => {
    const at = new Date(now.getTime() + count(m[1]!) * (/^(or|h)/.test(m[2]!) ? 3600000 : 60000));
    date = new Date(at.getFullYear(), at.getMonth(), at.getDate());
    hour = at.getHours();
    minute = at.getMinutes();
  });
  const time = (h: string, m?: string, half?: string) => {
    const [hh, mm] = [Number(h), half ? (/mezz|half|trenta/.test(half) ? 30 : 15) : Number(m ?? 0)];
    if (hh > 24 || mm > 59) return false;
    hour = hh % 24;
    minute = mm;
    return true;
  };
  const HALF = "( e mezz[ao]| e un quarto| e trenta)?";
  let meridiem: string | undefined;
  if (!inHours) {
    void (
      find(new RegExp(`\\b(?:dalle|from) (\\d{1,2})(?:[:.](\\d{2}))?(?: ?(am|pm))? (?:alle|to|until|-) \\d{1,2}(?:[:.]\\d{2})?(?: ?(?:am|pm))?\\b`), (m) => { meridiem = m[3]; return time(m[1]!, m[2]); }) ||
      find(/\b(?:alle|ore|verso le|per le|dalle|at|from|around|h)\.? ?(\d{1,2})[:.](\d{2})(?: ?(am|pm))?\b/, (m) => { meridiem = m[3]; return time(m[1]!, m[2]); }) ||
      find(new RegExp(`\\b(?:alle|ore|verso le|per le|dalle|at|from|around|h) ?(\\d{1,2})${HALF}(?: ?(am|pm))?\\b(?![/:.]\\d)`), (m) => { meridiem = m[3]; return time(m[1]!, undefined, m[2]); }) ||
      find(new RegExp(`\\ball' ?una${HALF}`), (m) => time('1', undefined, m[1])) ||
      find(/\b(\d{1,2})(?:[:.](\d{2}))? ?(am|pm)\b/, (m) => { meridiem = m[3]; return time(m[1]!, m[2]); }) ||
      find(/\b(\d{1,2}):(\d{2})\b/, (m) => time(m[1]!, m[2])) ||
      find(/\b(?:a )?mezzogiorno\b|\b(?:at )?noon\b/, () => time('12')) ||
      find(/\b(?:a )?mezzanotte\b|\b(?:at )?midnight\b/, () => { hour = 23; minute = 59; })
    );
  }

  void (
    find(/\bdopodomani\b|\bthe day after tomorrow\b/, () => { date = addDays(today, 2); }) ||
    find(/\bdomattina\b/, () => { date = addDays(today, 1); part = 'morning'; }) ||
    find(/\bdomani\b|\btomorrow\b/, () => { date = addDays(today, 1); }) ||
    find(/\bstasera\b|\bquesta sera\b|\bthis evening\b/, () => { date = today; part = 'evening'; }) ||
    find(/\bstanotte\b|\btonight\b/, (m) => { date = today; part = m[0] === 'tonight' ? 'evening' : 'night'; }) ||
    find(/\bstamattina\b|\bquesta mattina\b|\bthis morning\b/, () => { date = today; part = 'morning'; }) ||
    find(/\bquesto pomeriggio\b|\bthis afternoon\b/, () => { date = today; part = 'afternoon'; }) ||
    find(/\boggi\b|\btoday\b/, () => { date = today; }) ||
    find(new RegExp(`\\b(?:tra|fra|in) (${NUM}) (giorn[oi]|settiman[ae]|days?|weeks?)\\b`), (m) => { date = addDays(today, count(m[1]!) * (/^(s|w)/.test(m[2]!) ? 7 : 1)); }) ||
    find(new RegExp(`\\b(?:(?:${DAY_NAMES}) )?(?:il |on |the )?(\\d{1,2})(?:st|nd|rd|th)? (?:di |of )?(${MONTH_NAMES})\\b(?: (\\d{4}))?`), (m) => nextDate(Number(m[1]), MONTHS.findIndex((r) => r.test(m[2]!)), m[3])) ||
    find(new RegExp(`\\b(?:(?:${DAY_NAMES}),? )?(?:on )?(${MONTH_NAMES}) (\\d{1,2})(?:st|nd|rd|th)?\\b`), (m) => nextDate(Number(m[2]), MONTHS.findIndex((r) => r.test(m[1]!)))) ||
    find(new RegExp(`\\b(?:(?:${DAY_NAMES}) )?(?:il |on )?(\\d{1,2})[/-](\\d{1,2})(?:[/-](\\d{4}|\\d{2}))?\\b`), (m) => nextDate(Number(m[1]), Number(m[2]) - 1, m[3])) ||
    find(new RegExp(`\\b(?:(?:di|on|questo|questa|this) )?(?:(prossim[oa]|next) )?(${DAY_NAMES})(?: (prossim[oa]))?\\b(?: (?:il )?(\\d{1,2})\\b(?![:.]\\d))?`), (m) => {
      const want = DAYS.find(([r]) => r.test(m[2]!))![1];
      if (m[4]) {
        // «venerdì 25»: the number decides.
        for (let i = 0; i < 366; i++) {
          const d = addDays(today, i);
          if (d.getDay() === want && d.getDate() === Number(m[4])) { date = d; return true; }
        }
        return false;
      }
      const ahead = (want - today.getDay() + 7) % 7;
      // Said on a Friday, «venerdì» is next week's: today would be «oggi».
      date = addDays(today, ahead || 7);
      return true;
    }) ||
    find(/\b(?:il|on the) (\d{1,2})(?:st|nd|rd|th)?\b/, (m) => {
      const d = Number(m[1]);
      for (let i = 0; i < 3; i++) {
        const month = new Date(now.getFullYear(), now.getMonth() + i, 1);
        if (d >= today.getDate() || i > 0) if (setDate(month.getFullYear(), month.getMonth(), d)) return true;
      }
      return false;
    }) ||
    find(/\bcapodanno\b|\bnew year'?s eve\b/, () => { nextDate(31, 11); }) ||
    find(/\b(?:a |on )?natale\b|\bchristmas(?: day)?\b/, () => { nextDate(25, 11); })
  );
  if (!part) {
    find(/\b(?:di |nel |in the |alla )?(mattina|mattino|pomeriggio|sera|notte|morning|afternoon|evening)\b/, (m) => {
      part = /matt|morn/.test(m[1]!) ? 'morning' : /pom|after/.test(m[1]!) ? 'afternoon' : /notte/.test(m[1]!) ? 'night' : 'evening';
    });
  }

  const kind = kindOf(original);
  const saidTime = hour !== undefined;
  if (hour !== undefined) {
    if (meridiem === 'pm' && hour < 12) hour += 12;
    else if (meridiem === 'am' && hour === 12) hour = 0;
    else if (!meridiem && !inHours && hour > 0 && hour < 12) {
      // «Cena alle 8» is not at breakfast time.
      const evening = part === 'evening' || part === 'afternoon' || part === 'night' && hour > 6;
      const late = !part && ((['dinner', 'party', 'show', 'date', 'drinks'].includes(kind) && hour >= 5) || (kind !== 'health' && hour < 6) || (kind === 'lunch' && hour < 5));
      if (evening || late) hour += 12;
    }
  }
  const usual = part === 'morning' ? '09:00' : part === 'afternoon' ? '16:00' : part === 'evening' ? USUAL[kind] ?? '20:30' : part === 'night' ? '23:00' : USUAL[kind];
  const at = hour !== undefined ? clock(hour, minute) : usual;
  let day = date ?? today;
  // A time that has gone by today, with no day said, is tomorrow's.
  if (!date && at && at <= clock(now.getHours(), now.getMinutes())) day = addDays(today, 1);

  const kept = [...original].map((c, i) => (cut.some(([a, b]) => i >= a && i < b) ? '\u0000' : c)).join('');
  const title = kept
    .replace(/\u0000+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,;:.–-]+|[\s,;:–-]+$/g, '')
    .replace(/\s+(?:il|la|le|di|a|per|the|on|at|in)$/i, '')
    .trim();
  const name = title || original;
  return { title: name.charAt(0).toUpperCase() + name.slice(1), kind, day: dayKey(day), time: at, saidDay: !!date, saidTime };
}

export const startOf = (a: Pick<Appointment, 'day' | 'time'>): Date => {
  const d = fromDayKey(a.day);
  if (a.time) d.setHours(Number(a.time.slice(0, 2)), Number(a.time.slice(3, 5)));
  return d;
};

export const inOrder = (a: Appointment, b: Appointment) => a.day.localeCompare(b.day) || (a.time ?? '').localeCompare(b.time ?? '');

/** Two hours after it starts, an appointment is no longer what comes next. */
export const isOver = (a: Pick<Appointment, 'day' | 'time'>, now: Date): boolean =>
  a.time ? startOf(a).getTime() + 7200000 < now.getTime() : a.day < dayKey(now);

export const upcoming = (list: Appointment[], now: Date): Appointment[] => list.filter((a) => !isOver(a, now)).sort(inOrder);

/**
 * When to remind: with time left to get dressed. Two and a half hours before,
 * or the evening before for what starts in the morning.
 */
export function remindAt(a: Pick<Appointment, 'day' | 'time'>, now: Date): Date | null {
  const start = startOf(a);
  const eve = addDays(fromDayKey(a.day), -1);
  eve.setHours(20, 30);
  const first = !a.time || a.time < '12:00' ? eve : new Date(start.getTime() - 9000000);
  if (first > now) return first;
  if (!a.time) return null;
  // Added late: half an hour before is still better than nothing.
  const last = new Date(start.getTime() - 1800000);
  return last > now ? last : null;
}

/** How dressed up an appointment asks to be, 0 to 3. */
export const FORMAL: Record<Kind, number> = {
  sport: 0, shopping: 1, study: 1, family: 1, health: 1, beauty: 1, travel: 1, other: 1, lunch: 1, drinks: 2, show: 2, work: 2, dinner: 2, date: 3, party: 3, ceremony: 3,
};
