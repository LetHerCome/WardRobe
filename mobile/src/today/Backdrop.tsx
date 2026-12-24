import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import type { Heaven } from '@/lib/heaven';
import { fade } from '@/ui/motion';

/** A sky, or a coloured wall, with light gathering where the person stands and a floor that starts without a line. */
export const Backdrop = memo(function Backdrop({ heaven, floor, children }: { heaven: Heaven; floor: number; children?: React.ReactNode }) {
  const [top, middle, low] = heaven.colors;
  const glow = heaven.dark ? 0.2 : 0.38;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.all]}>
      {/* One picture for Android, however much moves in front of it. */}
      <View collapsable={false} renderToHardwareTextureAndroid style={StyleSheet.absoluteFill}>
        <Animated.View
          key={heaven.colors.join()}
          entering={fade(700)}
          // The old one waits under the new one until it is covered.
          exiting={FadeOut.delay(700).duration(1)}
          style={[StyleSheet.absoluteFill, { backgroundImage: `linear-gradient(${top} 0%, ${top} 7%, ${middle} 44%, ${low} 82%)` }]}
        />
        <View style={[StyleSheet.absoluteFill, { backgroundImage: `radial-gradient(ellipse 62% 40% at 50% 46%, rgba(255,255,255,${glow}), rgba(255,255,255,0))` }]} />
        <View style={[styles.floor, { top: floor - 70, backgroundImage: `linear-gradient(rgba(0,0,0,0), rgba(0,0,0,${heaven.dark ? 0.16 : 0.07}) 40%, rgba(0,0,0,0.02))` }]} />
      </View>
      {children}
    </View>
  );
});

/** Where the feet touch the ground. */
export const Ground = memo(function Ground({ width }: { width: number }) {
  const h = width * 0.16;
  return (
    <Svg width={width} height={h}>
      <Defs>
        <RadialGradient id="ground" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor="#000000" stopOpacity={0.42} />
          <Stop offset="0.55" stopColor="#000000" stopOpacity={0.14} />
          <Stop offset="1" stopColor="#000000" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={width / 2} cy={h / 2} rx={width / 2} ry={h / 2} fill="url(#ground)" />
    </Svg>
  );
});

const styles = StyleSheet.create({
  all: { overflow: 'hidden' },
  floor: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
