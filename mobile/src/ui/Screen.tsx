import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useWords } from '@/lib/i18n';

import { RoundButton } from './Button';
import { Icon, type IconName } from './Icon';
import { C, round } from './theme';
import { Txt } from './Txt';

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** The bar of a screen that does not scroll under it. */
export function TopBar({ title, onBack, close, right, color = C.ink, dark }: { title?: string; onBack?: () => void; close?: boolean; right?: ReactNode; color?: string; dark?: boolean }) {
  const insets = useSafeAreaInsets();
  const { t } = useWords();
  return (
    <View style={[styles.bar, { paddingTop: insets.top + 6 }]}>
      <View style={styles.side}><RoundButton testID="back" icon={close ? 'close' : 'back'} label={t(close ? 'close' : 'back')} dark={dark} onPress={onBack ?? goBack} /></View>
      <Txt kind="strong" color={color} numberOfLines={1} accessibilityRole="header" style={styles.title}>{title}</Txt>
      <View style={[styles.side, styles.right]}>{right}</View>
    </View>
  );
}

/** A screen with something to write in. iOS makes room for the keyboard by itself, in the parts that scroll. */
export function WritingScreen({ children }: { children: ReactNode }) {
  return <KeyboardAvoidingView behavior="padding" enabled={Platform.OS === 'android'} style={styles.screen}>{children}</KeyboardAvoidingView>;
}

/** Nothing to show yet, and what to do about it. */
export function Empty({ icon, title, text, children }: { icon?: IconName; title: string; text: string; children?: ReactNode }) {
  return (
    <View style={styles.empty}>
      {icon && <View style={styles.sign}><Icon name={icon} size={34} color={C.muted} weight={1.4} /></View>}
      <Txt kind="heading" style={styles.centered}>{title}</Txt>
      {!!text && <Txt kind="sub" color={C.muted} style={styles.centered}>{text}</Txt>}
      {children && <View style={styles.next}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  side: { width: 92, flexDirection: 'row' },
  right: { justifyContent: 'flex-end' },
  title: { flex: 1, textAlign: 'center' },
  empty: { alignItems: 'center', gap: 6, paddingHorizontal: 32, paddingVertical: 48 },
  sign: { width: 76, height: 76, ...round(24), backgroundColor: C.chip, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  next: { marginTop: 18, alignSelf: 'stretch' },
  centered: { textAlign: 'center' },
});
