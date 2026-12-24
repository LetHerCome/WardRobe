import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { interpolate, scrollTo, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { create } from 'zustand';

import { thrown } from './motion';
import { goBack } from './Screen';
import { Tap } from './Tap';
import { spring } from './theme';
import { useBack } from './useBack';

type Rect = { x: number; y: number; w: number; h: number; radius: number };

/** The tile a page is growing out of. While the page is open its tile is not there: it has become the page. */
const useSource = create<{ id: string | null }>(() => ({ id: null }));
let from: (Rect & { id: string }) | null = null;

const WEB = Platform.OS === 'web';
const OPEN = spring(0.52, 0.1);
const SHUT = spring(0.42, 0.06);

/** A tile that opens into a page. `id` has to be the only one on screen. */
export function ZoomTap({ id, radius, onPress, style, children, ...props }: {
  id: string; radius: number; onPress: () => void; style?: StyleProp<ViewStyle>; children: ReactNode; accessibilityLabel: string; testID?: string;
}) {
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const away = useSource((s) => s.id === id);
  const open = () => {
    if (!box.current) return onPress();
    box.current.measureInWindow((x, y, w, h) => {
      from = w ? { id, x, y, w, h, radius } : null;
      onPress();
    });
  };
  return (
    <Tap {...props} to={0.97} onPress={open}>
      <View ref={box} collapsable={false} style={[style, away && styles.away]}>{children}</View>
    </Tap>
  );
}

export type Zoom = ReturnType<typeof useZoom>;

/**
 * Opens a page out of the tile that was tapped, and closes it back in. Without a tile the page comes up from below.
 * `k` goes from 0, the tile, to 1, the whole page. `scale` is the width of the tile over the width of the page: what
 * is `n` points in the tile is `n / scale` in the page. `leave` goes back into the tile, then does what is asked.
 */
export function useZoom() {
  const { width, height } = useWindowDimensions();
  const still = useReducedMotion();
  const [tile] = useState(() => {
    const it = from;
    from = null;
    return it;
  });
  const k = useSharedValue(0);
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const grabX = useSharedValue(0);
  const grabY = useSharedValue(0);
  const list = useAnimatedRef<Animated.ScrollView>();
  const scrolled = useSharedValue(0);
  const start = useSharedValue(0);
  const leaving = useRef(false);

  useEffect(() => {
    if (tile) useSource.setState({ id: tile.id });
    k.value = still ? withTiming(1, { duration: 160 }) : withSpring(1, OPEN);
    return () => useSource.setState((s) => (s.id === tile?.id ? { id: null } : s));
  }, [tile, k, still]);

  const leave = useCallback((then: () => void = goBack) => {
    if (leaving.current) return;
    leaving.current = true;
    dx.value = withSpring(0, SHUT);
    dy.value = withSpring(0, SHUT);
    k.value = withSpring(0, { ...SHUT, overshootClamping: true }, () => scheduleOnRN(then));
  }, [k, dx, dy]);
  useBack(() => leave());

  // Pulling down moves the page only when there is nothing left to scroll back to.
  const { drag, both } = useMemo(() => {
    const native = Gesture.Native();
    const pull = Gesture.Pan()
      .activeOffsetY(WEB ? [-10, 10] : [-1000, 10])
      .failOffsetX([-24, 24])
      .simultaneousWithExternalGesture(native)
      .onStart((e) => {
        grabX.value = e.absoluteX;
        grabY.value = e.absoluteY;
        start.value = scrolled.value;
      })
      .onUpdate((e) => {
        // In a browser whatever can be dragged no longer scrolls by itself.
        if (WEB && (start.value > 0 || e.translationY < 0)) return scrollTo(list, 0, start.value - e.translationY, false);
        if (start.value > 1) return;
        dx.value = e.translationX;
        dy.value = Math.max(0, e.translationY);
      })
      .onEnd((e) => {
        if (WEB && (start.value > 0 || e.translationY < 0)) return scrollTo(list, 0, start.value - e.translationY - e.velocityY * 0.3, true);
        if (start.value > 1) return;
        if (e.translationY + thrown(e.velocityY) > 130) scheduleOnRN(leave);
        else {
          dx.value = withSpring(0, { ...OPEN, velocity: e.velocityX });
          dy.value = withSpring(0, { ...OPEN, velocity: e.velocityY });
        }
      });
    return { drag: pull, both: Gesture.Simultaneous(pull, native) };
  }, [dx, dy, grabX, grabY, start, scrolled, list, leave]);

  const page = useAnimatedStyle(() => {
    const pull = Math.min(1, dy.value / height);
    const small = 1 - pull * 0.42;
    // Held where the finger is, not by its corner.
    const x = dx.value + grabX.value * (1 - small);
    const y = dy.value * 0.86 + grabY.value * (1 - small);
    const held = interpolate(pull, [0, 0.05], [0, 38], 'clamp');
    if (!tile) return { borderRadius: Math.max(held, interpolate(k.value, [0, 0.9, 1], [38, 38, 0], 'clamp')), transform: [{ translateX: x }, { translateY: y + (1 - k.value) * height }, { scale: small }], height };
    const s = tile.w / width;
    return {
      height: interpolate(k.value, [0, 1], [tile.h / s, height]),
      borderRadius: Math.max(held, interpolate(k.value, [0, 0.85, 1], [tile.radius / s, 44, 0], 'clamp')),
      transform: [
        { translateX: interpolate(k.value, [0, 1], [tile.x, 0]) + x },
        { translateY: interpolate(k.value, [0, 1], [tile.y, 0]) + y },
        { scale: interpolate(k.value, [0, 1], [s, 1]) * small },
      ],
    };
  });
  const shade = useAnimatedStyle(() => ({ opacity: Math.min(1, k.value) * (1 - Math.min(1, dy.value / (height * 0.7))) }));

  return { k, scale: tile ? tile.w / width : null, leave, drag, both, list, scrolled, page, shade };
}

/** The page itself. Give it what `useZoom` returned. */
export function ZoomPage({ zoom, color, children }: { zoom: Zoom; color: string; children: ReactNode }) {
  return (
    <View style={styles.all}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.shade, zoom.shade]} />
      <Animated.View style={[styles.page, { backgroundColor: color }, zoom.page]}>{children}</Animated.View>
    </View>
  );
}

