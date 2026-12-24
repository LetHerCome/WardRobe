import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { canBackup, exportWardrobe, importWardrobe } from '@/lib/backup';
import { useWords } from '@/lib/i18n';
import { SUBSCRIPTIONS } from '@/lib/links';
import { hasPhoneCalendar } from '@/lib/phoneCalendar';
import { DEMO, stopDemoPremium, usePremium } from '@/lib/premium';
import { allowReminders, planReminders } from '@/lib/reminders';
import { useStore } from '@/lib/store';
import { showPhoneCalendar } from '@/lib/useAgenda';
import { confirm } from '@/ui/confirm';
import { haptic } from '@/ui/haptics';
import { Group, Row } from '@/ui/List';
import { Page } from '@/ui/Page';
import { Segmented } from '@/ui/Segmented';
import { C } from '@/ui/theme';
import { toast } from '@/ui/Toast';
import { Toggle } from '@/ui/Toggle';
import { Txt } from '@/ui/Txt';

export default function Settings() {
  const { t, language } = useWords();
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
  const removePhoto = async () => {
    if (await confirm({ title: t('removePhoto'), text: t('removePhotoText'), yes: t('removePhoto'), no: t('cancel'), danger: true })) state.setAvatar(undefined);
  };
  const remind = async (reminders: boolean) => {
    state.set({ reminders });
    if (reminders && !(await allowReminders()) && Platform.OS !== 'web') toast(t('remindersDenied'), { label: t('openSettings'), onPress: () => void Linking.openSettings() });
    else void planReminders();
  };
  const reset = async () => {
    if (!(await confirm({ title: t('resetTitle'), text: t('resetText'), yes: t('reset'), no: t('cancel'), danger: true }))) return;
    state.reset();
    toast(t('resetDone'));
    router.dismissAll();
  };

  return (
    <Page back title={t('settings')}>
      <Group inset={59}>
        <Row testID="your-photo" icon="today" tint={C.accent} label={t('yourPhoto')} note={t(state.avatar ? 'yourPhotoNote' : 'noAvatarNote')} onPress={() => router.push('/you')} />
        {state.avatar && <Row testID="remove-photo" danger icon="trash" tint={C.danger} label={t('removePhoto')} onPress={removePhoto} />}
        <Choice label={t('dressFor')}>
          <Segmented label={t('dressFor')} value={state.style ?? 'woman'} onChange={(style) => state.set({ style })} options={[{ value: 'woman', label: t('woman') }, { value: 'man', label: t('man') }]} />
        </Choice>
      </Group>
      {!premium && (
        <Group inset={59}>
          <Row testID="go-premium" icon="star" tint="#B08A4E" label="WardRobe Premium" onPress={() => router.push('/premium')} />
        </Group>
      )}
      <Group inset={59} note={hasPhoneCalendar ? t('phoneCalendarNote') : undefined}>
        <Row icon="bell" tint="#D23B3B" label={t('reminders')} note={t('remindersNote')}>
          <Toggle label={t('reminders')} value={state.reminders} onChange={remind} />
        </Row>
        {hasPhoneCalendar && (
          <Row icon="agenda" tint="#2F6FD6" label={t('phoneCalendar')}>
            <Toggle label={t('phoneCalendar')} value={state.phoneCalendar} onChange={(on) => void showPhoneCalendar(on, t('calendarDenied'), t('openSettings'))} />
          </Row>
        )}
      </Group>
      <Group inset={59}>
        <Choice label={t('language')}>
          <Segmented label={t('language')} value={language} onChange={(next) => state.set({ language: next })} options={[{ value: 'it', label: 'Italiano', testID: 'lang-it' }, { value: 'en', label: 'English', testID: 'lang-en' }]} />
        </Choice>
        <Row icon="fit" tint="#6A55D8" label={t('haptics')}>
          <Toggle label={t('haptics')} value={state.haptics} onChange={(haptics) => state.set({ haptics })} />
        </Row>
        <Row icon="clear" tint="#E08A00" label={t('south')}>
          <Toggle label={t('south')} value={state.south} onChange={(south) => state.set({ south })} />
        </Row>
      </Group>
      <Group inset={59}>
        {canBackup && <Row icon="download" tint="#2A9A4B" label={t('backup')} note={t('backupText')} onPress={backup} disabled={busy} />}
        {canBackup && <Row icon="undo" tint="#1C8FA8" label={t('restore')} onPress={restore} disabled={busy} />}
        <Row icon="lock" tint="#5B6472" label={t('privacy')} note={t('privacyShort')} onPress={() => router.push('/privacy')} />
        {premium && (DEMO ? <Row icon="star" tint="#B08A4E" label={t('demoStop')} onPress={() => stopDemoPremium()} /> : <Row icon="star" tint="#B08A4E" label={t('premiumManage')} onPress={() => void Linking.openURL(SUBSCRIPTIONS)} />)}
      </Group>
      <Group>
        <Row testID="reset" label={t('reset')} danger onPress={reset} />
      </Group>
    </Page>
  );
}

/** A question with two answers that are always both in sight. */
const Choice = ({ label, children }: { label: string; children: ReactNode }) => (
  <View style={styles.choice}>
    <Txt>{label}</Txt>
    {children}
  </View>
);

const styles = StyleSheet.create({ choice: { paddingHorizontal: 16, paddingTop: 13, paddingBottom: 14, gap: 10 } });
