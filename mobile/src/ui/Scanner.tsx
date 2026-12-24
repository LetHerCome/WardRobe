import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { fade } from './motion';

/** Light passing over a photo while the phone looks for what to lift out of it. */
export function Scanner({ height }: { height: number }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withRepeat(withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.quad) }), -1);
    return () => cancelAnimation(y);
  }, [y]);
  const band = height * 0.5;
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -band + y.value * (height + band) }] }));
  return <Animated.View pointerEvents="none" entering={fade()} exiting={FadeOut.duration(200)} style={[styles.light, { height: band }, style]} />;
}

const styles = StyleSheet.create({
  light: { position: 'absolute', left: 0, right: 0, top: 0, backgroundImage: 'linear-gradient(rgba(255,255,255,0), rgba(255,255,255,0.5) 60%, rgba(255,255,255,0.72) 74%, rgba(255,255,255,0))' },
});
