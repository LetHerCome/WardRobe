import { useEffect } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeOutDown, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { Tap } from './Tap';
import { C } from './theme';
import { Txt } from './Txt';

type Message = { id: number; text: string; action?: { label: string; onPress: () => void } };

const useToast = create<{ message: Message | null }>(() => ({ message: null }));
let count = 0;

export function toast(text: string, action?: Message['action']) {
  useToast.setState({ message: { id: ++count, text, action } });
  // Android reads live regions aloud by itself.
  if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(text);
}

/** `lift` clears whatever sits at the bottom of the screen. */
export function ToastHost() {
  const message = useToast((s) => s.message);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => useToast.setState((s) => (s.message?.id === message.id ? { message: null } : s)), message.action ? 4200 : 2600);
    return () => clearTimeout(timer);
  }, [message]);
  if (!message) return null;
  return (
    <View pointerEvents="box-none" style={[styles.host, { bottom: insets.bottom + 84 }]}>
      <Animated.View key={message.id} entering={SlideInDown.springify().damping(17).stiffness(210)} exiting={FadeOutDown.duration(160)} style={styles.pill} accessibilityLiveRegion="polite">
        <Txt kind="small" color="#FFFFFF" style={styles.text}>{message.text}</Txt>
        {message.action && (
          <Tap
            hitSlop={12}
            onPress={() => {
              useToast.setState({ message: null });
              message.action!.onPress();
            }}>
            <Txt kind="small" color="#E9C8BE" style={styles.action}>{message.action.label}</Txt>
          </Tap>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 20, right: 20, alignItems: 'center' },
  pill: { maxWidth: 460, minHeight: 48, borderRadius: 24, paddingHorizontal: 20, paddingVertical: 12, backgroundColor: C.ink, flexDirection: 'row', alignItems: 'center', gap: 16 },
  text: { flexShrink: 1 },
  action: { textDecorationLine: 'underline' },
});
