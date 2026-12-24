import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';

import { DEMO } from '@/lib/premium';
import { useStore } from '@/lib/store';

/** `wardrobe://samples` fills a trial copy with drawn clothes, for the robots that walk through it. Store copies ignore it. */
export default function Samples() {
  const [done, setDone] = useState(!DEMO);
  useEffect(() => {
    if (!DEMO) return;
    const s = useStore.getState();
    s.addSamples();
    s.set({ welcomed: true, style: s.style ?? 'woman' });
    setDone(true);
  }, []);
  return done ? <Redirect href="/" /> : null;
}
