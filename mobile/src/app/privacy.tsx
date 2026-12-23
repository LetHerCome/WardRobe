import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useWords } from '@/lib/i18n';
import { PRIVACY } from '@/lib/privacy';
import { TopBar } from '@/ui/Screen';
import { C } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

export default function Privacy() {
  const { t, language } = useWords();
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.screen}>
      <TopBar title={t('privacy')} />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 32 }]}>
        <Txt kind="title">{t('privacyShort')}</Txt>
        {PRIVACY[language].map(([title, text]) => (
          <View key={title} style={styles.part}>
            <Txt kind="strong">{title}</Txt>
            <Txt color={C.muted}>{text}</Txt>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  body: { paddingHorizontal: 20, paddingTop: 12, gap: 20, width: '100%', maxWidth: 620, alignSelf: 'center' },
  part: { gap: 4 },
});
