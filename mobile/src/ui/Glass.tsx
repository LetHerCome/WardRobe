import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { round } from './theme';

const ANDROID = Platform.OS === 'android';
/** How far a shadow reaches. */
const REACH = 48;

/** Real glass, on the iPhones that have it. */
const LIQUID = Platform.OS === 'ios' && isGlassEffectAPIAvailable() && isLiquidGlassAvailable();

/**
 * The layer controls float on. `dark` is for glass over something dark. Android has no cheap blur, so there it is
 * just a little less see-through, and it is painted once, with room for its shadow, and kept as a picture: everything
 * behind it can move without the shadow being worked out again.
 */
export function Glass({ radius, dark = false, thick = false, touchable = false, style, children }: {
  radius: number; dark?: boolean; thick?: boolean; touchable?: boolean; style?: StyleProp<ViewStyle>; children?: ReactNode;
}) {
  const shape = round(radius);
  if (LIQUID) {
    return (
      <GlassView glassEffectStyle="regular" colorScheme={dark ? 'dark' : 'light'} isInteractive={touchable} tintColor={thick ? 'rgba(246,246,249,0.7)' : undefined} style={[shape, style]}>
        {children}
      </GlassView>
    );
  }
  if (ANDROID) {
    return (
      <View style={[shape, style]}>
        <View pointerEvents="none" collapsable={false} renderToHardwareTextureAndroid style={styles.around}>
          <View style={[styles.within, shape, dark ? styles.shadeDark : styles.shade, dark ? styles.dark : styles.light, thick && styles.thick, dark ? styles.rimDark : styles.rim]} />
        </View>
        {children}
      </View>
    );
  }
  return (
    <View style={[shape, dark ? styles.shadeDark : styles.shade, style]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, shape, styles.clip]}>
        {Platform.OS === 'ios' && <BlurView intensity={thick ? 90 : 60} tint={dark ? 'systemThinMaterialDark' : 'systemThinMaterialLight'} style={StyleSheet.absoluteFill} />}
        <View style={[StyleSheet.absoluteFill, shape, dark ? styles.dark : styles.light, thick && styles.thick, dark ? styles.rimDark : styles.rim]} />
      </View>
      {children}
    </View>
  );
}

const BLUR = Platform.OS === 'web' ? ({ backdropFilter: 'blur(26px) saturate(180%)', WebkitBackdropFilter: 'blur(26px) saturate(180%)' } as ViewStyle) : null;
const see = (android: number, others: number, ios: number) => (ANDROID ? android : Platform.OS === 'ios' ? ios : others);

const styles = StyleSheet.create({
  around: { position: 'absolute', left: -REACH, right: -REACH, top: -REACH, bottom: -REACH },
  within: { position: 'absolute', left: REACH, right: REACH, top: REACH, bottom: REACH },
  // Browsers paint what is placed absolutely above plain drawings: there the layer has to be told to stay behind.
  clip: { overflow: 'hidden', ...(Platform.OS === 'web' && { zIndex: -1 }) },
  shade: { boxShadow: '0 1px 2px rgba(17,17,20,0.05), 0 12px 32px rgba(17,17,20,0.13)' },
  shadeDark: { boxShadow: '0 12px 32px rgba(0,0,0,0.22)' },
  light: { backgroundColor: `rgba(255,255,255,${see(0.86, 0.52, 0.3)})`, ...BLUR },
  dark: { backgroundColor: `rgba(40,42,56,${see(0.62, 0.38, 0.2)})`, ...BLUR },
  thick: { backgroundColor: `rgba(247,247,250,${see(1, 0.86, 0.7)})` },
  // Light catches the edge of a sheet of glass, more above than below. On Android it is a line.
  rim: ANDROID ? { borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)' } : { boxShadow: 'inset 0 1px 0.5px rgba(255,255,255,0.85), inset 0 0 0 0.75px rgba(255,255,255,0.45)' },
  rimDark: ANDROID ? { borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)' } : { boxShadow: 'inset 0 1px 0.5px rgba(255,255,255,0.32), inset 0 0 0 0.75px rgba(255,255,255,0.14)' },
});
