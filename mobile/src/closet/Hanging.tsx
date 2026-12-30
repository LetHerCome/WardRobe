import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { contain } from '@/lib/layout';
import { GarmentImage } from '@/ui/Garment';
import { SPRING } from '@/ui/theme';

/** A garment on an invisible hanger: it drops in, and swings when pushed. `there` is for one that was already hanging: it only stirs. */
export function Hanging({ image, ratio, width, height, label, there }: { image: string; ratio: number; width: number; height: number; label?: string; there?: boolean }) {
  const size = contain(ratio, { w: width, h: height });
  const drop = useSharedValue(there ? 0 : 1);
  const settled = useRef(there);
  const sway = useSharedValue(0);
  useEffect(() => {
    if (settled.current) {
      settled.current = false;
      sway.value = withDelay(200, withSequence(withTiming(-3.5, { duration: 170 }), withSpring(0, SPRING.sway)));
      return;
    }
    drop.value = 1;
    sway.value = -9;
    drop.value = withSpring(0, SPRING.bouncy);
    sway.value = withDelay(120, withSpring(0, SPRING.sway));
  }, [image, drop, sway]);
  const push = Gesture.Pan()
    .activeOffsetX([-6, 6])
    // Up and down belongs to the page.
    .failOffsetY([-8, 8])
    .onUpdate((e) => {
      sway.value = Math.max(-22, Math.min(22, -e.translationX / 7));
    })
    .onEnd((e) => {
      sway.value = withSpring(0, { ...SPRING.sway, velocity: -e.velocityX / 7 });
    });
  const style = useAnimatedStyle(() => ({
    opacity: 1 - Math.max(0, drop.value),
    transform: [{ translateY: -90 * drop.value }, { rotate: `${sway.value}deg` }],
  }));
  return (
    <GestureDetector gesture={push}>
      <View style={[styles.box, { width, height }]}>
        {/* The box is what is touched: browsers would carry the picture itself away. */}
        <Animated.View pointerEvents="none" style={[{ width: size.w, height: size.h, transformOrigin: 'top' }, style]}>
          <GarmentImage image={image} label={label} style={StyleSheet.absoluteFill} />
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({ box: { alignItems: 'center', justifyContent: 'center' } });
