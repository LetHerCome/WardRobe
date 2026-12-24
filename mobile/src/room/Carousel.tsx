import { memo, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation, Easing, interpolate, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue,
  withDelay, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { Garment } from '@/lib/types';
import { Worn } from '@/ui/Garment';
import { haptic } from '@/ui/haptics';
import { SPRING } from '@/ui/theme';

export type Rect = { x: number; y: number; w: number; h: number };

/** One pull of the shuffle. `order` makes the rows stop one after the other. */
export type Spin = { nonce: number; order: number };

type Props = {
  items: Garment[];
  value: string;
  /** Where each garment sits on the body: its centre and size, in stage pixels. */
  place: (g: Garment) => Rect;
  /** The touch area, in stage pixels. */
  area: { x: number; y: number; w: number; h: number };
  gap: number;
  /** The photo underneath already wears this garment, so the row shows only while it moves. */
  hidden: boolean;
  /** 1 while a finger is on any row. */
  held: SharedValue<number>;
  spin: Spin;
  accessibilityLabel: string;
  onChange: (id: string) => void;
  onTap: (id: string) => void;
  onHold: (id: string) => void;
};

const REACH = 3;
/** Longest trip along the row. With hundreds of clothes the rest is skipped, or the phone would draw them all. */
const LONGEST = 12;
const mod = (k: number, n: number) => ((k % n) + n) % n;

/** The cells on stage. Around `seam`, where the row stands before a trip, the clothes still follow the old `before` offset. */
type Strip = { from: number; to: number; offset: number; seam: number; before: number };
const itemAt = (k: number, s: Strip, n: number) => mod(k + (Math.abs(k - s.seam) <= 1 ? s.before : s.offset), n);

/**
 * An endless row of garments. Positions are whole numbers that keep growing in both directions,
 * and garment `k` is `items[(k + offset) mod n]`: nothing jumps when the row wraps around.
 */
export const Carousel = memo(function Carousel({ items, value, place, area, gap, hidden, held, spin, accessibilityLabel, onChange, onTap, onHold }: Props) {
  const n = items.length;
  const indexOf = Math.max(0, items.findIndex((g) => g.id === value));
  const [strip, setStrip] = useState<Strip>({ from: indexOf - REACH, to: indexOf + REACH, offset: 0, seam: indexOf, before: 0 });
  const count = useRef(n);
  const reduced = useReducedMotion();
  const pos = useSharedValue(indexOf);
  const start = useSharedValue(0);
  const began = useSharedValue(0);
  const sway = useSharedValue(0);
  const pop = useSharedValue(1);
  const drop = useSharedValue(1);
  /** How much the neighbours show: only while the row is moving, or they would clutter the figure. */
  const peek = useSharedValue(0);
  const shown = useSharedValue(hidden ? 0 : 1);
  /** Where the row is, or is heading. */
  const target = useRef(indexOf);
  const lastSpin = useRef(0);
  const single = n < 2;

  useEffect(() => {
    shown.value = withTiming(hidden ? 0 : 1, { duration: hidden ? 420 : 120 });
  }, [hidden, shown]);

  const land = (order: number) => {
    haptic.thud();
    peek.value = withTiming(0, { duration: 220 });
    pop.value = withSequence(withTiming(1.03, { duration: 70 }), withSpring(1, SPRING.bouncy));
    sway.value = withSequence(withTiming(order % 2 ? 2 : -2, { duration: 70 }), withSpring(0, SPRING.sway));
    around(target.current);
  };
  /** Once the row is still, every cell follows the same offset again. */
  const around = (k: number) =>
    setStrip((s) => {
      const offset = Math.abs(k - s.seam) <= 1 ? s.before : s.offset;
      return { from: k - REACH, to: k + REACH, offset, seam: k, before: offset };
    });

  // Follow changes that did not come from a finger on this row: a shuffle, or a saved look.
  useEffect(() => {
    const spun = spin.nonce !== lastSpin.current;
    lastSpin.current = spin.nonce;
    const current = target.current;
    const { offset } = strip;
    if (count.current !== n) {
      // Clothes came or went: the one on stage stays where it is.
      count.current = n;
      return setStrip({ from: current - REACH, to: current + REACH, offset: indexOf - current, seam: current, before: indexOf - current });
    }
    if (spun && !single && !reduced) {
      const shortest = 7 + spin.order * 2;
      const natural = shortest + mod(indexOf - offset - current - shortest, n);
      const next = current + Math.min(natural, LONGEST + spin.order);
      target.current = next;
      setStrip({ from: current - 2, to: next + 2, offset: indexOf - next, seam: current, before: offset });
      const duration = 620 + spin.order * 260;
      sway.value = withTiming(-4, { duration: 160 });
      peek.value = withTiming(0.55, { duration: 160 });
      pos.value = withDelay(40, withTiming(next, { duration, easing: Easing.bezier(0.16, 0.7, 0.24, 1) }, (finished) => finished && scheduleOnRN(land, spin.order)));
      return;
    }
    if (mod(current + offset, n) === indexOf) return;
    // The short way round.
    const ahead = mod(indexOf - offset - current, n);
    const way = ahead <= n / 2 ? ahead : ahead - n;
    const next = current + Math.max(-LONGEST, Math.min(LONGEST, way));
    target.current = next;
    setStrip({ from: Math.min(current, next) - 2, to: Math.max(current, next) + REACH, offset: indexOf - next, seam: current, before: offset });
    pos.value = withSpring(next, SPRING.settle);
    // Only a new spin, a new garment or a new closet moves the row; `strip` is where it already is.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spin.nonce, indexOf, n]);

  // Every garment comes down on its hanger when its row appears.
  useEffect(() => {
    drop.value = withSpring(0, SPRING.bouncy);
  }, [drop]);

  const settle = (k: number) => {
    target.current = k;
    const g = items[itemAt(k, strip, n)];
    around(k);
    if (g && g.id !== value) onChange(g.id);
  };

  useAnimatedReaction(
    () => Math.round(pos.value),
    (now, before) => {
      if (before !== null && now !== before) scheduleOnRN(haptic.tick);
    },
  );

  const pan = Gesture.Pan()
    .activeOffsetX([-8, 8])
    .failOffsetY([-18, 18])
    .onStart(() => {
      cancelAnimation(pos);
      start.value = pos.value;
      began.value = Date.now();
      shown.value = withTiming(1, { duration: 90 });
      peek.value = withTiming(0.72, { duration: 140 });
      held.value = withTiming(1, { duration: 140 });
    })
    .onUpdate((e) => {
      pos.value = start.value - e.translationX / (single ? gap * 5 : gap);
      sway.value = Math.max(-5, Math.min(5, -e.velocityX / 300));
    })
    .onEnd((e) => {
      const from = Math.round(start.value);
      const throwTo = Math.round(pos.value - (e.velocityX * 0.12) / gap);
      // A quick flick always turns the page, however short. Slow phones may not measure its speed, only how long it took.
      const quick = e.velocityX * e.translationX > 0 ? Math.abs(e.velocityX) > 240 : e.velocityX === 0 && Date.now() - began.value < 420;
      const flick = quick && Math.abs(e.translationX) > 16 ? -Math.sign(e.translationX) : 0;
      const aim = throwTo === from ? from + flick : throwTo;
      const k = single ? from : Math.max(from - 3, Math.min(from + 3, aim));
      pos.value = withSpring(k, { ...SPRING.settle, velocity: -e.velocityX / gap });
      sway.value = withSpring(0, SPRING.sway);
      peek.value = withDelay(120, withTiming(0, { duration: 260 }));
      held.value = withTiming(0, { duration: 260 });
      if (hidden && k === from) shown.value = withDelay(200, withTiming(0, { duration: 260 }));
      scheduleOnRN(settle, k);
    });
  const tap = Gesture.Tap().onEnd(() => {
    pop.value = withSequence(withTiming(0.95, { duration: 60 }), withSpring(1, SPRING.bouncy));
    scheduleOnRN(onTap, value);
  });
  const hold = Gesture.LongPress().minDuration(380).onStart(() => {
    scheduleOnRN(onHold, value);
  });

  const cells: number[] = [];
  if (single) cells.push(target.current);
  else for (let k = strip.from; k <= strip.to; k++) cells.push(k);

  const step = (by: number) => {
    const k = target.current + by;
    pos.value = withSpring(k, SPRING.settle);
    settle(k);
  };

  return (
    <GestureDetector gesture={Gesture.Race(pan, Gesture.Exclusive(hold, tap))}>
      <View
        testID={`row-${items[0]?.category}`}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={accessibilityLabel}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, { name: 'activate' }]}
        onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'activate' ? onTap(value) : step(e.nativeEvent.actionName === 'increment' ? 1 : -1))}
        style={[styles.area, { left: area.x, top: area.y, width: area.w, height: area.h }]}>
        {cells.map((k) => (
          <Cell key={k} k={k} garment={items[itemAt(k, strip, n)]!} place={place} left={area.x} top={area.y} gap={gap} peek={peek} shown={shown} pos={pos} sway={sway} pop={pop} drop={drop} />
        ))}
      </View>
    </GestureDetector>
  );
});

