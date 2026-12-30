import { Fragment, useId, useLayoutEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { makeMutable, useAnimatedStyle } from 'react-native-reanimated';
import { create } from 'zustand';

import { C } from './theme';

const useLayers = create<{ layers: Record<string, ReactNode> }>(() => ({ layers: {} }));

/** 1 while a panel is open: the app behind it steps back and shows its corners. */
export const depth = makeMutable(0);

/**
 * Draws its children over the whole app, tab bar included, from wherever they are written. React Native's `Modal` does it
 * too, but on Android it is a window of its own, where nobody is told that the keyboard is covering half of it.
 */
export function Above({ children }: { children: ReactNode }) {
  const id = useId();
  useLayoutEffect(() => {
    useLayers.setState((s) => ({ layers: { ...s.layers, [id]: children } }));
  }, [id, children]);
  useLayoutEffect(
    () => () =>
      useLayers.setState((s) => {
        const { [id]: _gone, ...layers } = s.layers;
        return { layers };
      }),
    [id],
  );
  return null;
}

/** Wraps the app, once, and keeps screen readers off it while something is above. */
export function AboveHost({ children }: { children: ReactNode }) {
  const layers = Object.entries(useLayers((s) => s.layers));
  const back = useAnimatedStyle(() => ({ borderRadius: depth.value * 42, transform: [{ scale: 1 - depth.value * 0.065 }] }));
  return (
    <View style={styles.app}>
      <Animated.View style={[styles.app, styles.front, back]} importantForAccessibility={layers.length ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={layers.length > 0}>
        {children}
      </Animated.View>
      {layers.map(([id, layer]) => <Fragment key={id}>{layer}</Fragment>)}
    </View>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1, backgroundColor: '#000000' },
  front: { backgroundColor: C.paper, overflow: 'hidden', borderCurve: 'continuous' },
});
