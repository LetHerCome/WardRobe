import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';

const KEY = 'wardrobe-person';
let known: Promise<string> | undefined;

/** A random code for this copy of the app. It says nothing about the person. */
export const ownId = (): Promise<string> =>
  (known ??= (async () => {
    const old = await AsyncStorage.getItem(KEY).catch(() => null);
    if (old) return old;
    const made = randomUUID();
    await AsyncStorage.setItem(KEY, made).catch(() => undefined);
    return made;
  })());
