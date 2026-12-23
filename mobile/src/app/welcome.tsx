import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SKY, ambient } from '@/lib/ambients';
import { useWords } from '@/lib/i18n';
import { leftBehind } from '@/lib/leftBehind';
import { useStore } from '@/lib/store';
import { CATEGORIES, type Style } from '@/lib/types';
import { AddYou } from '@/today/AddYou';
import { Air } from '@/today/Air';
import { Backdrop, Ground } from '@/today/Backdrop';
import { Silhouette } from '@/today/Silhouette';
import { useHeaven } from '@/today/useHeaven';
import { Button, RoundButton } from '@/ui/Button';
import { Glass } from '@/ui/Glass';
import { haptic } from '@/ui/haptics';
import { Icon } from '@/ui/Icon';
import { KIND_COLOR } from '@/ui/kinds';
import { Sign } from '@/ui/List';
import { appear, rise } from '@/ui/motion';
import { Tap } from '@/ui/Tap';
import { C, LIFT, round } from '@/ui/theme';
import { Txt } from '@/ui/Txt';
import { useBack } from '@/ui/useBack';

/** Three steps, once: what this is, woman or man, and the photo everything is built on. */
export default function Welcome() {
  const { t } = useWords();
  const insets = useSafeAreaInsets();
  const style = useStore((s) => s.style);
  // The camera may have closed the app: carry on from the photo.
  const [step, setStep] = useState(() => (leftBehind.photos.length ? 2 : 0));
  useBack(() => setStep((s) => Math.max(0, s - 1)), step > 0);

  const finish = () => {
    useStore.getState().set({ welcomed: true });
    router.replace('/');
  };
  const choose = (value: Style) => {
    haptic.thud();
    useStore.getState().set({ style: value });
    setTimeout(() => setStep(2), 420);
  };

  if (step === 0) return <Hello onBegin={() => setStep(1)} />;
  return (
    <Animated.View key="steps" entering={FadeIn.duration(300)} style={[styles.screen, { paddingTop: insets.top + 6 }]}>
      <StatusBar style="dark" />
      <View style={styles.bar}><RoundButton icon="back" label={t('back')} onPress={() => setStep(step - 1)} /></View>
      {step === 1 ? (
        <Animated.View key="who" exiting={FadeOut.duration(140)} style={styles.who}>
          <Animated.View entering={rise(0)} style={styles.words}>
            <Txt kind="hero">{t('w2Title')}</Txt>
            <Txt color={C.muted}>{t('w2Text')}</Txt>
          </Animated.View>
          <View style={styles.choices}>
            {(['woman', 'man'] as const).map((value, i) => (
              <Animated.View key={value} entering={rise(i + 1)} style={styles.flex}>
                <Tap testID={`style-${value}`} accessibilityLabel={t(value)} accessibilityState={{ selected: style === value }} onPress={() => choose(value)} style={[styles.choice, style === value && styles.chosen]}>
                  <Icon name={value} size={92} color={style === value ? C.accent : C.ink} fill={style === value ? C.accent : undefined} weight={0.9} />
                  <Txt kind="heading">{t(value)}</Txt>
                  {style === value && <Animated.View entering={appear()} style={styles.tick}><Icon name="check" size={15} color="#FFFFFF" weight={3.2} /></Animated.View>}
                </Tap>
              </Animated.View>
            ))}
          </View>
        </Animated.View>
      ) : (
        <Animated.View key="photo" entering={FadeIn.duration(260)} style={styles.flex}>
          <AddYou onDone={finish} onLater={finish} />
        </Animated.View>
      )}
    </Animated.View>
  );
}

