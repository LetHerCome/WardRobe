import { ActivityIndicator, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { Glass } from './Glass';
import { Icon, type IconName } from './Icon';
import { Tap } from './Tap';
import { C, LIFT, round } from './theme';
import { Txt } from './Txt';

type Kind = 'ink' | 'accent' | 'white' | 'quiet' | 'bare' | 'danger';

const LOOK: Record<Kind, { bg: string; fg: string }> = {
  ink: { bg: C.ink, fg: '#FFFFFF' },
  accent: { bg: C.accent, fg: '#FFFFFF' },
  white: { bg: '#FFFFFF', fg: C.ink },
  quiet: { bg: 'rgba(118,118,128,0.14)', fg: C.ink },
  /** For the way out, which should not look like the way on. */
  bare: { bg: 'transparent', fg: C.accent },
  danger: { bg: 'rgba(201,21,27,0.1)', fg: C.danger },
};

export function Button({ label, icon, kind = 'ink', busy, style, ...props }: {
  label: string; icon?: IconName; kind?: Kind; busy?: boolean; disabled?: boolean; onPress?: () => void; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const { bg, fg } = LOOK[kind];
  return (
    <Tap {...props} disabled={props.disabled || busy} accessibilityLabel={label} style={[styles.button, { backgroundColor: bg, opacity: props.disabled ? 0.4 : 1 }, kind === 'bare' && styles.bare, style]}>
      {busy ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} color={fg} size={21} weight={1.9} /> : null}
      <Txt kind="strong" color={fg} numberOfLines={1} style={styles.label}>{label}</Txt>
    </Tap>
  );
}

/** A round button. Without a colour of its own it is made of glass. */
export function RoundButton({ icon, label, size = 44, bg, dark, color = dark ? '#FFFFFF' : C.ink, fill, style, ...props }: {
  icon: IconName; label: string; size?: number; bg?: string; dark?: boolean; color?: string; fill?: string; disabled?: boolean; onPress?: () => void; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const sign = <Icon name={icon} color={color} fill={fill} size={size * 0.5} />;
  const box = { width: size, height: size };
  return (
    <Tap {...props} accessibilityLabel={label} hitSlop={8} to={bg ? 0.9 : 1.1} style={[box, styles.round, bg !== undefined && { borderRadius: size / 2, backgroundColor: bg }, props.disabled && styles.dim, style]}>
      {bg ? sign : <Glass radius={size / 2} dark={dark} touchable style={[box, styles.round]}>{sign}</Glass>}
    </Tap>
  );
}

export function Chip({ label, on, onPress, icon, bg = 'rgba(118,118,128,0.14)', ink = C.ink, onBg = C.ink, onInk = '#FFFFFF', testID }: {
  label: string; on?: boolean; onPress: () => void; icon?: IconName; bg?: string; ink?: string; onBg?: string; onInk?: string; testID?: string;
}) {
  const color = on ? onInk : ink;
  return (
    <Tap testID={testID} onPress={onPress} accessibilityLabel={label} accessibilityState={{ selected: !!on }} hitSlop={{ top: 5, bottom: 5 }} to={0.94} style={[styles.chip, { backgroundColor: on ? onBg : bg }, bg === '#FFFFFF' && !on && LIFT]}>
      {icon && <Icon name={icon} size={16} color={color} weight={2} />}
      <Txt kind="label" color={color} style={styles.word}>{label}</Txt>
    </Tap>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 52, ...round(26), paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  bare: { minHeight: 44 },
  label: { flexShrink: 1 },
  round: { alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.4 },
  chip: { minHeight: 36, borderRadius: 18, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', gap: 6 },
  word: { fontSize: 15, lineHeight: 20 },
});
