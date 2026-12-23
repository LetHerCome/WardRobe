import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AMBIENTS } from '@/lib/ambients';
import { useWords } from '@/lib/i18n';
import { usePremium } from '@/lib/premium';
import { Icon } from '@/ui/Icon';
import { Tap } from '@/ui/Tap';
import { C } from '@/ui/theme';

/** Coloured rooms in a row. The ones with a star need Premium, and say so when tapped. */
export function AmbientPicker({ value, onChange, ring = C.ink }: { value: string; onChange: (id: string) => void; ring?: string }) {
  const premium = usePremium((s) => s.active);
  const { t } = useWords();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {AMBIENTS.map((a, i) => {
        const locked = a.premium && !premium;
        return (
          <Tap
            key={a.id}
            to={0.86}
            accessibilityLabel={`${t('changeRoom')} ${i + 1}${locked ? `, ${t('unlock')}` : ''}`}
            accessibilityState={{ selected: a.id === value }}
            onPress={() => (locked ? router.push('/premium') : onChange(a.id))}
            style={[styles.ring, { borderColor: a.id === value ? ring : 'transparent' }]}>
            <View style={[styles.dot, { backgroundColor: a.bg }]}>
              <View style={[styles.half, { backgroundColor: a.accent }]} />
              {locked && <Icon name="star" size={17} color={a.ink} fill={a.ink} />}
            </View>
          </Tap>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 4, paddingHorizontal: 16, paddingVertical: 4 },
  ring: { width: 54, height: 54, borderRadius: 27, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 42, height: 42, borderRadius: 21, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(20,35,29,0.12)' },
  half: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 10 },
});
