import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { ambient } from '@/lib/ambients';
import { addDays, dayKey, fromDayKey } from '@/lib/days';
import { useWords } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { useToday } from '@/lib/useToday';
import { Button } from '@/ui/Button';
import { OutfitView } from '@/ui/Garment';
import { haptic } from '@/ui/haptics';
import { Icon } from '@/ui/Icon';
import { appear } from '@/ui/motion';
import { Sheet } from '@/ui/Sheet';
import { Tap } from '@/ui/Tap';
import { C, round, shine } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

import { LookTile } from './LookTile';

const open = (id: string) => router.push({ pathname: '/look/[id]', params: { id } });

/** Seven days from today, each with room for a look and a mark for every appointment. */
export function Week({ busy }: { busy: Set<string> }) {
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
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.week}>
        {week.map((d, i) => {
          const look = looks.find((l) => l.id === plan[d]);
          const date = fromDayKey(d);
          return (
            <Tap key={d} testID={`day-${i}`} to={0.94} accessibilityLabel={`${weekday(date, true)} ${date.getDate()}${look ? `, ${look.name}` : ''}`} onPress={() => (looks.length ? setDay(d) : router.navigate('/'))} style={styles.day}>
              <View style={[styles.slot, look ? shine(ambient(look.ambient).bg) : styles.free]}>
                {look ? (
                  <Animated.View key={look.id} entering={appear()}>
                    <OutfitView outfit={look.outfit} wardrobe={garments} width={58} />
                  </Animated.View>
                ) : (
                  <Icon name="plus" size={22} color={C.muted} />
                )}
              </View>
              <View style={styles.date}>
                <Txt kind="tiny" color={i ? C.muted : C.accent}>{i ? weekday(date) : t('today')}</Txt>
                <Txt kind="strong" color={i ? C.ink : C.accent}>{date.getDate()}</Txt>
              </View>
              <View style={[styles.dot, busy.has(d) && styles.busy]} />
            </Tap>
          );
        })}
      </ScrollView>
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
  flex: { flex: 1 },
  bleed: { marginHorizontal: -20, flexGrow: 0 },
  week: { gap: 10, paddingHorizontal: 20 },
  day: { alignItems: 'center', gap: 7 },
  slot: { width: 76, height: 116, ...round(24), alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  free: { backgroundColor: 'rgba(118,118,128,0.12)' },
  date: { alignItems: 'center', gap: 1 },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: -2 },
  busy: { backgroundColor: C.accent },
  sheet: { flexGrow: 0, marginHorizontal: -20 },
  options: { gap: 10, paddingBottom: 18, paddingHorizontal: 20 },
  pair: { flexDirection: 'row', gap: 10 },
});
