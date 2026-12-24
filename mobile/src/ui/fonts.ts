import { Platform } from 'react-native';

const FILM = {
  'SofiaSansExtraCondensed-Black': require('@expo-google-fonts/sofia-sans-extra-condensed/900Black/SofiaSansExtraCondensed_900Black.ttf'),
  'Inter-Medium': require('@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf'),
} as const;

/** iPhones already have their letters: only the videos need files there. */
export const FONT_FILES: Record<string, number> =
  Platform.OS === 'ios'
    ? FILM
    : {
        ...FILM,
        'Inter-Light': require('@expo-google-fonts/inter/300Light/Inter_300Light.ttf'),
        'Inter-Regular': require('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf'),
        'Inter-SemiBold': require('@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'),
        'Inter-Bold': require('@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf'),
      };

if (Platform.OS === 'web' && typeof document !== 'undefined') {
  // Every weight has a file of its own: without this, browsers thicken the bold ones once more.
  const style = document.createElement('style');
  style.textContent = '*{font-synthesis:none;-webkit-font-smoothing:antialiased;-webkit-tap-highlight-color:transparent}input:focus,textarea:focus{outline:none}';
  document.head.append(style);
}
