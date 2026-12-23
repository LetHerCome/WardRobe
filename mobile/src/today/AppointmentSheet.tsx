import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Linking, Platform, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';

import { KINDS, readQuick, remindAt, type Appointment, type Kind } from '@/lib/agenda';
import { addDays, dayKey, fromDayKey } from '@/lib/days';
import { useWords } from '@/lib/i18n';
import { allowReminders } from '@/lib/reminders';
import { uid, useStore } from '@/lib/store';
import { dropAppointment, saveAppointment } from '@/lib/useAgenda';
import { LookTile } from '@/looks/LookTile';
import { Button, Chip } from '@/ui/Button';
import { confirm } from '@/ui/confirm';
import { haptic } from '@/ui/haptics';
import { Icon, type IconName } from '@/ui/Icon';
import { KIND_ICON } from '@/ui/kinds';
import { Sheet } from '@/ui/Sheet';
import { Tap } from '@/ui/Tap';
import { C, F } from '@/ui/theme';
import { toast } from '@/ui/Toast';
import { Txt } from '@/ui/Txt';

type Part = 'kind' | 'day' | 'time' | 'look' | null;
const TIMES = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);

/** `null` closes it, `'new'` starts from a blank line, and an appointment opens it for changes. */
export type Open = Appointment | 'new' | null;

export function AppointmentSheet({ open, onClose, onSuggest }: { open: Open; onClose: () => void; onSuggest?: (a: Appointment) => void }) {
  const { t } = useWords();
  // What was open stays on screen while the sheet slides away.
  const [last, setLast] = useState<{ value: Exclude<Open, null>; n: number }>({ value: 'new', n: 0 });
  if (open && open !== last.value) setLast({ value: open, n: last.n + 1 });
  return (
    <Sheet open={!!open} onClose={onClose} closeLabel={t('close')} title={t(last.value === 'new' ? 'newAppointment' : 'editAppointment')}>
      <Form key={`${last.n}-${!!open}`} start={last.value === 'new' ? null : last.value} onClose={onClose} onSuggest={onSuggest} />
    </Sheet>
  );
}

