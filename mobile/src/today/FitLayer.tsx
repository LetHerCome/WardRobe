import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { limitFit, spotOf } from '@/lib/body';
import { useWords } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { needsShape, onBody } from '@/lib/tailor';
import type { Avatar, Fit, Garment } from '@/lib/types';
import { Button, Chip } from '@/ui/Button';
import { Worn } from '@/ui/Garment';
import { Glass } from '@/ui/Glass';
import { haptic } from '@/ui/haptics';
import { Icon } from '@/ui/Icon';
import { fade, rise } from '@/ui/motion';
import { Tap } from '@/ui/Tap';
import { C, SPRING } from '@/ui/theme';

import { figureOf } from './Figure';

const NONE: Fit = { x: 0, y: 0, k: 1 };

/** Moving and resizing one garment by hand. The app remembers it, for this garment, from then on. */
export function FitLayer({ width, height, avatar, garment, ink, onDone, onOpen }: {
  width: number; height: number; avatar: Avatar; garment: Garment; ink: string; onDone: () => void; onOpen: () => void;
}) {
  const { t } = useWords();
  const [fit, setFit] = useState<Fit>(garment.fit ?? NONE);
  const { h, top, middle } = figureOf(width, height, avatar);
  const shaped = useStore((s) => s.shaped[garment.id]);
  const shown = onBody(garment, avatar, shaped);
  const base = spotOf({ ...shown, fit: undefined }, avatar.body);
  // The tailor could not do anything with this photo when it is done and nothing came out.
  const canFollow = needsShape(avatar, { ...garment, flat: false }) && !(shaped && !shaped.image);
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
    <Animated.View entering={fade(160)} style={StyleSheet.absoluteFill}>
      <GestureDetector gesture={Gesture.Simultaneous(drag, pinch)}>
        <View testID="fit" style={StyleSheet.absoluteFill}>
          <Animated.View style={[styles.piece, { width: w, height: tall, borderColor: ink }, style]}>
            <Worn image={shown.image} height={tall} />
          </Animated.View>
        </View>
      </GestureDetector>
      <Animated.View entering={rise()} style={styles.tools}>
        <Glass radius={24} style={styles.sizes}>
          <Tap accessibilityLabel={t('smaller')} fade onPress={() => settle({ ...fit, k: fit.k * 0.95 })} style={styles.size}><Icon name="minus" size={22} color={C.ink} weight={2} /></Tap>
          <Tap accessibilityLabel={t('fitReset')} fade onPress={() => settle(NONE)} style={styles.size}><Icon name="undo" size={21} color={C.ink} weight={1.9} /></Tap>
          <Tap accessibilityLabel={t('bigger')} fade onPress={() => settle({ ...fit, k: fit.k * 1.05 })} style={styles.size}><Icon name="plus" size={22} color={C.ink} weight={2} /></Tap>
        </Glass>
        {canFollow && (
          <View style={styles.follow}>
            <Chip
              testID="fit-follow"
              label={t('followsBody')}
              on={!garment.flat}
              bg="#FFFFFF"
              onPress={() => {
                haptic.tick();
                useStore.getState().updateGarment(garment.id, { flat: garment.flat ? undefined : true });
                settle(NONE);
              }}
            />
          </View>
        )}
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
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute', left: 0, top: 0, borderWidth: 1.5, borderRadius: 10 },
  tools: { position: 'absolute', left: 16, right: 16, bottom: 12, gap: 10 },
  sizes: { flexDirection: 'row', alignSelf: 'center', height: 48, paddingHorizontal: 6 },
  size: { width: 58, height: 48, alignItems: 'center', justifyContent: 'center' },
  follow: { alignSelf: 'center' },
  row: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  flex: { flex: 1 },
});
