import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** How much of the screen the keyboard takes, from the very bottom. */
export function useKeyboard(): number {
  const { bottom } = useSafeAreaInsets();
  const [height, setHeight] = useState(0);
  useEffect(() => {
    // iOS says it before the keyboard moves, Android only once it is there.
    const when = Platform.OS === 'ios' ? 'Will' : 'Did';
    const show = Keyboard.addListener(`keyboard${when}Show`, (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener(`keyboard${when}Hide`, () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  // Android leaves out the bar with its buttons, which is under the keyboard.
  return height && Platform.OS === 'android' ? height + bottom : height;
}
