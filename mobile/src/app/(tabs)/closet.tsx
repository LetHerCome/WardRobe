import { router } from 'expo-router';
import { memo, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { TILE } from '@/closet/tile';
import { useWords } from '@/lib/i18n';
import { isSample } from '@/lib/samples';
import { useStore } from '@/lib/store';
import { CATEGORIES, type Category, type Garment } from '@/lib/types';
import { Button, Chip, RoundButton } from '@/ui/Button';
import { confirm } from '@/ui/confirm';
import { GarmentImage } from '@/ui/Garment';
import { Grid } from '@/ui/Grid';
import { Icon } from '@/ui/Icon';
import { Page } from '@/ui/Page';
import { Empty } from '@/ui/Screen';
import { Tap } from '@/ui/Tap';
import { C, LIFT, round, tight, W } from '@/ui/theme';
import { Txt } from '@/ui/Txt';
import { ZoomTap } from '@/ui/Zoom';

const add = () => router.push('/add');

export default function Closet() {
  const { t, categories, pieces } = useWords();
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

  return (
    <Page tucks title={t('closet')} note={items.length ? pieces(items.length) : undefined} right={<RoundButton testID="add" icon="plus" label={t('addClothes')} bg={C.accent} color="#FFFFFF" onPress={add} />} style={styles.body}>
      {items.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.filters}>
          {filters.map((f) => (
            <Chip key={f} testID={`filter-${f}`} label={f === 'all' ? t('all') : f === 'favorites' ? t('favorites') : categories(f)} on={f === shown} onPress={() => setFilter(f)} />
          ))}
        </ScrollView>
      ) : (
        <Empty icon="closet" title={t('emptyClosetTitle')} text={t('emptyCloset')}>
          <Button kind="accent" icon="camera" label={t('addClothes')} onPress={add} />
        </Empty>
      )}
      <Grid items={list} tile={(g, size) => <Tile garment={g} size={size} />} />
      {items.some(isSample) && (
        <View style={styles.samples}>
          <Txt kind="small" color={C.muted} style={styles.flex}>{t('samplesNote')}</Txt>
          <Tap testID="remove-samples" fade hitSlop={12} onPress={removeSamples}>
            <Txt kind="label" color={C.accent}>{t('removeSamples')}</Txt>
          </Tap>
        </View>
      )}
    </Page>
  );
}

/** Drawn with the same proportions as the top of the garment's own page, which grows out of it. */
const Tile = memo(function Tile({ garment, size }: { garment: Garment; size: number }) {
  return (
    <ZoomTap
      id={garment.id}
      radius={26}
      testID={`garment-${garment.id}`}
      accessibilityLabel={garment.name}
      onPress={() => router.push({ pathname: '/garment/[id]', params: { id: garment.id } })}
      style={[styles.tile, { height: size * TILE.tall }]}>
      <GarmentImage image={garment.image} style={{ position: 'absolute', left: size * TILE.side, right: size * TILE.side, top: size * TILE.top, bottom: size * TILE.bottom }} />
      <Txt numberOfLines={1} maxFontSizeMultiplier={1} style={[styles.name, { left: size * TILE.edge, right: size * TILE.edge, bottom: size * TILE.edge, fontSize: size * TILE.letters, lineHeight: size * TILE.letters * 1.25, letterSpacing: tight(14) }]}>{garment.name}</Txt>
      {garment.favorite && <View style={styles.heart}><Icon name="looks" size={18} color={C.accent} fill={C.accent} /></View>}
    </ZoomTap>
  );
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { gap: 14, maxWidth: '100%' },
  bleed: { marginHorizontal: -20, flexGrow: 0 },
  filters: { gap: 8, paddingHorizontal: 16 },
  tile: { ...round(26), backgroundColor: C.card, ...LIFT },
  name: { position: 'absolute', ...W.semibold },
  heart: { position: 'absolute', top: 12, right: 12 },
  samples: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingTop: 6 },
});
