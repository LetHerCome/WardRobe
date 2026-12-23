import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ambient } from '@/lib/ambients';
import { useWords } from '@/lib/i18n';
import { FRAME_RATIO } from '@/lib/layout';
import { useStore } from '@/lib/store';
import { outfitItems, outfitKey } from '@/lib/style';
import { useToday } from '@/lib/useToday';
import { Button, RoundButton } from '@/ui/Button';
import { confirm } from '@/ui/confirm';
import { GarmentImage, OutfitView } from '@/ui/Garment';
import { haptic } from '@/ui/haptics';
import { Empty, goBack, TopBar } from '@/ui/Screen';
import { Tap } from '@/ui/Tap';
import { C, F, SPRING } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

export default function LookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useWords();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const look = useStore((s) => s.looks.find((l) => l.id === id));
  const garments = useStore((s) => s.garments);
  const wears = useStore((s) => s.wears);
  const [name, setName] = useState(look?.name ?? '');
  const today = useToday();
  const hop = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: hop.value }] }));

  if (!look) {
    return (
      <View style={[styles.screen, { backgroundColor: C.paper }]}>
        <TopBar />
        <Empty title={t('lookGone')} text="" />
      </View>
    );
  }
  const room = ambient(look.ambient);
  const wornToday = wears.some((w) => w.date === today && outfitKey(w.outfit) === outfitKey(look.outfit));
  const items = outfitItems(look.outfit, garments);
  const size = Math.min(width - 72, (height - insets.top - insets.bottom - 420) / FRAME_RATIO, 420);

  const wear = () => {
    const s = useStore.getState();
    if (wornToday) return s.unwear(today);
    s.wear(look.outfit, new Date());
    haptic.win();
    hop.value = withSequence(withTiming(1.06, { duration: 120 }), withSpring(1, SPRING.bouncy));
  };
  const openInRoom = () => {
    const s = useStore.getState();
    s.setOutfit(look.outfit);
    s.setAmbient(look.ambient);
    router.dismissTo('/');
  };
  const remove = async () => {
    if (!(await confirm({ title: t('deleteLook'), text: t('deleteLookText'), yes: t('delete'), no: t('cancel'), danger: true }))) return;
    goBack();
    useStore.getState().removeLook(look.id);
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.screen, { backgroundColor: room.bg }]}>
      <StatusBar style={room.ink === '#FFFFFF' ? 'light' : 'dark'} />
      <TopBar right={<RoundButton testID="delete-look" icon="trash" label={t('delete')} size={44} onPress={remove} />} />
      <View style={styles.middle}>
        <Animated.View style={style}>
          <OutfitView outfit={look.outfit} wardrobe={garments} width={Math.max(150, size)} label={look.name} />
        </Animated.View>
      </View>
      <Animated.View entering={FadeInDown.duration(280)} style={[styles.panel, { paddingBottom: insets.bottom + 16 }]}>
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
            <Tap key={g.id} accessibilityLabel={g.name} onPress={() => router.push({ pathname: '/garment/[id]', params: { id: g.id } })} style={styles.item}>
              <GarmentImage image={g.image} style={styles.picture} />
            </Tap>
          ))}
        </ScrollView>
        <View style={styles.row}>
          <Button testID="wear-today" kind={wornToday ? 'accent' : 'quiet'} icon={wornToday ? 'check' : undefined} label={t(wornToday ? 'wornToday' : 'wearToday')} onPress={wear} style={styles.flex} />
          <RoundButton icon="hanger" label={t('openInRoom')} size={56} bg={C.chip} onPress={openInRoom} />
        </View>
        <Button testID="look-video" icon="video" label={t('makeVideo')} onPress={() => router.push({ pathname: '/video', params: { look: look.id } })} />
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  middle: { flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  panel: { backgroundColor: C.paper, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 18, gap: 12, width: '100%', maxWidth: 620, alignSelf: 'center' },
  name: { fontFamily: F.display, fontSize: 32, color: C.ink, padding: 0, minHeight: 40 },
  strip: { flexGrow: 0, marginHorizontal: -20 },
  items: { gap: 10, paddingHorizontal: 20 },
  item: { width: 68, height: 76, borderRadius: 18, backgroundColor: '#FFFFFF', padding: 8 },
  picture: { flex: 1 },
  row: { flexDirection: 'row', gap: 10 },
});
