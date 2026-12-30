import { memo, useEffect, useMemo, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';

import type { Sky } from '@/lib/sky';
import { seeded } from '@/lib/style';
import { fade } from '@/ui/motion';

/** What is in the air today, behind the person: rain, snow, clouds going by, or stars. It stops when nobody is looking. */
export const Air = memo(function Air({ sky, dark, width, height, playing }: { sky: Sky; dark: boolean; width: number; height: number; playing: boolean }) {
  const moving = playing && !useReducedMotion();
  const wet = sky === 'rain' || sky === 'storm';
  return (
    <Animated.View key={`${sky}${dark}`} entering={fade(900)} exiting={FadeOut.duration(400)} style={StyleSheet.absoluteFill}>
      {sky === 'clear' && dark && <Stars width={width} height={height * 0.5} />}
      {sky !== 'clear' && (
        <>
          <Cloud width={width * 1.5} top={-height * 0.1} from={-width * 0.7} to={-width * 0.1} seconds={70} strength={dark ? 0.16 : 0.42} moving={moving} />
          <Cloud width={width * 1.2} top={height * 0.1} from={width * 0.3} to={-width * 0.3} seconds={90} strength={dark ? 0.1 : 0.3} moving={moving} />
        </>
      )}
      {wet && moving && (
        <>
          <Falling width={width} height={height} seed={3} count={34} seconds={1.15} draw="rain" size={16} opacity={0.2} />
          <Falling width={width} height={height} seed={8} count={20} seconds={0.8} draw="rain" size={28} opacity={0.3} />
        </>
      )}
      {sky === 'snow' && moving && (
        <>
          <Falling width={width} height={height} seed={5} count={34} seconds={15} draw="snow" size={1.6} opacity={0.7} />
          <Falling width={width} height={height} seed={6} count={16} seconds={9} draw="snow" size={2.8} opacity={0.85} />
        </>
      )}
    </Animated.View>
  );
});

/** Android keeps every drawing as a picture as big as it is shown. Nobody looks closely at drops and clouds: there they are kept small and stretched. */
function Soft({ width, height, by, children }: { width: number; height: number; by: number; children: ReactNode }) {
  const less = Platform.OS === 'android' ? by : 1;
  return (
    <View style={{ width: width / less, height: height / less, transformOrigin: '0 0', transform: [{ scale: less }] }}>
      <Svg width={width / less} height={height / less} viewBox={`0 0 ${width} ${height}`}>{children}</Svg>
    </View>
  );
}

/** One sheet of drops, twice as tall as the screen: it goes down by half and starts again without anybody noticing. */
function Falling({ width, height, seed, count, seconds, draw, size, opacity }: { width: number; height: number; seed: number; count: number; seconds: number; draw: 'rain' | 'snow'; size: number; opacity: number }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = 0;
    y.value = withRepeat(withTiming(1, { duration: seconds * 1000, easing: Easing.linear }), -1);
    return () => cancelAnimation(y);
  }, [y, seconds]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: (y.value - 1) * height }] }));
  const drops = useMemo(() => {
    const random = seeded(seed);
    return Array.from({ length: count }, () => ({ x: random() * width, y: random() * height }));
  }, [seed, count, width, height]);
  const both = [...drops, ...drops.map((d) => ({ x: d.x, y: d.y + height }))];
  return (
    <Animated.View style={[styles.sheet, { opacity }, style]}>
      <Soft width={width} height={height * 2} by={2}>
        {draw === 'rain' ? (
          <Path d={both.map((d) => `M${d.x.toFixed(1)} ${d.y.toFixed(1)}l${(-size * 0.08).toFixed(1)} ${size}`).join('')} stroke="#FFFFFF" strokeWidth={1.1} strokeLinecap="round" />
        ) : (
          both.map((d, i) => <Circle key={i} cx={d.x} cy={d.y} r={size} fill="#FFFFFF" />)
        )}
      </Soft>
    </Animated.View>
  );
}

function Cloud({ width, top, from, to, seconds, strength, moving }: { width: number; top: number; from: number; to: number; seconds: number; strength: number; moving: boolean }) {
  const k = useSharedValue(0.4);
  useEffect(() => {
    if (moving) k.value = withRepeat(withTiming(1, { duration: seconds * 1000, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(k);
  }, [k, moving, seconds]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: from + (to - from) * k.value }] }));
  const h = width * 0.42;
  const puff = `puff${Math.round(strength * 100)}`;
  return (
    <Animated.View style={[styles.sheet, { top }, style]}>
      <Soft width={width} height={h} by={4}>
        <Defs>
          <RadialGradient id={puff} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={strength} />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={strength * 0.55} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        {PUFFS.map(([x, y, rx, ry]) => <Ellipse key={x} cx={x * width} cy={y * h} rx={rx * width} ry={ry * h} fill={`url(#${puff})`} />)}
      </Soft>
    </Animated.View>
  );
}
const PUFFS = [[0.2, 0.62, 0.2, 0.3], [0.38, 0.44, 0.24, 0.42], [0.6, 0.5, 0.26, 0.4], [0.8, 0.64, 0.19, 0.28]] as const;

function Stars({ width, height }: { width: number; height: number }) {
  const stars = useMemo(() => {
    const random = seeded(21);
    return Array.from({ length: 60 }, () => ({ x: random() * width, y: random() * height, r: 0.4 + random() * 0.9 }));
  }, [width, height]);
  return (
    <View style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height}>
        {stars.map((s, i) => <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#FFFFFF" opacity={0.75 * (1 - s.y / height)} />)}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({ sheet: { position: 'absolute', left: 0, top: 0 } });
