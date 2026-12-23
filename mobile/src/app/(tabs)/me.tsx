import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { streak } from '@/lib/challenges';
import { useWords } from '@/lib/i18n';
import { insights } from '@/lib/insights';
import { usePremium } from '@/lib/premium';
import { useStore } from '@/lib/store';
import { countLooks } from '@/lib/style';
import type { Garment } from '@/lib/types';
import { Button, RoundButton } from '@/ui/Button';
import { GarmentImage } from '@/ui/Garment';
import { Icon, type IconName } from '@/ui/Icon';
import { Sign } from '@/ui/List';
import { rise } from '@/ui/motion';
import { Page } from '@/ui/Page';
import { Rolling } from '@/ui/Rolling';
import { Tap } from '@/ui/Tap';
import { C, LIFT, round } from '@/ui/theme';
import { Txt } from '@/ui/Txt';
import { ZoomTap } from '@/ui/Zoom';

export default function Me() {
  const { t, number, percent, money, worn, color } = useWords();
  const garments = useStore((s) => s.garments);
  const wears = useStore((s) => s.wears);
  const challengeDays = useStore((s) => s.challengeDays);
  const premium = usePremium((s) => s.active);
  const items = useMemo(() => Object.values(garments), [garments]);
  const data = useMemo(() => insights(items, wears, new Date()), [items, wears]);
  const looks = useMemo(() => countLooks(items), [items]);
  const days = streak(challengeDays, new Date());
  const [room, setRoom] = useState(0);
  // The number rolls up from zero every time somebody comes to look at it.
  const [shown, setShown] = useState(false);
  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => setShown(true), 120);
      return () => {
        clearTimeout(timer);
        setShown(false);
      };
    }, []),
  );

  const count = number(looks);

  return (
    <Page tucks title={t('numbers')} right={<RoundButton testID="settings" icon="settings" label={t('settings')} onPress={() => router.push('/settings')} />}>
      <View style={styles.hero}>
        <View onLayout={(e) => setRoom(e.nativeEvent.layout.width)}>
          {room > 0 && <Rolling text={shown ? count : count.replace(/\d/g, '0')} size={Math.min(84, room / (count.length * 0.62))} color={C.ink} />}
        </View>
        <Txt kind="heading" color={C.muted} style={styles.what}>{t('possibleLooks')}</Txt>
        <Button testID="recap" kind="accent" icon="video" label={t('makeVideo')} onPress={() => router.push({ pathname: '/video', params: { style: 'recap' } })} style={styles.cta} />
      </View>

      <View style={styles.facts}>
        <Fact icon="closet" tint={C.accent} value={number(data.total)} label={t('clothes')} />
        <Fact icon="agenda" tint="#2F6FD6" value={percent(data.active)} label={t('activeShare')} />
        <Fact icon="star" tint="#E08A00" value={number(days)} label={t(days === 1 ? 'streakLabelOne' : 'streakLabel')} />
      </View>

      {data.palette.length > 0 && (
        <Section title={t('palette')}>
          <View style={styles.palette} accessible accessibilityLabel={data.palette.map((p) => `${color(p.name)} ${percent(p.share)}`).join(', ')}>
            {data.palette.map((p, i) => (
              <Animated.View key={p.name} entering={rise(i)} style={[styles.colour, { flex: p.share, backgroundColor: p.hex }]} />
            ))}
          </View>
          <Txt kind="small" color={C.muted}>{data.palette.slice(0, 3).map((p) => `${color(p.name)} ${percent(p.share)}`).join(', ')}</Txt>
        </Section>
      )}

      {premium ? (
        <>
          <Section title={t('mostWorn')}>
            {data.mostWorn.length ? <Shelf name="worn" items={data.mostWorn.map((x) => ({ garment: x.garment, note: worn(x.times) }))} /> : <Txt kind="sub" color={C.muted}>{t('noWears')}</Txt>}
          </Section>
          <Section title={t('forgotten')}>
            {data.forgotten.length ? <Shelf name="forgotten" items={data.forgotten.map((x) => ({ garment: x.garment, note: t('forgottenDays', { n: x.days }) }))} /> : <Txt kind="sub" color={C.muted}>{t('nothingForgotten')}</Txt>}
          </Section>
          <Section title={t('bestValue')}>
            {data.bestValue.length ? <Shelf name="value" items={data.bestValue.map((x) => ({ garment: x.garment, note: t('perWear', { price: money(x.perWear) }) }))} /> : <Txt kind="sub" color={C.muted}>{t('noPrices')}</Txt>}
            {data.value > 0 && <Txt kind="strong">{t('value')}: {money(data.value)}</Txt>}
          </Section>
        </>
      ) : (
        items.length > 0 && (
          <Tap testID="insights" to={0.98} accessibilityLabel={`${t('insightsTitle')} ${t('insightsText')}`} onPress={() => router.push('/premium')} style={styles.locked}>
            <Sign icon="star" tint="#B08A4E" size={44} />
            <View style={styles.pitch}>
              <Txt kind="strong" color="#FFFFFF">{t('insightsTitle')}</Txt>
              <Txt kind="small" color="#C9C9D0">{t('insightsText')}</Txt>
            </View>
            <Icon name="next" size={18} color="#8E8E96" weight={2.4} />
          </Tap>
        )
      )}
    </Page>
  );
}

const Fact = ({ icon, tint, value, label }: { icon: IconName; tint: string; value: string; label: string }) => (
  <View style={styles.fact} accessible accessibilityLabel={`${value} ${label}`}>
    <Icon name={icon} size={22} color={tint} weight={1.9} />
    <Txt kind="heading" style={styles.value}>{value}</Txt>
    <Txt kind="small" color={C.muted}>{label}</Txt>
  </View>
);

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <View style={styles.section}>
    <Txt kind="heading">{title}</Txt>
    {children}
  </View>
);

/** The same garment can be on two shelves: `name` keeps their tiles apart. */
function Shelf({ items, name }: { items: { garment: Garment; note: string }[]; name: string }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.items}>
      {items.map(({ garment, note }) => (
        <View key={garment.id} style={styles.item}>
          <ZoomTap id={`${name}-${garment.id}`} radius={24} accessibilityLabel={`${garment.name}, ${note}`} onPress={() => router.push({ pathname: '/garment/[id]', params: { id: garment.id } })} style={styles.card}>
            <GarmentImage image={garment.image} style={styles.picture} />
          </ZoomTap>
          <Txt kind="small" color={C.muted} style={styles.note}>{note}</Txt>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: C.card, ...round(32), ...LIFT, padding: 22 },
  what: { marginTop: -2 },
  cta: { marginTop: 20 },
  facts: { flexDirection: 'row', gap: 10 },
  fact: { flex: 1, backgroundColor: C.card, ...round(24), padding: 14, gap: 2 },
  value: { marginTop: 8 },
  section: { gap: 12 },
  palette: { height: 76, flexDirection: 'row', gap: 4 },
  colour: { ...round(14), boxShadow: 'inset 0 0 0 0.75px rgba(17,17,20,0.1)' },
  bleed: { marginHorizontal: -20, flexGrow: 0 },
  items: { gap: 12, paddingHorizontal: 20, paddingBottom: 2 },
  item: { width: 118, gap: 8 },
  card: { height: 136, ...round(24), backgroundColor: C.card, padding: 14 },
  picture: { flex: 1 },
  note: { textAlign: 'center' },
  locked: { backgroundColor: '#1C1C22', ...round(28), padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 },
  pitch: { flex: 1, gap: 3 },
});
