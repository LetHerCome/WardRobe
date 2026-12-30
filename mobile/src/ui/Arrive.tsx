import { useIsFocused } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform } from 'react-native';

import { ToastHost } from './Toast';

/** On iPhone these pages cover the rest of the app, messages included: each needs a place of its own for them. */
const COVERS = new Set(Platform.OS === 'ios' ? ['you', 'add', 'video', 'premium', 'garment/[id]', 'look/[id]'] : []);

/** Phones move whole screens by themselves. The browser copy does it in `Arrive.web.tsx`. */
export function Arrive({ name, children }: { name: string; children: ReactNode }) {
  const focused = useIsFocused();
  return (
    <>
      {children}
      {focused && COVERS.has(name) && <ToastHost />}
    </>
  );
}
