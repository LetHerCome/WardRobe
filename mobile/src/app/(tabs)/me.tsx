import { router } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { streak } from '@/lib/challenges';
import { useWords } from '@/lib/i18n';
import { insights } from '@/lib/insights';
import { usePremium } from '@/lib/premium';
import { useStore } from '@/lib/store';
import { countLooks } from '@/lib/style';
import type { Garment } from '@/lib/types';
import { Button, RoundButton } from '@/ui/Button';
import { CountUp } from '@/ui/CountUp';
import { GarmentImage } from '@/ui/Garment';
import { Tap } from '@/ui/Tap';
import { C } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

export default function Me() {
  const { t, number, percent, money, worn, color } = useWords();
  const insets = useSafeAreaInsets();
  const garments = useStore((s) => s.garments);
  const wears = useStore((s) => s.wears);
  const challengeDays = useStore((s) => s.challengeDays);
  const premium = usePremium((s) => s.active);
  const items = useMemo(() => Object.values(garments), [garments]);
  const data = useMemo(() => insights(items, wears, new Date()), [items, wears]);
  const looks = useMemo(() => countLooks(items), [items]);
  const days = streak(challengeDays, new Date());
  const open = (id: string) => router.push({ pathname: '/garment/[id]', params: { id } });

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.body, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <Txt kind="title">{t('numbers')}</Txt>
        <RoundButton testID="settings" icon="settings" label={t('settings')} size={44} onPress={() => router.push('/settings')} />
      </View>

      <View style={styles.hero}>
        <CountUp value={looks} format={number} kind="hero" color={C.ink} adjustsFontSizeToFit numberOfLines={1} style={styles.huge} />
        <Txt kind="heading" color={C.ink}>{t('possibleLooks')}</Txt>
        <Button testID="recap" icon="video" label={t('makeVideo')} onPress={() => router.push({ pathname: '/video', params: { style: 'recap' } })} style={styles.cta} />
      </View>

      <View style={styles.facts}>
        <Fact value={number(data.total)} label={t('clothes')} />
        <Fact value={percent(data.active)} label={t('activeShare')} />
        <Fact value={number(days)} label={t(days === 1 ? 'streakLabelOne' : 'streakLabel')} />
      </View>

      {data.palette.length > 0 && (
        <Section title={t('palette')}>
          <View style={styles.palette} accessible accessibilityLabel={data.palette.map((p) => `${color(p.name)} ${percent(p.share)}`).join(', ')}>
            {data.palette.map((p, i) => (
              <Animated.View key={p.name} entering={FadeInDown.delay(i * 50)} style={{ flex: p.share, backgroundColor: p.hex }} />
            ))}
          </View>
          <Txt kind="small" color={C.muted}>{data.palette.slice(0, 3).map((p) => `${color(p.name)} ${percent(p.share)}`).join(', ')}</Txt>
        </Section>
      )}

      {premium ? (
        <>
          <Section title={t('mostWorn')}>
            {data.mostWorn.length ? <Row items={data.mostWorn.map((x) => ({ garment: x.garment, note: worn(x.times) }))} onPress={open} /> : <Txt color={C.muted}>{t('noWears')}</Txt>}
          </Section>
          <Section title={t('forgotten')}>
            {data.forgotten.length ? (
              <Row items={data.forgotten.map((x) => ({ garment: x.garment, note: t('forgottenDays', { n: x.days }) }))} onPress={open} />
            ) : (
              <Txt color={C.muted}>{t('nothingForgotten')}</Txt>
            )}
          </Section>
          <Section title={t('bestValue')}>
            {data.bestValue.length ? <Row items={data.bestValue.map((x) => ({ garment: x.garment, note: t('perWear', { price: money(x.perWear) }) }))} onPress={open} /> : <Txt color={C.muted}>{t('noPrices')}</Txt>}
            {data.value > 0 && <Txt kind="strong">{t('value')}: {money(data.value)}</Txt>}
          </Section>
        </>
      ) : (
        items.length > 0 && (
          <View style={styles.locked}>
            <Txt kind="heading" color="#FFFFFF">{t('insightsTitle')}</Txt>
            <Txt color="#D5DED8">{t('insightsText')}</Txt>
            <Button kind="white" icon="star" label={t('unlock')} onPress={() => router.push('/premium')} style={styles.cta} />
          </View>
        )
      )}
    </ScrollView>
  );
}

const Fact = ({ value, label }: { value: string; label: string }) => (
  <View style={styles.fact} accessible accessibilityLabel={`${value} ${label}`}>
    <Txt kind="title">{value}</Txt>
    <Txt kind="small" color={C.muted}>{label}</Txt>
  </View>
);

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <View style={styles.section}>
    <Txt kind="heading">{title}</Txt>
    {children}
  </View>
);

function Row({ items, onPress }: { items: { garment: Garment; note: string }[]; onPress: (id: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.items}>
      {items.map(({ garment, note }) => (
        <Tap key={garment.id} accessibilityLabel={`${garment.name}, ${note}`} onPress={() => onPress(garment.id)} style={styles.item}>
          <View style={styles.card}>
            <GarmentImage image={garment.image} style={styles.picture} />
          </View>
          <Txt kind="small" color={C.muted} style={styles.note}>{note}</Txt>
        </Tap>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  body: { paddingHorizontal: 20, paddingBottom: 32, gap: 26, width: '100%', maxWidth: 620, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hero: { backgroundColor: '#CDE25A', borderRadius: 28, padding: 22 },
  huge: { fontSize: 128, lineHeight: 112, letterSpacing: -2 },
  cta: { marginTop: 18, alignSelf: 'flex-start' },
  facts: { flexDirection: 'row', gap: 16 },
  fact: { flex: 1, gap: 2 },
  section: { gap: 12 },
  palette: { height: 72, borderRadius: 22, overflow: 'hidden', flexDirection: 'row' },
  bleed: { marginHorizontal: -20 },
  items: { gap: 12, paddingHorizontal: 20 },
  item: { width: 116, gap: 8 },
  card: { height: 130, borderRadius: 22, backgroundColor: C.card, padding: 14 },
  picture: { flex: 1 },
  note: { textAlign: 'center' },
  locked: { backgroundColor: C.ink, borderRadius: 28, padding: 22, gap: 8 },
});
