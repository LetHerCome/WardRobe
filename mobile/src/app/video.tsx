import * as Clipboard from 'expo-clipboard';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import * as StoreReview from 'expo-store-review';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Linking, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeOut, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ambient } from '@/lib/ambients';
import { useWords } from '@/lib/i18n';
import { insights } from '@/lib/insights';
import { usePremium } from '@/lib/premium';
import { PERSON } from '@/lib/layout';
import { buildReel, FREE_STYLES, HEIGHT, LOOKS_NEEDED, REEL_STYLES, WIDTH, type ReelStyle } from '@/lib/reel';
import { useStore } from '@/lib/store';
import { countLooks, outfitKey } from '@/lib/style';
import { useDressed } from '@/lib/tailor';
import type { Look } from '@/lib/types';
import { LookTile } from '@/looks/LookTile';
import { AmbientPicker } from '@/room/AmbientPicker';
import Studio from '@/modules/studio';
import { Button, Chip, RoundButton } from '@/ui/Button';
import { Field, Input } from '@/ui/Field';
import { Glass } from '@/ui/Glass';
import { haptic } from '@/ui/haptics';
import { Icon } from '@/ui/Icon';
import { appear as pop, fade, rise } from '@/ui/motion';
import { goBack, TopBar, WritingScreen } from '@/ui/Screen';
import { Segmented } from '@/ui/Segmented';
import { Tap } from '@/ui/Tap';
import { C, round, shadow } from '@/ui/theme';
import { toast } from '@/ui/Toast';
import { Txt } from '@/ui/Txt';
import { exportReel } from '@/video/exportReel';
import { ReelPlayer } from '@/video/ReelPlayer';

const NAMES = { slot: 'styleSlot', versus: 'styleVersus', build: 'styleBuild', runway: 'styleRunway', recap: 'styleRecap' } as const;
const ABOUT = { slot: 'aboutSlot', versus: 'aboutVersus', build: 'aboutBuild', runway: 'aboutRunway', recap: 'aboutRecap' } as const;
const HOOKS = { slot: 'hookSlot', versus: 'hookVersus', build: 'hookBuild', runway: 'hookRunway', recap: 'hookRecap' } as const;
const CAPTIONS = { slot: 'captionSlot', versus: 'captionVersus', build: 'captionBuild', runway: 'captionRunway', recap: 'captionRecap' } as const;
const MOST: Record<ReelStyle, number> = { slot: 1, versus: 2, build: 1, runway: 7, recap: 1 };
const TEMPOS = [['slow', 100], ['medium', 120], ['fast', 140]] as const;
/** The outfit in the dressing room, which may not be saved yet. */
const ROOM = 'room';

type Option = Pick<Look, 'id' | 'name' | 'outfit' | 'ambient'>;

