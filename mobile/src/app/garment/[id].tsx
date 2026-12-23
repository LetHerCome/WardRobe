import { router, useLocalSearchParams } from 'expo-router';
import Stack from 'expo-router/stack';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CutEditor } from '@/closet/CutEditor';
import { GarmentForm, type Draft } from '@/closet/GarmentForm';
import { Hanging } from '@/closet/Hanging';
import { insideSpot } from '@/lib/body';
import { useWords } from '@/lib/i18n';
import { timesWorn } from '@/lib/insights';
import { deleteImage } from '@/lib/media';
import { isSample } from '@/lib/samples';
import { useStore } from '@/lib/store';
import { Button, RoundButton } from '@/ui/Button';
import { confirm } from '@/ui/confirm';
import { Field, Input } from '@/ui/Field';
import { Empty, goBack, TopBar, WritingScreen } from '@/ui/Screen';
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
  const [name, setName] = useState(garment?.name ?? '');
  const [price, setPrice] = useState(garment?.price ? String(garment.price).replace('.', ',') : '');

  // What is typed is saved after a pause and on the way out, not at every letter.
  const save = useRef(() => {});
  useEffect(() => {
    save.current = () => {
      const now = useStore.getState().garments[id];
      if (!now) return;
      const value = Number(price.replace(',', '.'));
      const next = { name: name.trim() || now.name, price: price.trim() && Number.isFinite(value) && value >= 0 ? value : undefined };
      if (next.name !== now.name || next.price !== now.price) update(id, next);
    };
    const timer = setTimeout(() => save.current(), 600);
    return () => clearTimeout(timer);
  }, [id, name, price, update]);
  useEffect(() => () => save.current(), []);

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
      <>
        <Stack.Screen options={{ gestureEnabled: false }} />
        <CutEditor
          start={garment}
          tool="erase"
          title={t('fixCut')}
          onCancel={() => setEditing(false)}
          onDone={(piece, box) => {
            if (piece.image !== garment.image) {
              const old = garment.image;
              update(garment.id, { ...piece, ...(garment.worn && { worn: insideSpot(garment.worn, box) }) });
              deleteImage(old);
            }
            setEditing(false);
          }}
        />
      </>
    );
  }

  const times = timesWorn(wears).get(garment.id) ?? 0;
  const side = Math.min(width, 560) - 40;
  const wear = () => {
    const s = useStore.getState();
    s.setSlot(garment.category, garment.id);
    router.dismissTo('/');
  };
  const change = async ({ name: typed, ...rest }: Partial<Draft>) => {
    if (typed !== undefined) setName(typed);
    if (rest.category && rest.category !== garment.category) {
      const used = useStore.getState().looks.filter((l) => l.outfit[garment.category] === garment.id).length;
      if (used && !(await confirm({ title: t('moveTitle'), text: t('moveText', { n: used }), yes: t('move'), no: t('cancel') }))) return;
    }
    if (Object.keys(rest).length) update(garment.id, rest);
  };
  const remove = async () => {
    if (!(await confirm({ title: t('deleteGarment'), text: t('deleteGarmentText'), yes: t('delete'), no: t('cancel'), danger: true }))) return;
    goBack();
    useStore.getState().removeGarment(garment.id);
  };

  return (
    <WritingScreen>
      <Stack.Screen options={{ gestureEnabled: true }} />
      <TopBar
        title={name}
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
        <GarmentForm value={{ ...garment, name }} onChange={change} />
        <Field label={t('price')}>
          <Input
            testID="price"
            value={price}
            keyboardType="decimal-pad"
            placeholder={t('pricePlaceholder')}
            accessibilityLabel={t('price')}
            maxLength={9}
            onChangeText={setPrice}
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
    </WritingScreen>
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
