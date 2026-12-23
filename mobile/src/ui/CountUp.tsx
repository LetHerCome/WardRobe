import { useEffect, useState } from 'react';
import type { TextProps } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { Txt, type TxtKind } from './Txt';

/** A number that runs up to its value. */
export function CountUp({ value, format, ...props }: { value: number; format: (n: number) => string; kind?: TxtKind; color?: string } & TextProps) {
  const still = useReducedMotion();
  const [shown, setShown] = useState(still ? value : 0);
  useEffect(() => {
    if (still) return setShown(value);
    const start = Date.now();
    let id = requestAnimationFrame(function step() {
      const k = Math.min(1, (Date.now() - start) / 900);
      setShown(Math.round(value * (1 - (1 - k) ** 4)));
      if (k < 1) id = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(id);
  }, [value, still]);
  return <Txt accessibilityLabel={format(value)} {...props}>{format(shown)}</Txt>;
}
