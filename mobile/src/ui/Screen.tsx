import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useWords } from '@/lib/i18n';

import { RoundButton } from './Button';
import { C } from './theme';
import { Txt } from './Txt';

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** The bar of a screen opened on top of the tabs. */
export function TopBar({ title, onBack, close, right, color = C.ink, bg = '#FFFFFF' }: { title?: string; onBack?: () => void; close?: boolean; right?: ReactNode; color?: string; bg?: string }) {
  const insets = useSafeAreaInsets();
  const { t } = useWords();
  return (
    <View style={[styles.bar, { paddingTop: insets.top + 8 }]}>
      <RoundButton testID="back" icon={close ? 'close' : 'back'} label={t(close ? 'close' : 'back')} size={44} bg={bg} onPress={onBack ?? goBack} />
      <Txt kind="heading" color={color} numberOfLines={1} style={styles.title}>{title}</Txt>
      <View style={styles.right}>{right}</View>
    </View>
  );
}

/** A screen with something to write in. iOS makes room for the keyboard by itself, in the parts that scroll. */
export function WritingScreen({ children }: { children: ReactNode }) {
  return <KeyboardAvoidingView behavior="padding" enabled={Platform.OS === 'android'} style={styles.screen}>{children}</KeyboardAvoidingView>;
}

export function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <Txt kind="title" style={styles.centered}>{title}</Txt>
      <Txt color={C.muted} style={styles.centered}>{text}</Txt>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 8 },
  title: { flex: 1 },
  right: { minWidth: 44, alignItems: 'flex-end' },
  empty: { alignItems: 'center', gap: 14, paddingHorizontal: 32, paddingVertical: 48 },
  centered: { textAlign: 'center' },
});
