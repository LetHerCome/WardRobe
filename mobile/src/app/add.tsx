import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeIn, FadeInDown, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CutDemo } from '@/closet/CutDemo';
import { CutEditor } from '@/closet/CutEditor';
import { GarmentForm, type Draft } from '@/closet/GarmentForm';
import { Hanging } from '@/closet/Hanging';
import { colorName } from '@/lib/color';
import { useWords } from '@/lib/i18n';
import { leftBehind } from '@/lib/leftBehind';
import { cutout, deleteImage, type Cut } from '@/lib/media';
import { uid, useStore } from '@/lib/store';
import type { Garment, Outfit } from '@/lib/types';
import { confirm } from '@/ui/confirm';
import { Button } from '@/ui/Button';
import { GarmentImage } from '@/ui/Garment';
import { haptic } from '@/ui/haptics';
import { Icon } from '@/ui/Icon';
import { goBack, TopBar } from '@/ui/Screen';
import { C } from '@/ui/theme';
import { toast } from '@/ui/Toast';
import { Txt } from '@/ui/Txt';
import { useBack } from '@/ui/useBack';

const LIMIT = 20;

type Job = { photo: string; result?: Promise<Cut | null> };

const start = (job: Job): Promise<Cut | null> =>
  (job.result ??= cutout(job.photo).catch((error) => {
    console.warn('Cutout failed', error);
    return null;
  }));

export default function AddClothes() {
  const words = useWords();
  const { t } = words;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const demo = Math.min(width - 40, height * 0.32, 420);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [at, setAt] = useState(0);
  const [added, setAdded] = useState<Garment[]>([]);
  const alive = useRef(true);
  const waiting = useRef<Job[]>([]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      // Cutouts nobody confirmed.
      for (const job of waiting.current) void job.result?.then((cut) => cut && deleteImage(cut.image));
    };
  }, []);

  const begin = (photos: string[]) => {
    const next: Job[] = photos.map((photo) => ({ photo }));
    waiting.current = [...next];
    setAdded([]);
    setAt(0);
    setJobs(next);
  };

  useEffect(() => {
    if (leftBehind.photos.length) begin(leftBehind.photos.splice(0));
  }, []);

  // Two photos ahead: ready when they are needed, without keeping a correction by hand waiting for all twenty.
  useEffect(() => {
    for (const next of jobs.slice(at, at + 3)) void start(next);
  }, [jobs, at]);

  const pick = async () => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: LIMIT, orderedSelection: true, quality: 1 });
      if (!r.canceled) begin(r.assets.slice(0, LIMIT).map((a) => a.uri));
    } catch (error) {
      console.warn('Could not open the photos', error);
      toast(t('failedPhoto'));
    }
  };

  const shoot = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return toast(t('noCamera'), permission.canAskAgain ? undefined : { label: t('openSettings'), onPress: () => void Linking.openSettings() });
    try {
      const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
      if (!r.canceled) begin(r.assets.map((a) => a.uri));
    } catch (error) {
      console.warn('Could not take a photo', error);
      toast(t('failedPhoto'));
    }
  };

  const job = jobs[at];
  const advance = (garment?: Garment) => {
    waiting.current = waiting.current.filter((j) => j !== job);
    if (garment) {
      useStore.getState().addGarments([garment]);
      setAdded((a) => [...a, garment]);
      haptic.win();
    }
    if (at + 1 >= jobs.length && !garment && !added.length) setJobs([]);
    setAt(at + 1);
  };

  const leave = async () => {
    if (job && !(await confirm({ title: t('leaveTitle'), text: t('leave'), yes: t('leaveYes'), no: t('leaveNo') }))) return;
    goBack();
  };
  useBack(leave, !!job);

  if (job) {
    return <Review key={at} job={job} step={jobs.length > 1 ? t('photoOf', { n: at + 1, total: jobs.length }) : t('addTitle')} onLeave={leave} onAdd={advance} onSkip={() => advance()} />;
  }

  if (jobs.length) {
    const piece = Math.min(170, Math.sqrt(((width - 40) * height * 0.3) / Math.max(1, added.length)) * 0.8);
    const tryOn = () => {
      const s = useStore.getState();
      const outfit: Outfit = { ...s.outfit };
      for (const g of added) {
        outfit[g.category] = g.id;
        if (g.category === 'dress') {
          delete outfit.top;
          delete outfit.bottom;
        } else if (g.category === 'top' || g.category === 'bottom') delete outfit.dress;
      }
      s.setOutfit(outfit);
      router.dismissTo('/');
    };
    return (
      <View style={styles.screen}>
        <TopBar close />
        <ScrollView contentContainerStyle={styles.finish}>
          <Txt kind="hero" style={styles.centered}>{added.length === 1 ? t('addedOne') : t('addedMany', { n: added.length })}</Txt>
          <View style={styles.pile}>
            {added.map((g, i) => (
              <Animated.View key={g.id} entering={FadeInDown.delay(120 + i * 70).springify().damping(12).stiffness(170)} style={{ width: piece, height: piece * 1.2 }}>
                <GarmentImage image={g.image} label={g.name} style={styles.fill} />
              </Animated.View>
            ))}
          </View>
        </ScrollView>
        <View style={[styles.foot, { paddingBottom: insets.bottom + 16 }]}>
          <Button testID="try-on" icon="hanger" label={t('tryRoom')} onPress={tryOn} />
          <Button kind="quiet" icon="plus" label={t('addMore')} onPress={() => setJobs([])} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <TopBar close />
      <ScrollView contentContainerStyle={styles.pick}>
        <Txt kind="hero">{t('addTitle')}</Txt>
        <Txt color={C.muted}>{t('addLead')}</Txt>
        <CutDemo size={demo} />
        <View style={styles.tips}>
          {([['closet', 'tip1'], ['star', 'tip2'], ['photos', 'tip3']] as const).map(([icon, key], i) => (
            <Animated.View key={key} entering={FadeInDown.delay(80 + i * 60)} style={styles.tip}>
              <Icon name={icon} color={C.ink} size={22} />
              <Txt style={styles.flex}>{t(key)}</Txt>
            </Animated.View>
          ))}
        </View>
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: insets.bottom + 16 }]}>
        <Button testID="gallery" icon="photos" label={t('gallery')} onPress={pick} />
        <Button testID="camera" kind="quiet" icon="camera" label={t('camera')} onPress={shoot} />
      </View>
    </View>
  );
}

