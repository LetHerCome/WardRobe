import { Children, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from './Icon';
import { Tap } from './Tap';
import { C, round } from './theme';
import { Txt } from './Txt';

/** Rows that belong together, in one white card, with a line between one and the next. */
export function Group({ title, note, inset = 16, children }: { title?: string; note?: string; inset?: number; children: ReactNode }) {
  const rows = Children.toArray(children);
  return (
    <View style={styles.section}>
      {!!title && <Txt kind="strong" accessibilityRole="header" style={styles.title}>{title}</Txt>}
      <View style={styles.group}>
        {rows.map((row, i) => (
          <View key={i}>
            {i > 0 && <View style={[styles.line, { marginLeft: inset }]} />}
            {row}
          </View>
        ))}
      </View>
      {!!note && <Txt kind="small" color={C.muted} style={styles.note}>{note}</Txt>}
    </View>
  );
}

/** One row: a coloured sign, what it is, and what it is set to or where it leads. */
export function Row({ icon, tint = C.ink, label, note, value, onPress, disabled, danger, children, testID }: {
  icon?: IconName; tint?: string; label: string; note?: string; value?: string; onPress?: () => void; disabled?: boolean; danger?: boolean; children?: ReactNode; testID?: string;
}) {
  const content = (
    <>
      {icon && <Sign icon={icon} tint={tint} />}
      <View style={styles.words}>
        <Txt color={danger ? C.danger : C.ink}>{label}</Txt>
        {!!note && <Txt kind="small" color={C.muted}>{note}</Txt>}
      </View>
      {!!value && <Txt color={C.muted} numberOfLines={1}>{value}</Txt>}
      {children ?? (onPress && !danger ? <Icon name="next" size={17} color="#B9B9C0" weight={2.4} /> : null)}
    </>
  );
  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <Tap testID={testID} to={0.985} accessibilityLabel={note ? `${label}. ${note}` : label} disabled={disabled} onPress={onPress} style={[styles.row, disabled && styles.dim]}>
      {content}
    </Tap>
  );
}

/** A white sign on a coloured tile. */
export function Sign({ icon, tint, size = 30 }: { icon: IconName; tint: string; size?: number }) {
  return (
    <View style={[{ width: size, height: size, ...round(size * 0.27), backgroundColor: tint }, styles.sign]}>
      <Icon name={icon} size={size * 0.62} color="#FFFFFF" weight={2.1} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  title: { paddingHorizontal: 4 },
  note: { paddingHorizontal: 16 },
  group: { backgroundColor: C.card, ...round(24), overflow: 'hidden' },
  line: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(60,60,67,0.3)' },
  row: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 16, paddingVertical: 10 },
  words: { flex: 1, gap: 1 },
  sign: { alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.45 },
});
