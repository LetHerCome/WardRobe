import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { haptic } from './haptics';
import { SPRING } from './theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>; children?: ReactNode;
  /** Size under the finger. Cards shrink a little; glass swells. */
  to?: number;
  /** Fade under the finger, for words and signs with nothing around them. */
  fade?: boolean;
  silent?: boolean;
};

/** Anything that can be pressed: it answers at once and springs back, even when let go halfway. */
export function Tap({ style, children, to = 0.965, fade, silent, onPressIn, onPressOut, onPress, disabled, ...props }: Props) {
  const down = useSharedValue(0);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: 1 + (to - 1) * down.value }], ...(fade && { opacity: 1 - 0.55 * down.value }) }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...props}
      disabled={disabled}
      accessibilityState={{ disabled: !!disabled, ...props.accessibilityState }}
      onPressIn={(e) => {
        down.value = withSpring(1, SPRING.touch);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        down.value = withSpring(0, SPRING.bouncy);
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (!silent) haptic.tap();
        onPress?.(e);
      }}
      style={[style, animated]}>
      {children}
    </AnimatedPressable>
  );
}
