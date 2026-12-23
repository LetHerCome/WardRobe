import { Image } from 'expo-image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ambient } from '@/lib/ambients';
import { looksWhole } from '@/lib/body';
import { useWords } from '@/lib/i18n';
import { takeLeftBehind } from '@/lib/leftBehind';
import { contain } from '@/lib/layout';
import { deleteImage, imageSource, keepPhoto, portrait, type Portrait } from '@/lib/media';
import { pickPhotos, takePhoto } from '@/lib/photos';
import { uid, useStore } from '@/lib/store';
import { Button } from '@/ui/Button';
import { haptic } from '@/ui/haptics';
import { Group, Row } from '@/ui/List';
import { rise } from '@/ui/motion';
import { Scanner } from '@/ui/Scanner';
import { C, round } from '@/ui/theme';
import { toast } from '@/ui/Toast';
import { Txt } from '@/ui/Txt';

import { Backdrop, Ground } from './Backdrop';
import { useHeaven } from './useHeaven';

type Found = Portrait & { photo: string };

/** From a photo of the person to the person standing in the app. */
export function AddYou({ onDone, onLater }: { onDone: () => void; onLater?: () => void }) {
  const { t } = useWords();
  const insets = useSafeAreaInsets();
  const heaven = useHeaven(ambient(useStore((s) => s.ambient)), null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [slow, setSlow] = useState(false);
  const [box, setBox] = useState({ w: 0, h: 0 });
  /** Pictures nobody said yes to yet. */
  const loose = useRef<Found | null>(null);
  const turn = useRef(0);

  const forget = useCallback(() => {
    if (!loose.current) return;
    deleteImage(loose.current.image);
    deleteImage(loose.current.photo);
    loose.current = null;
  }, []);
  useEffect(() => () => {
    turn.current++;
    forget();
  }, [forget]);

  const use = useCallback(async (uri: string | undefined) => {
    if (!uri) return;
    const mine = ++turn.current;
    forget();
    setFound(null);
    setSlow(false);
    setPhoto(uri);
    const timer = setTimeout(() => turn.current === mine && setSlow(true), 3500);
    try {
      const person = await portrait(uri);
      const next = { ...person, photo: await keepPhoto(uri) };
      if (turn.current !== mine) {
        deleteImage(next.image);
        deleteImage(next.photo);
        return;
      }
      loose.current = next;
      setFound(next);
      haptic.win();
    } catch (error) {
      console.warn('No portrait', error);
      if (turn.current !== mine) return;
      setPhoto(null);
      toast(t('failedPhoto'));
    } finally {
      clearTimeout(timer);
    }
  }, [forget, t]);

  useEffect(() => {
    void use(takeLeftBehind('you')?.photos[0]);
  }, [use]);

  const keep = () => {
    if (!found) return;
    const { image, ratio, cut, body, photo: original } = found;
    loose.current = null;
    useStore.getState().setAvatar({ id: uid(), image, ratio, cut, body, photo: original });
    haptic.thud();
    onDone();
  };

  if (!photo) {
    return (
      <View style={styles.flex}>
        <ScrollView contentContainerStyle={styles.body}>
          <Animated.View entering={rise(0)}>
            <Txt kind="hero">{t('w3Title')}</Txt>
          </Animated.View>
          <Animated.View entering={rise(1)}>
            <Group inset={62} note={t('photoStays')}>
              {([['today', 'w3Tip1', '#2F6FD6'], ['fit', 'w3Tip2', '#D9661F'], ['clear', 'w3Tip3', '#2A9A4B']] as const).map(([icon, key, tint]) => <Row key={key} icon={icon} tint={tint} label={t(key)} />)}
            </Group>
          </Animated.View>
        </ScrollView>
        <View style={[styles.foot, { paddingBottom: insets.bottom + 16 }]}>
          <Button testID="you-gallery" icon="photos" label={t('gallery')} onPress={async () => use((await pickPhotos(t))[0])} />
          <Button testID="you-camera" kind="quiet" icon="camera" label={t('camera')} onPress={async () => use((await takePhoto(t, 'you'))[0])} />
          {onLater && <Button testID="you-later" kind="bare" label={t('later')} onPress={onLater} />}
        </View>
      </View>
    );
  }

  const size = found && contain(found.ratio, { w: box.w - 40, h: box.h * 0.94 });
  const warning = found && (!found.cut ? t('notCut') : !looksWhole(found.ratio) ? t('notWhole') : null);
  return (
    <View style={styles.flex}>
      <View testID="you-stage" style={styles.stage} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {box.w > 0 && <Backdrop heaven={heaven} floor={box.h} />}
        {size && found ? (
          <Animated.View entering={FadeIn.duration(520)} style={styles.stand}>
            {found.cut && <View style={{ position: 'absolute', bottom: -size.h * 0.03, left: found.body.axis * size.h - size.h * 0.2 }}><Ground width={size.h * 0.4} /></View>}
            <Image testID="you-found" accessibilityLabel={t('yourPhoto')} source={imageSource(found.image)} contentFit="fill" style={{ width: size.w, height: size.h, borderRadius: found.cut ? 0 : 20 }} />
          </Animated.View>
        ) : (
          <Animated.View exiting={FadeOut.duration(260)} style={StyleSheet.absoluteFill}>
            <Image source={{ uri: photo }} contentFit="cover" blurRadius={28} style={[StyleSheet.absoluteFill, styles.around]} />
            <Image source={{ uri: photo }} contentFit="contain" style={StyleSheet.absoluteFill} />
            {box.h > 0 && <Scanner height={box.h} />}
          </Animated.View>
        )}
      </View>
      <View style={[styles.foot, styles.steady, { paddingBottom: insets.bottom + 16 }]} accessibilityLiveRegion="polite">
        <Animated.View key={String(!!found)} entering={rise()}><Txt kind="title">{t(found ? 'hereYouAre' : 'cuttingYou')}</Txt></Animated.View>
        {found ? warning && <Txt color={C.muted}>{warning}</Txt> : slow && <Txt color={C.muted}>{t('cuttingFirst')}</Txt>}
        {found && (
          <View style={styles.row}>
            <Button testID="you-other" kind="quiet" label={t('otherPhoto')} style={styles.flex} onPress={() => { turn.current++; forget(); setFound(null); setPhoto(null); }} />
            <Button testID="you-keep" label={t('keepIt')} style={styles.flex} onPress={keep} />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16, gap: 24, width: '100%', maxWidth: 560, alignSelf: 'center' },
  foot: { paddingHorizontal: 20, paddingTop: 14, gap: 10, width: '100%', maxWidth: 560, alignSelf: 'center' },
  // The buttons arrive without moving the picture.
  steady: { minHeight: 146 },
  stage: { flex: 1, marginHorizontal: 12, ...round(36), overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' },
  // What the photo does not cover, in its own colours.
  around: { transform: [{ scale: 1.15 }], opacity: 0.7 },
  stand: { marginBottom: 14 },
  row: { flexDirection: 'row', gap: 10, marginTop: 6 },
});
