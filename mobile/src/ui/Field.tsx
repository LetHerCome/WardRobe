import type { ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { C, LIFT, round, tight, W } from './theme';
import { Txt } from './Txt';

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Txt kind="strong" style={styles.label}>{label}</Txt>
      {children}
    </View>
  );
}

export function Input({ style, ...props }: TextInputProps) {
  return <TextInput placeholderTextColor="#8A8A90" selectionColor={C.accent} maxFontSizeMultiplier={1.5} {...props} style={[styles.input, style]} />;
}

const styles = StyleSheet.create({
  field: { gap: 9 },
  label: { paddingHorizontal: 4 },
  input: { minHeight: 52, ...round(20), backgroundColor: C.card, ...LIFT, paddingHorizontal: 18, ...W.regular, fontSize: 17, letterSpacing: tight(17), color: C.ink, outlineWidth: 0 },
});
