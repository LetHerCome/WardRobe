import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { limitFit, spotOf } from '@/lib/body';
import { useWords } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import type { Avatar, Fit, Garment } from '@/lib/types';
import { Button, Chip } from '@/ui/Button';
import { Worn } from '@/ui/Garment';
import { haptic } from '@/ui/haptics';
import { SPRING } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

import { figureOf } from './Figure';

const NONE: Fit = { x: 0, y: 0, k: 1 };

/** Moving and resizing one garment by hand. The app remembers it, for this garment, from then on. */
export function FitLayer({ width, height, avatar, garment, ink, onDone, onOpen }: {
  width: number; height: number; avatar: Avatar; garment: Garment; ink: string; onDone: () => void; onOpen: () => void;
}) {
  const { t } = useWords();
  const [fit, setFit] = useState<Fit>(garment.fit ?? NONE);
  const { h, top, middle } = figureOf(width, height, avatar);
  const base = spotOf({ ...garment, fit: undefined }, avatar.body);
  const x = useSharedValue(fit.x);
  const y = useSharedValue(fit.y);
  const k = useSharedValue(fit.k);
  const from = useSharedValue(NONE);

  const settle = (next: Fit) => {
    const f = limitFit(next);
    x.value = withSpring(f.x, SPRING.settle);
    y.value = withSpring(f.y, SPRING.settle);
    k.value = withSpring(f.k, SPRING.settle);
    setFit(f);
  };
  const begin = () => {
    'worklet';
    from.value = { x: x.value, y: y.value, k: k.value };
  };
  const end = () => {
    'worklet';
    scheduleOnRN(settle, { x: x.value, y: y.value, k: k.value });
  };
  const drag = Gesture.Pan().onStart(begin).onUpdate((e) => {
    x.value = from.value.x + e.translationX / h;
    y.value = from.value.y + e.translationY / h;
  }).onEnd(end);
  const pinch = Gesture.Pinch().onStart(begin).onUpdate((e) => {
    k.value = Math.max(0.3, Math.min(2.6, from.value.k * e.scale));
  }).onEnd(end);

  const [w, tall] = [base.w * h, base.h * h];
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: middle + (base.x + x.value) * h - w / 2 }, { translateY: top + (base.y + y.value) * h - tall / 2 }, { scale: k.value }],
  }));

  return (
    <Animated.View entering={FadeIn.duration(160)} style={StyleSheet.absoluteFill}>
      <GestureDetector gesture={Gesture.Simultaneous(drag, pinch)}>
        <View testID="fit" style={StyleSheet.absoluteFill}>
          <Animated.View style={[styles.piece, { width: w, height: tall, borderColor: ink }, style]}>
            <Worn image={garment.image} height={tall} />
          </Animated.View>
        </View>
      </GestureDetector>
      <View pointerEvents="none" style={styles.help}>
        <Txt kind="heading" color={ink} style={styles.centered} numberOfLines={1}>{t('fitTitle', { name: garment.name })}</Txt>
        <Txt kind="small" color={ink} style={styles.centered}>{t('fitHelp')}</Txt>
      </View>
      <View style={styles.tools}>
        <View style={styles.row}>
          <Chip icon="minus" label={t('smaller')} bg="#FFFFFF" onPress={() => settle({ ...fit, k: fit.k * 0.95 })} />
          <Chip icon="plus" label={t('bigger')} bg="#FFFFFF" onPress={() => settle({ ...fit, k: fit.k * 1.05 })} />
          <Chip icon="undo" label={t('fitReset')} bg="#FFFFFF" onPress={() => settle(NONE)} />
        </View>
        <View style={styles.row}>
          <Button kind="white" label={t('seePiece')} onPress={onOpen} style={styles.flex} />
          <Button
            testID="fit-done"
            label={t('done')}
            style={styles.flex}
            onPress={() => {
              const same = Math.abs(fit.x) < 0.002 && Math.abs(fit.y) < 0.002 && Math.abs(fit.k - 1) < 0.005;
              useStore.getState().updateGarment(garment.id, { fit: same ? undefined : fit });
              haptic.thud();
              onDone();
            }}
          />
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute', left: 0, top: 0, borderWidth: 1, borderStyle: 'dashed', borderRadius: 6 },
  help: { position: 'absolute', top: 0, left: 20, right: 20, gap: 2 },
  centered: { textAlign: 'center' },
  tools: { position: 'absolute', left: 16, right: 16, bottom: 12, gap: 10 },
  row: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  flex: { flex: 1 },
});
