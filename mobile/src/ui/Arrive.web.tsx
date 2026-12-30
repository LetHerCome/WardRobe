import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { C } from './theme';

/** Where each screen comes from, as on an iPhone. The others look after themselves. */
const FROM: Record<string, 'side' | 'below' | 'nowhere'> = { settings: 'side', privacy: 'side', add: 'below', you: 'below', video: 'below', premium: 'below', welcome: 'nowhere' };
const AWAY = { side: 'translateX(100%)', below: 'translateY(100%)', nowhere: 'none' };
const MOVE = { duration: 520, easing: 'cubic-bezier(0.32,0.72,0,1)' };

/** Browsers swap screens in one blow. This slides them in, and slides a copy out once the real one is gone. */
export function Arrive({ name, children }: { name: string; children: ReactNode }) {
  const box = useRef<React.ComponentRef<typeof View>>(null);
  useLayoutEffect(() => {
    const page = box.current as unknown as HTMLElement | null;
    const from = FROM[name];
    if (!page || !from || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const away = { transform: AWAY[from], opacity: from === 'nowhere' ? 0 : 1 };
    const here = { transform: 'none', opacity: 1 };
    const behind = () => {
      const all = [...document.querySelectorAll<HTMLElement>('[data-testid="screen"]')].filter((el) => el !== page && el.offsetParent);
      return from === 'side' ? all[all.length - 1] : undefined;
    };
    if (from !== 'nowhere') page.animate([away, here], MOVE);
    behind()?.animate([{ transform: 'none' }, { transform: 'translateX(-28%)' }], MOVE);
    return () => {
      const copy = page.cloneNode(true) as HTMLElement;
      const [old, now] = [page.querySelectorAll('*'), copy.querySelectorAll('*')];
      Object.assign(copy.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '9' });
      copy.removeAttribute('data-testid');
      const places = [...old].map((el, i) => [i, el.scrollTop] as const).filter(([, top]) => top);
      document.body.append(copy);
      for (const [i, top] of places) now[i]!.scrollTop = top;
      copy.animate([here, away], from === 'nowhere' ? { duration: 360, easing: 'ease' } : MOVE).onfinish = () => copy.remove();
      requestAnimationFrame(() => behind()?.animate([{ transform: 'translateX(-28%)' }, { transform: 'none' }], MOVE));
    };
  }, [name]);
  return <View ref={box} testID="screen" style={[styles.screen, name in FROM && styles.solid]}>{children}</View>;
}

const styles = StyleSheet.create({ screen: { flex: 1 }, solid: { backgroundColor: C.paper } });
