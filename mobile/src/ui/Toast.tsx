import { useEffect } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { create } from 'zustand';

import { Tap } from './Tap';
import { shadow, spring, W } from './theme';
import { Txt } from './Txt';

type Message = { id: number; text: string; action?: { label: string; onPress: () => void } };

const useToast = create<{ message: Message | null }>(() => ({ message: null }));
let count = 0;

export function toast(text: string, action?: Message['action']) {
  useToast.setState({ message: { id: ++count, text, action } });
  // Android reads live regions aloud by itself.
  if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(text);
}

const gone = (id: number) => useToast.setState((s) => (s.message?.id === id ? { message: null } : s));

export function ToastHost() {
  const message = useToast((s) => s.message);
  return message && <Island key={message.id} message={message} />;
}

const OPEN = spring(0.5, 0.24);
const SHUT = spring(0.34);

/** A message opens out of the black pill at the top of the phone, and closes back into it. */
function Island({ message }: { message: Message }) {
  const { top } = useSafeAreaInsets();
  const k = useSharedValue(0);
  const up = useSharedValue(0);
  const { id, action } = message;
  const close = () => {
    'worklet';
    k.value = withSpring(0, { ...SHUT, overshootClamping: true }, (finished) => finished && scheduleOnRN(gone, id));
  };
  useEffect(() => {
    k.value = withSpring(1, OPEN);
    const timer = setTimeout(close, action ? 4200 : 2600);
    return () => clearTimeout(timer);
    // One island, one message.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  const flick = Gesture.Pan()
    .activeOffsetY([-6, 6])
    .onUpdate((e) => {
      up.value = Math.min(6, e.translationY);
    })
    .onEnd((e) => {
      if (e.translationY < -12 || e.velocityY < -300) close();
      else up.value = withSpring(0, OPEN);
    });
  const pill = useAnimatedStyle(() => ({
    opacity: interpolate(k.value, [0, 0.12], [0, 1], 'clamp'),
    transform: [{ translateY: interpolate(k.value, [0, 1], [-30, 0]) + up.value }, { scaleX: interpolate(k.value, [0, 1], [0.42, 1]) }, { scaleY: interpolate(k.value, [0, 1], [0.6, 1]) }],
  }));
  const words = useAnimatedStyle(() => ({ opacity: interpolate(k.value, [0.55, 0.95], [0, 1], 'clamp') }));
  return (
    <View pointerEvents="box-none" style={[styles.host, { top: Math.max(top - 2, 12) }]}>
      <GestureDetector gesture={flick}>
        <Animated.View style={[styles.pill, pill]} accessibilityLiveRegion="polite">
          <Animated.View style={[styles.row, words]}>
            <Txt kind="sub" color="#FFFFFF" style={styles.text}>{message.text}</Txt>
            {action && (
              <Tap
                hitSlop={14}
                fade
                onPress={() => {
                  gone(id);
                  action.onPress();
                }}>
                <Txt kind="sub" color="#FF9DB4" style={styles.action}>{action.label}</Txt>
              </Tap>
            )}
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  pill: { maxWidth: 460, minHeight: 48, borderRadius: 26, borderCurve: 'continuous', paddingHorizontal: 22, paddingVertical: 13, backgroundColor: '#000000', justifyContent: 'center', ...shadow('0 10px 30px rgba(0,0,0,0.24)', 10) },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  text: { flexShrink: 1 },
  action: { ...W.semibold },
});
