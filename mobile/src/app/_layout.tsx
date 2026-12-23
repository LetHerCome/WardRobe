import { useFonts } from 'expo-font';
import * as ImagePicker from 'expo-image-picker';
import { router, SplashScreen } from 'expo-router';
import Stack from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useWords } from '@/lib/i18n';
import { leftBehind } from '@/lib/leftBehind';
import { prepareImages, sweepImages } from '@/lib/media';
import { startPremium } from '@/lib/premium';
import { useDisk, useStore } from '@/lib/store';
import { Button } from '@/ui/Button';
import { Empty } from '@/ui/Screen';
import { FONT_FILES } from '@/ui/fonts';
import { C } from '@/ui/theme';
import { toast, ToastHost } from '@/ui/Toast';

SplashScreen.preventAutoHideAsync();

/** The wardrobe is on the phone, so this is over in a blink. */
function useWardrobeReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const open = async () => {
      const images = Object.values(useStore.getState().garments).map((g) => g.image);
      // Only tidy up when the list of clothes was really there, or every picture would look left over.
      if (useDisk.getState().found) {
        try {
          sweepImages(new Set(images));
        } catch (error) {
          console.warn('Could not tidy up pictures', error);
        }
      }
      await prepareImages(images);
      setReady(true);
    };
    if (useStore.persist.hasHydrated()) void open();
    return useStore.persist.onFinishHydration(() => void open());
  }, []);
  return ready;
}

/** Android may close the app behind the camera. The photo is still there when it opens again. */
function usePhotosLeftBehind(ready: boolean) {
  useEffect(() => {
    if (!ready || Platform.OS !== 'android') return;
    ImagePicker.getPendingResultAsync()
      .then((result) => {
        if (!result || !('assets' in result) || !result.assets?.length) return;
        leftBehind.photos = result.assets.map((a) => a.uri);
        router.push('/add');
      })
      .catch(() => undefined);
  }, [ready]);
}

export default function RootLayout() {
  const [fonts, fontError] = useFonts(FONT_FILES);
  const wardrobe = useWardrobeReady();
  const unreadable = useDisk((s) => s.unreadable);
  const saveFailed = useDisk((s) => s.saveFailed);
  const { t } = useWords();
  const ready = (wardrobe || unreadable) && (fonts || !!fontError);

  useEffect(() => {
    void startPremium();
  }, []);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  useEffect(() => {
    if (saveFailed) toast(t('saveFailed'));
  }, [saveFailed, t]);
  usePhotosLeftBehind(ready && !unreadable);

  if (!ready) return null;
  if (unreadable) {
    return (
      <View style={styles.trouble}>
        <Empty title={t('unreadableTitle')} text={t('unreadable')}>
          <Button label={t('retry')} onPress={() => void useStore.persist.rehydrate()} />
        </Empty>
      </View>
    );
  }
  return (
    <GestureHandlerRootView style={styles.root}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.paper } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="add" options={{ animation: 'slide_from_bottom', gestureEnabled: false }} />
        <Stack.Screen name="video" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="premium" options={{ presentation: 'modal' }} />
        <Stack.Screen name="settings" />
        <Stack.Screen name="privacy" />
        <Stack.Screen name="garment/[id]" />
        <Stack.Screen name="look/[id]" />
      </Stack>
      <ToastHost />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.paper },
  trouble: { flex: 1, backgroundColor: C.paper, justifyContent: 'center' },
});
