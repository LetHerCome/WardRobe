import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ambient } from '@/lib/ambients';
import { useWords } from '@/lib/i18n';
import { FRAME_RATIO } from '@/lib/layout';
import { useStore } from '@/lib/store';
import { outfitItems, outfitKey } from '@/lib/style';
import type { Look } from '@/lib/types';
import { useToday } from '@/lib/useToday';
import { LOOK_TILE } from '@/looks/LookTile';
import { Button, RoundButton } from '@/ui/Button';
import { confirm } from '@/ui/confirm';
import { GarmentImage, OutfitView } from '@/ui/Garment';
import { Glass } from '@/ui/Glass';
import { haptic } from '@/ui/haptics';
import { Empty, goBack, TopBar } from '@/ui/Screen';
import { Tap } from '@/ui/Tap';
import { C, round, shine, SPRING, tight, W } from '@/ui/theme';
import { Drag, useZoom, ZoomPage } from '@/ui/Zoom';

export default function LookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useWords();
  const look = useStore((s) => s.looks.find((l) => l.id === id));
  if (look) return <LookPage look={look} />;
  return (
    <View style={[styles.flex, { backgroundColor: C.paper }]}>
      <TopBar />
      <Empty title={t('lookGone')} text="" />
    </View>
  );
}

/** The tile of a look, grown into its room. */
function LookPage({ look }: { look: Look }) {
  const { t } = useWords();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const zoom = useZoom();
  const garments = useStore((s) => s.garments);
  const wears = useStore((s) => s.wears);
  const [name, setName] = useState(look.name);
  const [panel, setPanel] = useState(290);
  const today = useToday();
  const hop = useSharedValue(1);

  const room = ambient(look.ambient);
  const dark = room.ink === '#FFFFFF';
  const wornToday = wears.some((w) => w.date === today && outfitKey(w.outfit) === outfitKey(look.outfit));
  const items = outfitItems(look.outfit, garments);
  const top = insets.top + 34;
  const stage = height - panel - top;
  const wide = Math.max(140, Math.min(width * 0.78, (stage * 0.96) / FRAME_RATIO, 460));
  const middle = top + stage / 2;
  const { k, scale } = zoom;
  // Where the outfit was on the tile, seen from the page.
  const small = scale ? (width * LOOK_TILE.wide) / wide : 0.9;
  const above = scale ? width * LOOK_TILE.top + (width * LOOK_TILE.wide * FRAME_RATIO) / 2 - middle : 60;
  const figure = useAnimatedStyle(() => ({ transform: [{ translateY: interpolate(k.value, [0, 1], [above, 0]) }, { scale: interpolate(k.value, [0, 1], [small, 1]) * hop.value }] }));
  const buttons = useAnimatedStyle(() => ({ opacity: interpolate(k.value, [0.5, 1], [0, 1], 'clamp'), transform: [{ scale: interpolate(k.value, [0.5, 1], [0.6, 1], 'clamp') }] }));
  const card = useAnimatedStyle(() => ({ transform: [{ translateY: interpolate(k.value, [0.15, 1], [panel + 40, 0], { extrapolateLeft: 'clamp' }) }] }));

  const wear = () => {
    const s = useStore.getState();
    if (wornToday) return s.unwear(today);
    s.wear(look.outfit, new Date());
    haptic.win();
    hop.value = withSequence(withTiming(1.05, { duration: 130 }), withSpring(1, SPRING.bouncy));
  };
  const openInRoom = () =>
    zoom.leave(() => {
      const s = useStore.getState();
      s.setOutfit(look.outfit);
      s.setAmbient(look.ambient);
      router.dismissTo('/');
    });
  const remove = async () => {
    if (!(await confirm({ title: t('deleteLook'), text: t('deleteLookText'), yes: t('delete'), no: t('cancel'), danger: true }))) return;
    zoom.leave(() => {
      goBack();
      useStore.getState().removeLook(look.id);
    });
  };

  return (
    <ZoomPage zoom={zoom} color={room.bg}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, shine(room.bg)]} />
      <Drag zoom={zoom}>
        <View style={[styles.stage, { height: height - panel }]}>
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: middle - (wide * FRAME_RATIO) / 2 }, figure]}>
            <OutfitView outfit={look.outfit} wardrobe={garments} width={wide} label={look.name} />
          </Animated.View>
        </View>
      </Drag>
      <View pointerEvents="box-none" style={[styles.bar, { top: insets.top + 6 }]}>
        <Animated.View style={buttons}><RoundButton testID="back" icon="close" label={t('close')} dark={dark} onPress={() => zoom.leave()} /></Animated.View>
        <Animated.View style={buttons}><RoundButton testID="delete-look" icon="trash" label={t('delete')} dark={dark} onPress={remove} /></Animated.View>
      </View>
      <KeyboardAvoidingView behavior="padding" pointerEvents="box-none" style={styles.low}>
        <Animated.View onLayout={(e) => setPanel(e.nativeEvent.layout.height)} style={[styles.place, card]}>
          <Glass thick radius={38} style={[styles.panel, { paddingBottom: Math.max(16, insets.bottom - 6) }]}>
            <TextInput
              testID="look-name"
              value={name}
              maxLength={40}
              returnKeyType="done"
              accessibilityLabel={t('name')}
              selectionColor={C.accent}
              onChangeText={setName}
              onEndEditing={() => {
                const next = name.trim() || look.name;
                setName(next);
                useStore.getState().updateLook(look.id, { name: next });
              }}
              style={styles.name}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.items}>
              {items.map((g) => (
                <Tap key={g.id} to={0.92} accessibilityLabel={g.name} onPress={() => router.push({ pathname: '/garment/[id]', params: { id: g.id } })} style={styles.item}>
                  <GarmentImage image={g.image} style={styles.flex} />
                </Tap>
              ))}
            </ScrollView>
            <View style={styles.row}>
              <Button testID="wear-today" kind={wornToday ? 'accent' : 'quiet'} icon={wornToday ? 'check' : undefined} label={t(wornToday ? 'wornToday' : 'wearToday')} onPress={wear} style={styles.flex} />
              <RoundButton icon="hanger" label={t('openInRoom')} size={52} bg="rgba(118,118,128,0.14)" onPress={openInRoom} />
            </View>
            <Button testID="look-video" icon="video" label={t('makeVideo')} onPress={() => router.push({ pathname: '/video', params: { look: look.id } })} />
          </Glass>
        </Animated.View>
      </KeyboardAvoidingView>
    </ZoomPage>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stage: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center' },
  bar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  low: { position: 'absolute', left: 0, right: 0, bottom: 0, top: 0, justifyContent: 'flex-end' },
  place: { padding: 8, width: '100%', maxWidth: 600, alignSelf: 'center' },
  panel: { paddingHorizontal: 18, paddingTop: 18, gap: 12 },
  name: { ...W.bold, fontSize: 26, letterSpacing: tight(26), color: C.ink, padding: 0, paddingHorizontal: 2, minHeight: 34, outlineWidth: 0 },
  strip: { flexGrow: 0, marginHorizontal: -18 },
  items: { gap: 8, paddingHorizontal: 18 },
  item: { width: 66, height: 70, ...round(18), backgroundColor: C.card, padding: 9 },
  row: { flexDirection: 'row', gap: 10 },
});
