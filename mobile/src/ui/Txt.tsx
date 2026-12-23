import { StyleSheet, Text, type TextProps } from 'react-native';

import { C, F } from './theme';

const styles = StyleSheet.create({
  hero: { fontFamily: F.display, fontSize: 60, lineHeight: 54, letterSpacing: -0.6 },
  title: { fontFamily: F.display, fontSize: 44, lineHeight: 44, letterSpacing: -0.3 },
  heading: { fontFamily: F.display, fontSize: 28, lineHeight: 30 },
  body: { fontFamily: F.regular, fontSize: 17, lineHeight: 24 },
  strong: { fontFamily: F.bold, fontSize: 17, lineHeight: 22 },
  small: { fontFamily: F.medium, fontSize: 15, lineHeight: 20 },
});

export type TxtKind = keyof typeof styles;

export function Txt({ kind = 'body', color = C.ink, style, ...props }: TextProps & { kind?: TxtKind; color?: string }) {
  const heading = kind === 'title' || kind === 'hero' || kind === 'heading';
  return (
    <Text
      accessibilityRole={heading ? 'header' : undefined}
      // Big condensed titles have no room to double in size; reading text does.
      maxFontSizeMultiplier={heading ? 1.15 : 1.5}
      {...props}
      style={[styles[kind], { color }, style]}
    />
  );
}
