import { useMemo } from 'react';

import { SKY, type Ambient } from '@/lib/ambients';
import { backdrop, heaven, sunHeight, type Heaven } from '@/lib/heaven';
import type { Today } from '@/lib/sky';
import { useStore } from '@/lib/store';

/** The backdrop of the home: a colour somebody chose, or the sky of where they are, as it is at this moment. */
export function useHeaven(room: Ambient, today: Today | null): Heaven {
  const place = useStore((s) => s.place);
  const south = useStore((s) => s.south);
  const now = new Date();
  // Ten minutes are not enough for a sky to change colour.
  const moment = Math.floor(now.getTime() / 600000);
  return useMemo(() => {
    if (room.id !== SKY) return backdrop(room.bg, room.ink);
    const at = new Date(moment * 600000);
    // Without a place, the clock of the phone says roughly how far round the world it is.
    const january = -new Date(at.getFullYear(), 0, 1).getTimezoneOffset() / 4;
    return heaven(today?.sky ?? 'clear', sunHeight(at, place?.lat ?? (south ? -34 : 42), place?.lon ?? january));
  }, [room, today?.sky, place, south, moment]);
}
