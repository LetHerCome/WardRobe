import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeOut, LinearTransition } from 'react-native-reanimated';

import { rise } from './motion';
import { spring } from './theme';

const GAP = 12;
const EDGE = 16;
const move = spring(0.5, 0.12);
const MOVE = LinearTransition.springify().mass(move.mass).stiffness(move.stiffness).damping(move.damping);

/** Tiles that make room for each other: when some leave or arrive, the others slide to their new place. */
export function Grid<T extends { id: string }>({ items, tile, row = GAP }: { items: T[]; tile: (item: T, size: number, index: number) => ReactNode; row?: number }) {
  const { width } = useWindowDimensions();
  const columns = Math.max(2, Math.floor(width / 210));
  const size = (width - EDGE * 2 - (columns - 1) * GAP) / columns;
  // What is on screen first, the rest while nobody is looking.
  const [ready, setReady] = useState(12);
  useEffect(() => {
    if (ready >= items.length) return;
    const timer = setTimeout(() => setReady(ready + 12), 90);
    return () => clearTimeout(timer);
  }, [ready, items.length]);
  return (
    <View style={[styles.grid, { rowGap: row }]}>
      {items.slice(0, ready).map((item, i) => (
        <Animated.View key={item.id} layout={MOVE} entering={i < 12 ? rise(Math.min(i, 7), 30) : undefined} exiting={FadeOut.duration(140)} style={{ width: size }}>
          {tile(item, size, i)}
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, marginHorizontal: EDGE - 20 } });
