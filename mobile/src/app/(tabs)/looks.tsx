import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ambient } from '@/lib/ambients';
import { addDays, dayKey } from '@/lib/days';
import { useWords } from '@/lib/i18n';
import { useStore } from '@/lib/store';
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

export default function Looks() {
  const { t, weekday, number } = useWords();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const looks = useStore((s) => s.looks);
  const garments = useStore((s) => s.garments);
  const plan = useStore((s) => s.plan);
  const planLook = useStore((s) => s.planLook);
  const [day, setDay] = useState<Date | null>(null);
  // The sheet keeps its title while it slides away.
  const [last, setLast] = useState(new Date());
  if (day && day !== last) setLast(day);

  const today = dayKey(new Date());
  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(new Date(), i)), [today]); // eslint-disable-line react-hooks/exhaustive-deps
  const columns = Math.max(2, Math.floor(width / 210));
  const tile = (width - 32 - (columns - 1) * 12) / columns;
  const open = (id: string) => router.push({ pathname: '/look/[id]', params: { id } });

  const choose = (id: string | undefined) => {
    planLook(dayKey(last), id);
    setDay(null);
    if (id) haptic.thud();
  };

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
        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.section}>
            <Txt kind="heading">{t('week')}</Txt>
            {!Object.keys(plan).some((d) => d >= today) && <Txt kind="small" color={C.muted}>{t('planHint')}</Txt>}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.week}>
            {week.map((d, i) => {
              const look = looks.find((l) => l.id === plan[dayKey(d)]);
              return (
                <Tap key={dayKey(d)} testID={`day-${i}`} to={0.92} accessibilityLabel={`${weekday(d, true)} ${d.getDate()}${look ? `, ${look.name}` : ''}`} onPress={() => (look ? open(look.id) : setDay(d))} onLongPress={() => setDay(d)} style={styles.day}>
                  <View style={[styles.slot, look ? { backgroundColor: ambient(look.ambient).bg } : styles.free]}>
                    {look ? (
                      <Animated.View key={look.id} entering={ZoomIn.springify().damping(12).stiffness(200)}>
                        <OutfitView outfit={look.outfit} wardrobe={garments} width={58} />
                      </Animated.View>
                    ) : (
                      <Icon name="plus" size={22} color={C.muted} />
                    )}
                  </View>
                  <Txt kind="small" color={i ? C.muted : C.ink}>{i ? `${weekday(d)} ${d.getDate()}` : t('today')}</Txt>
                </Tap>
              );
            })}
          </ScrollView>
          <View style={styles.section}>
            <Txt kind="heading">{t('myLooks')}</Txt>
          </View>
          <View style={styles.grid}>
            {looks.map((l, i) => (
              <Animated.View key={l.id} entering={FadeInDown.delay(Math.min(i, 8) * 45).springify().damping(15).stiffness(180)}>
                <LookTile testID={`look-${i}`} look={l} wardrobe={garments} width={tile} onPress={() => open(l.id)} />
              </Animated.View>
            ))}
          </View>
        </ScrollView>
      )}
      <Sheet open={!!day} onClose={() => setDay(null)} closeLabel={t('close')} title={t('planFor', { day: dayKey(last) === today ? t('today').toLowerCase() : weekday(last, true) })}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.options}>
          {looks.map((l, i) => (
            <LookTile key={l.id} testID={`plan-${i}`} look={l} wardrobe={garments} width={136} on={plan[dayKey(last)] === l.id} onPress={() => choose(l.id)} />
          ))}
        </ScrollView>
        {plan[dayKey(last)] && <Button kind="quiet" label={t('noPlan')} onPress={() => choose(undefined)} />}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  header: { flexDirection: 'row', alignItems: 'baseline', gap: 10, paddingHorizontal: 20 },
  body: { paddingBottom: 32 },
  section: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 12, gap: 2 },
  week: { gap: 10, paddingHorizontal: 16 },
  day: { alignItems: 'center', gap: 6 },
  slot: { width: 78, height: 116, borderRadius: 20, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  free: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#B4BFB8' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: 16, rowGap: 18 },
  options: { gap: 10, paddingBottom: 18 },
});
