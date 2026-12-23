import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInUp, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FORMAL, type Kind } from '@/lib/agenda';
import { ambient } from '@/lib/ambients';
import { challengeOf, streak } from '@/lib/challenges';
import { dayKey } from '@/lib/days';
import { useWords } from '@/lib/i18n';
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
import { Backdrop } from '@/today/Backdrop';
import { Figure } from '@/today/Figure';
import { FitLayer } from '@/today/FitLayer';
import { NextUp } from '@/today/NextUp';
import { Rail } from '@/today/Rail';
import { NOBODY } from '@/today/Silhouette';
import { SkyLine, useSky } from '@/today/SkyLine';
import { Button, RoundButton } from '@/ui/Button';
import { confirm } from '@/ui/confirm';
import { haptic } from '@/ui/haptics';
import { hopTab } from '@/ui/TabBar';
import { C } from '@/ui/theme';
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
  const [spin, setSpin] = useState(0);
  const [painting, setPainting] = useState(false);
  const [fitting, setFitting] = useState<string | null>(null);
  const [open, setOpen] = useState<Open>(null);
  const recent = useRef<string[]>([]);
  /** The hint covers the shoes: it shows for a moment only. */
  const [telling, setTelling] = useState(false);

  const today = useToday();
  const sky = useSky();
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

  const saved = looks.find((l) => outfitKey(l.outfit) === outfitKey(outfit));
  const save = () => {
    if (saved) return router.push({ pathname: '/look/[id]', params: { id: saved.id } });
    const look = { id: uid(), name: t('lookNo', { n: looks.length + 1 }), outfit, ambient: room.id, createdAt: Date.now() };
    state.addLook(look);
    hopTab('looks');
    haptic.win();
    toast(t('lookSaved'), { label: t('see'), onPress: () => router.push({ pathname: '/look/[id]', params: { id: look.id } }) });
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
  const thumb = Math.min(52, Math.max(40, (stage.h - 8 * 7) / 7));
  const person = avatar ?? NOBODY;

  return (
    <View style={styles.screen}>
      <StatusBar style={room.ink === '#FFFFFF' ? 'light' : 'dark'} />
      <Backdrop width={width} height={height} color={room.bg} floor={stage.y + stage.h} />
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        {fit ? (
          <View style={styles.fitting}>
            <Txt kind="title" color={room.ink} numberOfLines={1} adjustsFontSizeToFit>{t('fitTitle', { name: fit.name })}</Txt>
            <Txt kind="small" color={room.ink}>{t('fitHelp')}</Txt>
          </View>
        ) : (
          <>
            <SkyLine today={sky} ink={room.ink} />
            <RoundButton testID="ambient" icon="paint" label={t('changeRoom')} size={42} bg={room.soft} color={room.ink} onPress={() => setPainting((p) => !p)} />
          </>
        )}
      </View>
      {painting && (
        <Animated.View entering={FadeInUp.duration(180)} exiting={FadeOut.duration(100)} style={styles.strip}>
          <AmbientPicker value={room.id} onChange={(id) => state.setAmbient(id)} ring={room.ink} />
        </Animated.View>
      )}

      <View style={styles.stage} onLayout={(e) => setStage({ y: e.nativeEvent.layout.y, w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {stage.h > 0 && (
          <Figure width={stage.w} height={stage.h} avatar={person} ink={room.ink} made={fit ? undefined : made} drawing={!!drawing && drawing === key} spin={spin} without={fit?.id} onSwipe={pick} onTap={openPiece} onHold={onHold} />
        )}
        {fit ? (
          <FitLayer
            key={fit.id}
            width={stage.w}
            height={stage.h}
            avatar={person}
            garment={fit}
            ink={room.ink}
            onDone={() => setFitting(null)}
            onOpen={() => {
              setFitting(null);
              router.push({ pathname: '/garment/[id]', params: { id: fit.id } });
            }}
          />
        ) : (
          <>
            <View style={styles.tools} pointerEvents="box-none">
              <RoundButton testID="save-look" icon="looks" label={t(saved ? 'openLook' : 'saveLook')} size={46} bg={GLASS} fill={saved ? C.accent : undefined} color={saved ? C.accent : C.ink} onPress={save} disabled={!has} style={!has && styles.dim} />
              <RoundButton testID="shuffle" icon="shuffle" label={t('shuffle')} size={46} bg={GLASS} onPress={() => dress()} disabled={items.length < 2} style={items.length < 2 && styles.dim} />
              <RoundButton testID="make-video" icon="video" label={t('makeVideo')} size={46} bg={GLASS} onPress={() => router.push('/video')} disabled={!has} style={!has && styles.dim} />
            </View>
            <View style={styles.rail} pointerEvents="box-none">
              <Rail rows={rows} size={thumb} onPick={pick} />
            </View>
            <View style={styles.call} pointerEvents="box-none">
              {!avatar ? (
                <Invite title={t('noAvatarTitle')} text={t('noAvatar')} testID="add-you" label={t('addYou')} onPress={() => router.push('/you')} />
              ) : !items.length ? (
                <Invite title={t('firstClothes')} text={t('firstClothesText')} testID="first-clothes" label={t('addClothes')} onPress={() => router.push('/add')} />
              ) : drawing ? (
                <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.pill} accessibilityLiveRegion="polite"><Txt kind="small" color="#FFFFFF">{t('drawing')}</Txt></Animated.View>
              ) : canPhotograph && (!premium || !agreed) ? (
                <Button testID="photograph" icon="camera" label={left === null ? t('seeReal') : `${t('seeReal')} · ${t(left === 1 ? 'photoLeft' : 'photosLeft', { n: left })}`} onPress={makeReal} style={styles.real} />
              ) : telling && !hints.includes('swipe') && has ? (
                <Animated.View entering={FadeIn.duration(300)} exiting={FadeOut} style={styles.pill}><Txt kind="small" color="#FFFFFF">{t('swipeHere')}</Txt></Animated.View>
              ) : null}
            </View>
          </>
        )}
      </View>

      <NextUp
        list={list}
        onOpen={setOpen}
        onNew={() => setOpen('new')}
        challenge={
          challenge && {
            text: `${t(won ? 'challengeWon' : 'challenge')}: ${challengeText(challenge.id)}`,
            note: won ? t('challengeVideo') : streakNote(),
            won,
            onPress: () => (won ? router.push({ pathname: '/video', params: { hook: t('hookChallenge', { what: challengeText(challenge.id) }) } }) : dress()),
          }
        }
      />
      <AppointmentSheet open={open} onClose={() => setOpen(null)} onSuggest={items.length > 1 ? (a) => suggest(a.kind, a.title) : undefined} />
    </View>
  );

  function streakNote() {
    const n = streak(challengeDays, now);
    return n === 0 ? t('shuffle') : t(n === 1 ? 'streakOne' : 'streak', { n });
  }
}

const GLASS = 'rgba(255,255,255,0.88)';

function Invite({ title, text, label, onPress, testID }: { title: string; text: string; label: string; onPress: () => void; testID: string }) {
  return (
    <Animated.View entering={FadeIn.delay(200).duration(300)} style={styles.invite}>
      <Txt kind="heading" style={styles.centered}>{title}</Txt>
      <Txt kind="small" color={C.muted} style={styles.centered}>{text}</Txt>
      <Button testID={testID} icon="camera" label={label} onPress={onPress} style={styles.inviteButton} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  fitting: { flex: 1, gap: 4 },
  header: { minHeight: 92, flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 20, paddingBottom: 6 },
  strip: { height: 58, justifyContent: 'center' },
  stage: { flex: 1 },
  tools: { position: 'absolute', left: 14, top: 6, gap: 10 },
  rail: { position: 'absolute', right: 12, top: 6 },
  dim: { opacity: 0.45 },
  call: { position: 'absolute', left: 20, right: 20, bottom: 12, alignItems: 'center' },
  pill: { minHeight: 38, borderRadius: 19, paddingHorizontal: 18, justifyContent: 'center', backgroundColor: 'rgba(23,24,27,0.86)' },
  real: { minHeight: 46, borderRadius: 23, paddingHorizontal: 20 },
  invite: { backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 20, padding: 18, gap: 6, width: '100%', maxWidth: 340 },
  inviteButton: { marginTop: 8 },
  centered: { textAlign: 'center' },
});
