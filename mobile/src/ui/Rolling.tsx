import { useEffect } from 'react';
import { StyleSheet, Text, View, type TextStyle } from 'react-native';
import Animated, { FadeOut, LinearTransition, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { fade } from './motion';
import { spring, tight, W } from './theme';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
const ROLL = spring(0.75, 0.12);

/** A number whose digits roll into place one by one, like the ones on the iPhone's timers. */
export function Rolling({ text, size, color, weight = 'bold' }: { text: string; size: number; color: string; weight?: keyof typeof W }) {
  const letters = [...text];
  const style: TextStyle = { ...W[weight], fontSize: size, lineHeight: size * 1.18, height: size * 1.18, letterSpacing: tight(size), color, fontVariant: ['tabular-nums'] };
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={text} style={styles.row}>
      {letters.map((c, i) => {
        // Counted from the end, so that units stay units when a digit is added in front.
        const place = letters.length - i;
        return (
          <Animated.View key={place} layout={LinearTransition.duration(220)} entering={fade(220)} exiting={FadeOut.duration(120)}>
            {/\d/.test(c) ? <Digit value={Number(c)} style={style} wait={place * 45} height={size * 1.18} /> : <Text allowFontScaling={false} style={style}>{c}</Text>}
          </Animated.View>
        );
      })}
    </View>
  );
}

function Digit({ value, style, height, wait }: { value: number; style: TextStyle; height: number; wait: number }) {
  const at = useSharedValue(0);
  useEffect(() => {
    at.value = withDelay(wait, withSpring(value, ROLL));
  }, [value, wait, at]);
  const roll = useAnimatedStyle(() => ({ transform: [{ translateY: -at.value * height }] }));
  return (
    <View style={{ height, overflow: 'hidden' }}>
      <Animated.View style={roll}>
        {DIGITS.map((d) => <Text key={d} allowFontScaling={false} style={style}>{d}</Text>)}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row' } });
