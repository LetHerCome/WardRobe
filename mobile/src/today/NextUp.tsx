import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeOutUp, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';

import { upcoming, type Appointment } from '@/lib/agenda';
import { useWords } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { OutfitView } from '@/ui/Garment';
import { Glass } from '@/ui/Glass';
import { Icon, type IconName } from '@/ui/Icon';
import { KIND_COLOR, KIND_ICON } from '@/ui/kinds';
import { Sign } from '@/ui/List';
import { drop } from '@/ui/motion';
import { Tap } from '@/ui/Tap';
import { C, LIFT, round } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

const TALL = 64;

/** A strip of glass above the tabs, one thing at a time: the next appointments, today's challenge, the favourite looks. */
export function NextUp({ list, challenge, dark, onOpen, onNew }: {
  list: Appointment[];
  challenge?: { text: string; note: string; won: boolean; onPress: () => void };
  dark: boolean;
  onOpen: (a: Appointment) => void;
  onNew: () => void;
}) {
  const words = useWords();
  const { t } = words;
  const looks = useStore((s) => s.looks);
  const garments = useStore((s) => s.garments);
  const [width, setWidth] = useState(0);
  const x = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    x.value = e.contentOffset.x;
  });
  const now = new Date();
  const next = upcoming(list, now).slice(0, 4);
  const favourites = looks.slice(0, 8);
  const pages: { key: string; page: ReactNode }[] = [
    ...(next.length ? [] : [{ key: 'none', page: <Page icon="agenda" tint={C.accent} title={t('noAppointments')} text={<Examples dark={dark} />} label={`${t('noAppointments')}. ${t('quickHelp')}`} dark={dark} onPress={onNew} /> }]),
    ...next.map((a) => {
      const look = looks.find((l) => l.id === a.lookId);
      return {
        key: a.id,
        page: (
          <Page testID="next-up" icon={KIND_ICON[a.kind]} tint={KIND_COLOR[a.kind]} title={a.title} text={words.when(a, now)} dark={dark} onPress={() => onOpen(a)}>
            {look && <View style={styles.look}><OutfitView outfit={look.outfit} wardrobe={garments} width={27} /></View>}
          </Page>
        ),
      };
    }),
    ...(challenge ? [{ key: 'challenge', page: <Page testID="challenge" icon={challenge.won ? 'check' : 'star'} tint={challenge.won ? C.on : '#E08A00'} title={capital(challenge.text)} text={challenge.note} dark={dark} onPress={challenge.onPress} /> }] : []),
    ...(favourites.length
      ? [{
          key: 'looks',
          page: (
            <View style={styles.favourites}>
              {favourites.slice(0, Math.floor((width - 16) / 46)).map((l) => (
                <Tap key={l.id} accessibilityLabel={l.name} to={0.88} onPress={() => router.push({ pathname: '/look/[id]', params: { id: l.id } })} style={styles.mini}>
                  <OutfitView outfit={l.outfit} wardrobe={garments} width={28} />
                </Tap>
              ))}
            </View>
          ),
        }]
      : []),
  ];

  return (
    <View style={styles.place}>
      <Glass radius={TALL / 2} dark={dark} style={styles.bar}>
        <View style={styles.pages} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {width > 0 && (
            <Animated.ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={16}>
              {pages.map(({ key, page }, i) => <Turning key={key} x={x} at={i} width={width}>{page}</Turning>)}
            </Animated.ScrollView>
          )}
          {pages.length > 1 && width > 0 && (
            <View pointerEvents="none" style={styles.dots}>
              {pages.map(({ key }, i) => <Dot key={key} x={x} at={i} width={width} color={dark ? '#FFFFFF' : C.ink} />)}
            </View>
          )}
        </View>
        <Tap testID="quick" accessibilityLabel={t('quick')} to={0.86} onPress={onNew} style={[styles.plus, dark && styles.plusDark]}>
          <Icon name="plus" size={22} color={dark ? C.ink : '#FFFFFF'} weight={2.4} />
        </Tap>
      </Glass>
    </View>
  );
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** One page of the strip. It fades and draws in while it leaves. */
function Turning({ x, at, width, children }: { x: SharedValue<number>; at: number; width: number; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const far = Math.min(1, Math.abs(x.value / width - at));
    return { opacity: interpolate(far, [0, 0.75], [1, 0], 'clamp'), transform: [{ scale: 1 - far * 0.08 }] };
  });
  return <Animated.View style={[{ width, height: TALL }, style]}>{children}</Animated.View>;
}

