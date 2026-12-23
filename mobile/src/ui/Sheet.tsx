import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Above } from './Above';
import { C } from './theme';
import { Txt } from './Txt';
import { useBack } from './useBack';
import { useKeyboard } from './useKeyboard';

/** A panel from the bottom that can be thrown away with a flick. */
export function Sheet({ open, onClose, title, closeLabel, children }: { open: boolean; onClose: () => void; title?: string; closeLabel: string; children: ReactNode }) {
  const [shown, setShown] = useState(open);
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboard();
  const y = useSharedValue(height);
  const lift = useSharedValue(0);
  useBack(onClose, open);

  if (open && !shown) setShown(true);
  useEffect(() => {
    if (open) y.value = withSpring(0, { damping: 24, stiffness: 240, mass: 0.9 });
    else {
      Keyboard.dismiss();
      y.value = withTiming(height, { duration: 210 }, (finished) => finished && scheduleOnRN(setShown, false));
    }
  }, [open, height, y]);
  useEffect(() => {
    // The empty space for the bottom edge of the phone can stay under the keyboard.
    lift.value = withTiming(Math.max(0, keyboard - insets.bottom), { duration: 220 });
  }, [keyboard, insets.bottom, lift]);

  const drag = Gesture.Pan()
    .onUpdate((e) => {
      y.value = Math.max(e.translationY, e.translationY / 8);
    })
    .onEnd((e) => {
      if (e.translationY > 110 || e.velocityY > 900) scheduleOnRN(onClose);
      else y.value = withSpring(0, { damping: 24, stiffness: 240 });
    });

  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: y.value - lift.value }] }));
  const shade = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [0, height * 0.6], [1, 0], 'clamp') }));

  if (!shown) return null;
  return (
    <Above>
      <View style={styles.root} accessibilityViewIsModal>
        <Animated.View style={[StyleSheet.absoluteFill, styles.shade, shade]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel={closeLabel} />
        </Animated.View>
        <Animated.View style={[styles.panel, { paddingBottom: insets.bottom + 20, maxHeight: Math.min(height * 0.88, height - insets.top - 12 - Math.max(0, keyboard - insets.bottom)) }, panel]}>
          <GestureDetector gesture={drag}>
            <View style={styles.grip}>
              <View style={styles.handle} />
              {title && <Txt kind="heading">{title}</Txt>}
            </View>
          </GestureDetector>
          {children}
          <View style={styles.below} />
        </Animated.View>
      </View>
    </Above>
  );
}

// A browser scrolls the page to whatever is being written in, even while the panel is still coming up.
const FIXED = { position: 'fixed' as 'absolute' };

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', ...(Platform.OS === 'web' && FIXED) },
  shade: { backgroundColor: 'rgba(23,24,27,0.44)' },
  panel: { backgroundColor: C.paper, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, width: '100%', maxWidth: 560, alignSelf: 'center' },
  // Seen only while the panel bounces or follows the keyboard.
  below: { position: 'absolute', top: '100%', left: 0, right: 0, height: 400, backgroundColor: C.paper },
  grip: { paddingTop: 10, paddingBottom: 14, gap: 14 },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: '#C6C6C2' },
});
