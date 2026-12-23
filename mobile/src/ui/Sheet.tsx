import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { C } from './theme';
import { Txt } from './Txt';

/** A panel from the bottom that can be thrown away with a flick. */
export function Sheet({ open, onClose, title, closeLabel, children }: { open: boolean; onClose: () => void; title?: string; closeLabel: string; children: ReactNode }) {
  const [shown, setShown] = useState(open);
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const y = useSharedValue(height);

  if (open && !shown) setShown(true);
  useEffect(() => {
    if (open) y.value = withSpring(0, { damping: 24, stiffness: 240, mass: 0.9 });
    else y.value = withTiming(height, { duration: 210 }, (finished) => finished && scheduleOnRN(setShown, false));
  }, [open, height, y]);

  const drag = Gesture.Pan()
    .onUpdate((e) => {
      y.value = Math.max(e.translationY, e.translationY / 8);
    })
    .onEnd((e) => {
      if (e.translationY > 110 || e.velocityY > 900) scheduleOnRN(onClose);
      else y.value = withSpring(0, { damping: 24, stiffness: 240 });
    });

  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const shade = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [0, height * 0.6], [1, 0], 'clamp') }));

  if (!shown) return null;
  return (
    <Modal transparent visible statusBarTranslucent navigationBarTranslucent onRequestClose={onClose} animationType="none">
      <GestureHandlerRootView style={styles.root}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.shade, shade]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel={closeLabel} />
        </Animated.View>
        <Animated.View accessibilityViewIsModal style={[styles.panel, { paddingBottom: insets.bottom + 20, maxHeight: height * 0.88 }, panel]}>
          <GestureDetector gesture={drag}>
            <View style={styles.grip}>
              <View style={styles.handle} />
              {title && <Txt kind="heading">{title}</Txt>}
            </View>
          </GestureDetector>
          {children}
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  shade: { backgroundColor: 'rgba(23,24,27,0.44)' },
  panel: { backgroundColor: C.paper, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, width: '100%', maxWidth: 560, alignSelf: 'center' },
  grip: { paddingTop: 10, paddingBottom: 14, gap: 14 },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: '#C6C6C2' },
});
