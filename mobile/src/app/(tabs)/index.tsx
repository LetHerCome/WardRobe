import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FORMAL, type Kind } from '@/lib/agenda';
import { ambient, SKY } from '@/lib/ambients';
import { challengeOf, streak } from '@/lib/challenges';
import { dayKey } from '@/lib/days';
import { useWords } from '@/lib/i18n';
import { FRAME_RATIO } from '@/lib/layout';
import { usePremium } from '@/lib/premium';
import { seasonFor } from '@/lib/sky';
import { madeKey, uid, useStore } from '@/lib/store';
import { byCategory, outfitItems, outfitKey, seasonOf, shuffle } from '@/lib/style';
import { askLeft, canTryOn, photograph, useTryOn } from '@/lib/tryOn';
import type { Category, Outfit, Season } from '@/lib/types';
import { useAgenda } from '@/lib/useAgenda';
import { useToday } from '@/lib/useToday';
import { AmbientPicker } from '@/room/AmbientPicker';
import { AppointmentSheet, type Open } from '@/today/AppointmentSheet';
import { Air } from '@/today/Air';
import { Backdrop } from '@/today/Backdrop';
import { Figure, figureOf } from '@/today/Figure';
import { FitLayer } from '@/today/FitLayer';
import { NextUp } from '@/today/NextUp';
import { Rail } from '@/today/Rail';
import { NOBODY } from '@/today/Silhouette';
import { SkyLine, useSky } from '@/today/SkyLine';
import { useHeaven } from '@/today/useHeaven';
import { Button, RoundButton } from '@/ui/Button';
import { Clock } from '@/ui/Clock';
import { confirm } from '@/ui/confirm';
import { flyToLooks } from '@/ui/Fly';
import { Glass } from '@/ui/Glass';
import { haptic } from '@/ui/haptics';
import { Icon, type IconName } from '@/ui/Icon';
import { appear, rise } from '@/ui/motion';
import { useTabRoom } from '@/ui/Page';
import { useTone } from '@/ui/TabBar';
import { Tap } from '@/ui/Tap';
import { C, round } from '@/ui/theme';
import { toast } from '@/ui/Toast';
import { Txt } from '@/ui/Txt';

const FLIP: Record<Season, Season> = { spring: 'autumn', summer: 'winter', autumn: 'spring', winter: 'summer' };
/** With Premium the photo is made by itself, once the finger has been still this long. */
const STILL = 2200;

