import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import type { Ambient } from '@/lib/ambients';
import { inkOn } from '@/lib/color';
import { useWords } from '@/lib/i18n';
import { Icon } from '@/ui/Icon';
import { Tap } from '@/ui/Tap';
import { SPRING } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

/** Today's challenge. When the outfit wins it, the pill fills with colour and offers a video. */
export function ChallengePill({ id, won, streak, ambient, onPress }: { id: string; won: boolean; streak: number; ambient: Ambient; onPress: () => void }) {
  const { t, challenge } = useWords();
  const fill = useSharedValue(won ? 1 : 0);
  const hop = useSharedValue(1);
  useEffect(() => {
    if (won && fill.value === 0) hop.value = withSequence(withTiming(1.06, { duration: 110 }), withDelay(60, withSpring(1, SPRING.bouncy)));
    fill.value = withTiming(won ? 1 : 0, { duration: 420 });
  }, [won, fill, hop]);
  const bar = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  const scale = useAnimatedStyle(() => ({ transform: [{ scale: hop.value }] }));
  const ink = won ? inkOn(ambient.accent) : ambient.ink;

  return (
    <Animated.View style={scale}>
      <Tap onPress={onPress} disabled={!won} style={[styles.pill, { backgroundColor: ambient.soft }]} accessibilityLabel={`${t(won ? 'challengeWon' : 'challenge')}: ${challenge(id)}`}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: ambient.accent }, bar]} />
        {won && (
          <View>
            <Icon name="check" size={18} color={ink} weight={2.8} />
          </View>
        )}
        <View style={styles.text}>
          <Txt kind="small" color={ink} numberOfLines={1}>
            {won ? `${t('challengeWon')}: ` : `${t('challenge')}: `}
            <Txt kind="small" color={ink} style={styles.bold}>{challenge(id)}</Txt>
          </Txt>
        </View>
        {won && (
          <Txt kind="small" color={ink} style={styles.link}>{streak > 1 ? t('streak', { n: streak }) : t('video')}</Txt>
        )}
      </Tap>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pill: { minHeight: 40, borderRadius: 20, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 8, overflow: 'hidden' },
  text: { flex: 1 },
  bold: { fontFamily: 'SofiaSans-Bold' },
  link: { textDecorationLine: 'underline' },
});
