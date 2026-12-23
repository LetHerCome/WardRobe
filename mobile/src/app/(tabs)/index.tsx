import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing, FadeIn, FadeOut, interpolate, interpolateColor, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { ambient } from '@/lib/ambients';
import { challengeOf, streak } from '@/lib/challenges';
import { dayKey } from '@/lib/days';
import { useWords } from '@/lib/i18n';
import { FRAME_RATIO } from '@/lib/layout';
import { uid, useStore } from '@/lib/store';
import { byCategory, outfitItems, outfitKey, seasonOf, shuffle } from '@/lib/style';
import type { Category, Outfit, Season } from '@/lib/types';
import { useToday } from '@/lib/useToday';
import { AmbientPicker } from '@/room/AmbientPicker';
import { ChallengePill } from '@/room/ChallengePill';
import { Stage } from '@/room/Stage';
import { Button, Chip, RoundButton } from '@/ui/Button';
import { OutfitView } from '@/ui/Garment';
import { haptic } from '@/ui/haptics';
import { hopTab } from '@/ui/TabBar';
import { SPRING } from '@/ui/theme';
import { toast } from '@/ui/Toast';
import { Txt } from '@/ui/Txt';

const FLIP: Record<Season, Season> = { spring: 'autumn', summer: 'winter', autumn: 'spring', winter: 'summer' };

