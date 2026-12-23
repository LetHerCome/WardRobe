import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useDerivedValue, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { ambient } from '@/lib/ambients';
import { useWords } from '@/lib/i18n';
import { useStore } from '@/lib/store';

import { Icon, type IconName } from './Icon';
import { Tap } from './Tap';
import { C, SPRING } from './theme';
import { Txt } from './Txt';

export const TAB_HEIGHT = 62;

const ICONS: Record<string, IconName> = { index: 'hanger', closet: 'closet', looks: 'looks', me: 'me' };

/** Lets a screen make a tab hop, for instance when a look lands in it. */
const useHop = create<{ tab: string; n: number }>(() => ({ tab: '', n: 0 }));
export const hopTab = (tab: string) => useHop.setState((s) => ({ tab, n: s.n + 1 }));

type Props = { state: { index: number; routes: { key: string; name: string }[] }; navigateToTab: (key: string) => void };

export function TabBar({ state, navigateToTab }: Props) {
  const insets = useSafeAreaInsets();
  const { t } = useWords();
  const room = ambient(useStore((s) => s.ambient));
  const labels: Record<string, string> = { index: t('room'), closet: t('closet'), looks: t('looks'), me: t('me') };
  const inRoom = state.routes[state.index]?.name === 'index';
  const ink = inRoom ? room.ink : C.ink;

  // The bar takes the colour of the room while the dressing room is open.
  const blend = useDerivedValue(() => withTiming(inRoom ? 1 : 0, { duration: 260 }), [inRoom]);
  const bar = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(blend.value, [0, 1], [C.paper, room.bg]) }), [room.bg]);
  const at = useDerivedValue(() => withSpring(state.index, { damping: 18, stiffness: 240 }), [state.index]);
  const mark = useAnimatedStyle(() => ({ left: `${(at.value * 100) / state.routes.length}%` }));

  return (
    <Animated.View style={[{ paddingBottom: insets.bottom, height: TAB_HEIGHT + insets.bottom }, bar]}>
      <Animated.View pointerEvents="none" style={[styles.mark, { width: `${100 / state.routes.length}%` }, mark]}>
        <View style={[styles.dash, { backgroundColor: ink }]} />
      </Animated.View>
      <View style={styles.row} accessibilityRole="tablist">
        {state.routes.map((r, i) => (
          <TabItem key={r.key} name={r.name} label={labels[r.name] ?? ''} on={i === state.index} ink={ink} onPress={() => navigateToTab(r.key)} />
        ))}
      </View>
    </Animated.View>
  );
}

function TabItem({ name, label, on, ink, onPress }: { name: string; label: string; on: boolean; ink: string; onPress: () => void }) {
  const hop = useSharedValue(0);
  const n = useHop((s) => (s.tab === name ? s.n : 0));
  useEffect(() => {
    if (n) hop.value = withSequence(withTiming(-10, { duration: 130 }), withSpring(0, SPRING.bouncy));
  }, [n, hop]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: hop.value }, { scale: 1 - hop.value / 40 }] }));
  return (
    <Tap testID={`tab-${name}`} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={onPress} to={0.88} style={[styles.item, { opacity: on ? 1 : 0.62 }]}>
      <Animated.View style={style}>
        <Icon name={ICONS[name] ?? 'me'} color={ink} weight={on ? 2.3 : 1.8} />
      </Animated.View>
      <Txt kind="small" color={ink} maxFontSizeMultiplier={1.15} style={styles.label}>{label}</Txt>
    </Tap>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row' },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 13, lineHeight: 16 },
  mark: { position: 'absolute', top: 0, alignItems: 'center' },
  dash: { width: 26, height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
});