/** On phones the whole scrolling part can already be pulled: what is inside must not ask for the same gesture twice. */
const Pulled = createContext(false);

/** Whatever answers to being dragged down. */
export function Drag({ zoom, children }: { zoom: Zoom; children: ReactNode }) {
  return useContext(Pulled) ? children : <GestureDetector gesture={zoom.drag}>{children}</GestureDetector>;
}

/** The part of a page that scrolls. On phones all of it can be pulled down; in a browser, only what is inside `Drag`. */
export function ZoomScroll({ zoom, ...props }: { zoom: Zoom } & Omit<ScrollViewProps, 'onScroll' | 'ref'>) {
  const { scrolled, list } = zoom;
  const onScroll = useAnimatedScrollHandler((e) => {
    scrolled.value = e.contentOffset.y;
  });
  const scroll = <Animated.ScrollView {...props} ref={list} onScroll={onScroll} scrollEventThrottle={16} bounces={false} overScrollMode="never" />;
  return WEB ? scroll : <Pulled value><GestureDetector gesture={zoom.both}>{scroll}</GestureDetector></Pulled>;
}

const styles = StyleSheet.create({
  all: { flex: 1, overflow: 'hidden' },
  away: { opacity: 0 },
  shade: { backgroundColor: 'rgba(0,0,0,0.42)' },
  page: { width: '100%', overflow: 'hidden', borderCurve: 'continuous', transformOrigin: 'left top' },
});
