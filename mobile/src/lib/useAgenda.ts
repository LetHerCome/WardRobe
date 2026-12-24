import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, Linking } from 'react-native';

import { inOrder, type Appointment } from './agenda';
import { addDays, dayKey } from './days';
import { connectCalendar, copyToPhone, readPhoneCalendar, removeFromPhone } from './phoneCalendar';
import { planReminders } from './reminders';
import { useStore } from './store';
import { toast } from '@/ui/Toast';

/** How far ahead the phone's calendar is read. */
const AHEAD = 60;

/** Appointments written here together with those in the phone's calendar, without the copies of our own. */
export function useAgenda(): { list: Appointment[]; reload: () => void } {
  const mine = useStore((s) => s.appointments);
  const connected = useStore((s) => s.phoneCalendar);
  const [theirs, setTheirs] = useState<Appointment[]>([]);

  const reload = useCallback(() => {
    if (!connected) return setTheirs([]);
    const today = new Date();
    const from = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    readPhoneCalendar(from, addDays(from, AHEAD)).then(setTheirs, (error) => console.warn('Could not read the calendar', error));
  }, [connected]);

  useEffect(() => {
    reload();
    // Something may have changed in the calendar while the app was away.
    const listener = AppState.addEventListener('change', (state) => state === 'active' && reload());
    return () => listener.remove();
  }, [reload]);

  const list = useMemo(() => {
    const copies = new Set(mine.flatMap((a) => (a.calendarId ? [a.calendarId] : [])));
    return [...mine, ...theirs.filter((a) => !copies.has(a.calendarId!))].sort(inOrder);
  }, [mine, theirs]);
  return { list, reload };
}

export async function saveAppointment(a: Appointment): Promise<void> {
  const s = useStore.getState();
  s.putAppointment(a);
  // The look goes on the day too, so it shows in the week.
  if (a.lookId && a.day >= dayKey(new Date())) s.planLook(a.day, a.lookId);
  void planReminders();
  if (!s.phoneCalendar) return;
  const calendarId = await copyToPhone(a);
  const now = useStore.getState().appointments.find((x) => x.id === a.id);
  if (calendarId && now && now.calendarId !== calendarId) useStore.getState().putAppointment({ ...now, calendarId });
}

export function dropAppointment(a: Appointment): void {
  useStore.getState().removeAppointment(a.id);
  void planReminders();
  if (a.calendarId) void removeFromPhone(a.calendarId);
}

/** The phone asks before letting anyone read its calendar, and a no can only be changed in its settings. */
export async function showPhoneCalendar(on: boolean, denied: string, settings: string): Promise<void> {
  if (on && !(await connectCalendar())) return toast(denied, { label: settings, onPress: () => void Linking.openSettings() });
  useStore.getState().set({ phoneCalendar: on });
}
