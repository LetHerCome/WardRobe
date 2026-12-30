import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from './haptics';
import { Icon, type IconName } from './Icon';
import { C, round, SPRING } from './theme';
import { Txt } from './Txt';

type Option<T> = { value: T; label: string; icon?: IconName; testID?: string };

/** Two or three choices of which one is always on. It can be tapped, or slid with a finger. */
export function Segmented<T extends string | number>({ options, value, onChange, label }: { options: readonly Option<T>[]; value: T; onChange: (value: T) => void; label?: string }) {
  const [width, setWidth] = useState(0);
  const n = options.length;
  const cell = (width - 4) / n;
  const at = Math.max(0, options.findIndex((o) => o.value === value));
  const held = useSharedValue(0);
  const x = useDerivedValue(() => withSpring(at * cell, SPRING.snappy), [at, cell]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { scale: 1 - held.value * 0.04 }] }));
  const pick = (i: number) => {
    const next = options[Math.max(0, Math.min(n - 1, i))]!;
    if (next.value === value) return;
    haptic.tick();
    onChange(next.value);
  };
  // Browsers also count a slide as a press on the choice it started from.
  const slid = useRef(0);
  const pass = (i: number) => {
    slid.current = Date.now();
    pick(i);
  };
  const slide = Gesture.Pan()
    .activeOffsetX([-6, 6])
    .onStart(() => {
      held.value = withSpring(1, SPRING.touch);
    })
    .onUpdate((e) => {
      scheduleOnRN(pass, Math.floor((e.x - 2) / cell));
    })
    .onFinalize(() => {
      held.value = withSpring(0, SPRING.bouncy);
    });
  return (
    <GestureDetector gesture={slide}>
      <View accessibilityRole="tablist" accessibilityLabel={label} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={styles.track}>
        {width > 0 && <Animated.View pointerEvents="none" style={[styles.thumb, { width: cell }, thumb]} />}
        {options.map((o, i) => (
          <Pressable key={o.value} testID={o.testID} accessibilityRole="tab" accessibilityLabel={o.label} accessibilityState={{ selected: i === at }} onPress={() => Date.now() - slid.current > 250 && pick(i)} style={styles.option}>
            {o.icon && <Icon name={o.icon} size={17} color={C.ink} weight={1.9} />}
            <Txt kind="label" numberOfLines={1} style={[styles.word, i !== at && styles.off]}>{o.label}</Txt>
          </Pressable>
        ))}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  track: { height: 40, ...round(20), backgroundColor: 'rgba(118,118,128,0.14)', padding: 2, flexDirection: 'row' },
  thumb: { position: 'absolute', left: 2, top: 2, bottom: 2, ...round(18), backgroundColor: '#FFFFFF', boxShadow: '0 3px 8px rgba(17,17,20,0.12), 0 1px 1px rgba(17,17,20,0.05)' },
  option: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  word: { fontSize: 14, lineHeight: 18 },
  off: { opacity: 0.72 },
});
