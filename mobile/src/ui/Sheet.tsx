import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedReaction, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Above, depth } from './Above';
import { Glass } from './Glass';
import { Icon } from './Icon';
import { rubber, thrown } from './motion';
import { Tap } from './Tap';
import { C, SPRING } from './theme';
import { Txt } from './Txt';
import { useBack } from './useBack';
import { useKeyboard } from './useKeyboard';

/** Air between the panel and the edges of the phone. */
const EDGE = 8;

/** A panel from the bottom, with the app stepping back behind it. It follows the finger and can be thrown away. */
export function Sheet({ open, onClose, title, closeLabel, children }: { open: boolean; onClose: () => void; title?: string; closeLabel: string; children: ReactNode }) {
  const [shown, setShown] = useState(open);
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboard();
  /** How far down the panel is, and how tall. Out of sight until it knows. */
  const y = useSharedValue(height);
  const tall = useSharedValue(height);
  const speed = useSharedValue(0);
  const lift = useSharedValue(0);
  const placed = useRef(false);
  useBack(onClose, open);

  if (open && !shown) setShown(true);
  useEffect(() => {
    if (open) {
      if (placed.current) y.value = withSpring(0, SPRING.sheet);
      return;
    }
    Keyboard.dismiss();
    y.value = withSpring(tall.value + EDGE + 40, { ...SPRING.sheet, velocity: speed.value, overshootClamping: true }, (finished) => {
      speed.value = 0;
      if (finished) scheduleOnRN(setShown, false);
    });
  }, [open, y, tall, speed]);
  useEffect(() => {
    if (!shown) placed.current = false;
  }, [shown]);
  useEffect(() => {
    // The empty space for the bottom edge of the phone can stay under the keyboard.
    lift.value = withSpring(Math.max(0, keyboard - insets.bottom), SPRING.sheet);
  }, [keyboard, insets.bottom, lift]);

  useAnimatedReaction(
    () => (shown ? interpolate(y.value, [0, tall.value], [1, 0], 'clamp') : 0),
    (now, before) => {
      if (now !== before) depth.value = now;
    },
    [shown],
  );

  const drag = Gesture.Pan()
    .onUpdate((e) => {
      y.value = e.translationY > 0 ? e.translationY : rubber(e.translationY, 90);
    })
    .onEnd((e) => {
      if (e.translationY + thrown(e.velocityY) > Math.min(tall.value * 0.5, 220)) {
        speed.value = e.velocityY;
        scheduleOnRN(onClose);
      } else y.value = withSpring(0, { ...SPRING.sheet, velocity: e.velocityY });
    });

  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: y.value - lift.value }] }));
  const shade = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [0, tall.value], [1, 0], 'clamp') }));
  const room = height - insets.top - EDGE * 2 - 10 - Math.max(0, keyboard - insets.bottom);

  if (!shown) return null;
  return (
    <Above>
      {/* The edge of the phone goes black behind the app. */}
      {open && <StatusBar style="light" />}
      <View style={styles.root} accessibilityViewIsModal pointerEvents={open ? 'auto' : 'none'}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.shade, shade]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel={closeLabel} />
        </Animated.View>
        <Animated.View
          style={[styles.place, panel]}
          onLayout={(e) => {
            tall.value = e.nativeEvent.layout.height;
            if (placed.current) return;
            placed.current = true;
            y.value = e.nativeEvent.layout.height + EDGE + 40;
            y.value = withSpring(0, SPRING.sheet);
          }}>
          <Glass radius={38} thick style={[styles.panel, { paddingBottom: Math.max(18, insets.bottom), maxHeight: Math.min(height * 0.88, room) }]}>
            <GestureDetector gesture={drag}>
              <View style={styles.grip}>
                <View style={styles.handle} />
                <View style={styles.head}>
                  <Txt kind="heading" style={styles.title}>{title}</Txt>
                  <Tap testID="sheet-close" accessibilityLabel={closeLabel} hitSlop={10} to={0.88} onPress={onClose} style={styles.close}>
                    <Icon name="close" size={15} color="#55555C" weight={3} />
                  </Tap>
                </View>
              </View>
            </GestureDetector>
            {children}
          </Glass>
        </Animated.View>
      </View>
    </Above>
  );
}

// A browser scrolls the page to whatever is being written in, even while the panel is still coming up.
const FIXED = { position: 'fixed' as 'absolute' };

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', overflow: 'hidden', ...(Platform.OS === 'web' && FIXED) },
  shade: { backgroundColor: 'rgba(0,0,0,0.28)' },
  place: { width: '100%', maxWidth: 560, alignSelf: 'center', padding: EDGE },
  panel: { paddingHorizontal: 20 },
  grip: { paddingTop: 8, paddingBottom: 14, gap: 12 },
  handle: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: 'rgba(60,60,67,0.28)' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1, color: C.ink },
  close: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(118,118,128,0.16)', alignItems: 'center', justifyContent: 'center' },
});
