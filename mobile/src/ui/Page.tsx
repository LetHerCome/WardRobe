import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { interpolate, makeMutable, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useWords } from '@/lib/i18n';

import { RoundButton } from './Button';
import { goBack } from './Screen';
import { C, SPRING } from './theme';
import { Txt } from './Txt';

const BAR = 52;
/** Room the floating tab bar takes, on top of the phone's own bottom edge. */
export const TAB_ROOM = 80;
export const useTabRoom = () => {
  const { bottom } = useSafeAreaInsets();
  return Math.max(bottom, 14) + TAB_ROOM - 14;
};

/** 1 while somebody is reading down a page: the tab bar draws in, and comes back as soon as they go up. */
export const tucked = makeMutable(0);

/** Follows the scrolling of a page. `tucks` is for pages above the tab bar. */
export function usePage(tucks = false) {
  const y = useSharedValue(0);
  const want = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      const now = e.contentOffset.y;
      const by = now - y.value;
      y.value = now;
      if (!tucks || Math.abs(by) < 3) return;
      const end = e.contentSize.height - e.layoutMeasurement.height;
      // Bouncing back at the end is not going up.
      const next = now < 40 ? 0 : now > end - 40 ? want.value : by > 0 ? 1 : 0;
      if (next === want.value) return;
      want.value = next;
      tucked.value = withSpring(next, SPRING.snappy);
    },
  });
  return { y, onScroll };
}

type Head = { y: SharedValue<number>; title: string; right?: ReactNode; back?: boolean };

/** The big title at the start of a page. Pulled down, it grows a little. */
export function PageTitle({ y, title, right, back, note }: Head & { note?: string }) {
  const { top } = useSafeAreaInsets();
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(y.value, [18, 44], [1, 0], 'clamp'),
    transform: [{ scale: interpolate(y.value, [-140, 0], [1.12, 1], 'clamp') }],
  }));
  return (
    <Animated.View style={[styles.head, { paddingTop: top + (back ? BAR + 6 : 10), paddingRight: right && !back ? 56 : 0 }, style]}>
      <Txt kind="title" numberOfLines={1} adjustsFontSizeToFit>{title}</Txt>
      {!!note && <Txt kind="sub" color={C.muted}>{note}</Txt>}
    </Animated.View>
  );
}

/** What scrolls fades away under the top of the phone instead of being cut by a line, or read through the clock. */
export function Veil({ y, from }: { y: SharedValue<number>; from: number }) {
  const style = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [from, from + 34], [0, 1], 'clamp') }));
  return <Animated.View pointerEvents="none" style={[styles.veil, style]} />;
}

/** What stays at the top: the buttons, and the title once the big one has gone under. */
export function PageBar({ y, title, right, back }: Head) {
  const { top } = useSafeAreaInsets();
  const { t } = useWords();
  const small = useAnimatedStyle(() => ({
    opacity: interpolate(y.value, [30, 52], [0, 1], 'clamp'),
    transform: [{ translateY: interpolate(y.value, [30, 56], [10, 0], 'clamp') }],
  }));
  return (
    <View pointerEvents="box-none" style={[styles.bar, { height: top + BAR, paddingTop: top + 4 }]}>
      <Veil y={y} from={6} />
      <View style={styles.side}>{back && <RoundButton testID="back" icon="back" label={t('back')} onPress={goBack} />}</View>
      <Animated.View pointerEvents="none" style={[styles.name, small]} aria-hidden>
        <Txt kind="strong" numberOfLines={1} accessibilityRole="none">{title}</Txt>
      </Animated.View>
      <View style={[styles.side, styles.right]}>{right}</View>
    </View>
  );
}

/** A whole page: big title, then whatever comes under it. */
export function Page({ title, note, right, back, tucks, children, style }: Omit<Head, 'y'> & { note?: string; tucks?: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { y, onScroll } = usePage(tucks);
  const { bottom } = useSafeAreaInsets();
  const room = useTabRoom();
  return (
    <View style={styles.page}>
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={[styles.body, { paddingBottom: tucks ? room + 16 : bottom + 32 }, style]}>
        <PageTitle y={y} title={title} note={note} right={right} back={back} />
        {children}
      </Animated.ScrollView>
      <PageBar y={y} title={title} right={right} back={back} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.paper },
  body: { paddingHorizontal: 20, gap: 22, width: '100%', maxWidth: 620, alignSelf: 'center' },
  head: { transformOrigin: 'left bottom', gap: 2 },
  bar: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  veil: { position: 'absolute', left: 0, right: 0, top: 0, bottom: -18, backgroundImage: 'linear-gradient(rgba(242,242,247,0.97), rgba(242,242,247,0.94) 62%, rgba(242,242,247,0))' },
  side: { width: 88, flexDirection: 'row' },
  right: { justifyContent: 'flex-end' },
  name: { flex: 1, alignItems: 'center' },
});