function Dot({ x, at, width, color }: { x: SharedValue<number>; at: number; width: number; color: string }) {
  const style = useAnimatedStyle(() => {
    const near = 1 - Math.min(1, Math.abs(x.value / width - at));
    return { width: 4 + near * 8, opacity: 0.28 + near * 0.55 };
  });
  return <Animated.View style={[styles.dot, { backgroundColor: color }, style]} />;
}

function Page({ icon, tint, title, text, label, dark, onPress, children, testID }: { icon: IconName; tint: string; title: string; text: ReactNode; label?: string; dark: boolean; onPress: () => void; children?: ReactNode; testID?: string }) {
  return (
    <Tap testID={testID} to={0.97} accessibilityLabel={label ?? `${title}. ${typeof text === 'string' ? text : ''}`} onPress={onPress} style={styles.page}>
      <Sign icon={icon} tint={tint} size={40} />
      <View style={styles.words}>
        <Txt kind="strong" color={dark ? '#FFFFFF' : C.ink} numberOfLines={1} style={styles.name}>{title}</Txt>
        {typeof text === 'string' ? <Txt kind="small" color={dark ? 'rgba(255,255,255,0.82)' : '#55555B'} numberOfLines={1}>{text}</Txt> : text}
      </View>
      {children}
    </Tap>
  );
}

/** Where an appointment is written. */
export function QuickLine({ onPress }: { onPress: () => void }) {
  const { t } = useWords();
  return (
    <Tap testID="quick" to={0.985} accessibilityLabel={t('quick')} onPress={onPress} style={styles.quick}>
      <Icon name="pencil" size={19} color={C.muted} />
      <Examples body />
      <View style={[styles.plus, styles.plusSmall]}><Icon name="plus" size={18} color="#FFFFFF" weight={2.4} /></View>
    </Tap>
  );
}

/** One after the other, things people really write. */
function Examples({ body, dark }: { body?: boolean; dark?: boolean }) {
  const { t } = useWords();
  const [at, setAt] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setAt((n) => (n + 1) % 4), 4200);
    return () => clearInterval(timer);
  }, []);
  const example = t((['quick1', 'quick2', 'quick3', 'quick4'] as const)[at]!);
  return (
    <View style={body ? styles.example : styles.exampleSmall}>
      <Animated.View key={at} entering={drop(360)} exiting={FadeOutUp.duration(260)} style={styles.line}>
        <Txt kind={body ? 'body' : 'small'} color={dark ? 'rgba(255,255,255,0.82)' : body ? C.muted : '#55555B'} numberOfLines={1}>{body ? example : `«${example}»`}</Txt>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  place: { paddingHorizontal: 16, width: '100%', maxWidth: 452, alignSelf: 'center' },
  bar: { height: TALL, flexDirection: 'row', alignItems: 'center', paddingRight: 9 },
  pages: { flex: 1, height: TALL, overflow: 'hidden', borderTopLeftRadius: TALL / 2, borderBottomLeftRadius: TALL / 2 },
  page: { height: TALL, flexDirection: 'row', alignItems: 'center', gap: 11, paddingLeft: 14, paddingRight: 10, paddingBottom: 3 },
  words: { flex: 1 },
  name: { fontSize: 16, lineHeight: 20 },
  look: { height: 50, justifyContent: 'center' },
  favourites: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 16 },
  mini: { width: 42, height: 58, alignItems: 'center', justifyContent: 'center' },
  dots: { position: 'absolute', left: 0, right: 0, bottom: 5, flexDirection: 'row', justifyContent: 'center', gap: 4 },
  dot: { height: 4, borderRadius: 2 },
  plus: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  plusDark: { backgroundColor: '#FFFFFF' },
  plusSmall: { width: 36, height: 36, borderRadius: 18 },
  quick: { height: 52, ...round(26), backgroundColor: C.card, ...LIFT, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 18, paddingRight: 8 },
  example: { flex: 1, height: 24, overflow: 'hidden' },
  exampleSmall: { height: 18, overflow: 'hidden' },
  line: { position: 'absolute', left: 0, right: 0 },
});
