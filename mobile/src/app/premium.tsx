import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AMBIENTS } from '@/lib/ambients';
import { useWords } from '@/lib/i18n';
import { TERMS } from '@/lib/links';
import { buy, DEMO, loadPlans, restorePurchases, usePremium, type Plan } from '@/lib/premium';
import { PERSON } from '@/lib/layout';
import { buildReel, HEIGHT, WIDTH } from '@/lib/reel';
import { useStore } from '@/lib/store';
import { seeded, shuffle } from '@/lib/style';
import { useDressed } from '@/lib/tailor';
import type { Outfit } from '@/lib/types';
import { Button, RoundButton } from '@/ui/Button';
import { Clock } from '@/ui/Clock';
import { haptic } from '@/ui/haptics';
import { Icon } from '@/ui/Icon';
import { rise } from '@/ui/motion';
import { goBack } from '@/ui/Screen';
import { Tap } from '@/ui/Tap';
import { C, round, shadow, SPRING } from '@/ui/theme';
import { toast } from '@/ui/Toast';
import { Txt } from '@/ui/Txt';
import { ReelPlayer } from '@/video/ReelPlayer';

const NAME = { year: 'yearly', month: 'monthly', lifetime: 'lifetime' } as const;
const EACH = { year: 'perYear', month: 'perMonth', lifetime: 'forever' } as const;

export default function Premium() {
  const { t } = useWords();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { plans, status, active } = usePremium();
  const [id, setId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const plan = plans.find((p) => p.id === id) ?? plans[0];
  const show = useShow();
  const small = Math.min(width * 0.44, (height * 0.23 * WIDTH) / HEIGHT, 220);

  const purchase = async () => {
    if (!plan) return;
    setBusy(true);
    const result = await buy(plan);
    setBusy(false);
    if (result === 'done') {
      haptic.win();
      toast(t('welcome'));
      goBack();
    } else if (result === 'pending') toast(t('buyPending'));
    else if (result === 'failed') {
      haptic.warn();
      toast(t('buyFailed'));
    }
  };
  const restore = async () => {
    const result = await restorePurchases();
    if (result === 'done') {
      toast(t('welcome'));
      goBack();
    } else toast(t(result === 'none' ? 'nothingToRestore' : 'storeOff'));
  };

  return (
    <View style={styles.screen}>
      <Clock ink="light" />
      <ScrollView contentContainerStyle={[styles.body, !show && styles.bare, { paddingTop: (Platform.OS === 'ios' ? 20 : insets.top + 12) + (show ? 0 : 52) }]}>
        {show && (
          <Animated.View entering={rise(0)} style={styles.hero}>
            <View pointerEvents="none" style={styles.glow} />
            <ReelPlayer scene={show.scene} cast={show.cast} width={small} style={styles.phone} />
          </Animated.View>
        )}
        <Animated.View entering={rise(1)}><Txt kind="title" color="#FFFFFF" style={styles.centered}>{t('premiumTitle')}</Txt></Animated.View>
        <View style={styles.list}>
          {([['video', 'pf1'], ['star', 'pf2'], ['paint', 'pf3'], ['agenda', 'pf4']] as const).map(([icon, key], i) => (
            <Animated.View key={key} entering={rise(i + 2)} style={styles.feature}>
              <Icon name={icon} color={GOLD} size={24} weight={1.8} />
              <Txt kind="sub" color="#FFFFFF" style={styles.flex}>{t(key)}</Txt>
            </Animated.View>
          ))}
        </View>
        {active ? (
          <Txt kind="heading" color={GOLD} style={styles.centered}>{t('premiumActive')}</Txt>
        ) : status === 'unavailable' ? (
          <View style={styles.off}>
            <Txt color="#FFFFFF">{t('storeOff')}</Txt>
            <Button kind="white" label={t('retry')} onPress={() => void loadPlans()} />
          </View>
        ) : (
          <View style={styles.plans} accessibilityRole="radiogroup">
            {plans.map((p) => (
              <PlanCard key={p.id} plan={p} on={p === plan} onPress={() => setId(p.id)} />
            ))}
          </View>
        )}
        <Txt kind="small" color="#A9ABB0" style={styles.centered}>{t('freeStays')}</Txt>
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: insets.bottom + 12 }]}>
        {!active && plan && status !== 'unavailable' && (
          <>
            <Button testID="buy" kind="accent" busy={busy} label={plan.trialDays ? t('startTrial', { n: plan.trialDays }) : t('subscribe')} onPress={purchase} />
            <Txt kind="small" color="#A9ABB0" style={styles.centered}>
              {plan.period === 'lifetime'
                ? t('legalForever', { price: plan.price })
                : t(plan.trialDays ? 'legalTrial' : 'legal', { plan: t(NAME[plan.period]).toLowerCase(), n: plan.trialDays, price: plan.price, period: t(EACH[plan.period]) })}
              {DEMO ? ` ${t('demoNote')}` : ''}
            </Txt>
          </>
        )}
        <View style={styles.links}>
          <Link label={t('restoreBuy')} onPress={restore} />
          <Link label={t('terms')} onPress={() => void Linking.openURL(TERMS)} />
          <Link label={t('privacy')} onPress={() => router.push('/privacy')} />
        </View>
      </View>
      <RoundButton testID="close-premium" icon="close" label={t('close')} dark onPress={goBack} style={[styles.close, { top: Platform.OS === 'ios' ? 16 : insets.top + 8 }]} />
    </View>
  );
}

