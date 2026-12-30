import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { create } from 'zustand';

import { FRAME_RATIO } from '@/lib/layout';
import { useStore } from '@/lib/store';
import type { Outfit } from '@/lib/types';

import { OutfitView } from './Garment';
import { hopTab, looksTab } from './TabBar';

type Flight = { id: number; outfit: Outfit; x: number; y: number; width: number };
const useFlight = create<{ flight: Flight | null }>(() => ({ flight: null }));
let count = 0;

/** Sends a copy of what is being worn into the tab of the looks. `x` and `y` are its middle. */
export const flyToLooks = (flight: Omit<Flight, 'id'>) => useFlight.setState({ flight: { ...flight, id: ++count } });

const land = () => {
  useFlight.setState({ flight: null });
  hopTab('looks');
};

export function FlyHost() {
  const flight = useFlight((s) => s.flight);
  return flight && <Flying key={flight.id} {...flight} />;
}

function Flying({ outfit, x, y, width }: Flight) {
  const { width: w, height: h } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const garments = useStore((s) => s.garments);
  const to = looksTab(w, h, bottom);
  const k = useSharedValue(0);
  useEffect(() => {
    k.value = withTiming(1, { duration: 620, easing: Easing.bezier(0.5, 0, 0.3, 1) }, () => scheduleOnRN(land));
  }, [k]);
  const tall = width * FRAME_RATIO;
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(k.value, [0, 0.8, 1], [0.96, 0.9, 0]),
    transform: [
      // Up a little before going down: a throw, not a fall.
      { translateX: x - width / 2 + (to.x - x) * k.value },
      { translateY: y - tall / 2 + (to.y - y) * k.value * k.value - Math.sin(Math.PI * Math.min(1, k.value * 1.4)) * 34 },
      { scale: interpolate(k.value, [0, 0.25, 1], [1, 0.82, 0.05]) },
    ],
  }));
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[styles.free, { width, height: tall }, style]}>
        <OutfitView outfit={outfit} wardrobe={garments} width={width} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({ free: { position: 'absolute', left: 0, top: 0 } });
