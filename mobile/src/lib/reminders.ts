import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { remindAt, upcoming, type Appointment } from './agenda';
import { words } from './i18n';
import { useStore } from './store';

const CHANNEL = 'appointments';
/** iPhones keep sixty-four at most. */
const MOST = 40;

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/** Asks once, when the first appointment is written: that is when a reminder makes sense. */
export async function allowReminders(): Promise<boolean> {
  const { t } = words(useStore.getState().language);
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(CHANNEL, { name: t('appointments'), importance: Notifications.AndroidImportance.HIGH });
  const now = await Notifications.getPermissionsAsync();
  if (now.granted || !now.canAskAgain) return now.granted;
  return (await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } })).granted;
}

let turn = Promise.resolve();

/** Starts again from the list every time, so that nothing old can ring. */
export function planReminders(): Promise<void> {
  turn = turn.then(async () => {
    const { appointments, reminders, language, looks } = useStore.getState();
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!reminders || !(await Notifications.getPermissionsAsync()).granted) return;
    const { t, when } = words(language);
    const now = new Date();
    const next = upcoming(appointments, now)
      .flatMap((a: Appointment) => {
        const at = a.remind ? remindAt(a, now) : null;
        return at ? [{ a, at }] : [];
      })
      .sort((x, y) => x.at.getTime() - y.at.getTime())
      .slice(0, MOST);
    for (const { a, at } of next) {
      const look = looks.find((l) => l.id === a.lookId);
      await Notifications.scheduleNotificationAsync({
        identifier: a.id,
        content: { title: a.title, body: `${when(a, at)}. ${look ? t('remindLook', { name: look.name }) : t('remindChoose')}`, data: { appointment: a.id }, sound: true },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
      });
    }
  }).catch((error) => console.warn('Could not plan the reminders', error));
  return turn;
}

/** Calls back with the appointment whose reminder was tapped, also when that is what opened the app. */
export function onReminderTap(open: (appointment: string) => void): () => void {
  const read = (r: Notifications.NotificationResponse | null) => {
    const id = r?.notification.request.content.data?.appointment;
    if (typeof id !== 'string') return;
    Notifications.clearLastNotificationResponse();
    open(id);
  };
  read(Notifications.getLastNotificationResponse());
  const listener = Notifications.addNotificationResponseReceivedListener(read);
  return () => listener.remove();
}
