import { StyleSheet, Text, type TextProps } from 'react-native';

import { C, tight, W } from './theme';

const line = (fontSize: number, lineHeight: number) => ({ fontSize, lineHeight, letterSpacing: tight(fontSize) });

/** The sizes of iOS, by what they are for. */
const styles = StyleSheet.create({
  hero: { ...W.bold, ...line(38, 43) },
  title: { ...W.bold, ...line(34, 41) },
  heading: { ...W.bold, ...line(22, 28) },
  body: { ...W.regular, ...line(17, 23) },
  strong: { ...W.semibold, ...line(17, 22) },
  sub: { ...W.regular, ...line(15, 20) },
  small: { ...W.regular, ...line(13, 18) },
  label: { ...W.semibold, ...line(13, 18) },
  tiny: { ...W.medium, ...line(11, 13) },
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
