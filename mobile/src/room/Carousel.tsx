import { memo, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation, Easing, interpolate, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue,
  withDelay, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { contain } from '@/lib/layout';
import type { Garment } from '@/lib/types';
import { GarmentImage } from '@/ui/Garment';
import { haptic } from '@/ui/haptics';
import { SPRING } from '@/ui/theme';

export type Rect = { x: number; y: number; w: number; h: number; rot: number };

/** One pull of the shuffle. `order` makes the rows stop one after the other. */
export type Spin = { nonce: number; order: number };

type Props = {
  items: Garment[];
  value: string;
  /** Where the garment hangs, in stage pixels. */
  box: Rect;
  /** The touch area, in stage pixels. */
  area: { x: number; y: number; w: number; h: number };
  gap: number;
  /** How visible the neighbours are, 0 to 1. */
  peek: number;
  spin: Spin;
  accessibilityLabel: string;
  onChange: (id: string) => void;
  onTap: (id: string) => void;
  onHold: (id: string) => void;
};

const REACH = 5;
const mod = (k: number, n: number) => ((k % n) + n) % n;

/**
 * An endless row of garments. Positions are whole numbers that keep growing in both directions,
 * and garment `k` is `items[k mod n]`: nothing jumps when the row wraps around.
 */
export const Carousel = memo(function Carousel({ items, value, box, area, gap, peek, spin, accessibilityLabel, onChange, onTap, onHold }: Props) {
  const n = items.length;
  const indexOf = Math.max(0, items.findIndex((g) => g.id === value));
  const [range, setRange] = useState({ from: indexOf - REACH, to: indexOf + REACH });
  const reduced = useReducedMotion();
  const pos = useSharedValue(indexOf);
  const start = useSharedValue(0);
  const sway = useSharedValue(0);
  const pop = useSharedValue(1);
  const drop = useSharedValue(1);
  /** Where the row is, or is heading. */
  const target = useRef(indexOf);
  const lastSpin = useRef(0);
  const single = n < 2;

  const land = (order: number) => {
    haptic.thud();
    pop.value = withSequence(withTiming(1.07, { duration: 70 }), withSpring(1, SPRING.bouncy));
    sway.value = withSequence(withTiming(order % 2 ? 5 : -5, { duration: 70 }), withSpring(0, SPRING.sway));
    setRange({ from: target.current - REACH, to: target.current + REACH });
  };

  // Follow changes that did not come from a finger on this row: a shuffle, or a saved look.
  useEffect(() => {
    const spun = spin.nonce !== lastSpin.current;
    lastSpin.current = spin.nonce;
    const current = target.current;
    if (spun && !single && !reduced) {
      let next = current + 7 + spin.order * 3;
      while (mod(next, n) !== indexOf) next++;
      target.current = next;
      setRange({ from: current - 2, to: next + 2 });
      const duration = 620 + spin.order * 260;
      sway.value = withTiming(-9, { duration: 160 });
      pos.value = withDelay(40, withTiming(next, { duration, easing: Easing.bezier(0.16, 0.7, 0.24, 1) }, (finished) => finished && scheduleOnRN(land, spin.order)));
      return;
    }
    if (mod(current, n) === indexOf) return;
    // The short way round.
    const ahead = mod(indexOf - current, n);
    const next = current + (ahead <= n / 2 ? ahead : ahead - n);
    target.current = next;
    setRange({ from: Math.min(current, next) - REACH, to: Math.max(current, next) + REACH });
    pos.value = withSpring(next, SPRING.settle);
    // `land` only touches refs and shared values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spin.nonce, indexOf, n]);

  // Every garment comes down on its hanger when its row appears.
  useEffect(() => {
    drop.value = withSpring(0, SPRING.bouncy);
  }, [drop]);

  const settle = (k: number) => {
    target.current = k;
    setRange({ from: k - REACH, to: k + REACH });
    const g = items[mod(k, n)];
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
    })
    .onUpdate((e) => {
      pos.value = start.value - e.translationX / (single ? gap * 5 : gap);
      sway.value = Math.max(-13, Math.min(13, -e.velocityX / 110));
    })
    .onEnd((e) => {
      const from = Math.round(start.value);
      const aim = Math.round(pos.value - (e.velocityX * 0.1) / gap);
      const k = single ? from : Math.max(from - 3, Math.min(from + 3, aim));
      pos.value = withSpring(k, { ...SPRING.settle, velocity: -e.velocityX / gap });
      sway.value = withSpring(0, SPRING.sway);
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
  else for (let k = range.from; k <= range.to; k++) cells.push(k);

  const step = (by: number) => {
    const k = target.current + by;
    target.current = k;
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
          <Cell key={k} k={k} garment={items[mod(k, n)]!} box={box} originX={box.x - area.x} originY={box.y - area.y} gap={gap} peek={peek} pos={pos} sway={sway} pop={pop} drop={drop} />
        ))}
      </View>
    </GestureDetector>
  );
});

type CellProps = {
  k: number; garment: Garment; box: Rect; originX: number; originY: number; gap: number; peek: number;
  pos: SharedValue<number>; sway: SharedValue<number>; pop: SharedValue<number>; drop: SharedValue<number>;
};

const Cell = memo(function Cell({ k, garment, box, originX, originY, gap, peek, pos, sway, pop, drop }: CellProps) {
  const size = contain(garment.ratio, box);
  const [w, h] = [size.w, size.h];
  // When a jacket joins, the rest makes room for it instead of jumping aside.
  const x = useDerivedValue(() => withSpring(originX, SPRING.settle), [originX]);
  const y = useDerivedValue(() => withSpring(originY, SPRING.settle), [originY]);
  const turn = useDerivedValue(() => withSpring(box.rot, SPRING.settle), [box.rot]);

  const place = useAnimatedStyle(() => {
    const d = k - pos.value;
    const far = Math.abs(d);
    const near = 1 - Math.min(1, far);
    return {
      opacity: interpolate(far, [0, 1, 1.7, 2.2], [1, peek, peek * 0.8, 0], 'clamp') * (1 - Math.max(0, drop.value)),
      zIndex: far < 0.5 ? 1 : 0,
      transform: [
        { translateX: x.value + d * gap - w / 2 },
        { translateY: y.value - h / 2 - drop.value * 46 },
        { scale: (0.76 + near * 0.24) * (1 + (pop.value - 1) * near) },
      ],
    };
  });
  const swing = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value + sway.value}deg` }] }));

  return (
    <Animated.View pointerEvents="none" style={[styles.cell, { width: w, height: h }, place]}>
      <Animated.View style={[styles.hang, swing]}>
        <GarmentImage image={garment.image} style={styles.fill} />
      </Animated.View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  area: { position: 'absolute' },
  cell: { position: 'absolute', left: 0, top: 0 },
  hang: { flex: 1, transformOrigin: 'top' },
  fill: { flex: 1 },
});
