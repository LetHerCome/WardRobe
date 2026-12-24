import * as Calendar from 'expo-calendar';
import { Platform } from 'react-native';

import { kindOf, startOf, type Appointment } from './agenda';
import { addDays, dayKey, fromDayKey } from './days';

export const hasPhoneCalendar = true;

export const connectCalendar = async (): Promise<boolean> => (await Calendar.requestCalendarPermissions()).granted;
const allowed = async () => (await Calendar.getCalendarPermissions()).granted;

const pad = (n: number) => String(n).padStart(2, '0');

/** What the phone's calendar holds in these days. Only read, never kept. */
export async function readPhoneCalendar(from: Date, to: Date): Promise<Appointment[]> {
  if (!(await allowed())) return [];
  const calendars = (await Calendar.getCalendars(Calendar.EntityTypes.EVENT)).filter((c) => c.isVisible !== false);
  if (!calendars.length) return [];
  const events = await Calendar.listEvents(calendars, from, to);
  return events.map((e): Appointment => {
    const start = new Date(e.startDate);
    // All-day events are stored in universal time on Android: read the day from there.
    const day = e.allDay && Platform.OS === 'android' ? start.toISOString().slice(0, 10) : dayKey(start);
    return {
      id: `phone-${e.id}-${day}`, title: e.title || '…', kind: kindOf(e.title ?? ''), day, remind: false, fromPhone: true, calendarId: e.id,
      ...(e.allDay ? {} : { time: `${pad(start.getHours())}:${pad(start.getMinutes())}` }),
    };
  });
}

async function home() {
  if (Platform.OS === 'ios') return Calendar.getDefaultCalendarSync();
  const mine = (await Calendar.getCalendars()).filter((c) => c.allowsModifications && c.isVisible !== false);
  return mine.find((c) => c.isPrimary) ?? mine[0];
}

const details = (a: Appointment) => {
  const startDate = startOf(a);
  return a.time
    ? { title: a.title, startDate, endDate: new Date(startDate.getTime() + 7200000), allDay: false }
    : { title: a.title, startDate, endDate: addDays(fromDayKey(a.day), 1), allDay: true };
};

/** Writes an appointment in the phone's calendar, or updates its copy. Returns the copy's id. */
export async function copyToPhone(a: Appointment): Promise<string | undefined> {
  try {
    if (!(await allowed())) return a.calendarId;
    if (a.calendarId) {
      await (await Calendar.ExpoCalendarEvent.get(a.calendarId)).update(details(a));
      return a.calendarId;
    }
    return (await (await home())?.createEvent(details(a)))?.id;
  } catch (error) {
    console.warn('Could not write in the calendar', error);
    return a.calendarId;
  }
}

export async function removeFromPhone(id: string): Promise<void> {
  try {
    if (await allowed()) await (await Calendar.ExpoCalendarEvent.get(id)).delete();
  } catch (error) {
    console.warn('Could not remove from the calendar', error);
  }
}
