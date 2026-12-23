import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CutEditor } from '@/closet/CutEditor';
import { GarmentForm } from '@/closet/GarmentForm';
import { Hanging } from '@/closet/Hanging';
import { useWords } from '@/lib/i18n';
import { timesWorn } from '@/lib/insights';
import { deleteImage } from '@/lib/media';
import { isSample } from '@/lib/samples';
import { useStore } from '@/lib/store';
import { Button, RoundButton } from '@/ui/Button';
import { confirm } from '@/ui/confirm';
import { Field, Input } from '@/ui/Field';
import { Empty, goBack, TopBar } from '@/ui/Screen';
import { C } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

export default function GarmentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, worn, money, date } = useWords();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const garment = useStore((s) => s.garments[id]);
  const wears = useStore((s) => s.wears);
  const update = useStore((s) => s.updateGarment);
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState(garment?.price ? String(garment.price).replace('.', ',') : '');

  if (!garment) {
    return (
      <View style={styles.screen}>
        <TopBar />
        <Empty title={t('notFound')} text="" />
      </View>
    );
  }
  if (editing) {
    return (
      <CutEditor
        start={garment}
        tool="erase"
        title={t('fixCut')}
        onCancel={() => setEditing(false)}
        onDone={(piece) => {
          if (piece.image !== garment.image) {
            const old = garment.image;
            update(garment.id, piece);
            deleteImage(old);
          }
          setEditing(false);
        }}
      />
    );
  }

  const times = timesWorn(wears).get(garment.id) ?? 0;
  const side = Math.min(width, 560) - 40;
  const wear = () => {
    const s = useStore.getState();
    s.setSlot(garment.category, garment.id);
    router.dismissTo('/');
  };
  const remove = async () => {
    if (!(await confirm({ title: t('deleteGarment'), text: t('deleteGarmentText'), yes: t('delete'), no: t('cancel'), danger: true }))) return;
    goBack();
    useStore.getState().removeGarment(garment.id);
  };

  return (
    <View style={styles.screen}>
      <TopBar
        title={garment.name}
        right={
          <RoundButton icon="looks" label={t('favorites')} size={44} color={garment.favorite ? C.accent : C.ink} fill={garment.favorite ? C.accent : undefined} onPress={() => update(garment.id, { favorite: !garment.favorite })} />
        }
      />
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
        <View style={[styles.stage, { width: side, height: side }]}>
          <Hanging image={garment.image} ratio={garment.ratio} width={side - 56} height={side - 48} label={garment.name} />
        </View>
        <View style={styles.facts}>
          <Txt kind="heading">{worn(times)}</Txt>
          <Txt color={C.muted}>{garment.price && times ? t('perWear', { price: money(garment.price / times) }) : t('addedOn', { date: date(new Date(garment.createdAt)) })}</Txt>
        </View>
        <GarmentForm value={garment} onChange={(change) => update(garment.id, change)} />
        <Field label={t('price')}>
          <Input
            testID="price"
            value={price}
            keyboardType="decimal-pad"
            placeholder={t('pricePlaceholder')}
            accessibilityLabel={t('price')}
            maxLength={9}
            onChangeText={(text) => {
              setPrice(text);
              const value = Number(text.replace(',', '.'));
              update(garment.id, { price: text.trim() && Number.isFinite(value) && value >= 0 ? value : undefined });
            }}
          />
        </Field>
        <View style={styles.more}>
          {!isSample(garment) && <Button kind="quiet" icon="eraser" label={t('fixCut')} onPress={() => setEditing(true)} />}
          <Button testID="delete" kind="danger" icon="trash" label={t('delete')} onPress={remove} />
        </View>
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: insets.bottom + 16 }]}>
        <Button testID="wear" icon="hanger" label={t('wearIt')} onPress={wear} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  body: { paddingHorizontal: 20, paddingBottom: 28, gap: 22, alignSelf: 'center', width: '100%', maxWidth: 560 },
  stage: { borderRadius: 28, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  facts: { gap: 2 },
  more: { gap: 10 },
  foot: { paddingHorizontal: 20, paddingTop: 12 },
});
