import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CutEditor } from '@/closet/CutEditor';
import { GarmentForm, type Draft } from '@/closet/GarmentForm';
import { Hanging } from '@/closet/Hanging';
import { TILE } from '@/closet/tile';
import { insideSpot } from '@/lib/body';
import { useWords } from '@/lib/i18n';
import { timesWorn } from '@/lib/insights';
import { deleteImage } from '@/lib/media';
import { isSample } from '@/lib/samples';
import { useStore } from '@/lib/store';
import type { Garment } from '@/lib/types';
import { Button, RoundButton } from '@/ui/Button';
import { confirm } from '@/ui/confirm';
import { Field, Input } from '@/ui/Field';
import { Group, Row } from '@/ui/List';
import { Veil } from '@/ui/Page';
import { Empty, goBack, TopBar, WritingScreen } from '@/ui/Screen';
import { C, shadow, tight, W } from '@/ui/theme';
import { Txt } from '@/ui/Txt';
import { Drag, useZoom, ZoomPage, ZoomScroll } from '@/ui/Zoom';

export default function GarmentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useWords();
  const garment = useStore((s) => s.garments[id]);
  if (garment) return <GarmentPage garment={garment} />;
  return (
    <View style={styles.screen}>
      <TopBar />
      <Empty title={t('notFound')} text="" />
    </View>
  );
}