function Review({ job, step, onLeave, onAdd, onSkip }: { job: Job; step: string; onLeave: () => void; onAdd: (g: Garment) => void; onSkip: () => void }) {
  const words = useWords();
  const { t } = words;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [cut, setCut] = useState<Cut | null>(null);
  const [failed, setFailed] = useState(false);
  const [slow, setSlow] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft>({ name: '', seasons: [], colors: [] });
  const named = useRef(false);
  const side = Math.min(width, 560) - 40;

  const nameFor = (d: Pick<Draft, 'category' | 'colors'>) => (d.category ? words.garmentName(d.category, d.colors[0] ? colorName(d.colors[0]) : undefined) : '');
  const patch = (change: Partial<Draft>) =>
    setDraft((old) => {
      const next = { ...old, ...change };
      return named.current ? next : { ...next, name: nameFor(next) };
    });

  useEffect(() => {
    let here = true;
    const timer = setTimeout(() => setSlow(true), 3500);
    void start(job).then((r) => {
      if (!here) return;
      clearTimeout(timer);
      if (!r) return setFailed(true);
      setCut(r);
      setDraft({ category: r.category, colors: r.colors, seasons: [], name: nameFor(r) });
      if (r.clean) haptic.thud();
      else setEditing(true);
    });
    return () => {
      here = false;
      clearTimeout(timer);
    };
    // One review, one photo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job]);

  if (editing && cut) {
    return (
      <CutEditor
        start={cut}
        tool={cut.clean ? 'erase' : 'keep'}
        title={t(cut.clean ? 'fixCut' : 'uncleanTitle')}
        help={cut.clean ? undefined : t('unclean')}
        onCancel={() => setEditing(false)}
        onDone={(piece) => {
          if (piece.image !== cut.image) {
            deleteImage(cut.image);
            // The job owns its picture: hand over the new one, so that leaving still cleans up.
            job.result = Promise.resolve({ ...cut, ...piece, clean: true });
            setCut({ ...cut, ...piece, clean: true });
            patch({ colors: piece.colors });
          }
          setEditing(false);
        }}
      />
    );
  }

  const add = () => {
    if (!cut || !draft.category) return;
    onAdd({ id: uid(), name: draft.name.trim() || nameFor(draft), category: draft.category, colors: draft.colors, seasons: draft.seasons, image: cut.image, ratio: cut.ratio, createdAt: Date.now() });
  };
  const skip = () => {
    if (cut) deleteImage(cut.image);
    onSkip();
  };

  return (
    <View style={styles.screen}>
      <TopBar close title={step} onBack={onLeave} />
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={styles.review}>
        <View style={[styles.stage, { width: side, height: side * 0.86 }]}>
          {cut ? (
            <>
              <Hanging image={cut.image} ratio={cut.ratio} width={side - 48} height={side * 0.86 - 92} label={draft.name} />
              <Animated.View entering={FadeIn.delay(400)}>
                <Button testID="fix-cut" kind="quiet" icon="eraser" label={t('fixCut')} onPress={() => setEditing(true)} style={styles.fixButton} />
              </Animated.View>
            </>
          ) : (
            <Animated.View exiting={FadeOut.duration(180)} style={StyleSheet.absoluteFill}>
              <Image source={{ uri: job.photo }} style={StyleSheet.absoluteFill} contentFit="cover" />
              {!failed && <Scanner height={side * 0.86} />}
            </Animated.View>
          )}
        </View>
        {cut ? (
          <Animated.View entering={FadeInDown.duration(260)}>
            <GarmentForm value={draft} onChange={patch} onNameEdited={() => { named.current = true; }} />
          </Animated.View>
        ) : (
          <View style={styles.status} accessibilityLiveRegion="polite">
            <Txt kind="heading">{t(failed ? 'failedPhoto' : 'cutting')}</Txt>
            {slow && !failed && <Txt color={C.muted}>{t('cuttingFirst')}</Txt>}
          </View>
        )}
      </ScrollView>
      <View style={[styles.foot, styles.row, { paddingBottom: insets.bottom + 16 }]}>
        <Button testID="skip" kind="quiet" label={t('skipPhoto')} onPress={skip} />
        <Button testID="put-away" label={t('putAway')} disabled={!cut || !draft.category} onPress={add} style={styles.flex} />
      </View>
    </View>
  );
}

/** A bright line going up and down while the phone looks for the garment. */
function Scanner({ height }: { height: number }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(y);
  }, [y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value * height }] }));
  return (
    <Animated.View entering={FadeIn} style={[styles.scan, style]}>
      <View style={styles.scanLine} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  flex: { flex: 1 },
  fill: { flex: 1 },
  centered: { textAlign: 'center' },
  pick: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12, gap: 12 },
  tips: { gap: 0 },
  tip: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line },
  foot: { paddingHorizontal: 20, paddingTop: 12, gap: 10 },
  row: { flexDirection: 'row' },
  review: { paddingHorizontal: 20, paddingBottom: 24, gap: 22, alignSelf: 'center', width: '100%', maxWidth: 560 },
  stage: { borderRadius: 28, backgroundColor: '#FFFFFF', overflow: 'hidden', alignItems: 'center', justifyContent: 'center', gap: 8 },
  fixButton: { minHeight: 42, borderRadius: 21, paddingHorizontal: 16 },
  status: { gap: 6 },
  scan: { position: 'absolute', left: 0, right: 0, top: -3 },
  scanLine: { height: 6, backgroundColor: C.accent },
  finish: { paddingHorizontal: 20, paddingTop: 12, gap: 28 },
  pile: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16 },
});
