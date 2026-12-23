import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ambient } from '@/lib/ambients';
import { useWords } from '@/lib/i18n';
import { leftBehind } from '@/lib/leftBehind';
import { useStore } from '@/lib/store';
import type { Style } from '@/lib/types';
import { AddYou } from '@/today/AddYou';
import { Backdrop } from '@/today/Backdrop';
import { Silhouette } from '@/today/Silhouette';
import { Button, RoundButton } from '@/ui/Button';
import { haptic } from '@/ui/haptics';
import { Icon } from '@/ui/Icon';
import { Tap } from '@/ui/Tap';
import { C } from '@/ui/theme';
import { Txt } from '@/ui/Txt';
import { useBack } from '@/ui/useBack';

/** Three steps, once: what this is, woman or man, and the photo everything is built on. */
export default function Welcome() {
  const { t } = useWords();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const style = useStore((s) => s.style);
  const room = ambient(useStore((s) => s.ambient));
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
    setTimeout(() => setStep(2), 220);
  };

  if (step === 0) {
    return (
      <View style={styles.screen}>
        <StatusBar style={room.ink === '#FFFFFF' ? 'light' : 'dark'} />
        <Backdrop width={width} height={height} color={room.bg} floor={height * 0.72} />
        <View style={[styles.figures, { top: insets.top + 24, height: height * 0.56 }]}>
          <Animated.View entering={FadeIn.duration(900)}><Silhouette height={height * 0.54} color={room.ink} /></Animated.View>
        </View>
        <Animated.View entering={FadeInDown.delay(200).duration(420)} style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
          <Txt kind="hero">{t('w1Title')}</Txt>
          <Txt color={C.muted}>{t('w1Text')}</Txt>
          <Button testID="begin" label={t('begin')} onPress={() => setStep(1)} style={styles.go} />
        </Animated.View>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <StatusBar style="dark" />
      <View style={styles.bar}>
        <RoundButton icon="back" label={t('back')} size={44} onPress={() => setStep(step - 1)} />
      </View>
      {step === 1 ? (
        <Animated.View key="who" entering={FadeIn.duration(260)} exiting={FadeOut.duration(120)} style={styles.who}>
          <Txt kind="hero">{t('w2Title')}</Txt>
          <Txt color={C.muted}>{t('w2Text')}</Txt>
          <View style={styles.choices}>
            {(['woman', 'man'] as const).map((value, i) => (
              <Animated.View key={value} entering={FadeInDown.delay(80 + i * 80).duration(320)}>
                <Tap testID={`style-${value}`} to={0.98} accessibilityLabel={t(value)} accessibilityState={{ selected: style === value }} onPress={() => choose(value)} style={[styles.choice, style === value && styles.chosen]}>
                  <Txt kind="title" color={style === value ? '#FFFFFF' : C.ink} style={styles.flex}>{t(value)}</Txt>
                  <Icon name={style === value ? 'check' : 'next'} size={22} color={style === value ? '#FFFFFF' : C.muted} />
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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  flex: { flex: 1 },
  figures: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'flex-end' },
  sheet: { marginTop: 'auto', backgroundColor: C.paper, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 28, gap: 12, width: '100%', maxWidth: 620, alignSelf: 'center' },
  go: { marginTop: 14 },
  bar: { paddingHorizontal: 16, paddingBottom: 4 },
  who: { flex: 1, paddingHorizontal: 24, paddingTop: 20, gap: 12, width: '100%', maxWidth: 560, alignSelf: 'center' },
  choices: { gap: 12, marginTop: 20 },
  choice: { minHeight: 104, borderRadius: 20, backgroundColor: C.card, paddingHorizontal: 24, flexDirection: 'row', alignItems: 'center' },
  chosen: { backgroundColor: C.ink },
});
