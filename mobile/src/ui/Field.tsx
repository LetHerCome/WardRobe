import type { ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { C, F } from './theme';
import { Txt } from './Txt';

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Txt kind="small" color={C.muted}>{label}</Txt>
      {children}
    </View>
  );
}

export function Input({ style, ...props }: TextInputProps) {
  return <TextInput placeholderTextColor="#808388" selectionColor={C.accent} maxFontSizeMultiplier={1.5} {...props} style={[styles.input, style]} />;
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  input: { minHeight: 52, borderRadius: 16, backgroundColor: '#FFFFFF', paddingHorizontal: 16, fontFamily: F.medium, fontSize: 17, color: C.ink },
});
