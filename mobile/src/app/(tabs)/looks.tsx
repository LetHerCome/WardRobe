import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ambient } from '@/lib/ambients';
import { addDays, dayKey, fromDayKey } from '@/lib/days';
import { useWords } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { useToday } from '@/lib/useToday';
import { LookTile } from '@/looks/LookTile';
import { Button } from '@/ui/Button';
import { OutfitView } from '@/ui/Garment';
import { haptic } from '@/ui/haptics';
import { Icon } from '@/ui/Icon';
import { Empty } from '@/ui/Screen';
import { Sheet } from '@/ui/Sheet';
import { Tap } from '@/ui/Tap';
import { C } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

const open = (id: string) => router.push({ pathname: '/look/[id]', params: { id } });

export default function Looks() {
  const { t, number } = useWords();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const looks = useStore((s) => s.looks);
  const garments = useStore((s) => s.garments);
  const columns = Math.max(2, Math.floor(width / 210));
  const tile = (width - 32 - (columns - 1) * 12) / columns;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <Txt kind="title">{t('looks')}</Txt>
        <Txt kind="heading" color={C.muted}>{number(looks.length)}</Txt>
      </View>
      {looks.length === 0 ? (
        <Empty title={t('emptyLooksTitle')} text={t('emptyLooks')}>
          <Button icon="hanger" label={t('goRoom')} onPress={() => router.navigate('/')} />
        </Empty>
      ) : (
        <FlatList
          key={columns}
          data={looks}
          numColumns={columns}
          keyExtractor={(l) => l.id}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.body}
          initialNumToRender={6}
          ListHeaderComponent={<Week />}
          renderItem={({ item, index }) => (
            <Animated.View entering={index < 8 ? FadeInDown.delay(index * 45).springify().damping(15).stiffness(180) : undefined}>
              <LookTile testID={`look-${index}`} look={item} wardrobe={garments} width={tile} onPress={open} />
            </Animated.View>
          )}
        />
      )}
    </View>
  );
}

/** Seven days from today, each with room for a look. */
function Week() {
  const { t, weekday } = useWords();
  const looks = useStore((s) => s.looks);
  const garments = useStore((s) => s.garments);
  const plan = useStore((s) => s.plan);
  const planLook = useStore((s) => s.planLook);
  const today = useToday();
  const [day, setDay] = useState<string | null>(null);
  // The sheet keeps its title while it slides away.
  const [last, setLast] = useState(today);
  if (day && day !== last) setLast(day);
  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => dayKey(addDays(fromDayKey(today), i))), [today]);

  const choose = useCallback((id: string) => {
    planLook(last, id);
    setDay(null);
    haptic.thud();
  }, [last, planLook]);
  const planned = looks.find((l) => l.id === plan[last]);

  return (
    <>
      <View style={styles.section}>
        <Txt kind="heading">{t('week')}</Txt>
        {!Object.keys(plan).some((d) => d >= today) && <Txt kind="small" color={C.muted}>{t('planHint')}</Txt>}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.week}>
        {week.map((d, i) => {
          const look = looks.find((l) => l.id === plan[d]);
          const date = fromDayKey(d);
          return (
            <Tap key={d} testID={`day-${i}`} to={0.92} accessibilityLabel={`${weekday(date, true)} ${date.getDate()}${look ? `, ${look.name}` : ''}`} onPress={() => setDay(d)} style={styles.day}>
              <View style={[styles.slot, look ? { backgroundColor: ambient(look.ambient).bg } : styles.free]}>
                {look ? (
                  <Animated.View key={look.id} entering={ZoomIn.springify().damping(12).stiffness(200)}>
                    <OutfitView outfit={look.outfit} wardrobe={garments} width={58} />
                  </Animated.View>
                ) : (
                  <Icon name="plus" size={22} color={C.muted} />
                )}
              </View>
              <Txt kind="small" color={i ? C.muted : C.ink}>{i ? `${weekday(date)} ${date.getDate()}` : t('today')}</Txt>
            </Tap>
          );
        })}
      </ScrollView>
      <View style={styles.section}>
        <Txt kind="heading">{t('myLooks')}</Txt>
      </View>
      <Sheet open={!!day} onClose={() => setDay(null)} closeLabel={t('close')} title={t('planFor', { day: last === today ? t('today').toLowerCase() : weekday(fromDayKey(last), true) })}>
        <FlatList
          horizontal
          data={looks}
          keyExtractor={(l) => l.id}
          showsHorizontalScrollIndicator={false}
          initialNumToRender={4}
          style={styles.sheet}
          contentContainerStyle={styles.options}
          renderItem={({ item, index }) => <LookTile testID={`plan-${index}`} look={item} wardrobe={garments} width={136} on={planned?.id === item.id} onPress={choose} />}
        />
        {planned && (
          <View style={styles.pair}>
            <Button
              kind="quiet"
              label={t('noPlan')}
              style={styles.flex}
              onPress={() => {
                planLook(last, undefined);
                setDay(null);
              }}
            />
            <Button
              label={t('openLook')}
              style={styles.flex}
              onPress={() => {
                setDay(null);
                open(planned.id);
              }}
            />
          </View>
        )}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'baseline', gap: 10, paddingHorizontal: 20 },
  body: { paddingBottom: 32, paddingHorizontal: 16, rowGap: 18 },
  row: { gap: 12 },
  section: { paddingHorizontal: 4, paddingTop: 22, paddingBottom: 12, gap: 2 },
  bleed: { marginHorizontal: -16 },
  week: { gap: 10, paddingHorizontal: 16 },
  day: { alignItems: 'center', gap: 6 },
  slot: { width: 78, height: 116, borderRadius: 20, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  free: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#B4BFB8' },
  sheet: { flexGrow: 0, marginHorizontal: -20 },
  options: { gap: 10, paddingBottom: 18, paddingHorizontal: 20 },
  pair: { flexDirection: 'row', gap: 10 },
});