/** What the app does, without a word about it: somebody under today's sky, with their clothes and their evening around them. */
function Hello({ onBegin }: { onBegin: () => void }) {
  const words = useWords();
  const { t } = words;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const heaven = useHeaven(ambient(SKY), null);
  const [panel, setPanel] = useState(300);
  const stage = height - panel - insets.top;
  const tall = Math.min(stage * 0.86, width * 1.5);
  const { dark } = heaven;
  const ink = dark ? '#FFFFFF' : C.ink;
  return (
    <Animated.View exiting={FadeOut.duration(260)} style={styles.screen}>
      <StatusBar style={heaven.ink === '#FFFFFF' ? 'light' : 'dark'} />
      <Backdrop heaven={heaven} floor={insets.top + stage}>
        <Air sky={dark ? 'clear' : 'cloudy'} dark={dark} width={width} height={height} playing />
      </Backdrop>
      <View style={[styles.stage, { top: insets.top, height: stage }]}>
        <Animated.View entering={FadeIn.duration(1100)}>
          <Silhouette height={tall} color="#FFFFFF" strength={3.4} />
          <View style={[styles.ground, { bottom: -tall * 0.03 }]}><Ground width={tall * 0.4} /></View>
        </Animated.View>
        <Floating at={{ left: width * 0.06, top: stage * 0.16 }} order={0}>
          <Glass radius={24} dark={dark} style={styles.weather}>
            <Icon name={dark ? 'moon' : 'clear'} size={25} color={ink} weight={1.8} />
            <Txt kind="heading" color={ink}>{dark ? '16°' : '21°'}</Txt>
          </Glass>
        </Floating>
        <Floating at={{ right: width * 0.06, top: stage * 0.24 }} order={1}>
          <Glass radius={26} dark={dark} style={styles.pieces}>
            {CATEGORIES.filter((c) => c === 'top' || c === 'bottom' || c === 'shoes' || c === 'bag').map((c) => <Icon key={c} name={c} size={26} color={ink} weight={1.5} />)}
          </Glass>
        </Floating>
        <Floating at={{ left: width * 0.05, top: stage * 0.62 }} order={2}>
          <Glass radius={26} dark={dark} style={styles.evening}>
            <Sign icon="dinner" tint={KIND_COLOR.dinner} size={36} />
            <View>
              <Txt kind="strong" color={ink} style={styles.small}>{words.kind('dinner')}</Txt>
              <Txt kind="small" color={ink}>20:00</Txt>
            </View>
          </Glass>
        </Floating>
      </View>
      <Animated.View entering={rise(0, 160)} onLayout={(e) => setPanel(e.nativeEvent.layout.height)} style={styles.panelBox}>
        <Glass radius={40} thick style={[styles.panel, { paddingBottom: Math.max(18, insets.bottom) }]}>
          <Txt kind="hero">{t('w1Title')}</Txt>
          <Txt color={C.muted}>{t('w1Text')}</Txt>
          <Button testID="begin" label={t('begin')} onPress={onBegin} style={styles.go} />
        </Glass>
      </Animated.View>
    </Animated.View>
  );
}

/** Hangs in the air, breathing. */
function Floating({ at, order, children }: { at: { left?: number; right?: number; top: number }; order: number; children: ReactNode }) {
  const y = useSharedValue(0);
  const still = useReducedMotion();
  useEffect(() => {
    if (!still) y.value = withDelay(order * 500, withRepeat(withTiming(1, { duration: 2800 + order * 500, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(y);
  }, [y, order, still]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -5 + y.value * 10 }] }));
  return (
    <Animated.View entering={appear(450 + order * 140)} style={[styles.floating, at]}>
      <Animated.View style={style}>{children}</Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  flex: { flex: 1 },
  stage: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'flex-end' },
  ground: { position: 'absolute', alignSelf: 'center', zIndex: -1 },
  floating: { position: 'absolute' },
  weather: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 54, paddingHorizontal: 16 },
  pieces: { width: 52, paddingVertical: 14, gap: 16, alignItems: 'center' },
  evening: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 60, paddingLeft: 13, paddingRight: 20 },
  small: { fontSize: 16, lineHeight: 20 },
  panelBox: { marginTop: 'auto', padding: 8, width: '100%', maxWidth: 560, alignSelf: 'center' },
  panel: { paddingHorizontal: 24, paddingTop: 26, gap: 10 },
  go: { marginTop: 14 },
  bar: { paddingHorizontal: 16, paddingBottom: 4 },
  who: { flex: 1, paddingHorizontal: 20, paddingTop: 16, gap: 28, width: '100%', maxWidth: 560, alignSelf: 'center' },
  words: { gap: 10 },
  choices: { flexDirection: 'row', gap: 12 },
  choice: { height: 220, ...round(32), backgroundColor: C.card, ...LIFT, alignItems: 'center', justifyContent: 'center', gap: 16, borderWidth: 2.5, borderColor: 'transparent' },
  chosen: { borderColor: C.accent },
  tick: { position: 'absolute', top: 14, right: 14, width: 28, height: 28, borderRadius: 14, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
});
