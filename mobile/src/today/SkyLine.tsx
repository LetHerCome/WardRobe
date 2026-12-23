import { useEffect, useMemo, useState } from 'react';
import { AppState, FlatList, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { findCities, type City } from '@/lib/cities';
import { useWords } from '@/lib/i18n';
import { locate } from '@/lib/locate';
import { hasServer } from '@/lib/server';
import { readToday, type Sky, type Today } from '@/lib/sky';
import { useStore } from '@/lib/store';
import { madeUp, refreshForecast, useForecast } from '@/lib/weather';
import { Button } from '@/ui/Button';
import { Input } from '@/ui/Field';
import { Icon } from '@/ui/Icon';
import { rise } from '@/ui/motion';
import { Rolling } from '@/ui/Rolling';
import { Sheet } from '@/ui/Sheet';
import { Tap } from '@/ui/Tap';
import { C, round } from '@/ui/theme';
import { toast } from '@/ui/Toast';
import { Txt } from '@/ui/Txt';

/** Today's weather, asked again whenever the app comes back. */
export function useSky(): Today | null {
  const place = useStore((s) => s.place);
  const kept = useStore((s) => s.forecast);
  const live = useForecast();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const look = () => {
      setNow(new Date());
      void refreshForecast();
    };
    look();
    const listener = AppState.addEventListener('change', (state) => state === 'active' && look());
    const timer = setInterval(look, 600000);
    return () => {
      listener.remove();
      clearInterval(timer);
    };
  }, [place]);
  const hours = live.hours.length ? live.hours : kept && place && kept.for === `${place.lat},${place.lon}` ? kept.hours : [];
  return useMemo(() => readToday(hours, now), [hours, now]);
}

const signOf = (sky: Sky, hour: number) => (sky === 'clear' && (hour < 7 || hour >= 20) ? 'moon' : sky);

/** The day and its sky, in two lines at the top of the home. */
export function SkyLine({ today, ink }: { today: Today | null; ink: string }) {
  const words = useWords();
  const { t } = words;
  const place = useStore((s) => s.place);
  const failed = useForecast((s) => s.failed);
  const [open, setOpen] = useState(false);
  const says = today && words.sky(today);
  const can = hasServer || madeUp;
  const date = words.longDay(new Date());

  return (
    <>
      <Tap testID="sky" to={0.985} disabled={!can} accessibilityLabel={says ? `${date}. ${says.title}. ${says.detail} ${says.wear}` : date} onPress={() => setOpen(true)} style={[styles.box, can && styles.whole]}>
        <Txt kind="label" color={ink} style={styles.date}>{date}</Txt>
        {says ? (
          <Animated.View entering={FadeIn.duration(320)} style={styles.now}>
            <Rolling text={`${today.temp}°`} size={58} color={ink} weight="light" />
            <View style={styles.lines}>
              <View style={styles.title}>
                <Icon name={signOf(today.sky, new Date().getHours())} size={18} color={ink} weight={2} />
                <Txt kind="strong" color={ink} numberOfLines={1} style={styles.shrink}>{says.name}</Txt>
              </View>
              <Txt kind="small" color={ink} numberOfLines={2} style={styles.soft}>{says.detail} {says.wear}</Txt>
            </View>
          </Animated.View>
        ) : (
          can && (
            <View style={styles.ask}>
              <Icon name="pin" size={16} color={ink} weight={2} />
              <Txt kind="sub" color={ink}>{t(place && failed ? 'weatherOff' : 'choosePlace')}</Txt>
            </View>
          )
        )}
      </Tap>
      <SkySheet open={open} onClose={() => setOpen(false)} today={today} />
    </>
  );
}

function SkySheet({ open, onClose, today }: { open: boolean; onClose: () => void; today: Today | null }) {
  const { t } = useWords();
  const place = useStore((s) => s.place);
  const [changing, setChanging] = useState(false);
  const asking = changing || !today;
  return (
    <Sheet open={open} onClose={() => { onClose(); setChanging(false); }} closeLabel={t('close')} title={asking ? t('placeTitle') : t('nextHours')}>
      {asking ? (
        <Places onDone={() => { setChanging(false); onClose(); }} />
      ) : (
        <View style={styles.sheet}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.hours}>
            {today.hours.map((h, i) => (
              <Animated.View key={i} entering={i < 9 ? rise(i, 60) : undefined} style={styles.hour}>
                <Txt kind="label" color={i ? C.muted : C.ink}>{i ? h.hour : t('nowHour')}</Txt>
                <Icon name={signOf(h.sky, h.hour)} size={25} color={C.ink} weight={1.6} />
                <Txt kind="strong" style={styles.temp}>{h.temp}°</Txt>
              </Animated.View>
            ))}
          </ScrollView>
          <Txt kind="small" color={C.muted}>{t(madeUp ? 'weatherExample' : 'weatherCredit')}</Txt>
          {!madeUp && <Button kind="quiet" icon="pin" label={place?.name ?? t('choosePlace')} onPress={() => setChanging(true)} />}
        </View>
      )}
    </Sheet>
  );
}

function Places({ onDone }: { onDone: () => void }) {
  const { t } = useWords();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const found = findCities(text);
  const choose = (place: City) => {
    useStore.getState().set({ place });
    onDone();
  };
  const here = async () => {
    setBusy(true);
    const place = await locate();
    setBusy(false);
    if (place) choose(place);
    else toast(t('placeDenied'));
  };
  return (
    <View style={styles.sheet}>
      <Button testID="use-place" icon="pin" label={t('usePlace')} busy={busy} onPress={here} />
      <Txt kind="small" color={C.muted}>{t('placeNote')}</Txt>
      <Input value={text} onChangeText={setText} placeholder={t('searchCity')} accessibilityLabel={t('searchCity')} autoCorrect={false} />
      <FlatList
        data={found}
        keyExtractor={(c) => c.name}
        keyboardShouldPersistTaps="handled"
        style={styles.cities}
        ListEmptyComponent={<Txt color={C.muted}>{t('noCity')}</Txt>}
        renderItem={({ item }) => (
          <Tap to={0.98} accessibilityLabel={item.name} onPress={() => choose(item)} style={styles.city}>
            <Txt>{item.name}</Txt>
          </Tap>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1 },
  // The person does not move when the weather arrives.
  whole: { minHeight: 86 },
  date: { opacity: 0.86 },
  now: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  lines: { flex: 1, gap: 1 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  shrink: { flexShrink: 1 },
  soft: { opacity: 0.9 },
  ask: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 34 },
  sheet: { gap: 14, flexShrink: 1 },
  bleed: { marginHorizontal: -20 },
  hours: { gap: 4, paddingHorizontal: 16 },
  hour: { alignItems: 'center', gap: 10, width: 54, paddingVertical: 14, backgroundColor: C.card, ...round(18) },
  temp: { marginLeft: 5 },
  cities: { height: 240, flexShrink: 1, backgroundColor: C.card, ...round(20), paddingHorizontal: 16 },
  city: { minHeight: 50, justifyContent: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
});
