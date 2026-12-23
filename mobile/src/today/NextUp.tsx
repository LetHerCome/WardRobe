import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { upcoming, type Appointment } from '@/lib/agenda';
import { useWords } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { OutfitView } from '@/ui/Garment';
import { Icon, type IconName } from '@/ui/Icon';
import { KIND_ICON } from '@/ui/kinds';
import { Tap } from '@/ui/Tap';
import { C } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

/** What comes next, today's challenge and the favourite looks, side by side; and the line where an appointment is written. */
export function NextUp({ list, challenge, onOpen, onNew }: {
  list: Appointment[];
  challenge?: { text: string; note: string; won: boolean; onPress: () => void };
  onOpen: (a: Appointment) => void;
  onNew: () => void;
}) {
  const words = useWords();
  const { t } = words;
  const { width } = useWindowDimensions();
  const looks = useStore((s) => s.looks);
  const garments = useStore((s) => s.garments);
  const now = new Date();
  const next = upcoming(list, now).slice(0, 4);
  const favourites = looks.slice(0, 8);
  const card = Math.min(width, 620) - (next.length + (challenge ? 1 : 0) + (favourites.length ? 1 : 0) > 1 ? 72 : 40);

  return (
    <View style={styles.panel}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={card + 10} decelerationRate="fast" contentContainerStyle={styles.cards}>
        {next.length === 0 && <Card width={card} icon="agenda" title={t('noAppointments')} text={t('quickHelp')} onPress={onNew} />}
        {next.map((a) => {
          const look = looks.find((l) => l.id === a.lookId);
          return (
            <Card key={a.id} testID="next-up" width={card} icon={KIND_ICON[a.kind]} title={a.title} text={words.when(a, now)} strong onPress={() => onOpen(a)}>
              {look && <View style={styles.look}><OutfitView outfit={look.outfit} wardrobe={garments} width={30} /></View>}
            </Card>
          );
        })}
        {challenge && <Card testID="challenge" width={card} icon={challenge.won ? 'check' : 'star'} title={challenge.text} text={challenge.note} onPress={challenge.onPress} />}
        {favourites.length > 0 && (
          <View style={[styles.card, styles.favourites, { width: card }]}>
            {favourites.slice(0, Math.floor((card - 24) / 52)).map((l) => (
              <Tap key={l.id} accessibilityLabel={l.name} onPress={() => router.push({ pathname: '/look/[id]', params: { id: l.id } })} style={styles.mini}>
                <OutfitView outfit={l.outfit} wardrobe={garments} width={30} />
              </Tap>
            ))}
          </View>
        )}
      </ScrollView>
      <View style={styles.write}><QuickLine onPress={onNew} /></View>
    </View>
  );
}

function Card({ width, icon, title, text, strong, onPress, children, testID }: { width: number; icon: IconName; title: string; text: string; strong?: boolean; onPress: () => void; children?: React.ReactNode; testID?: string }) {
  return (
    <Tap testID={testID} to={0.98} accessibilityLabel={`${title}. ${text}`} onPress={onPress} style={[styles.card, { width }]}>
      <View style={[styles.sign, strong && styles.signOn]}>
        <Icon name={icon} size={20} color={strong ? '#FFFFFF' : C.ink} weight={1.7} />
      </View>
      <View style={styles.words}>
        <Txt kind="strong" numberOfLines={1}>{title}</Txt>
        <Txt kind="small" color={C.muted} numberOfLines={1}>{text}</Txt>
      </View>
      {children}
    </Tap>
  );
}

/** Where an appointment is written. */
export function QuickLine({ onPress }: { onPress: () => void }) {
  const { t } = useWords();
  return (
    <Tap testID="quick" to={0.985} accessibilityLabel={t('quick')} onPress={onPress} style={styles.quick}>
      <Icon name="pencil" size={18} color={C.muted} />
      <Examples />
      <View style={styles.plus}><Icon name="plus" size={18} color="#FFFFFF" /></View>
    </Tap>
  );
}

/** The empty line shows, one after the other, things people really write. */
function Examples() {
  const { t } = useWords();
  const [at, setAt] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setAt((n) => (n + 1) % 4), 4200);
    return () => clearInterval(timer);
  }, []);
  return (
    <View style={styles.example}>
      <Animated.View key={at} entering={FadeIn.duration(320)} exiting={FadeOut.duration(200)} style={styles.line}>
        <Txt color={C.muted} numberOfLines={1}>{t((['quick1', 'quick2', 'quick3', 'quick4'] as const)[at]!)}</Txt>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: C.paper, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 14, paddingBottom: 10, gap: 10 },
  cards: { gap: 10, paddingHorizontal: 20 },
  card: { height: 64, borderRadius: 16, backgroundColor: C.card, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, overflow: 'hidden' },
  sign: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.chip, alignItems: 'center', justifyContent: 'center' },
  signOn: { backgroundColor: C.accent },
  words: { flex: 1, gap: 1 },
  look: { height: 52, justifyContent: 'center' },
  favourites: { gap: 10 },
  mini: { width: 42, height: 56, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  write: { paddingHorizontal: 20 },
  quick: { height: 48, borderRadius: 16, backgroundColor: C.chip, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14, paddingRight: 6 },
  example: { flex: 1, height: 24 },
  line: { position: 'absolute', left: 0, right: 0 },
  plus: { width: 36, height: 36, borderRadius: 12, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
});
