import { router } from 'expo-router';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useWords } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { LookTile } from '@/looks/LookTile';
import { Button } from '@/ui/Button';
import { Empty } from '@/ui/Screen';
import { C } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

const open = (id: string) => router.push({ pathname: '/look/[id]', params: { id } });

export default function Looks() {
  const { t, number } = useWords();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const looks = useStore((s) => s.looks);
  const garments = useStore((s) => s.garments);
  const columns = Math.max(2, Math.floor(width / 210));
  const tile = (width - 32 - (columns - 1) * 12) / columns;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <Txt kind="title">{t('looks')}</Txt>
        <Txt kind="heading" color={C.muted}>{number(looks.length)}</Txt>
      </View>
      {looks.length === 0 ? (
        <Empty title={t('emptyLooksTitle')} text={t('emptyLooks')}>
          <Button icon="hanger" label={t('goRoom')} onPress={() => router.navigate('/')} />
        </Empty>
      ) : (
        <FlatList
          key={columns}
          data={looks}
          numColumns={columns}
          keyExtractor={(l) => l.id}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.body}
          initialNumToRender={6}
          renderItem={({ item, index }) => (
            <Animated.View entering={index < 8 ? FadeInDown.delay(index * 45).springify().damping(15).stiffness(180) : undefined}>
              <LookTile testID={`look-${index}`} look={item} wardrobe={garments} width={tile} onPress={open} />
            </Animated.View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  header: { flexDirection: 'row', alignItems: 'baseline', gap: 10, paddingHorizontal: 20 },
  body: { paddingTop: 16, paddingBottom: 32, paddingHorizontal: 16, rowGap: 18 },
  row: { gap: 12 },
});
