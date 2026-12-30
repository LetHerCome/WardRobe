import { useEffect, useRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedReaction, useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { create } from 'zustand';

import { useWords } from '@/lib/i18n';

import { Glass } from './Glass';
import { haptic } from './haptics';
import { Icon, type IconName } from './Icon';
import { tucked } from './Page';
import { Tap } from './Tap';
import { C, spring, SPRING } from './theme';
import { Txt } from './Txt';

const TALL = 62;
const PAD = 4;
/** The front edge of the lens gets there first, and the back catches up: it stretches like a drop. */
const LEAD = spring(0.28, 0.1);
const TRAIL = spring(0.42, 0.16);

const ICONS: Record<string, IconName> = { index: 'today', closet: 'hanger', looks: 'looks', agenda: 'agenda', me: 'me' };

/** Lets a screen make a tab hop, for instance when a look lands in it. */
const useHop = create<{ tab: string; n: number }>(() => ({ tab: '', n: 0 }));
export const hopTab = (tab: string) => useHop.setState((s) => ({ tab, n: s.n + 1 }));

/** The home may be dark, when it is evening outside. */
export const useTone = create<{ dark: boolean }>(() => ({ dark: false }));

/** Middle of the third tab, where saved looks go. */
export const looksTab = (width: number, height: number, bottom: number) => ({ x: width / 2, y: height - Math.max(bottom - 8, 14) - TALL / 2 });

type Props = { state: { index: number; routes: { key: string; name: string }[] }; navigateToTab: (key: string) => void };

/** A strip of glass floating over the pages. The lens on the open tab can be dragged from one to another. */
export function TabBar({ state, navigateToTab }: Props) {
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { t } = useWords();
  const { index, routes } = state;
  const dark = useTone((s) => s.dark) && index === 0;
  const labels: Record<string, string> = { index: t('room'), closet: t('closet'), looks: t('looks'), agenda: t('agenda'), me: t('me') };
  const n = routes.length;
  const wide = Math.min(width - 32, 420);
  const lead = useSharedValue(index);
  const trail = useSharedValue(index);
  const held = useSharedValue(0);
  const over = useSharedValue(index);

  useEffect(() => {
    lead.value = withSpring(index, LEAD);
    trail.value = withSpring(index, TRAIL);
    tucked.value = withSpring(0, SPRING.snappy);
  }, [index, lead, trail]);
  useAnimatedReaction(
    () => over.value,
    (now, before) => {
      if (before !== null && now !== before) scheduleOnRN(haptic.tick);
    },
  );

  const go = (i: number) => {
    const next = routes[i];
    if (next && i !== index) navigateToTab(next.key);
  };
  // Browsers also count a slide as a press on the tab it started from.
  const slid = useRef(0);
  const land = (i: number) => {
    slid.current = Date.now();
    go(i);
  };
  const at = (x: number) => {
    'worklet';
    return Math.max(0, Math.min(n - 1, (x - PAD) / ((wide - PAD * 2) / n) - 0.5));
  };
  const slide = Gesture.Pan()
    .activeOffsetX([-8, 8])
    .onStart((e) => {
      over.value = Math.round(at(e.x));
      held.value = withSpring(1, SPRING.touch);
    })
    .onUpdate((e) => {
      lead.value = withSpring(at(e.x), SPRING.touch);
      trail.value = withSpring(at(e.x), LEAD);
      over.value = Math.round(at(e.x));
    })
    .onFinalize((_, done) => {
      if (held.value === 0) return;
      held.value = withSpring(0, SPRING.bouncy);
      const to = done ? over.value : index;
      lead.value = withSpring(to, LEAD);
      trail.value = withSpring(to, TRAIL);
      if (done) scheduleOnRN(land, to);
    });

  const bar = useAnimatedStyle(() => ({
    width: interpolate(tucked.value, [0, 1], [wide, wide * 0.78]),
    height: interpolate(tucked.value, [0, 1], [TALL, 48]),
  }));
  const lens = useAnimatedStyle(() => {
    const cell = 100 / n;
    const from = Math.min(lead.value, trail.value);
    return {
      left: `${from * cell}%`,
      width: `${(Math.abs(lead.value - trail.value) + 1) * cell}%`,
      transform: [{ scaleX: 1 + held.value * 0.06 }, { scaleY: 1 + held.value * 0.12 }],
    };
  });

  return (
    <View pointerEvents="box-none" style={[styles.place, { paddingBottom: Math.max(bottom - 8, 14) }]}>
      {index !== 0 && <View pointerEvents="none" style={styles.veil} />}
      <GestureDetector gesture={slide}>
        <Animated.View style={bar}>
          <Glass radius={TALL / 2} dark={dark} style={styles.bar}>
            <View style={styles.track}>
              <Animated.View pointerEvents="none" style={[styles.lens, { backgroundColor: dark ? 'rgba(255,255,255,0.18)' : 'rgba(118,118,128,0.16)' }, lens]} />
              <View style={styles.row} accessibilityRole="tablist">
                {routes.map((r, i) => (
                  <TabItem key={r.key} name={r.name} label={labels[r.name] ?? ''} on={i === index} dark={dark} onPress={() => Date.now() - slid.current > 250 && go(i)} />
                ))}
              </View>
            </View>
          </Glass>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

function TabItem({ name, label, on, dark, onPress }: { name: string; label: string; on: boolean; dark: boolean; onPress: () => void }) {
  const hop = useSharedValue(0);
  const n = useHop((s) => (s.tab === name ? s.n : 0));
  useEffect(() => {
    if (n) hop.value = withSequence(withSpring(1, spring(0.18)), withSpring(0, spring(0.5, 0.5)));
  }, [n, hop]);
  useEffect(() => {
    if (on) hop.value = withSequence(withSpring(0.4, spring(0.16)), withSpring(0, spring(0.45, 0.4)));
  }, [on, hop]);
  const sign = useAnimatedStyle(() => ({ transform: [{ translateY: tucked.value * 7 }, { scale: 1 + hop.value * 0.3 }] }));
  const word = useAnimatedStyle(() => ({ opacity: interpolate(tucked.value, [0, 0.5], [1, 0], 'clamp'), transform: [{ scale: 1 - tucked.value * 0.3 }] }));
  const color = dark ? '#FFFFFF' : on ? C.accent : C.ink;
  return (
    <Tap testID={`tab-${name}`} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={onPress} to={0.92} style={styles.item}>
      <Animated.View style={sign}>
        <Icon name={ICONS[name] ?? 'me'} size={25} color={color} fill={on ? color : undefined} weight={1.6} />
      </Animated.View>
      <Animated.View style={word}><Txt kind="tiny" color={color} maxFontSizeMultiplier={1.1} numberOfLines={1}>{label}</Txt></Animated.View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  veil: { position: 'absolute', left: 0, right: 0, bottom: 0, top: -26, backgroundImage: 'linear-gradient(rgba(242,242,247,0), rgba(242,242,247,0.9) 70%)' },
  bar: { flex: 1, padding: PAD },
  track: { flex: 1 },
  lens: { position: 'absolute', top: 0, bottom: 0, borderRadius: TALL / 2 },
  row: { flex: 1, flexDirection: 'row' },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
});
