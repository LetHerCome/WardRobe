import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useDerivedValue, withSpring } from 'react-native-reanimated';

import { haptic } from './haptics';
import { C, SPRING } from './theme';

/** The iOS switch: the real one on iPhone, the same thing drawn by hand elsewhere. The knob stretches while it is held. */
export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const [held, setHeld] = useState(false);
  const k = useDerivedValue(() => withSpring(value ? 1 : 0, SPRING.snappy), [value]);
  const press = useDerivedValue(() => withSpring(held ? 1 : 0, SPRING.touch), [held]);
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(k.value, [0, 1], ['#DCDCE2', C.on]) }));
  const knob = useAnimatedStyle(() => {
    const width = 27 + press.value * 6;
    return { width, transform: [{ translateX: k.value * (47 - width) }] };
  });
  if (Platform.OS === 'ios') return <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: C.on }} />;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      hitSlop={10}
      onPressIn={() => setHeld(true)}
      onPressOut={() => setHeld(false)}
      onPress={() => {
        haptic.tap();
        onChange(!value);
      }}>
      <Animated.View style={[styles.track, track]}>
        <Animated.View style={[styles.knob, knob]} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { width: 51, height: 31, borderRadius: 16, padding: 2 },
  knob: { height: 27, borderRadius: 14, backgroundColor: '#FFFFFF', boxShadow: '0 3px 8px rgba(0,0,0,0.15), 0 1px 1px rgba(0,0,0,0.1)' },
});
