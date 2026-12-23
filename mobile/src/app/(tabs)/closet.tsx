import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useWords } from '@/lib/i18n';
import { isSample } from '@/lib/samples';
import { useStore } from '@/lib/store';
import { CATEGORIES, type Category, type Garment } from '@/lib/types';
import { Button, Chip } from '@/ui/Button';
import { confirm } from '@/ui/confirm';
import { GarmentImage } from '@/ui/Garment';
import { Icon } from '@/ui/Icon';
import { Empty } from '@/ui/Screen';
import { Tap } from '@/ui/Tap';
import { C } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

export default function Closet() {
  const { t, categories, number } = useWords();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const garments = useStore((s) => s.garments);
  const removeSamples = async () => {
    const { looks } = useStore.getState();
    const own = looks.some((l) => !l.id.startsWith('sample-') && Object.values(l.outfit).some((id) => garments[id] && isSample(garments[id])));
    // Looks people made with the samples would go too: ask only then.
    if (own && !(await confirm({ title: t('samplesTitle'), text: t('samplesText'), yes: t('removeSamples'), no: t('cancel'), danger: true }))) return;
    useStore.getState().removeSamples();
  };
  const [filter, setFilter] = useState<Category | 'all' | 'favorites'>('all');

  const items = useMemo(() => Object.values(garments).sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? -1 : 1)), [garments]);
  const filters = useMemo(
    () => ['all' as const, ...(items.some((g) => g.favorite) ? ['favorites' as const] : []), ...CATEGORIES.filter((c) => items.some((g) => g.category === c))],
    [items],
  );
  const shown = filters.includes(filter) ? filter : 'all';
  const list = items.filter((g) => shown === 'all' || (shown === 'favorites' ? g.favorite : g.category === shown));
  const columns = Math.max(2, Math.floor(width / 210));
  const tile = (width - 32 - (columns - 1) * 12) / columns;
  const samples = items.some(isSample);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <Txt kind="title">{t('closet')}</Txt>
        <Txt kind="heading" color={C.muted}>{number(items.length)}</Txt>
      </View>
      {items.length > 0 && (
        <View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            {filters.map((f) => (
              <Chip key={f} testID={`filter-${f}`} label={f === 'all' ? t('all') : f === 'favorites' ? t('favorites') : categories(f)} on={f === shown} onPress={() => setFilter(f)} />
            ))}
          </ScrollView>
        </View>
      )}
      <FlatList
        // A new key per filter lets the clothes come in again, one after the other.
        key={`${shown}-${columns}`}
        data={list}
        numColumns={columns}
        keyExtractor={(g) => g.id}
        columnWrapperStyle={styles.gap}
        contentContainerStyle={styles.list}
        initialNumToRender={8}
        renderItem={({ item, index }) => <Tile garment={item} index={index} size={tile} />}
        ListFooterComponent={
          samples ? (
            <View style={styles.samples}>
              <Txt kind="small" color={C.muted} style={styles.flex}>{t('samplesNote')}</Txt>
              <Tap testID="remove-samples" hitSlop={10} onPress={removeSamples}>
                <Txt kind="small" style={styles.link}>{t('removeSamples')}</Txt>
              </Tap>
            </View>
          ) : undefined
        }
        ListEmptyComponent={<Empty title={t('emptyClosetTitle')} text={t('emptyCloset')} />}
      />
      <Animated.View entering={ZoomIn.delay(150).springify().damping(13).stiffness(190)} style={styles.add} pointerEvents="box-none">
        <Button testID="add" kind="accent" icon="camera" label={t('addClothes')} onPress={() => router.push('/add')} />
      </Animated.View>
    </View>
  );
}

function Tile({ garment, index, size }: { garment: Garment; index: number; size: number }) {
  return (
    <Animated.View entering={index < 10 ? FadeInDown.delay(index * 38).springify().damping(15).stiffness(190) : undefined}>
      <Tap
        testID={`garment-${garment.id}`}
        accessibilityLabel={garment.name}
        onPress={() => router.push({ pathname: '/garment/[id]', params: { id: garment.id } })}
        style={[styles.tile, { width: size, height: size * 1.12 }]}>
        <GarmentImage image={garment.image} style={styles.image} />
        <Txt kind="small" numberOfLines={1}>{garment.name}</Txt>
        {garment.favorite && (
          <View style={styles.heart}>
            <Icon name="looks" size={18} color={C.accent} fill={C.accent} />
          </View>
        )}
      </Tap>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'baseline', gap: 10, paddingHorizontal: 20 },
  filters: { gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  gap: { gap: 12 },
  list: { paddingHorizontal: 16, paddingBottom: 110, gap: 12 },
  tile: { borderRadius: 22, backgroundColor: C.card, padding: 14, gap: 10 },
  image: { flex: 1, width: '100%' },
  heart: { position: 'absolute', top: 12, right: 12 },
  samples: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 16, paddingHorizontal: 4 },
  link: { textDecorationLine: 'underline' },
  add: { position: 'absolute', bottom: 16, left: 0, right: 0, alignItems: 'center' },
});
