/** Reminders ring on phones only. */
export const allowReminders = async () => false;
export const planReminders = async (): Promise<void> => undefined;
export const onReminderTap = (_open: (appointment: string) => void) => () => undefined;
