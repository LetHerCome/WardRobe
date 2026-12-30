import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { useStore } from '@/lib/store';

const on = () => Platform.OS !== 'web' && useStore.getState().haptics;
const quiet = () => undefined;

export const haptic = {
  /** One garment passing by. */
  tick: () => void (on() && Haptics.selectionAsync().catch(quiet)),
  tap: () => void (on() && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(quiet)),
  /** A row of the shuffle stopping. */
  thud: () => void (on() && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(quiet)),
  win: () => void (on() && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(quiet)),
  warn: () => void (on() && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(quiet)),
};
