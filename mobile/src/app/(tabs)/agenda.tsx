import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isOver, type Appointment } from '@/lib/agenda';
import { useWords } from '@/lib/i18n';
import { hasPhoneCalendar } from '@/lib/phoneCalendar';
import { useStore } from '@/lib/store';
import { showPhoneCalendar, useAgenda } from '@/lib/useAgenda';
import { useToday } from '@/lib/useToday';
import { Week } from '@/looks/Week';
import { AppointmentSheet, type Open } from '@/today/AppointmentSheet';
import { QuickLine } from '@/today/NextUp';
import { Button } from '@/ui/Button';
import { OutfitView } from '@/ui/Garment';
import { Icon } from '@/ui/Icon';
import { KIND_ICON } from '@/ui/kinds';
import { Tap } from '@/ui/Tap';
import { C } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

export default function Agenda() {
  const words = useWords();
  const { t } = words;
  const insets = useSafeAreaInsets();
  const looks = useStore((s) => s.looks);
  const garments = useStore((s) => s.garments);
  const connected = useStore((s) => s.phoneCalendar);
  const today = useToday();
  const { list } = useAgenda();
  const [open, setOpen] = useState<Open>(null);
  const now = new Date();

  const { days, busy } = useMemo(() => {
    const byDay = new Map<string, Appointment[]>();
    for (const a of list) if (a.day >= today) byDay.set(a.day, [...(byDay.get(a.day) ?? []), a]);
    return { days: [...byDay], busy: new Set(byDay.keys()) };
  }, [list, today]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.body, { paddingTop: insets.top + 8 }]}>
      <Txt kind="title">{t('agenda')}</Txt>
      <QuickLine onPress={() => setOpen('new')} />
      <Week busy={busy} />
      {days.length === 0 && (
        <View style={styles.none}>
          <Txt kind="heading">{t('noAppointments')}</Txt>
          <Txt color={C.muted}>{t('noAppointmentsText')}</Txt>
        </View>
      )}
      {days.map(([day, items]) => (
        <Animated.View key={day} layout={LinearTransition.duration(220)} style={styles.day}>
          <Txt kind="heading">{words.dayName(day, now)}</Txt>
          {items.map((a, i) => {
            const look = looks.find((l) => l.id === a.lookId);
            const over = isOver(a, now);
            return (
              <Animated.View key={a.id} entering={FadeInDown.delay(i * 40).duration(240)}>
                <Tap testID="appointment" to={0.985} accessibilityLabel={`${a.title}. ${words.when(a, now)}`} onPress={() => setOpen(a)} style={[styles.item, over && styles.over]}>
                  <View style={styles.hour}><Txt kind="strong">{a.time ? a.time.replace(/^0/, '') : '–'}</Txt></View>
                  <Icon name={KIND_ICON[a.kind]} size={20} color={C.accent} weight={1.7} />
                  <View style={styles.flex}>
                    <Txt kind="strong" numberOfLines={2}>{a.title}</Txt>
                    <Txt kind="small" color={C.muted} numberOfLines={1}>{look ? look.name : words.kind(a.kind)}</Txt>
                  </View>
                  {look ? <OutfitView outfit={look.outfit} wardrobe={garments} width={32} /> : !a.fromPhone && a.remind && !over ? <Icon name="bell" size={17} color={C.muted} /> : null}
                </Tap>
              </Animated.View>
            );
          })}
        </Animated.View>
      ))}
      {hasPhoneCalendar && !connected && (
        <View style={styles.connect}>
          <Txt kind="heading">{t('phoneCalendar')}</Txt>
          <Txt color={C.muted}>{t('phoneCalendarNote')}</Txt>
          <Button testID="connect-calendar" kind="quiet" icon="agenda" label={t('connect')} onPress={() => showPhoneCalendar(true, t('calendarDenied'), t('openSettings'))} style={styles.button} />
        </View>
      )}
      <AppointmentSheet
        open={open}
        onClose={() => setOpen(null)}
        onSuggest={Object.keys(garments).length > 1 ? (a) => router.navigate({ pathname: '/', params: { suggest: a.kind, what: a.title } }) : undefined}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  flex: { flex: 1 },
  body: { paddingHorizontal: 20, paddingBottom: 36, gap: 20, width: '100%', maxWidth: 620, alignSelf: 'center' },
  none: { gap: 6, paddingVertical: 14 },
  day: { gap: 8 },
  item: { minHeight: 68, borderRadius: 16, backgroundColor: C.card, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 8 },
  over: { opacity: 0.5 },
  hour: { width: 46 },
  connect: { borderTopWidth: 1, borderTopColor: C.line, paddingTop: 20, gap: 6 },
  button: { marginTop: 8 },
});
