import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AMBIENTS, SKY } from '@/lib/ambients';
import { useWords } from '@/lib/i18n';
import { usePremium } from '@/lib/premium';
import { Icon } from '@/ui/Icon';
import { Tap } from '@/ui/Tap';
import { C } from '@/ui/theme';

/** Coloured rooms in a row. The ones with a lock need Premium, and say so when tapped. */
export function AmbientPicker({ value, onChange, ring = C.ink }: { value: string; onChange: (id: string) => void; ring?: string }) {
  const premium = usePremium((s) => s.active);
  const { t } = useWords();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.view} contentContainerStyle={styles.row}>
      {AMBIENTS.map((a, i) => {
        const locked = a.premium && !premium;
        return (
          <Tap
            key={a.id}
            testID={`ambient-${a.id}`}
            to={0.86}
            accessibilityLabel={`${t('changeRoom')} ${i + 1}${locked ? `, ${t('unlock')}` : ''}`}
            accessibilityState={{ selected: a.id === value }}
            onPress={() => (locked ? router.push('/premium') : onChange(a.id))}
            style={[styles.ring, { borderColor: a.id === value ? ring : 'transparent' }]}>
            <View style={[styles.dot, { backgroundColor: a.bg, backgroundImage: a.id === SKY ? 'linear-gradient(#3A7AC2, #8FC0EA 55%, #F2C6A2)' : 'linear-gradient(rgba(255,255,255,0.28), rgba(255,255,255,0))' }]}>
              {locked && <Icon name="lock" size={15} color={a.ink} weight={2.2} />}
            </View>
          </Tap>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  view: { borderRadius: 28, overflow: 'hidden' },
  row: { gap: 2, paddingHorizontal: 12, paddingVertical: 4 },
  ring: { width: 48, height: 48, borderRadius: 24, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 38, height: 38, borderRadius: 19, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', boxShadow: 'inset 0 0 0 0.75px rgba(17,17,20,0.14)' },
});
