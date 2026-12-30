import { StyleSheet, View } from 'react-native';

import { useWords } from '@/lib/i18n';
import { PRIVACY } from '@/lib/privacy';
import { Page } from '@/ui/Page';
import { C, round } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

export default function Privacy() {
  const { t, language } = useWords();
  return (
    <Page back title={t('privacy')} note={t('privacyShort')}>
      <View style={styles.card}>
        {PRIVACY[language].map(([title, text]) => (
          <View key={title} style={styles.part}>
            <Txt kind="strong">{title}</Txt>
            <Txt kind="sub" color={C.muted}>{text}</Txt>
          </View>
        ))}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: C.card, ...round(28), padding: 20, gap: 22 },
  part: { gap: 4 },
});