export default function VideoStudio() {
  const params = useLocalSearchParams<{ look?: string; hook?: string; style?: string }>();
  const words = useWords();
  const { t } = words;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const garments = useStore((s) => s.garments);
  const looks = useStore((s) => s.looks);
  const outfit = useStore((s) => s.outfit);
  const roomId = useStore((s) => s.ambient);
  const wears = useStore((s) => s.wears);
  const premium = usePremium((s) => s.active);
  const avatar = useStore((s) => s.avatar);
  // A photo with its room still around it would cover the scene.
  const canAppear = !!avatar?.cut;
  const [appear, setAppear] = useState(canAppear);
  const person = canAppear && appear ? avatar : undefined;
  /** Every picture the video needs, by the name the scene knows it by. */
  const dressed = useDressed();
  // On somebody clothes follow the body; on their own they are as in their photo.
  const wardrobe = person ? dressed : garments;
  const cast = useMemo<Record<string, { image: string }>>(() => (avatar ? { ...wardrobe, [PERSON]: avatar } : wardrobe), [wardrobe, avatar]);

  const options = useMemo<Option[]>(() => {
    const key = outfitKey(outfit);
    const unsaved = Object.keys(outfit).length > 1 && !looks.some((l) => outfitKey(l.outfit) === key);
    return unsaved ? [{ id: ROOM, name: t('room'), outfit, ambient: roomId }, ...looks] : looks;
  }, [looks, outfit, roomId, t]);

  const first = params.look ?? options.find((o) => outfitKey(o.outfit) === outfitKey(outfit))?.id ?? options[0]?.id;
  const [style, setStyle] = useState<ReelStyle>(REEL_STYLES.find((s) => s === params.style) ?? 'slot');
  const [picked, setPicked] = useState<string[]>(first ? [first] : []);
  const [room, setRoom] = useState<string | null>(null);
  const [bpm, setBpm] = useState(120);
  const [ownHook, setOwnHook] = useState<string | null>(params.hook ?? null);
  const [playing, setPlaying] = useState(true);
  const [seed] = useState(() => Math.floor(Math.random() * 1e6));
  const [work, setWork] = useState<{ state: 'idle' | 'busy' } | { state: 'done'; uri: string }>({ state: 'idle' });
  const stop = useRef(false);
  /** Set when somebody leaves for the Premium page in the middle of making a video. */
  const waiting = useRef(false);

  const most = MOST[style];
  const needed = LOOKS_NEEDED[style];
  // Moving to a style with more looks fills the free places, so there is always something to watch.
  const chosen = useMemo(() => {
    const valid = picked.map((id) => options.find((o) => o.id === id)).filter((o): o is Option => !!o).slice(-most);
    if (valid.length < needed || (style === 'runway' && picked.length < 2)) {
      for (const o of options) if (valid.length < most && !valid.includes(o)) valid.push(o);
    }
    return valid;
  }, [picked, options, most, needed, style]);
  const enough = chosen.length >= needed;

  const hookOf = (s: ReelStyle) => t(HOOKS[s], { n: chosen.length });
  const hook = ownHook ?? hookOf(style);
  const single = most === 1;
  const locked = !premium && !FREE_STYLES.has(style);

  const scene = useMemo(() => {
    if (!enough) return null;
    const items = Object.values(garments);
    const { palette } = insights(items, wears, new Date());
    return buildReel({
      style,
      looks: chosen.map((l) => ({ outfit: l.outfit, ambient: ambient((single ? room : null) ?? l.ambient) })),
      wardrobe,
      person,
      hook,
      bpm,
      watermark: premium ? null : 'WardRobe',
      seed,
      stats: {
        clothes: items.length,
        looks: countLooks(items),
        clothesLabel: t('clothesInCloset'),
        looksLabel: t('possibleLooks'),
        palette: palette.map((p) => p.hex),
        closing: t('closing'),
        number: words.number,
      },
    });
  }, [enough, garments, wardrobe, person, wears, style, chosen, single, room, hook, bpm, premium, seed, t, words]);

  const progress = useSharedValue(0);
  const bar = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  useEffect(() => () => {
    stop.current = true;
    Studio.cancelVideo();
  }, []);

  const create = async () => {
    if (!scene) return;
    if (locked) return upgrade();
    stop.current = false;
    progress.value = 0;
    setPlaying(false);
    setWork({ state: 'busy' });
    await activateKeepAwakeAsync('reel').catch(() => undefined);
    try {
      const uri = await exportReel(scene, cast, {
        hd: premium,
        stopped: () => stop.current,
        onProgress: (p) => {
          progress.value = withTiming(p, { duration: 160 });
        },
      });
      if (!uri) return setWork({ state: 'idle' });
      setWork({ state: 'done', uri });
      haptic.win();
      useStore.getState().countReel();
    } catch (error) {
      if (stop.current) return setWork({ state: 'idle' });
      console.warn('Video failed', error);
      setWork({ state: 'idle' });
      haptic.warn();
      toast(t('videoFailed'));
    } finally {
      deactivateKeepAwake('reel').catch(() => undefined);
      setPlaying(true);
    }
  };

  const upgrade = () => {
    waiting.current = true;
    router.push('/premium');
  };
  // Back with Premium: make the video they wanted, in full quality and without the mark.
  useEffect(() => {
    if (!premium || !waiting.current) return;
    waiting.current = false;
    const timer = setTimeout(() => void create(), 700);
    return () => clearTimeout(timer);
    // Only the moment Premium starts matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [premium]);

  const share = async () => {
    if (work.state !== 'done') return;
    if (Platform.OS === 'web') return toast(t('webShare'));
    try {
      await Sharing.shareAsync(work.uri, { mimeType: 'video/mp4', UTI: 'public.mpeg-4' });
    } catch (error) {
      console.warn('Could not share', error);
      return;
    }
    // Somebody who has just shared their third video likes the app: a good moment to ask.
    const { reels } = useStore.getState();
    if ((reels === 3 || reels === 12) && (await StoreReview.hasAction())) void StoreReview.requestReview();
  };
  const save = async () => {
    if (work.state !== 'done') return;
    const result = await Studio.saveToGallery(work.uri).catch(() => 'unsupported' as const);
    if (result === 'saved') {
      haptic.win();
      toast(t('videoSaved'));
    } else if (result === 'denied') toast(t('saveDenied'), { label: t('openSettings'), onPress: () => void Linking.openSettings() });
    else void share();
  };
  const copy = async () => {
    await Clipboard.setStringAsync(`${t(CAPTIONS[style])} #outfit #ootd #grwm #wardrobe`);
    toast(t('copied'));
  };

  const pick = (id: string) => {
    if (most === 1) return setPicked([id]);
    const now = chosen.map((o) => o.id);
    if (!now.includes(id)) return setPicked([...now, id].slice(-most));
    if (now.length > needed) setPicked(now.filter((x) => x !== id));
  };

  const busy = work.state === 'busy';
  const done = work.state === 'done';
  const preview = Math.min(width - 110, ((height - insets.top - insets.bottom) * (done ? 0.6 : 0.5) * WIDTH) / HEIGHT, 420);

  if (!enough) {
    return (
      <View style={styles.screen}>
        <TopBar close title={t('video')} />
        <Styles value={style} onChange={setStyle} premium={premium} />
        <View style={styles.empty}>
          <Txt kind="heading" style={styles.centered}>{t(needed > 1 ? 'needLooks' : 'needLook', { n: needed })}</Txt>
          <Button icon="hanger" label={t('goRoom')} onPress={() => router.dismissTo('/')} />
        </View>
      </View>
    );
  }

  return (
    <WritingScreen>
      <TopBar
        close
        title={busy ? t('rendering') : done ? t('ready') : t('video')}
        onBack={() => {
          stop.current = true;
          Studio.cancelVideo();
          goBack();
        }}
      />
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" scrollEnabled={!busy} contentContainerStyle={styles.body}>
        <Tap testID="preview" silent to={0.98} disabled={busy} accessibilityLabel={t(playing ? 'pause' : 'play')} onPress={() => setPlaying((p) => !p)} style={[styles.preview, { backgroundColor: scene?.background[0] ?? C.card }]}>
          {scene && <ReelPlayer scene={scene} cast={cast} width={preview} playing={playing} style={styles.phone} />}
          {!playing && !busy && (
            <Animated.View entering={pop()} exiting={FadeOut.duration(140)} style={styles.play}>
              <Glass radius={38} dark style={styles.playGlass}><Icon name="play" size={32} color="#FFFFFF" fill="#FFFFFF" /></Glass>
            </Animated.View>
          )}
        </Tap>

        {busy ? (
          <Animated.View entering={fade()} style={styles.panel}>
            <View style={styles.rail} accessibilityRole="progressbar" accessibilityLabel={t('rendering')}>
              <Animated.View style={[styles.fill, bar]} />
            </View>
            <Button
              testID="stop"
              kind="quiet"
              label={t('stop')}
              onPress={() => {
                stop.current = true;
                Studio.cancelVideo();
              }}
            />
          </Animated.View>
        ) : done ? (
          <Animated.View entering={rise()} style={styles.panel}>
            <Button testID="share" kind="accent" icon="share" label={t('share')} onPress={share} />
            <Txt kind="small" color={C.muted} style={styles.centered}>{t('shareHelp')} {t('tempoHelp', { bpm })}</Txt>
            <View style={styles.pair}>
              {Platform.OS !== 'web' && <Button kind="quiet" icon="download" label={t('saveVideo')} onPress={save} style={styles.half} />}
              <Button testID="copy" kind="quiet" icon="copy" label={t('copyCaption')} onPress={copy} style={styles.half} />
            </View>
            {!premium && <Button kind="quiet" icon="star" label={t('noWatermark')} onPress={upgrade} />}
            <Button testID="again" kind="quiet" label={t('newVideo')} onPress={() => setWork({ state: 'idle' })} />
          </Animated.View>
        ) : (
          <>
            <Styles value={style} onChange={setStyle} premium={premium} />
            <View style={styles.panel}>
              <Field label={t('hook')}>
                <Input testID="hook" value={hook} maxLength={48} onChangeText={setOwnHook} returnKeyType="done" accessibilityLabel={t('hook')} onEndEditing={() => !hook.trim() && setOwnHook(null)} />
              </Field>
            </View>
            {style !== 'recap' && options.length > 1 && (
              <View>
                <Txt kind="strong" style={styles.label}>{t('chooseLooks')}</Txt>
                <FlatList
                  horizontal
                  data={options}
                  extraData={chosen}
                  keyExtractor={(o) => o.id}
                  showsHorizontalScrollIndicator={false}
                  initialNumToRender={5}
                  contentContainerStyle={styles.options}
                  renderItem={({ item, index }) => {
                    const at = chosen.indexOf(item);
                    return <LookTile testID={`option-${index}`} look={item} wardrobe={garments} width={92} name={false} on={at >= 0} badge={at >= 0 && most > 1 ? String(at + 1) : undefined} onPress={pick} />;
                  }}
                />
              </View>
            )}
            {canAppear && (
              <View style={styles.panel}>
                <Field label={t('whoAppears')}>
                  <Segmented value={appear ? 'you' : 'clothes'} onChange={(who) => setAppear(who === 'you')} options={[{ value: 'you', label: t('withYou'), icon: 'today', testID: 'with-you' }, { value: 'clothes', label: t('clothesOnly'), icon: 'hanger', testID: 'clothes-only' }]} />
                </Field>
              </View>
            )}
            {single && (
              <View>
                <Txt kind="strong" style={styles.label}>{t('changeRoom')}</Txt>
                <AmbientPicker value={room ?? chosen[0]!.ambient} onChange={setRoom} />
              </View>
            )}
            <View style={styles.panel}>
              <Field label={t('tempo')}>
                <Segmented value={bpm} onChange={setBpm} options={TEMPOS.map(([key, value]) => ({ value, label: t(key) }))} />
                <Txt kind="small" color={C.muted}>{t('tempoHelp', { bpm })}</Txt>
              </Field>
            </View>
          </>
        )}
      </ScrollView>
      {!busy && !done && (
        <View style={[styles.foot, { paddingBottom: insets.bottom + 14 }]}>
          <Button testID="create" kind="accent" icon={locked ? 'lock' : 'video'} label={t(locked ? 'exportPremium' : 'export')} onPress={create} />
        </View>
      )}
    </WritingScreen>
  );
}

function Styles({ value, onChange, premium }: { value: ReelStyle; onChange: (s: ReelStyle) => void; premium: boolean }) {
  const { t } = useWords();
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.styles}>
        {REEL_STYLES.map((s) => (
          <Chip key={s} testID={`style-${s}`} label={t(NAMES[s])} icon={premium || FREE_STYLES.has(s) ? undefined : 'lock'} on={s === value} onPress={() => onChange(s)} />
        ))}
      </ScrollView>
      <Txt kind="small" color={C.muted} style={styles.about}>{t(ABOUT[value])}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  body: { paddingBottom: 24, gap: 26 },
  preview: { alignSelf: 'center', ...round(34), ...shadow('0 18px 44px rgba(17,17,20,0.18)', 10) },
  phone: { ...round(34) },
  play: { position: 'absolute', alignSelf: 'center', top: '42%', width: 76, height: 76 },
  playGlass: { width: 76, height: 76, alignItems: 'center', justifyContent: 'center', paddingLeft: 4 },
  panel: { paddingHorizontal: 20, gap: 12, width: '100%', maxWidth: 560, alignSelf: 'center' },
  rail: { height: 6, borderRadius: 3, backgroundColor: 'rgba(118,118,128,0.18)', overflow: 'hidden', marginVertical: 8 },
  fill: { height: 6, borderRadius: 3, backgroundColor: C.accent },
  pair: { flexDirection: 'row', gap: 10 },
  half: { flex: 1, paddingHorizontal: 12 },
  styles: { gap: 8, paddingHorizontal: 20 },
  about: { textAlign: 'center', marginTop: 8 },
  label: { paddingHorizontal: 24, marginBottom: 10 },
  options: { gap: 8, paddingHorizontal: 20 },
  foot: { paddingHorizontal: 20, paddingTop: 10, width: '100%', maxWidth: 560, alignSelf: 'center' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18, paddingHorizontal: 32 },
  centered: { textAlign: 'center' },
});
