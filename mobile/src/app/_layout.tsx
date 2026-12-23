import { useFonts } from 'expo-font';
import { Redirect, router, SplashScreen, usePathname } from 'expo-router';
import Stack from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useWords } from '@/lib/i18n';
import { leftBehind } from '@/lib/leftBehind';
import { prepareImages, sweepImages } from '@/lib/media';
import { photosLeftBehind } from '@/lib/photos';
import { startPremium } from '@/lib/premium';
import { onReminderTap, planReminders } from '@/lib/reminders';
import { picturesOf, useDisk, useStore } from '@/lib/store';
import { AboveHost } from '@/ui/Above';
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
      const images = picturesOf(useStore.getState());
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
  const [looked, setLooked] = useState(false);
  useEffect(() => {
    if (!ready) return;
    photosLeftBehind()
      .then((found) => {
        if (!found) return;
        Object.assign(leftBehind, found);
        // The first steps look for it by themselves.
        if (useStore.getState().welcomed) setTimeout(() => router.push(found.purpose === 'you' ? '/you' : '/add'));
      })
      .catch(() => undefined)
      .finally(() => setLooked(true));
  }, [ready]);
  return looked;
}

/** Reminders follow the appointments, and a tap on one opens its appointment. */
function useReminders(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    void planReminders();
    const stop = useStore.subscribe((s, old) => {
      if (s.appointments !== old.appointments || s.reminders !== old.reminders || s.language !== old.language || s.looks !== old.looks) void planReminders();
    });
    const untap = onReminderTap((appointment) => router.navigate({ pathname: '/', params: { appointment } }));
    return () => {
      stop();
      untap();
    };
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
    if (saveFailed) toast(t('saveFailed'));
  }, [saveFailed, t]);
  const looked = usePhotosLeftBehind(ready && !unreadable);
  const welcomed = useStore((s) => s.welcomed);
  const path = usePathname();
  useReminders(ready && !unreadable && welcomed);

  const open = ready && (looked || unreadable);
  useEffect(() => {
    if (open) SplashScreen.hideAsync();
  }, [open]);

  if (!open) return null;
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
      <AboveHost>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.paper } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="welcome" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="you" options={{ animation: 'slide_from_bottom', gestureEnabled: false }} />
          <Stack.Screen name="add" options={{ animation: 'slide_from_bottom', gestureEnabled: false }} />
          <Stack.Screen name="video" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="premium" options={{ presentation: 'modal' }} />
          <Stack.Screen name="settings" />
          <Stack.Screen name="privacy" />
          <Stack.Screen name="garment/[id]" />
          <Stack.Screen name="look/[id]" />
        </Stack>
        {!welcomed && path !== '/welcome' && path !== '/samples' && <Redirect href="/welcome" />}
      </AboveHost>
      <ToastHost />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.paper },
  trouble: { flex: 1, backgroundColor: C.paper, justifyContent: 'center' },
});