export default function Today() {
  const words = useWords();
  const { t, challenge: challengeText } = words;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const state = useStore();
  const { outfit, garments, looks, challengeDays, hints, avatar } = state;
  const premium = usePremium((s) => s.active);
  const room = ambient(state.ambient);
  const params = useLocalSearchParams<{ appointment?: string; suggest?: Kind; what?: string }>();

  const items = useMemo(() => Object.values(garments), [garments]);
  const rows = useMemo(() => byCategory(items), [items]);
  const [stage, setStage] = useState({ y: 0, w: 0, h: 0 });
  /** Height of the invitation at the person's feet: the rail ends above it. */
  const [foot, setFoot] = useState(0);
  const [spin, setSpin] = useState(0);
  const [painting, setPainting] = useState(false);
  const [fitting, setFitting] = useState<string | null>(null);
  const [open, setOpen] = useState<Open>(null);
  const recent = useRef<string[]>([]);
  /** The hint covers the shoes: it shows for a moment only. */
  const [telling, setTelling] = useState(false);

  const today = useToday();
  const sky = useSky();
  const focused = useIsFocused();
  const tabRoom = useTabRoom();
  const heaven = useHeaven(room, sky);
  const { ink, dark } = heaven;
  useEffect(() => useTone.setState({ dark }), [dark]);
  const { list } = useAgenda();
  const now = new Date();

  // A reminder brings here, with its appointment open.
  useEffect(() => {
    if (!params.appointment) return;
    setOpen(useStore.getState().appointments.find((a) => a.id === params.appointment) ?? null);
    router.setParams({ appointment: undefined });
  }, [params.appointment]);

  const dressable = Object.keys(outfit).length > 0 && !!avatar;
  useEffect(() => {
    if (!dressable) return;
    const timers = [setTimeout(() => setTelling(true), 900), setTimeout(() => setTelling(false), 6500)];
    return () => timers.forEach(clearTimeout);
  }, [dressable]);

  // Fixed for the day, even while clothes are being added.
  const challenge = useMemo(() => challengeOf(new Date(), items), [today, items.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const won = challengeDays.includes(today);
  /** Only an outfit somebody put together today can win, not the one found on opening the app. */
  const judge = useCallback((next: Outfit) => {
    const s = useStore.getState();
    const date = new Date();
    if (!challenge || s.challengeDays.includes(dayKey(date))) return;
    if (!challenge.won(outfitItems(next, s.garments), { wears: s.wears, now: date })) return;
    s.winChallenge(dayKey(date));
    haptic.win();
    toast(t('challengeWon'));
  }, [challenge, t]);

  const pick = useCallback((slot: Category, id: string | undefined) => {
    const s = useStore.getState();
    if (id) s.setSlot(slot, id);
    else s.takeOff(slot);
    s.learn('swipe');
    judge(useStore.getState().outfit);
  }, [judge]);
  const openPiece = useCallback((slot: Category) => {
    const id = useStore.getState().outfit[slot];
    if (id) router.push({ pathname: '/garment/[id]', params: { id } });
  }, []);
  const onHold = useCallback((id: string) => {
    haptic.tap();
    setFitting(id);
  }, []);

  const dress = (wear: { formal?: number } = {}) => {
    const season = sky ? seasonFor(sky.temp) : state.south ? FLIP[seasonOf(new Date())] : seasonOf(new Date());
    const next = shuffle(items, { season, layer: sky?.wear.layer, formal: wear.formal, current: outfit, recent: recent.current });
    recent.current = [outfitKey(next), ...recent.current].slice(0, 12);
    setSpin((n) => n + 1);
    state.setOutfit(next);
    state.learn('swipe');
    // Wait for the last row to stop before calling it.
    setTimeout(() => outfitKey(useStore.getState().outfit) === outfitKey(next) && judge(next), 1300);
  };
  const suggest = (kind: Kind, what: string) => {
    dress({ formal: FORMAL[kind] });
    toast(t('suggested', { what }));
  };
  // Asked from the diary: the answer is here, on the person.
  useEffect(() => {
    if (!params.suggest) return;
    suggest(params.suggest, params.what ?? '');
    router.setParams({ suggest: undefined, what: undefined });
    // Once for every request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.suggest]);

  const person = avatar ?? NOBODY;
  const saved = looks.find((l) => outfitKey(l.outfit) === outfitKey(outfit));
  const save = () => {
    if (saved) return router.push({ pathname: '/look/[id]', params: { id: saved.id } });
    const look = { id: uid(), name: t('lookNo', { n: looks.length + 1 }), outfit, ambient: room.id, createdAt: Date.now() };
    state.addLook(look);
    haptic.win();
    const { h, top, middle } = figureOf(stage.w, stage.h, person);
    flyToLooks({ outfit, x: middle, y: stage.y + top + h / 2, width: h / (FRAME_RATIO * 0.97) });
    setTimeout(() => toast(t('lookSaved'), { label: t('see'), onPress: () => router.push({ pathname: '/look/[id]', params: { id: look.id } }) }), 560);
  };

  // Real photos, when the service is there.
  const key = avatar ? madeKey(avatar.id, outfit, garments) : '';
  const made = state.made[key];
  const { drawing, trouble, left } = useTryOn();
  const pieces = outfitItems(outfit, garments).length;
  const canPhotograph = canTryOn && !!avatar && pieces > 0 && !made;
  // The photo leaves the phone only after a yes, and only an adult can give it.
  const agreed = hints.includes('adult');
  const makeReal = async () => {
    if (left === 0) return router.push('/premium');
    if (!agreed) {
      if (!(await confirm({ title: t('realTitle'), text: t('realText'), yes: t('itsMe'), no: t('cancel') }))) return;
      state.learn('adult');
    }
    void photograph(outfit);
  };
  useEffect(() => {
    if (canTryOn && avatar) void askLeft();
  }, [avatar, premium]);
  useEffect(() => {
    if (!premium || !agreed || !canPhotograph || fitting || left === 0) return;
    const timer = setTimeout(() => void photograph(useStore.getState().outfit), STILL);
    return () => clearTimeout(timer);
  }, [premium, agreed, canPhotograph, key, fitting, left]);
  useEffect(() => {
    if (!trouble) return;
    toast(t(`t-${trouble.why}`), trouble.why === 'quota' && !premium ? { label: 'Premium', onPress: () => router.push('/premium') } : undefined);
  }, [trouble, premium, t]);

  const fit = fitting ? garments[fitting] : undefined;
  const has = pieces > 0;
  const inviting = !avatar || !items.length;

  return (
    <View style={styles.screen}>
      {focused && <Clock ink={ink === '#FFFFFF' ? 'light' : 'dark'} />}
      <Backdrop heaven={heaven} floor={stage.y + stage.h}>
        {room.id === SKY && sky && <Air sky={sky.sky} dark={dark} width={width} height={height} playing={focused} />}
      </Backdrop>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        {fit ? (
          <View style={styles.fitting}>
            <Txt kind="heading" color={ink} numberOfLines={1} adjustsFontSizeToFit>{t('fitTitle', { name: fit.name })}</Txt>
            <Txt kind="sub" color={ink}>{t('fitHelp')}</Txt>
          </View>
        ) : (
          <>
            <SkyLine today={sky} ink={ink} />
            <RoundButton testID="ambient" icon={painting ? 'close' : 'paint'} label={t('changeRoom')} dark={dark} onPress={() => setPainting((p) => !p)} />
          </>
        )}
      </View>
      {painting && !fit && (
        <Animated.View entering={rise()} exiting={FadeOut.duration(120)} style={styles.strip}>
          <Glass radius={32} dark={dark} style={styles.colors}>
            <AmbientPicker value={room.id} onChange={(id) => state.setAmbient(id)} ring={dark ? '#FFFFFF' : C.ink} />
          </Glass>
        </Animated.View>
      )}

      {/* A real view, or what is still arriving in it would stay behind when it moves. */}
      <View collapsable={false} style={styles.stage} onLayout={(e) => setStage({ y: e.nativeEvent.layout.y, w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {stage.h > 0 && (
          <Figure width={stage.w} height={stage.h} avatar={person} ink={ink} made={fit ? undefined : made} drawing={!!drawing && drawing === key} spin={spin} without={fit?.id} onSwipe={pick} onTap={openPiece} onHold={onHold} />
        )}
        {fit ? (
          <FitLayer
            key={fit.id}
            width={stage.w}
            height={stage.h}
            avatar={person}
            garment={fit}
            ink={ink}
            onDone={() => setFitting(null)}
            onOpen={() => {
              setFitting(null);
              router.push({ pathname: '/garment/[id]', params: { id: fit.id } });
            }}
          />
        ) : (
          <>
            <Animated.View entering={rise(1, 200)} style={styles.tools}>
              <Glass radius={25} dark={dark} style={styles.capsule}>
                <Tool testID="save-look" icon="looks" label={t(saved ? 'openLook' : 'saveLook')} dark={dark} on={!!saved} onPress={save} disabled={!has} />
                <Tool testID="shuffle" icon="shuffle" label={t('shuffle')} dark={dark} onPress={() => dress()} disabled={items.length < 2} />
                <Tool testID="make-video" icon="video" label={t('makeVideo')} dark={dark} onPress={() => router.push('/video')} disabled={!has} />
              </Glass>
            </Animated.View>
            <Animated.View entering={rise(2, 200)} style={styles.rail}>
              <Rail rows={rows} room={stage.h - (inviting ? foot + 26 : 40)} dark={dark} onPick={pick} />
            </Animated.View>
            <View style={styles.call} pointerEvents="box-none" onLayout={(e) => setFoot(e.nativeEvent.layout.height)}>
              {!avatar ? (
                <Invite title={t('noAvatarTitle')} text={t('noAvatar')} testID="add-you" label={t('addYou')} onPress={() => router.push('/you')} />
              ) : !items.length ? (
                <Invite title={t('firstClothes')} text={t('firstClothesText')} testID="first-clothes" label={t('addClothes')} onPress={() => router.push('/add')} />
              ) : drawing ? (
                <Hint text={t('drawing')} dark={dark} />
              ) : canPhotograph && (!premium || !agreed) ? (
                <Button testID="photograph" icon="camera" label={left === null ? t('seeReal') : `${t('seeReal')} · ${t(left === 1 ? 'photoLeft' : 'photosLeft', { n: left })}`} onPress={makeReal} style={styles.real} />
              ) : telling && !hints.includes('swipe') && has ? (
                <Hint text={t('swipeHere')} dark={dark} />
              ) : null}
            </View>
          </>
        )}
      </View>

      <View style={{ paddingBottom: tabRoom + 10 }}>
        <NextUp
          list={list}
          dark={dark}
          onOpen={setOpen}
          onNew={() => setOpen('new')}
          challenge={
            challenge && {
              text: challengeText(challenge.id),
              note: `${t(won ? 'challengeWon' : 'challenge')} · ${won ? t('challengeVideo') : streakNote()}`,
              won,
              onPress: () => (won ? router.push({ pathname: '/video', params: { hook: t('hookChallenge', { what: challengeText(challenge.id) }) } }) : dress()),
            }
          }
        />
      </View>
      <AppointmentSheet open={open} onClose={() => setOpen(null)} onSuggest={items.length > 1 ? (a) => suggest(a.kind, a.title) : undefined} />
    </View>
  );

  function streakNote() {
    const n = streak(challengeDays, now);
    return n === 0 ? t('shuffle') : t(n === 1 ? 'streakOne' : 'streak', { n });
  }
}

/** One of the things to do with the outfit, inside the strip of glass on the left. */
function Tool({ icon, dark, on, ...props }: { icon: IconName; label: string; dark: boolean; on?: boolean; onPress: () => void; disabled: boolean; testID: string }) {
  const color = on ? (dark ? '#FF9DB4' : C.accent) : dark ? '#FFFFFF' : C.ink;
  return (
    <Tap testID={props.testID} accessibilityLabel={props.label} disabled={props.disabled} onPress={props.onPress} to={0.8} style={[styles.tool, props.disabled && styles.dim]}>
      <Animated.View key={String(!!on)} entering={appear()}><Icon name={icon} size={23} color={color} fill={on ? color : undefined} /></Animated.View>
    </Tap>
  );
}

const Hint = ({ text, dark }: { text: string; dark: boolean }) => (
  <Animated.View entering={rise()} exiting={FadeOut.duration(200)} accessibilityLiveRegion="polite">
    <Glass radius={20} dark={dark} style={styles.pill}><Txt kind="label" color={dark ? '#FFFFFF' : C.ink}>{text}</Txt></Glass>
  </Animated.View>
);

function Invite({ title, text, label, onPress, testID }: { title: string; text: string; label: string; onPress: () => void; testID: string }) {
  return (
    <Animated.View entering={rise(0, 250)} style={styles.inviteBox}>
      <Glass radius={30} thick style={styles.invite}>
        <Txt kind="heading" style={styles.centered}>{title}</Txt>
        <Txt kind="sub" color={C.muted} style={styles.centered}>{text}</Txt>
        <Button testID={testID} icon="camera" label={label} onPress={onPress} style={styles.inviteButton} />
      </Glass>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  fitting: { flex: 1, gap: 4 },
  header: { minHeight: 104, flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 20, paddingBottom: 4 },
  strip: { paddingHorizontal: 14, paddingBottom: 8, zIndex: 1 },
  colors: { height: 64, justifyContent: 'center' },
  stage: { flex: 1 },
  tools: { position: 'absolute', left: 14, top: 6 },
  capsule: { paddingVertical: 5, width: 50 },
  tool: { width: 50, height: 48, alignItems: 'center', justifyContent: 'center' },
  rail: { position: 'absolute', right: 14, top: 6 },
  dim: { opacity: 0.35 },
  call: { position: 'absolute', left: 20, right: 20, bottom: 12, alignItems: 'center' },
  pill: { minHeight: 40, paddingHorizontal: 18, justifyContent: 'center' },
  real: { minHeight: 46, ...round(23), paddingHorizontal: 20 },
  // Down to the floor, or shoes would stick out from under it.
  inviteBox: { width: '100%', maxWidth: 340, marginBottom: -6 },
  invite: { padding: 20, gap: 6 },
  inviteButton: { marginTop: 12 },
  centered: { textAlign: 'center' },
});
