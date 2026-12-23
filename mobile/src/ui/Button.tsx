import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from './Icon';
import { Tap } from './Tap';
import { C } from './theme';
import { Txt } from './Txt';

type Kind = 'ink' | 'accent' | 'white' | 'quiet' | 'bare' | 'danger';

const LOOK: Record<Kind, { bg: string; fg: string }> = {
  ink: { bg: C.ink, fg: '#FFFFFF' },
  accent: { bg: C.accent, fg: '#FFFFFF' },
  white: { bg: '#FFFFFF', fg: C.ink },
  quiet: { bg: C.chip, fg: C.ink },
  /** For the way out, which should not look like the way on. */
  bare: { bg: 'transparent', fg: C.muted },
  danger: { bg: '#F3E0DE', fg: C.danger },
};

export function Button({ label, icon, kind = 'ink', busy, style, ...props }: {
  label: string; icon?: IconName; kind?: Kind; busy?: boolean; disabled?: boolean; onPress?: () => void; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const { bg, fg } = LOOK[kind];
  return (
    <Tap {...props} disabled={props.disabled || busy} accessibilityLabel={label} style={[styles.button, { backgroundColor: bg, opacity: props.disabled ? 0.45 : 1 }, style]}>
      {busy ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} color={fg} size={22} /> : null}
      <Txt kind="strong" color={fg} numberOfLines={1} style={styles.label}>{label}</Txt>
    </Tap>
  );
}

export function RoundButton({ icon, label, size = 52, bg = '#FFFFFF', color = C.ink, fill, style, ...props }: {
  icon: IconName; label: string; size?: number; bg?: string; color?: string; fill?: string; disabled?: boolean; onPress?: () => void; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  return (
    <Tap {...props} accessibilityLabel={label} hitSlop={8} to={0.88} style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg }, styles.round, style]}>
      <Icon name={icon} color={color} fill={fill} size={size * 0.46} />
    </Tap>
  );
}

export function Chip({ label, on, onPress, icon, bg = C.chip, ink = C.ink, onBg = C.ink, onInk = '#FFFFFF', testID }: {
  label: string; on?: boolean; onPress: () => void; icon?: IconName; bg?: string; ink?: string; onBg?: string; onInk?: string; testID?: string;
}) {
  const color = on ? onInk : ink;
  return (
    <Tap testID={testID} onPress={onPress} accessibilityLabel={label} accessibilityState={{ selected: !!on }} hitSlop={{ top: 4, bottom: 4 }} style={[styles.chip, { backgroundColor: on ? onBg : bg }]}>
      {icon && <Icon name={icon} size={16} color={color} weight={2.4} />}
      <Txt kind="small" color={color}>{label}</Txt>
    </Tap>
  );
}

export const Line = () => <View style={styles.line} />;

const styles = StyleSheet.create({
  button: { minHeight: 54, borderRadius: 16, paddingHorizontal: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  label: { flexShrink: 1 },
  round: { alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 40, borderRadius: 12, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
  line: { height: 1, backgroundColor: C.line },
});