const GOLD = '#D9B98A';

/** Themselves on a runway, in their own clothes: what Premium makes, not a stock picture of it. */
function useShow() {
  const { t } = useWords();
  const avatar = useStore((s) => s.avatar);
  const plain = useStore((s) => s.garments);
  const dressed = useDressed();
  const garments = avatar?.cut ? dressed : plain;
  const looks = useStore((s) => s.looks);
  return useMemo(() => {
    const outfits: Outfit[] = looks.slice(0, 5).map((l) => l.outfit);
    const items = Object.values(garments);
    for (let i = 0; outfits.length < 5 && i < 12; i++) {
      const next = shuffle(items, { rnd: seeded(41 + i * 17) });
      if (Object.keys(next).length > 1) outfits.push(next);
    }
    if (!outfits.length) return null;
    const rooms = AMBIENTS.filter((a) => a.premium && a.id !== 'night');
    const scene = buildReel({
      style: 'runway',
      looks: outfits.map((outfit, i) => ({ outfit, ambient: rooms[(i * 2 + 1) % rooms.length]! })),
      wardrobe: garments,
      person: avatar?.cut ? avatar : undefined,
      hook: t('hookRunway', { n: outfits.length }),
      bpm: 120,
      watermark: null,
    });
    const cast: Record<string, { image: string }> = avatar ? { ...garments, [PERSON]: avatar } : garments;
    return { scene, cast };
  }, [garments, looks, avatar, t]);
}

function PlanCard({ plan, on, onPress }: { plan: Plan; on: boolean; onPress: () => void }) {
  const { t } = useWords();
  const k = useDerivedValue(() => withSpring(on ? 1 : 0, SPRING.snappy), [on]);
  const dot = useAnimatedStyle(() => ({ transform: [{ scale: k.value }] }));
  const ring = useAnimatedStyle(() => ({ opacity: Math.min(1, k.value) }));
  const sub = [plan.trialDays ? t('trial', { n: plan.trialDays }) : null, plan.perMonth ? t('equals', { price: plan.perMonth }) : null].filter(Boolean).join('\n');
  return (
    <Tap testID={`plan-${plan.period}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${t(NAME[plan.period])}, ${plan.price} ${t(EACH[plan.period])}${sub ? `, ${sub.replace('\n', ', ')}` : ''}`} onPress={onPress} style={styles.plan}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.ring, ring]} />
      <View style={styles.top}>
        <Txt kind="strong" color="#FFFFFF" style={styles.flex}>{t(NAME[plan.period])}</Txt>
        <View style={styles.radio}>
          <Animated.View style={[styles.dot, dot]}><Icon name="check" size={14} color={C.ink} weight={3.4} /></Animated.View>
        </View>
      </View>
      <Txt kind="heading" color="#FFFFFF">{plan.price}</Txt>
      <Txt kind="small" color="#A9ABB0">{t(EACH[plan.period])}</Txt>
      {!!sub && <Txt kind="small" color={GOLD} style={styles.sub}>{sub}</Txt>}
    </Tap>
  );
}

const Link = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Tap fade hitSlop={12} accessibilityRole="link" onPress={onPress}>
    <Txt kind="small" color="#C9C9D0">{label}</Txt>
  </Tap>
);

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0D0D10' },
  flex: { flex: 1 },
  centered: { textAlign: 'center' },
  body: { paddingHorizontal: 20, paddingBottom: 20, gap: 18, width: '100%', maxWidth: 560, alignSelf: 'center' },
  /** Without clothes there is no show above the title, which then has to stay clear of the close button. */
  bare: { flexGrow: 1, justifyContent: 'center' },
  hero: { alignItems: 'center' },
  // The light the runway throws on the wall behind it.
  glow: { position: 'absolute', left: -40, right: -40, top: -120, bottom: -90, backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(217,185,138,0.34), rgba(217,185,138,0) 68%)' },
  phone: { ...round(28), ...shadow('0 24px 60px rgba(0,0,0,0.5)', 20, '#000000') },
  list: { gap: 12, paddingHorizontal: 8 },
  feature: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  plans: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  plan: { flexGrow: 1, flexBasis: 140, ...round(26), backgroundColor: '#1C1C21', padding: 18 },
  ring: { borderWidth: 2, borderColor: GOLD, ...round(26) },
  top: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  sub: { marginTop: 8 },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.34)', alignItems: 'center', justifyContent: 'center' },
  dot: { width: 24, height: 24, borderRadius: 12, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center' },
  off: { gap: 14 },
  foot: { paddingHorizontal: 20, paddingTop: 12, gap: 10, width: '100%', maxWidth: 560, alignSelf: 'center' },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 24, paddingTop: 2 },
  close: { position: 'absolute', right: 16 },
});
