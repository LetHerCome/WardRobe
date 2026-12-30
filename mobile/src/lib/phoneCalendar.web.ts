import type { Appointment } from './agenda';

/** Browsers have no calendar to read. */
export const hasPhoneCalendar = false;
export const connectCalendar = async () => false;
export const readPhoneCalendar = async (_from: Date, _to: Date): Promise<Appointment[]> => [];
export const copyToPhone = async (a: Appointment): Promise<string | undefined> => a.calendarId;
export const removeFromPhone = async (_id: string): Promise<void> => undefined;