export default function DressingRoom() {
  const { t, challenge: challengeText } = useWords();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const state = useStore();
  const { outfit, garments, looks, challengeDays, hints } = state;
  const room = ambient(state.ambient);

  const items = useMemo(() => Object.values(garments), [garments]);
  const rows = useMemo(() => byCategory(items), [items]);
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const [locked, setLocked] = useState<ReadonlySet<Category>>(new Set());
  const [spin, setSpin] = useState(0);
  const [painting, setPainting] = useState(false);
  const [flying, setFlying] = useState<Outfit | null>(null);
  const recent = useRef<string[]>([]);
  const pulls = useRef(0);

  const now = new Date();
  const today = useToday();
  // Fixed for the day, even while clothes are being added.
  const challenge = useMemo(() => challengeOf(new Date(), items), [today, items.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const won = challengeDays.includes(today);

  /** Only an outfit somebody put together today can win, not the one found on opening the app. */
  const judge = useCallback((next: Outfit) => {
    const s = useStore.getState();
    const date = new Date();
    if (!challenge || s.challengeDays.includes(dayKey(date))) return;
    if (challenge.won(outfitItems(next, s.garments), { wears: s.wears, now: date })) {
      s.winChallenge(dayKey(date));
      haptic.win();
    }
  }, [challenge]);

  const onSwipe = useCallback((slot: Category, id: string) => {
    useStore.getState().setSlot(slot, id);
    useStore.getState().learn('swipe');
    judge(useStore.getState().outfit);
  }, [judge]);

  const onTap = useCallback((slot: Category) => {
    const s = useStore.getState();
    const name = s.garments[s.outfit[slot] ?? '']?.name ?? '';
    setLocked((old) => {
      const next = new Set(old);
      if (!next.delete(slot)) next.add(slot);
      return next;
    });
    toast(t(locked.has(slot) ? 'unlocked' : 'locked', { name }));
    s.learn('lock');
  }, [locked, t]);

  const onHold = useCallback((id: string) => {
    haptic.tap();
    router.push({ pathname: '/garment/[id]', params: { id } });
  }, []);

  const wheel = useSharedValue(0);
  const mix = () => {
    const season = seasonOf(new Date());
    const next = shuffle(items, { season: state.south ? FLIP[season] : season, locked, current: outfit, recent: recent.current });
    recent.current = [outfitKey(next), ...recent.current].slice(0, 12);
    wheel.value = withSequence(withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) }), withTiming(0, { duration: 0 }));
    setSpin((n) => n + 1);
    pulls.current++;
    state.setOutfit(next);
    state.learn('swipe');
    // Wait for the last row to stop before calling it.
    setTimeout(() => {
      const s = useStore.getState();
      if (outfitKey(s.outfit) === outfitKey(next)) judge(next);
      if (pulls.current === 2 && !s.hints.includes('lock')) toast(t('hintLock'));
    }, 1300);
  };
  const wheelStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${interpolate(wheel.value, [0, 1], [0, 8])}deg` }, { scale: 1 - Math.sin(wheel.value * Math.PI) * 0.04 }] }));

  const flight = useSharedValue(0);
  const save = () => {
    if (flying) return;
    const same = looks.find((l) => outfitKey(l.outfit) === outfitKey(outfit) && l.ambient === room.id);
    if (same) return router.push({ pathname: '/look/[id]', params: { id: same.id } });
    const look = { id: uid(), name: t('lookNo', { n: looks.length + 1 }), outfit, ambient: room.id, createdAt: Date.now() };
    setFlying(outfit);
    haptic.tap();
    flight.value = 0;
    flight.value = withTiming(1, { duration: 520, easing: Easing.bezier(0.5, 0, 0.75, 0) }, (finished) => {
      if (finished) scheduleOnRN(land);
    });
    function land() {
      setFlying(null);
      useStore.getState().addLook(look);
      hopTab('looks');
      haptic.win();
      toast(t('lookSaved'), { label: t('see'), onPress: () => router.push({ pathname: '/look/[id]', params: { id: look.id } }) });
    }
  };
  // The look shrinks and drops into the Looks tab, the third of four.
  const flyer = useAnimatedStyle(() => ({
    opacity: interpolate(flight.value, [0, 0.8, 1], [1, 1, 0]),
    transform: [
      { translateX: interpolate(flight.value, [0, 1], [0, width * 0.125]) },
      { translateY: interpolate(flight.value, [0, 0.25, 1], [0, -24, stage.h * 0.5 + 150]) },
      { scale: interpolate(flight.value, [0, 0.25, 1], [1, 1.03, 0.07]) },
      { rotate: `${interpolate(flight.value, [0, 1], [0, 14])}deg` },
    ],
  }));

  const wall = useSharedValue(1);
  const [walls, setWalls] = useState({ from: room.bg, to: room.bg });
  if (walls.to !== room.bg) setWalls({ from: walls.to, to: room.bg });
  const paint = (id: string) => {
    if (id === room.id) return;
    wall.value = 0;
    state.setAmbient(id);
    wall.value = withTiming(1, { duration: 420 });
  };
  const wallStyle = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(wall.value, [0, 1], [walls.from, walls.to]) }), [walls]);

  const toggle = (slot: Category) => {
    const next = { ...outfit };
    if (slot === 'dress') {
      if (outfit.dress) {
        delete next.dress;
        next.top = rows.top[0]?.id;
        next.bottom = rows.bottom[0]?.id;
      } else {
        delete next.top;
        delete next.bottom;
        next.dress = rows.dress[0]?.id;
      }
    } else if (outfit[slot]) delete next[slot];
    else next[slot] = rows[slot][0]?.id;
    setLocked((old) => new Set([...old].filter((s) => s !== slot && (slot !== 'dress' || (s !== 'top' && s !== 'bottom')))));
    state.setOutfit(next);
    judge(useStore.getState().outfit);
  };

  const canWear = rows.dress.length > 0 || (rows.top.length > 0 && rows.bottom.length > 0);
  const empty = items.length === 0;
  const missing = (['top', 'bottom', 'shoes'] as const).filter((c) => !rows[c].length && !(c !== 'shoes' && rows.dress.length));
  const toggles = ([['dress', 'dressMode'], ['outer', 'withOuter'], ['bag', 'withBag'], ['accessory', 'withAccessory']] as const).filter(
    ([c]) => rows[c].length > 0 && (c !== 'dress' || (rows.top.length > 0 && rows.bottom.length > 0)),
  );
  const unit = Math.min(stage.w, stage.h / FRAME_RATIO);
  const canSave = Object.keys(outfit).length > 1;

  return (
    <Animated.View style={[styles.screen, { paddingTop: insets.top + 8 }, wallStyle]}>
      <StatusBar style={room.ink === '#FFFFFF' ? 'light' : 'dark'} />
      <View style={styles.header}>
        <Txt kind="title" color={room.ink}>{t('room')}</Txt>
        <Tapper bg={room.accent} ring={room.ink} label={t('changeRoom')} onPress={() => setPainting((p) => !p)} />
      </View>

      {painting ? (
        <Animated.View key="paint" entering={FadeIn.duration(160)} exiting={FadeOut.duration(100)} style={styles.strip}>
          <AmbientPicker value={room.id} onChange={paint} ring={room.ink} />
        </Animated.View>
      ) : !hints.includes('swipe') && canWear ? (
        <Animated.View key="hint" entering={FadeIn.delay(500)} exiting={FadeOut.duration(100)} style={[styles.strip, styles.padded]}>
          <View style={[styles.hint, { backgroundColor: room.ink }]}>
            <Txt kind="small" color={room.bg}>{t('hintSwipe')}</Txt>
          </View>
        </Animated.View>
      ) : challenge && canWear ? (
        <Animated.View key="challenge" entering={FadeIn.duration(160)} exiting={FadeOut.duration(100)} style={[styles.strip, styles.padded]}>
          <ChallengePill
            id={challenge.id}
            won={won}
            streak={streak(challengeDays, now)}
            ambient={room}
            onPress={() => router.push({ pathname: '/video', params: { hook: t('hookChallenge', { what: challengeText(challenge.id) }) } })}
          />
        </Animated.View>
      ) : null}

      <View style={styles.stage} onLayout={(e) => setStage({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {empty ? (
          <View style={styles.empty}>
            <Txt kind="title" color={room.ink} style={styles.centered}>{t('emptyRoomTitle')}</Txt>
            <Txt color={room.ink} style={styles.centered}>{t('emptyRoom')}</Txt>
            <Button icon="camera" label={t('addClothes')} onPress={() => router.push('/add')} />
          </View>
        ) : stage.h > 0 ? (
          <>
            <View style={flying ? styles.away : undefined}>
              <Stage width={stage.w} height={stage.h} ambient={room} spin={spin} locked={locked} onSwipe={onSwipe} onTap={onTap} onHold={onHold} />
            </View>
            {flying && (
              <Animated.View pointerEvents="none" style={[styles.flyer, flyer]}>
                <OutfitView outfit={flying} wardrobe={garments} width={unit} />
              </Animated.View>
            )}
          </>
        ) : null}
      </View>

      {!empty && (
        <>
          <View style={styles.toggles}>
            {missing.map((c) => (
              <Chip key={c} icon="plus" label={t('missing', { what: missingWord(c) })} bg={room.soft} ink={room.ink} onPress={() => router.push('/add')} />
            ))}
            {toggles.map(([slot, label]) => (
              <Chip key={slot} testID={`toggle-${slot}`} label={t(label)} on={!!outfit[slot]} bg={room.soft} ink={room.ink} onBg={room.ink} onInk={room.bg} onPress={() => toggle(slot)} />
            ))}
          </View>
          <View style={styles.actions}>
            <RoundButton testID="save-look" icon="looks" label={t('saveLook')} size={58} onPress={save} disabled={!canSave} />
            <Animated.View style={[styles.mix, wheelStyle]}>
              <Button testID="shuffle" icon="shuffle" label={t('shuffle')} onPress={mix} disabled={!canWear} style={styles.mixButton} />
            </Animated.View>
            <RoundButton testID="make-video" icon="video" label={t('makeVideo')} size={58} onPress={() => router.push('/video')} disabled={!canSave} />
          </View>
        </>
      )}
    </Animated.View>
  );

  function missingWord(c: Category) {
    return t(c === 'shoes' ? 'missingShoes' : c === 'top' ? 'missingTop' : 'missingBottom');
  }
}

function Tapper({ bg, ring, label, onPress }: { bg: string; ring: string; label: string; onPress: () => void }) {
  const turn = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  return (
    <Animated.View style={style}>
      <RoundButton
        testID="ambient"
        icon="paint"
        label={label}
        size={44}
        bg={bg}
        color={ring}
        onPress={() => {
          turn.value = withSequence(withTiming(-18, { duration: 90 }), withSpring(0, SPRING.bouncy));
          onPress();
        }}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 },
  strip: { height: 62, justifyContent: 'center' },
  padded: { paddingHorizontal: 20 },
  stage: { flex: 1 },
  away: { opacity: 0 },
  flyer: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 36 },
  centered: { textAlign: 'center' },
  hint: { minHeight: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  toggles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 6 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 },
  mix: { flex: 1 },
  mixButton: { minHeight: 58, borderRadius: 29 },
});
