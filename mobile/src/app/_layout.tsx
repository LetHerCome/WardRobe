import { useFonts } from 'expo-font';
import { SplashScreen } from 'expo-router';
import Stack from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { prepareImages, sweepImages } from '@/lib/media';
import { startPremium } from '@/lib/premium';
import { useStore } from '@/lib/store';
import { FONT_FILES } from '@/ui/fonts';
import { C } from '@/ui/theme';
import { ToastHost } from '@/ui/Toast';

SplashScreen.preventAutoHideAsync();

/** The wardrobe is on the phone, so this is over in a blink. */
function useWardrobeReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const open = async () => {
      const images = Object.values(useStore.getState().garments).map((g) => g.image);
      try {
        sweepImages(new Set(images));
      } catch (error) {
        console.warn('Could not tidy up pictures', error);
      }
      await prepareImages(images);
      setReady(true);
    };
    if (useStore.persist.hasHydrated()) void open();
    return useStore.persist.onFinishHydration(() => void open());
  }, []);
  return ready;
}

export default function RootLayout() {
  const [fonts, fontError] = useFonts(FONT_FILES);
  const wardrobe = useWardrobeReady();
  const ready = wardrobe && (fonts || !!fontError);

  useEffect(() => {
    void startPremium();
  }, []);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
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

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: C.paper } });
