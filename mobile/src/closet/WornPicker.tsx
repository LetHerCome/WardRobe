import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { BAND, wornSpot, type Spot } from '@/lib/body';
import { useWords } from '@/lib/i18n';
import { contain } from '@/lib/layout';
import { editCut, imageFile, imageSource, type Cut, type Portrait } from '@/lib/media';
import { CATEGORIES, type Category } from '@/lib/types';
import { Button, Chip } from '@/ui/Button';
import { haptic } from '@/ui/haptics';
import { fade } from '@/ui/motion';
import { SPRING, C } from '@/ui/theme';
import { toast } from '@/ui/Toast';
import { Txt } from '@/ui/Txt';

/** The two lines never get closer than this. */
const LEAST = 0.05;

/** Somebody wearing their clothes: two lines say which piece to take, and it keeps its place on the body. */
export function WornPicker({ person, taken, onTake }: { person: Portrait; taken: Category[]; onTake: (cut: Cut, worn: Spot) => void }) {
  const { t, category } = useWords();
  const insets = useSafeAreaInsets();
  const [slot, setSlot] = useState<Category>(() => (['top', 'bottom', 'shoes', 'outer'] as const).find((c) => !taken.includes(c)) ?? 'top');
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [busy, setBusy] = useState(false);
  const size = contain(person.ratio, { w: Math.max(1, box.w - 40), h: Math.max(1, box.h - 28) });
  const from = useSharedValue(BAND[slot][0]);
  const to = useSharedValue(BAND[slot][1]);
  useEffect(() => {
    from.value = withSpring(BAND[slot][0], SPRING.settle);
    to.value = withSpring(BAND[slot][1], SPRING.settle);
  }, [slot, from, to]);

  const take = async () => {
    setBusy(true);
    try {
      const [a, b] = [Math.max(0, from.value), Math.min(1, to.value)];
      const piece = await editCut(await imageFile(person.image), 'keep', [0, a, 1, a, 1, b, 0, b], 0);
      haptic.thud();
      onTake({ image: piece.image, ratio: piece.ratio, colors: piece.colors, category: slot, clean: true }, wornSpot(piece.box, person.ratio, person.body));
    } catch (error) {
      console.warn('Could not take the piece', error);
      toast(t('cutFailed'));
      setBusy(false);
    }
  };

  const above = useAnimatedStyle(() => ({ height: from.value * size.h }));
  const below = useAnimatedStyle(() => ({ top: to.value * size.h }));

  return (
    <View style={styles.flex}>
      <View style={styles.head}>
        <Txt kind="title">{t('whichPiece')}</Txt>
        <Txt kind="sub" color={C.muted}>{t('bandHelp')}</Txt>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.none} contentContainerStyle={styles.chips}>
        {CATEGORIES.map((c) => (
          <Chip key={c} testID={`band-${c}`} label={category(c)} icon={taken.includes(c) ? 'check' : c} on={c === slot} onPress={() => setSlot(c)} />
        ))}
      </ScrollView>
      <View style={styles.stage} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {box.h > 0 && (
          <Animated.View entering={fade()} style={{ width: size.w, height: size.h }}>
            <Image source={imageSource(person.image)} contentFit="fill" style={StyleSheet.absoluteFill} />
            <Animated.View pointerEvents="none" style={[styles.veil, styles.above, above]} />
            <Animated.View pointerEvents="none" style={[styles.veil, styles.below, below]} />
            <Edge testID="band-from" at={from} low={() => { 'worklet'; return 0; }} high={() => { 'worklet'; return to.value - LEAST; }} height={size.h} wide={(box.w - size.w) / 2 - 16} />
            <Edge testID="band-to" at={to} low={() => { 'worklet'; return from.value + LEAST; }} high={() => { 'worklet'; return 1; }} height={size.h} wide={(box.w - size.w) / 2 - 16} />
          </Animated.View>
        )}
      </View>
      <View style={[styles.foot, { paddingBottom: insets.bottom + 16 }]}>
        <Button testID="take-piece" label={t('takePiece')} busy={busy} onPress={take} />
      </View>
    </View>
  );
}

function Edge({ at, low, high, height, wide, testID }: { at: SharedValue<number>; low: () => number; high: () => number; height: number; wide: number; testID: string }) {
  const start = useSharedValue(0);
  const drag = Gesture.Pan()
    .onStart(() => {
      start.value = at.value;
      scheduleOnRN(haptic.tap);
    })
    .onUpdate((e) => {
      at.value = Math.max(low(), Math.min(high(), start.value + e.translationY / height));
    });
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: at.value * height - 24 }] }));
  return (
    <GestureDetector gesture={drag}>
      <Animated.View testID={testID} style={[styles.edge, { left: -wide, right: -wide }, style]}>
        <View style={styles.line} />
        <View style={styles.grip}><View style={styles.dash} /><View style={styles.dash} /></View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  none: { flexGrow: 0 },
  head: { paddingHorizontal: 20, gap: 2 },
  chips: { gap: 8, paddingHorizontal: 20, paddingVertical: 12 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  veil: { position: 'absolute', left: -2, right: -2, backgroundColor: 'rgba(242,242,247,0.8)' },
  above: { top: 0 },
  below: { bottom: 0 },
  edge: { position: 'absolute', top: 0, height: 48, justifyContent: 'center' },
  line: { height: 2, borderRadius: 1, backgroundColor: C.accent },
  // Like the handles that trim a video in Photos.
  grip: { position: 'absolute', alignSelf: 'center', width: 58, height: 26, borderRadius: 13, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', gap: 3, boxShadow: '0 4px 12px rgba(17,17,20,0.2)' },
  dash: { width: 16, height: 2, borderRadius: 1, backgroundColor: '#FFFFFF' },
  foot: { paddingHorizontal: 20, paddingTop: 10 },
});
