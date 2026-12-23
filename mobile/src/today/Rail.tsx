import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { useWords } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import type { Category, Garment } from '@/lib/types';
import { GarmentImage } from '@/ui/Garment';
import { haptic } from '@/ui/haptics';
import { Icon } from '@/ui/Icon';
import { Sheet } from '@/ui/Sheet';
import { Tap } from '@/ui/Tap';
import { C } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

/** What is being worn, piece by piece, down the side. A tap opens everything there is for that part of the body. */
export function Rail({ rows, size, onPick }: { rows: Record<Category, Garment[]>; size: number; onPick: (slot: Category, id: string | undefined) => void }) {
  const { t, category } = useWords();
  const outfit = useStore((s) => s.outfit);
  const style = useStore((s) => s.style);
  const garments = useStore((s) => s.garments);
  const [open, setOpen] = useState<Category | null>(null);
  const [last, setLast] = useState<Category>('top');
  if (open && open !== last) setLast(open);

  const dressed = !!outfit.dress;
  const wanted: Category[] = [
    'accessory', 'outer', dressed ? 'dress' : 'top', ...(dressed ? [] : (['bottom'] as const)), 'shoes', 'bag',
    ...(!dressed && (rows.dress.length > 0 || style === 'woman') ? (['dress'] as const) : []), ...(dressed && rows.top.length > 0 ? (['top'] as const) : []),
  ];
  // Empty places show only for what everybody wears; the others appear with the first piece.
  const slots = wanted.filter((c) => rows[c].length > 0 || c === 'top' || c === 'bottom' || c === 'shoes');

  return (
    <>
      <View style={styles.rail} pointerEvents="box-none">
        {slots.map((slot) => {
          const g = outfit[slot] ? garments[outfit[slot]] : undefined;
          return (
            <Tap
              key={slot}
              testID={`rail-${slot}`}
              accessibilityLabel={t(rows[slot].length ? 'change' : 'add_', { what: category(slot).toLowerCase() })}
              onPress={() => (rows[slot].length ? setOpen(slot) : router.push('/add'))}
              to={0.9}
              style={[styles.place, { width: size, height: size }, !g && styles.vacant]}>
              {g ? (
                <Animated.View key={g.id} entering={FadeIn.duration(200)} style={styles.fill}>
                  <GarmentImage image={g.image} style={styles.fill} />
                </Animated.View>
              ) : (
                <>
                  <Icon name="plus" size={15} color={C.ink} />
                  <Txt kind="small" numberOfLines={1} maxFontSizeMultiplier={1} style={styles.word}>{category(slot)}</Txt>
                </>
              )}
            </Tap>
          );
        })}
      </View>
      <Sheet open={!!open} onClose={() => setOpen(null)} closeLabel={t('close')} title={category(last)}>
        <FlatList
          horizontal
          data={[null, ...rows[last]]}
          keyExtractor={(g) => g?.id ?? 'none'}
          showsHorizontalScrollIndicator={false}
          initialNumToRender={6}
          style={styles.bleed}
          contentContainerStyle={styles.row}
          renderItem={({ item: g }) => {
            if (!g) {
              return (
                <View style={styles.first}>
                  <Tap testID="rack-add" accessibilityLabel={t('addClothes')} onPress={() => { setOpen(null); router.push('/add'); }} style={[styles.small, styles.vacant]}>
                    <Icon name="plus" size={22} color={C.ink} />
                  </Tap>
                  {!!outfit[last] && last !== 'dress' && (
                    <Tap testID="rack-off" accessibilityLabel={t('takeOff')} onPress={() => { onPick(last, undefined); setOpen(null); }} style={[styles.small, styles.vacant]}>
                      <Txt kind="small">{t('takeOff')}</Txt>
                    </Tap>
                  )}
                </View>
              );
            }
            const on = outfit[last] === g.id;
            return (
              <Tap testID={`rack-${g.id}`} accessibilityLabel={g.name} accessibilityState={{ selected: on }} onPress={() => { haptic.thud(); onPick(last, g.id); setOpen(null); }} style={styles.item}>
                <View style={[styles.card, on && styles.on]}>
                  <GarmentImage image={g.image} style={styles.fill} />
                </View>
                <Txt kind="small" numberOfLines={1}>{g.name}</Txt>
              </Tap>
            );
          }}
        />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  rail: { gap: 8 },
  fill: { flex: 1, alignSelf: 'stretch' },
  place: { borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.88)', padding: 6, alignItems: 'center', justifyContent: 'center' },
  vacant: { backgroundColor: 'rgba(255,255,255,0.42)', padding: 0 },
  word: { fontSize: 10, lineHeight: 13 },
  bleed: { marginHorizontal: -20, flexGrow: 0 },
  row: { gap: 10, paddingHorizontal: 20, paddingBottom: 6 },
  first: { gap: 10 },
  small: { width: 74, height: 74, borderRadius: 16, backgroundColor: C.chip, alignItems: 'center', justifyContent: 'center' },
  item: { width: 128, gap: 8 },
  card: { height: 158, borderRadius: 18, backgroundColor: C.card, padding: 12, borderWidth: 1.5, borderColor: 'transparent' },
  on: { borderColor: C.ink },
});
