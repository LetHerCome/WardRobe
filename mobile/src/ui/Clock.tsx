import { StatusBar } from 'expo-status-bar';
import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';

type Ink = 'light' | 'dark';
type Entry = { ink: Ink };

const entries: Entry[] = [];
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());
const listen = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const latest = (): Ink => entries.at(-1)?.ink ?? 'dark';

/**
 * The colour of the clock and the battery above a page. The one mounted last decides.
 *
 * On iPhone the pages of a native stack answer for the status bar themselves, and never ask what
 * `StatusBar` says: the stack has to pass `useClock()` on to them.
 */
export function Clock({ ink }: { ink: Ink }) {
  const entry = useRef<Entry>({ ink });
  useLayoutEffect(() => {
    const mine = entry.current;
    entries.push(mine);
    tell();
    return () => {
      entries.splice(entries.indexOf(mine), 1);
      tell();
    };
  }, []);
  useLayoutEffect(() => {
    if (entry.current.ink === ink) return;
    entry.current.ink = ink;
    tell();
  }, [ink]);
  return <StatusBar style={ink} />;
}

export const useClock = () => useSyncExternalStore(listen, latest, latest);
