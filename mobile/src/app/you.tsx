import { StyleSheet, View } from 'react-native';

import { useWords } from '@/lib/i18n';
import { AddYou } from '@/today/AddYou';
import { goBack, TopBar } from '@/ui/Screen';
import { C } from '@/ui/theme';

export default function You() {
  const { t } = useWords();
  return (
    <View style={styles.screen}>
      <TopBar close title={t('yourPhoto')} />
      <AddYou onDone={goBack} />
    </View>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: C.paper } });
