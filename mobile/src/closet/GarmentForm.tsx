import { StyleSheet, View } from 'react-native';

import { colorName } from '@/lib/color';
import { useWords } from '@/lib/i18n';
import { CATEGORIES, SEASONS, type Category, type Season } from '@/lib/types';
import { Chip } from '@/ui/Button';
import { Field, Input } from '@/ui/Field';
import { C } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

export type Draft = { name: string; category?: Category; seasons: Season[]; colors: string[] };

/** What the app knows about a garment, ready to be corrected. */
export function GarmentForm({ value, onChange, onNameEdited }: { value: Draft; onChange: (change: Partial<Draft>) => void; onNameEdited?: () => void }) {
  const { t, category, season, color } = useWords();
  return (
    <View style={styles.form}>
      <Field label={value.category ? t('category') : t('pickCategory')}>
        <View style={styles.chips}>
          {CATEGORIES.map((c) => (
            <Chip key={c} testID={`category-${c}`} label={category(c)} on={value.category === c} bg="#FFFFFF" onPress={() => onChange({ category: c })} />
          ))}
        </View>
      </Field>
      <Field label={t('name')}>
        <Input
          testID="garment-name"
          value={value.name}
          maxLength={60}
          returnKeyType="done"
          accessibilityLabel={t('name')}
          onChangeText={(name) => {
            onNameEdited?.();
            onChange({ name });
          }}
        />
      </Field>
      <Field label={t('season')}>
        <View style={styles.chips}>
          <Chip label={t('allSeasons')} on={!value.seasons.length} bg="#FFFFFF" onPress={() => onChange({ seasons: [] })} />
          {SEASONS.map((s) => (
            <Chip
              key={s}
              label={season(s)}
              on={value.seasons.includes(s)}
              bg="#FFFFFF"
              onPress={() => {
                const seasons = value.seasons.includes(s) ? value.seasons.filter((x) => x !== s) : [...value.seasons, s];
                onChange({ seasons: seasons.length === SEASONS.length ? [] : seasons });
              }}
            />
          ))}
        </View>
      </Field>
      {value.colors.length > 0 && (
        <Field label={t('color')}>
          <View style={styles.chips}>
            {value.colors.map((hex, i) => (
              <View key={`${hex}${i}`} style={styles.swatch}>
                <View style={[styles.dot, { backgroundColor: hex }]} />
                <Txt kind="small" color={C.ink}>{color(colorName(hex))}</Txt>
              </View>
            ))}
          </View>
        </Field>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatch: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 10 },
  dot: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(23,24,27,0.14)' },
});
