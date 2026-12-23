import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { Linking, Platform } from 'react-native';

import type { Words } from './i18n';
import { toast } from '@/ui/Toast';

type T = Words['t'];
/** What a photo is for: a picture of the person, clothes laid flat, or clothes being worn. */
export type Purpose = 'you' | 'laid' | 'worn';
const KEY = 'photo-for';

export async function pickPhotos(t: T, limit = 1): Promise<string[]> {
  try {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: limit > 1, selectionLimit: limit, orderedSelection: limit > 1, quality: 1 });
    return r.canceled ? [] : r.assets.slice(0, limit).map((a) => a.uri);
  } catch (error) {
    console.warn('Could not open the photos', error);
    toast(t('failedPhoto'));
    return [];
  }
}

export async function takePhoto(t: T, purpose: Purpose): Promise<string[]> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    toast(t('noCamera'), permission.canAskAgain ? undefined : { label: t('openSettings'), onPress: () => void Linking.openSettings() });
    return [];
  }
  try {
    // Android may close the app behind the camera: leave a note for when it opens again.
    if (Platform.OS === 'android') await AsyncStorage.setItem(KEY, purpose);
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
    return r.canceled ? [] : r.assets.map((a) => a.uri);
  } catch (error) {
    console.warn('Could not take a photo', error);
    toast(t('failedPhoto'));
    return [];
  } finally {
    if (Platform.OS === 'android') void AsyncStorage.removeItem(KEY);
  }
}

/** The photo taken just before Android closed the app, if there is one. */
export async function photosLeftBehind(): Promise<{ purpose: Purpose; photos: string[] } | null> {
  if (Platform.OS !== 'android') return null;
  const purpose = ((await AsyncStorage.getItem(KEY)) ?? 'laid') as Purpose;
  await AsyncStorage.removeItem(KEY);
  const result = await ImagePicker.getPendingResultAsync();
  if (!result || !('assets' in result) || !result.assets?.length) return null;
  return { purpose, photos: result.assets.map((a) => a.uri) };
}