/** The tile of a garment, grown into a page: the picture and the name stay where they were, the rest comes up under them. */
function GarmentPage({ garment }: { garment: Garment }) {
  const { id } = garment;
  const { t, worn, money, date } = useWords();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const zoom = useZoom();
  const wears = useStore((s) => s.wears);
  const update = useStore((s) => s.updateGarment);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(garment.name);
  const [price, setPrice] = useState(garment.price ? String(garment.price).replace('.', ',') : '');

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

  const times = timesWorn(wears).get(id) ?? 0;
  const wide = Math.min(width, 560);
  const { k, scale } = zoom;
  // A page has the clock above it, a tile does not.
  const down = useAnimatedStyle(() => ({ transform: [{ translateY: interpolate(k.value, [0, 1], [scale ? -insets.top : 0, 0]) }] }));
  const rest = useAnimatedStyle(() => ({ opacity: interpolate(k.value, [0.25, 0.8], [0, 1], 'clamp') }));
  const buttons = useAnimatedStyle(() => ({ opacity: interpolate(k.value, [0.5, 1], [0, 1], 'clamp'), transform: [{ scale: interpolate(k.value, [0.5, 1], [0.6, 1], 'clamp') }] }));
  const foot = useAnimatedStyle(() => ({ transform: [{ translateY: interpolate(k.value, [0.3, 1], [140, 0], 'clamp') }] }));

  const wear = () =>
    zoom.leave(() => {
      useStore.getState().setSlot(garment.category, id);
      router.dismissTo('/');
    });
  const change = async ({ name: typed, ...rest }: Partial<Draft>) => {
    if (typed !== undefined) setName(typed);
    if (rest.category && rest.category !== garment.category) {
      const used = useStore.getState().looks.filter((l) => l.outfit[garment.category] === id).length;
      if (used && !(await confirm({ title: t('moveTitle'), text: t('moveText', { n: used }), yes: t('move'), no: t('cancel') }))) return;
    }
    if (Object.keys(rest).length) update(id, rest);
  };
  const remove = async () => {
    if (!(await confirm({ title: t('deleteGarment'), text: t('deleteGarmentText'), yes: t('delete'), no: t('cancel'), danger: true }))) return;
    zoom.leave(() => {
      goBack();
      useStore.getState().removeGarment(id);
    });
  };

  return (
    <ZoomPage zoom={zoom} color={C.paper}>
      {editing ? (
        <CutEditor
          start={garment}
          tool="erase"
          title={t('fixCut')}
          onCancel={() => setEditing(false)}
          onDone={(piece, box) => {
            if (piece.image !== garment.image) {
              const old = garment.image;
              update(id, { ...piece, ...(garment.worn && { worn: insideSpot(garment.worn, box) }) });
              deleteImage(old);
            }
            setEditing(false);
          }}
        />
      ) : (
        <WritingScreen>
          <ZoomScroll zoom={zoom} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 108 }}>
            <Animated.View style={down}>
              <Drag zoom={zoom}>
                <View style={[styles.hero, { height: width * TILE.tall + insets.top }]}>
                  <View style={{ position: 'absolute', top: insets.top + width * TILE.top, left: width * TILE.side }}>
                    <Hanging there image={garment.image} ratio={garment.ratio} width={width * (1 - TILE.side * 2)} height={width * (TILE.tall - TILE.top - TILE.bottom)} label={garment.name} />
                  </View>
                  <Txt accessibilityRole="header" numberOfLines={1} maxFontSizeMultiplier={1} style={[styles.name, { left: width * TILE.edge, right: width * TILE.edge, bottom: width * TILE.edge, fontSize: Math.min(width * TILE.letters, 44), lineHeight: Math.min(width * TILE.letters, 44) * 1.25, letterSpacing: tight(30) }]}>{name}</Txt>
                </View>
              </Drag>
              <Animated.View style={[styles.body, { maxWidth: wide }, rest]}>
                <Group>
                  <Row icon="hanger" tint={C.accent} label={worn(times)} note={garment.price && times ? t('perWear', { price: money(garment.price / times) }) : undefined} />
                  <Row icon="agenda" tint="#5B6472" label={t('addedOn', { date: date(new Date(garment.createdAt)) })} />
                </Group>
                <GarmentForm value={{ ...garment, name }} onChange={change} />
                <Field label={t('price')}>
                  <Input testID="price" value={price} keyboardType="decimal-pad" placeholder={t('pricePlaceholder')} accessibilityLabel={t('price')} maxLength={9} onChangeText={setPrice} />
                </Field>
                <View style={styles.more}>
                  {!isSample(garment) && <Button kind="quiet" icon="eraser" label={t('fixCut')} onPress={() => setEditing(true)} />}
                  <Button testID="delete" kind="danger" icon="trash" label={t('delete')} onPress={remove} />
                </View>
              </Animated.View>
            </Animated.View>
          </ZoomScroll>
          <View pointerEvents="none" style={[styles.top, { height: insets.top + 54 }]}><Veil y={zoom.scrolled} from={width * TILE.tall - 110} /></View>
          <View pointerEvents="box-none" style={[styles.bar, { top: insets.top + 6 }]}>
            <Animated.View style={buttons}><RoundButton testID="back" icon="close" label={t('close')} onPress={() => zoom.leave()} /></Animated.View>
            <Animated.View style={buttons}>
              <RoundButton icon="looks" label={t('favorites')} color={garment.favorite ? C.accent : C.ink} fill={garment.favorite ? C.accent : undefined} onPress={() => update(id, { favorite: !garment.favorite })} />
            </Animated.View>
          </View>
          <Animated.View pointerEvents="box-none" style={[styles.foot, { paddingBottom: Math.max(insets.bottom, 16) }, foot]}>
            <Button testID="wear" kind="accent" icon="hanger" label={t('wearIt')} onPress={wear} style={styles.wear} />
          </Animated.View>
        </WritingScreen>
      )}
    </ZoomPage>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  hero: { backgroundColor: C.card },
  name: { position: 'absolute', ...W.semibold },
  body: { paddingHorizontal: 20, paddingTop: 22, gap: 26, alignSelf: 'center', width: '100%' },
  more: { gap: 10 },
  top: { position: 'absolute', left: 0, right: 0, top: 0 },
  bar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  // The page fades out behind the button instead of ending at it.
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 34, backgroundImage: 'linear-gradient(rgba(242,242,247,0), rgba(242,242,247,0.96) 46%)' },
  wear: { width: '100%', maxWidth: 520, alignSelf: 'center', ...shadow('0 10px 26px rgba(158,27,60,0.28)', 8, C.accent) },
});
