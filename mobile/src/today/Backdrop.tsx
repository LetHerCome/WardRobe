import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

/** Studio paper: light falling from above, and a floor that starts without a line. */
export const Backdrop = memo(function Backdrop({ width, height, color, floor }: { width: number; height: number; color: string; floor: number }) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color }]}>
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient id="light" cx="50%" cy="34%" rx="75%" ry="55%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.5} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#000000" stopOpacity={0} />
            <Stop offset="0.35" stopColor="#000000" stopOpacity={0.07} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0.02} />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={height} fill="url(#light)" />
        <Rect y={floor - 90} width={width} height={Math.max(0, height - floor + 90)} fill="url(#floor)" />
      </Svg>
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
