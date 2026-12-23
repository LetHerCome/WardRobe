import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { canBackup, exportWardrobe, importWardrobe } from '@/lib/backup';
import { useWords } from '@/lib/i18n';
import { SUBSCRIPTIONS } from '@/lib/links';
import { DEMO, stopDemoPremium, usePremium } from '@/lib/premium';
import { useStore } from '@/lib/store';
import { Chip } from '@/ui/Button';
import { confirm } from '@/ui/confirm';
import { haptic } from '@/ui/haptics';
import { Icon } from '@/ui/Icon';
import { TopBar } from '@/ui/Screen';
import { Tap } from '@/ui/Tap';
import { C } from '@/ui/theme';
import { toast } from '@/ui/Toast';
import { Txt } from '@/ui/Txt';

export default function Settings() {
  const { t, language } = useWords();
  const insets = useSafeAreaInsets();
  const state = useStore();
  const premium = usePremium((s) => s.active);
  const [busy, setBusy] = useState(false);

  const backup = async () => {
    setBusy(true);
    try {
      await exportWardrobe(useStore.getState());
    } catch (error) {
      console.warn('Backup failed', error);
      toast(t('backupFailed'));
    } finally {
      setBusy(false);
    }
  };
  const restore = async () => {
    setBusy(true);
    try {
      const data = await importWardrobe();
      if (!data) return;
      state.restore(data);
      haptic.win();
      toast(t('restored'));
    } catch (error) {
      console.warn('Restore failed', error);
      haptic.warn();
      toast(t('restoreFailed'));
    } finally {
      setBusy(false);
    }
  };
  const reset = async () => {
    if (!(await confirm({ title: t('resetTitle'), text: t('resetText'), yes: t('reset'), no: t('cancel'), danger: true }))) return;
    state.reset();
    toast(t('resetDone'));
    router.dismissTo('/');
  };

  return (
    <View style={styles.screen}>
      <TopBar title={t('settings')} />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 32 }]}>
        <Row label={t('language')}>
          <View style={styles.pair}>
            <Chip testID="lang-it" label="Italiano" on={language === 'it'} onPress={() => state.set({ language: 'it' })} />
            <Chip testID="lang-en" label="English" on={language === 'en'} onPress={() => state.set({ language: 'en' })} />
          </View>
        </Row>
        <Row label={t('haptics')}>
          <Toggle label={t('haptics')} value={state.haptics} onChange={(haptics) => state.set({ haptics })} />
        </Row>
        <Row label={t('south')}>
          <Toggle label={t('south')} value={state.south} onChange={(south) => state.set({ south })} />
        </Row>
        {canBackup && (
          <>
            <Row label={t('backup')} note={t('backupText')} onPress={backup} disabled={busy} />
            <Row label={t('restore')} onPress={restore} disabled={busy} />
          </>
        )}
        {premium ? (
          DEMO ? <Row label={t('demoStop')} onPress={() => stopDemoPremium()} /> : <Row label={t('premiumManage')} onPress={() => void Linking.openURL(SUBSCRIPTIONS)} />
        ) : (
          <Row label="Premium" onPress={() => router.push('/premium')} />
        )}
        <Row label={t('privacy')} note={t('privacyShort')} onPress={() => router.push('/privacy')} />
        <Row testID="reset" label={t('reset')} danger onPress={reset} />
      </ScrollView>
    </View>
  );
}

function Row({ label, note, onPress, disabled, danger, children, testID }: { label: string; note?: string; onPress?: () => void; disabled?: boolean; danger?: boolean; children?: ReactNode; testID?: string }) {
  const content = (
    <>
      <View style={styles.text}>
        <Txt kind="strong" color={danger ? C.danger : C.ink}>{label}</Txt>
        {note && <Txt kind="small" color={C.muted}>{note}</Txt>}
      </View>
      {children ?? <Icon name="next" size={20} color={danger ? C.danger : C.muted} />}
    </>
  );
  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <Tap testID={testID} to={0.98} accessibilityLabel={label} disabled={disabled} onPress={onPress} style={[styles.row, disabled && styles.dim]}>
      {content}
    </Tap>
  );
}

const Toggle = ({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) => (
  <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: C.ink, false: '#C3CCC6' }} thumbColor="#FFFFFF" {...(Platform.OS === 'web' && { activeThumbColor: '#FFFFFF' })} />
);

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  body: { paddingHorizontal: 20, width: '100%', maxWidth: 620, alignSelf: 'center' },
  row: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line },
  text: { flex: 1, gap: 2 },
  pair: { flexDirection: 'row', gap: 8 },
  dim: { opacity: 0.5 },
});
