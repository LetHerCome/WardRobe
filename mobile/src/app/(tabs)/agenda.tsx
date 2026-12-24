import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { isOver, type Appointment } from '@/lib/agenda';
import { useWords } from '@/lib/i18n';
import { hasPhoneCalendar } from '@/lib/phoneCalendar';
import { useStore } from '@/lib/store';
import { showPhoneCalendar, useAgenda } from '@/lib/useAgenda';
import { useToday } from '@/lib/useToday';
import { Week } from '@/looks/Week';
import { AppointmentSheet, type Open } from '@/today/AppointmentSheet';
import { QuickLine } from '@/today/NextUp';
import { OutfitView } from '@/ui/Garment';
import { Icon } from '@/ui/Icon';
import { KIND_COLOR, KIND_ICON } from '@/ui/kinds';
import { Group, Row, Sign } from '@/ui/List';
import { fade } from '@/ui/motion';
import { Page } from '@/ui/Page';
import { Empty } from '@/ui/Screen';
import { Tap } from '@/ui/Tap';
import { C } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

export default function Agenda() {
  const words = useWords();
  const { t } = words;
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
    <Page tucks title={t('agenda')}>
      <QuickLine onPress={() => setOpen('new')} />
      <Week busy={busy} />
      {days.length === 0 && <Empty icon="agenda" title={t('noAppointments')} text={t('noAppointmentsText')} />}
      {days.map(([day, items]) => (
        <Animated.View key={day} entering={fade(240)} layout={LinearTransition.duration(240)}>
          <Group title={words.dayName(day, now)} inset={67}>
            {items.map((a) => {
              const look = looks.find((l) => l.id === a.lookId);
              const over = isOver(a, now);
              return (
                <Tap key={a.id} testID="appointment" to={0.985} accessibilityLabel={`${a.title}. ${words.when(a, now)}`} onPress={() => setOpen(a)} style={[styles.item, over && styles.over]}>
                  <Sign icon={KIND_ICON[a.kind]} tint={KIND_COLOR[a.kind]} size={38} />
                  <View style={styles.flex}>
                    <Txt kind="strong" numberOfLines={2}>{a.title}</Txt>
                    <Txt kind="small" color={C.muted} numberOfLines={1}>{look ? look.name : words.kind(a.kind)}</Txt>
                  </View>
                  {look && <OutfitView outfit={look.outfit} wardrobe={garments} width={30} />}
                  <View style={styles.hour}>
                    {!!a.time && <Txt kind="strong" style={styles.time}>{a.time.replace(/^0/, '')}</Txt>}
                    {!a.fromPhone && a.remind && !over && <Icon name="bell" size={14} color={C.muted} weight={1.9} />}
                  </View>
                </Tap>
              );
            })}
          </Group>
        </Animated.View>
      ))}
      {hasPhoneCalendar && !connected && (
        <Group note={t('phoneCalendarNote')}>
          <Row testID="connect-calendar" icon="agenda" tint="#D23B3B" label={t('phoneCalendar')} value={t('connect')} onPress={() => showPhoneCalendar(true, t('calendarDenied'), t('openSettings'))} />
        </Group>
      )}
      <AppointmentSheet
        open={open}
        onClose={() => setOpen(null)}
        onSuggest={Object.keys(garments).length > 1 ? (a) => router.navigate({ pathname: '/', params: { suggest: a.kind, what: a.title } }) : undefined}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 1 },
  item: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 16, paddingVertical: 10 },
  over: { opacity: 0.45 },
  hour: { alignItems: 'flex-end', gap: 4 },
  time: { fontVariant: ['tabular-nums'] },
});
