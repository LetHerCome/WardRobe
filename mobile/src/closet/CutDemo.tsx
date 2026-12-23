import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { contain } from '@/lib/layout';
import { SAMPLES } from '@/lib/samples';
import { GarmentImage } from '@/ui/Garment';
import { C, SPRING } from '@/ui/theme';

/** Three garments photographed on a floor, a bed and a wall. */
const SHOTS = [
  { id: 'knit-stripe', floor: '#B98F68', plank: '#A97F59' },
  { id: 'jacket-leather', floor: '#D8CFC2', plank: '#CBC0B0' },
  { id: 'dress-slip', floor: '#8FA39A', plank: '#83978E' },
] as const;

/** Shows what is about to happen: the line passes, the floor goes, the garment stays. */
export function CutDemo({ size }: { size: number }) {
  const [at, setAt] = useState(0);
  const still = useReducedMotion();
  const cut = useSharedValue(0);
  const sway = useSharedValue(0);
  const shot = SHOTS[at % SHOTS.length]!;
  const sample = SAMPLES[shot.id]!;
  const box = contain(sample.ratio, { w: size * 0.66, h: size * 0.74 });

  useEffect(() => {
    if (still) {
      cut.value = 1;
      return;
    }
    cut.value = 0;
    sway.value = 0;
    cut.value = withDelay(700, withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }));
    sway.value = withDelay(1600, withSequence(withTiming(7, { duration: 140 }), withSpring(0, SPRING.sway)));
    const timer = setTimeout(() => setAt((n) => n + 1), 4200);
    return () => {
      clearTimeout(timer);
      cancelAnimation(cut);
      cancelAnimation(sway);
    };
  }, [at, still, cut, sway]);

  const photo = useAnimatedStyle(() => ({ top: `${cut.value * 100}%` }));
  const inner = useAnimatedStyle(() => ({ transform: [{ translateY: -cut.value * size }] }));
  const line = useAnimatedStyle(() => ({ opacity: interpolate(cut.value, [0, 0.04, 0.96, 1], [0, 1, 1, 0]), transform: [{ translateY: cut.value * size }] }));
  const garment = useAnimatedStyle(() => ({ transform: [{ rotate: `${sway.value}deg` }] }));

  return (
    <View style={[styles.frame, { width: size, height: size }]} accessible={false} importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.photo, photo]}>
        <Animated.View style={[{ width: size, height: size, backgroundColor: shot.floor }, inner]}>
          {[0, 1, 2, 3, 4].map((i) => (
            <View key={i} style={[styles.plank, { left: (i * size) / 5, backgroundColor: shot.plank }]} />
          ))}
        </Animated.View>
      </Animated.View>
      <Animated.View style={[{ width: box.w, height: box.h, transformOrigin: 'top' }, garment]}>
        <GarmentImage image={`sample:${shot.id}`} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View style={[styles.line, line]} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: 28, backgroundColor: C.card, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  photo: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  plank: { position: 'absolute', top: 0, bottom: 0, width: 2 },
  line: { position: 'absolute', left: 0, right: 0, top: -3, height: 5, backgroundColor: C.accent },
});
