import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { addDays, dayKey } from './days';

/** Today's day, also for an app that was left open since yesterday. */
export function useToday(): string {
  const [today, setToday] = useState(() => dayKey(new Date()));
  useEffect(() => {
    const check = () => setToday(dayKey(new Date()));
    const listener = AppState.addEventListener('change', check);
    const midnight = setTimeout(check, addDays(new Date(), 1).getTime() - Date.now() + 1000);
    return () => {
      listener.remove();
      clearTimeout(midnight);
    };
  }, [today]);
  return today;
}
