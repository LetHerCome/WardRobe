import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeIn, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

/** A thin light going up and down while the phone looks for what to cut out. */
export function Scanner({ height }: { height: number }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.cubic) }), -1, true);
    return () => cancelAnimation(y);
  }, [y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value * height }] }));
  return (
    <Animated.View pointerEvents="none" entering={FadeIn} style={[styles.scan, style]}>
      <View style={styles.glow} />
      <View style={styles.line} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  scan: { position: 'absolute', left: 0, right: 0, top: 0 },
  glow: { position: 'absolute', left: 0, right: 0, top: -22, height: 44, backgroundColor: 'rgba(255,255,255,0.28)' },
  line: { height: 2, backgroundColor: '#FFFFFF' },
});
