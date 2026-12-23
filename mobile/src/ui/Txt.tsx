import { StyleSheet, Text, type TextProps } from 'react-native';

import { C, F } from './theme';

const styles = StyleSheet.create({
  hero: { fontFamily: F.display, fontSize: 42, lineHeight: 46, letterSpacing: -0.8 },
  title: { fontFamily: F.display, fontSize: 32, lineHeight: 38, letterSpacing: -0.5 },
  heading: { fontFamily: F.display, fontSize: 22, lineHeight: 28, letterSpacing: -0.2 },
  body: { fontFamily: F.regular, fontSize: 16, lineHeight: 23 },
  strong: { fontFamily: F.bold, fontSize: 16, lineHeight: 21 },
  small: { fontFamily: F.medium, fontSize: 14, lineHeight: 19 },
});

export type TxtKind = keyof typeof styles;

export function Txt({ kind = 'body', color = C.ink, style, ...props }: TextProps & { kind?: TxtKind; color?: string }) {
  const heading = kind === 'title' || kind === 'hero' || kind === 'heading';
  return (
    <Text
      accessibilityRole={heading ? 'header' : undefined}
      // Big titles have no room to double in size; reading text does.
      maxFontSizeMultiplier={heading ? 1.15 : 1.5}
      {...props}
      style={[styles[kind], { color }, style]}
    />
  );
}