type CellProps = {
  k: number; garment: Garment; place: (g: Garment) => Rect; left: number; top: number; gap: number; peek: SharedValue<number>; shown: SharedValue<number>;
  pos: SharedValue<number>; sway: SharedValue<number>; pop: SharedValue<number>; drop: SharedValue<number>;
};

const Cell = memo(function Cell({ k, garment, place, left, top, gap, peek, shown, pos, sway, pop, drop }: CellProps) {
  const { x, y, w, h } = place(garment);
  const style = useAnimatedStyle(() => {
    const d = k - pos.value;
    const far = Math.abs(d);
    const near = 1 - Math.min(1, far);
    return {
      opacity: interpolate(far, [0, 0.9, 1.5, 2], [1, peek.value, peek.value * 0.6, 0], 'clamp') * shown.value * (1 - Math.max(0, drop.value)),
      zIndex: far < 0.5 ? 1 : 0,
      transform: [
        { translateX: x - left + d * gap - w / 2 },
        { translateY: y - top - h / 2 - drop.value * 24 },
        { scale: (0.8 + near * 0.2) * (1 + (pop.value - 1) * near) },
        { rotate: `${sway.value + interpolate(d, [-1, 0, 1], [-3, 0, 3], 'clamp')}deg` },
      ],
    };
  });

  return (
    <Animated.View pointerEvents="none" style={[styles.cell, { width: w, height: h }, style]}>
      <Worn image={garment.image} height={h} />
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  area: { position: 'absolute' },
  cell: { position: 'absolute', left: 0, top: 0, transformOrigin: 'top' },
});