function Form({ start, onClose, onSuggest }: { start: Appointment | null; onClose: () => void; onSuggest?: (a: Appointment) => void }) {
  const words = useWords();
  const { t } = words;
  const looks = useStore((s) => s.looks);
  const garments = useStore((s) => s.garments);
  const [text, setText] = useState(start?.title ?? '');
  // What a tap decided wins over what the text says.
  const [set, setSet] = useState<Partial<Pick<Appointment, 'kind' | 'day' | 'lookId' | 'remind'>> & { time?: string | null }>({});
  const [part, setPart] = useState<Part>(null);
  const [now] = useState(() => new Date());
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    if (start) return;
    const timer = setTimeout(() => input.current?.focus(), 320);
    return () => clearTimeout(timer);
  }, [start]);

  const read = useMemo(() => (start ? null : readQuick(text, now)), [start, text, now]);
  const time = set.time === null ? undefined : (set.time ?? start?.time ?? read?.time);
  const value: Appointment = {
    ...start,
    id: start?.id ?? '',
    title: (start ? text.trim() || start.title : read?.title) ?? '',
    kind: set.kind ?? start?.kind ?? read?.kind ?? 'other',
    day: set.day ?? start?.day ?? read?.day ?? dayKey(now),
    time,
    remind: set.remind ?? start?.remind ?? true,
    lookId: set.lookId ?? start?.lookId,
  };
  const ready = !!value.title;
  const rings = value.remind ? remindAt(value, now) : null;
  const look = looks.find((l) => l.id === value.lookId);
  const days = useMemo(() => {
    const list = Array.from({ length: 42 }, (_, i) => dayKey(addDays(now, i)));
    return list.includes(value.day) ? list : [value.day, ...list];
    // The list must not move under the finger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [part]);

  const save = async () => {
    if (!ready) return input.current?.focus();
    const a = { ...value, id: value.id || uid() };
    haptic.win();
    onClose();
    void saveAppointment(a);
    toast(t('noted', { when: lower(words.when(a, new Date())) }));
    if (a.remind && !(await allowReminders()) && Platform.OS !== 'web') {
      toast(t('remindersDenied'), { label: t('openSettings'), onPress: () => void Linking.openSettings() });
    } else void saveAppointment(useStore.getState().appointments.find((x) => x.id === a.id) ?? a);
  };
  const remove = async () => {
    if (!start || !(await confirm({ title: t('deleteAppointment'), text: t('deleteAppointmentText'), yes: t('delete'), no: t('cancel'), danger: true }))) return;
    onClose();
    dropAppointment(start);
  };

  if (start?.fromPhone) {
    return (
      <View style={styles.form}>
        <Txt kind="title">{start.title}</Txt>
        <Txt>{words.when(start, now)}</Txt>
        <Txt kind="small" color={C.muted}>{t('fromPhone')}</Txt>
        {onSuggest && <Button icon="hanger" label={t('suggest')} onPress={() => { onClose(); onSuggest(start); }} />}
      </View>
    );
  }

  return (
    <View style={styles.form}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.fields}>
        <TextInput
          ref={input}
          testID="quick-text"
          value={text}
          onChangeText={setText}
          onSubmitEditing={save}
          returnKeyType="done"
          maxLength={120}
          placeholder={t('quick1')}
          placeholderTextColor="#94979B"
          selectionColor={C.accent}
          accessibilityLabel={t('quick')}
          style={styles.input}
        />
        {!start && !text && <Txt kind="small" color={C.muted}>{t('quickHelp')}</Txt>}
        {ready && (
          <Animated.View entering={FadeIn.duration(180)} style={styles.facts}>
            <Fact testID="fact-kind" icon={KIND_ICON[value.kind]} label={words.kind(value.kind)} on={part === 'kind'} onPress={() => setPart(part === 'kind' ? null : 'kind')} />
            <Fact testID="fact-day" icon="agenda" label={words.dayName(value.day, now)} on={part === 'day'} onPress={() => setPart(part === 'day' ? null : 'day')} />
            <Fact testID="fact-time" label={value.time ? value.time.replace(/^0/, '') : t('allDay')} on={part === 'time'} onPress={() => setPart(part === 'time' ? null : 'time')} />
          </Animated.View>
        )}

        {part === 'kind' && (
          <Animated.View entering={FadeInDown.duration(180)} style={styles.kinds}>
            {KINDS.map((k: Kind) => (
              <Chip key={k} icon={KIND_ICON[k]} label={words.kind(k)} on={k === value.kind} bg="#FFFFFF" onPress={() => { setSet({ ...set, kind: k }); setPart(null); }} />
            ))}
          </Animated.View>
        )}
        {part === 'day' && (
          <Strip
            items={days}
            value={value.day}
            size={66}
            label={(d) => words.dayName(d, now)}
            render={(d, on) => {
              const date = fromDayKey(d);
              return (
                <>
                  <Txt kind="small" color={on ? '#FFFFFF' : C.muted}>{words.weekday(date)}</Txt>
                  <Txt kind="heading" color={on ? '#FFFFFF' : C.ink}>{date.getDate()}</Txt>
                </>
              );
            }}
            onPick={(day) => setSet({ ...set, day })}
          />
        )}
        {part === 'time' && (
          <Strip
            items={['', ...TIMES]}
            value={value.time ? `${value.time.slice(0, 3)}${Number(value.time.slice(3)) < 30 ? '00' : '30'}` : ''}
            size={82}
            label={(x) => x || t('allDay')}
            render={(x, on) => <Txt kind={x ? 'heading' : 'small'} color={on ? '#FFFFFF' : C.ink} style={styles.centered}>{x.replace(/^0/, '') || t('allDay')}</Txt>}
            onPick={(x) => setSet({ ...set, time: x || null })}
          />
        )}

        {ready && (
          <Animated.View entering={FadeIn.duration(220)} style={styles.more}>
            <View style={styles.line}>
              <Icon name="bell" size={20} color={C.ink} />
              <View style={styles.flex}>
                <Txt kind="strong">{t('remindMe')}</Txt>
                {value.remind && <Txt kind="small" color={C.muted}>{rings ? t('remindAt', { when: lower(words.when({ day: dayKey(rings), time: `${String(rings.getHours()).padStart(2, '0')}:${String(rings.getMinutes()).padStart(2, '0')}` }, now)) }) : t('remindLate')}</Txt>}
              </View>
              <Switch accessibilityLabel={t('remindMe')} value={value.remind} onValueChange={(remind) => setSet({ ...set, remind })} trackColor={{ true: C.ink, false: '#C6C6C2' }} thumbColor="#FFFFFF" {...(Platform.OS === 'web' && { activeThumbColor: '#FFFFFF' })} />
            </View>
            {looks.length > 0 && (
              <Tap testID="fact-look" to={0.98} onPress={() => setPart(part === 'look' ? null : 'look')} accessibilityLabel={t('chooseLook')} style={styles.line}>
                <Icon name="hanger" size={20} color={C.ink} />
                <Txt kind="strong" style={styles.flex}>{look?.name ?? t('whatToWear')}</Txt>
                <Icon name="next" size={18} color={C.muted} />
              </Tap>
            )}
            {part === 'look' && (
              <FlatList
                horizontal
                data={looks}
                keyExtractor={(l) => l.id}
                showsHorizontalScrollIndicator={false}
                style={styles.bleed}
                contentContainerStyle={styles.strip}
                renderItem={({ item }) => <LookTile look={item} wardrobe={garments} width={104} on={item.id === value.lookId} onPress={(lookId) => { haptic.tap(); setSet({ ...set, lookId }); setPart(null); }} />}
              />
            )}
          </Animated.View>
        )}
      </ScrollView>
      <View style={styles.actions}>
        {start && <Button testID="appointment-delete" kind="danger" label={t('delete')} onPress={remove} />}
        <Button testID="appointment-save" label={t(start ? 'save' : 'add')} disabled={!ready} onPress={save} style={styles.flex} />
      </View>
    </View>
  );
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

function Fact({ icon, label, on, onPress, testID }: { icon?: IconName; label: string; on: boolean; onPress: () => void; testID: string }) {
  return (
    // A new word lands with a small push: that is how the app says «understood».
    <Animated.View key={label} entering={ZoomIn.springify().damping(17).stiffness(260)}>
      <Chip testID={testID} icon={icon} label={label} on={on} bg="#FFFFFF" onPress={onPress} />
    </Animated.View>
  );
}

function Strip({ items, value, size, label, render, onPick }: { items: string[]; value: string; size: number; label: (x: string) => string; render: (x: string, on: boolean) => React.ReactNode; onPick: (x: string) => void }) {
  const at = Math.max(0, items.indexOf(value));
  return (
    <Animated.View entering={FadeInDown.duration(180)}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.bleed} contentContainerStyle={styles.strip} contentOffset={{ x: Math.max(0, at * (size + 8) - 110), y: 0 }}>
        {items.map((x) => {
          const on = x === value;
          return (
            <Tap key={x} accessibilityLabel={label(x)} accessibilityState={{ selected: on }} onPress={() => onPick(x)} style={[styles.cell, { width: size, backgroundColor: on ? C.ink : C.card }]}>
              {render(x, on)}
            </Tap>
          );
        })}
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centered: { textAlign: 'center' },
  form: { gap: 16, flexShrink: 1 },
  scroll: { flexGrow: 0, flexShrink: 1, marginHorizontal: -20 },
  fields: { gap: 16, paddingHorizontal: 20 },
  input: { fontFamily: F.display, fontSize: 22, color: C.ink, minHeight: 52, padding: 0, outlineWidth: 0, borderBottomWidth: 1, borderBottomColor: C.ink },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  bleed: { marginHorizontal: -20, flexGrow: 0 },
  strip: { gap: 8, paddingHorizontal: 20 },
  cell: { height: 66, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  more: { gap: 0 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, borderTopWidth: 1, borderTopColor: C.line },
  actions: { flexDirection: 'row', gap: 10 },
});
