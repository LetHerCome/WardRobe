import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';

import { useWords } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import type { Category, Garment } from '@/lib/types';
import { GarmentImage } from '@/ui/Garment';
import { Glass } from '@/ui/Glass';
import { haptic } from '@/ui/haptics';
import { Icon } from '@/ui/Icon';
import { appear, rise } from '@/ui/motion';
import { Sheet } from '@/ui/Sheet';
import { Tap } from '@/ui/Tap';
import { C, LIFT, round } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

const PAD = 4;
const GAP = 2;

/** What is being worn, piece by piece, down the side. A tap opens everything there is for that part of the body. */
export function Rail({ rows, room, dark, onPick }: { rows: Record<Category, Garment[]>; room: number; dark: boolean; onPick: (slot: Category, id: string | undefined) => void }) {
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

  const size = Math.min(50, Math.max(36, (room - 2 * PAD + GAP) / slots.length - GAP));

  return (
    <>
      <Glass radius={(size + 8) / 2 > 27 ? 27 : (size + 8) / 2} dark={dark} style={styles.rail}>
        {slots.map((slot) => {
          const g = outfit[slot] ? garments[outfit[slot]] : undefined;
          return (
            <Tap
              key={slot}
              testID={`rail-${slot}`}
              accessibilityLabel={t(rows[slot].length ? 'change' : 'add_', { what: category(slot).toLowerCase() })}
              onPress={() => (rows[slot].length ? setOpen(slot) : router.push('/add'))}
              to={0.84}
              style={[styles.place, { width: size, height: size }, g && dark && styles.plate]}>
              {g ? (
                <Animated.View key={g.id} entering={appear()} exiting={FadeOut.duration(120)} style={styles.fill}>
                  <GarmentImage image={g.image} style={styles.fill} />
                </Animated.View>
              ) : (
                <View style={styles.vacant}><Icon name={slot} size={size * 0.5} color={dark ? '#FFFFFF' : C.ink} weight={1.5} /></View>
              )}
            </Tap>
          );
        })}
      </Glass>
      <Sheet open={!!open} onClose={() => setOpen(null)} closeLabel={t('close')} title={category(last)}>
        <FlatList
          horizontal
          data={[null, ...rows[last]]}
          keyExtractor={(g) => g?.id ?? 'none'}
          showsHorizontalScrollIndicator={false}
          initialNumToRender={6}
          style={styles.bleed}
          contentContainerStyle={styles.row}
          renderItem={({ item: g, index }) => {
            if (!g) {
              return (
                <View style={styles.first}>
                  <Tap testID="rack-add" accessibilityLabel={t('addClothes')} onPress={() => { setOpen(null); router.push('/add'); }} style={styles.small}>
                    <Icon name="plus" size={24} color={C.ink} weight={2} />
                  </Tap>
                  {!!outfit[last] && last !== 'dress' && (
                    <Tap testID="rack-off" accessibilityLabel={t('takeOff')} onPress={() => { onPick(last, undefined); setOpen(null); }} style={styles.small}>
                      <Txt kind="label">{t('takeOff')}</Txt>
                    </Tap>
                  )}
                </View>
              );
            }
            const on = outfit[last] === g.id;
            return (
              <Animated.View entering={index < 6 ? rise(index, 40) : undefined}>
                <Tap testID={`rack-${g.id}`} accessibilityLabel={g.name} accessibilityState={{ selected: on }} onPress={() => { haptic.thud(); onPick(last, g.id); setOpen(null); }} style={styles.item}>
                  <View style={[styles.card, on && styles.on]}>
                    <GarmentImage image={g.image} style={styles.fill} />
                  </View>
                  <Txt kind="label" numberOfLines={1} style={styles.name}>{g.name}</Txt>
                </Tap>
              </Animated.View>
            );
          }}
        />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  rail: { padding: PAD, gap: GAP },
  fill: { flex: 1, alignSelf: 'stretch' },
  place: { ...round(20), padding: 5, alignItems: 'center', justifyContent: 'center' },
  // Black clothes would be lost on dark glass.
  plate: { backgroundColor: 'rgba(255,255,255,0.72)' },
  vacant: { opacity: 0.5 },
  bleed: { marginHorizontal: -20, flexGrow: 0 },
  row: { gap: 10, paddingHorizontal: 20, paddingBottom: 4, paddingTop: 2 },
  first: { gap: 10 },
  small: { width: 74, height: 74, ...round(22), backgroundColor: 'rgba(118,118,128,0.14)', alignItems: 'center', justifyContent: 'center' },
  item: { width: 128, gap: 8 },
  card: { height: 158, ...round(24), backgroundColor: C.card, padding: 14, borderWidth: 2, borderColor: 'transparent', ...LIFT },
  on: { borderColor: C.accent },
  name: { textAlign: 'center' },
});
