import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { contain } from '@/lib/layout';
import { GarmentImage } from '@/ui/Garment';
import { SPRING } from '@/ui/theme';

/** A garment on an invisible hanger: it drops in, and swings when pushed. */
export function Hanging({ image, ratio, width, height, label }: { image: string; ratio: number; width: number; height: number; label?: string }) {
  const size = contain(ratio, { w: width, h: height });
  const drop = useSharedValue(1);
  const sway = useSharedValue(0);
  useEffect(() => {
    drop.value = 1;
    sway.value = -9;
    drop.value = withSpring(0, SPRING.bouncy);
    sway.value = withDelay(120, withSpring(0, SPRING.sway));
  }, [image, drop, sway]);
  const push = Gesture.Pan()
    .activeOffsetX([-6, 6])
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
        <Animated.View style={[{ width: size.w, height: size.h, transformOrigin: 'top' }, style]}>
          <GarmentImage image={image} label={label} style={StyleSheet.absoluteFill} />
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({ box: { alignItems: 'center', justifyContent: 'center' } });
