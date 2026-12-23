import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CutEditor } from '@/closet/CutEditor';
import { GarmentForm, type Draft } from '@/closet/GarmentForm';
import { Hanging } from '@/closet/Hanging';
import { WornPicker } from '@/closet/WornPicker';
import { insideSpot, type Spot } from '@/lib/body';
import { colorName } from '@/lib/color';
import { useWords } from '@/lib/i18n';
import { takeLeftBehind } from '@/lib/leftBehind';
import { cutout, deleteImage, portrait, type Cut, type Portrait } from '@/lib/media';
import { pickPhotos, takePhoto } from '@/lib/photos';
import { uid, useStore } from '@/lib/store';
import type { Category, Garment, Outfit } from '@/lib/types';
import { confirm } from '@/ui/confirm';
import { Button, Chip } from '@/ui/Button';
import { GarmentImage } from '@/ui/Garment';
import { haptic } from '@/ui/haptics';
import { Icon } from '@/ui/Icon';
import { Scanner } from '@/ui/Scanner';
import { goBack, TopBar, WritingScreen } from '@/ui/Screen';
import { C } from '@/ui/theme';
import { toast } from '@/ui/Toast';
import { Txt } from '@/ui/Txt';
import { useBack } from '@/ui/useBack';

const LIMIT = 20;

/** `worn` is the garment's place on the body, when the photo shows it being worn. */
type Job = { photo: string; result?: Promise<Cut | null>; worn?: Spot };
type Wearing = { photo: string; person?: Portrait };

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
  const [mode, setMode] = useState<'laid' | 'worn'>('laid');
  const [wearing, setWearing] = useState<Wearing | null>(null);
  const [taken, setTaken] = useState<Category[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [at, setAt] = useState(0);
  const [added, setAdded] = useState<Garment[]>([]);
  const alive = useRef(true);
  const waiting = useRef<Job[]>([]);
  const people = useRef<string[]>([]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      people.current.forEach(deleteImage);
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

  /** The person is cut out once, then as many pieces as wanted are taken from them. */
  const beginWorn = async (photo: string | undefined) => {
    if (!photo) return;
    setAdded([]);
    setTaken([]);
    setWearing({ photo });
    const person = await portrait(photo).catch((error) => {
      console.warn('No portrait', error);
      return null;
    });
    if (!alive.current) return person && deleteImage(person.image);
    if (!person) {
      setWearing(null);
      return toast(t('failedPhoto'));
    }
    people.current.push(person.image);
    if (!person.cut) toast(t('notCut'));
    setWearing({ photo, person });
  };
  const take = (cut: Cut, worn: Spot) => {
    const next: Job = { photo: cut.image, result: Promise.resolve(cut), worn };
    waiting.current = [next];
    setAt(0);
    setJobs([next]);
  };

  useEffect(() => {
    const found = takeLeftBehind('laid', 'worn');
    if (!found) return;
    setMode(found.purpose === 'worn' ? 'worn' : 'laid');
    if (found.purpose === 'worn') void beginWorn(found.photos[0]);
    else begin(found.photos);
    // Only what was waiting when the screen opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Two photos ahead: ready when they are needed, without keeping a correction by hand waiting for all twenty.
  useEffect(() => {
    for (const next of jobs.slice(at, at + 3)) void start(next);
  }, [jobs, at]);

  const receive = (photos: string[]) => {
    if (!photos.length) return;
    if (mode === 'worn') void beginWorn(photos[0]);
    else begin(photos);
  };
  const pick = async () => receive(await pickPhotos(t, mode === 'worn' ? 1 : LIMIT));
  const shoot = async () => receive(await takePhoto(t, mode));

  const job = jobs[at];
  const advance = (garment?: Garment) => {
    waiting.current = waiting.current.filter((j) => j !== job);
    if (garment) {
      useStore.getState().addGarments([garment]);
      setAdded((a) => [...a, garment]);
      setTaken((a) => [...a, garment.category]);
      haptic.win();
    }
    // Back to the person, to take another piece from the same photo.
    if (wearing && !garment) return setJobs([]);
    if (at + 1 >= jobs.length && !garment && !added.length) setJobs([]);
    setAt(at + 1);
  };

  const leave = async () => {
    if (job && wearing) {
      void job.result?.then((cut) => cut && deleteImage(cut.image));
      return advance();
    }
    if (job && !(await confirm({ title: t('leaveTitle'), text: t('leave'), yes: t('leaveYes'), no: t('leaveNo') }))) return;
    goBack();
  };
  const finished = jobs.length > 0 && !job;
  useBack(leave, !!job || (!!wearing && !finished));

  if (job) {
    return <Review key={at} job={job} step={jobs.length > 1 ? t('photoOf', { n: at + 1, total: jobs.length }) : t('addTitle')} onLeave={leave} onAdd={advance} onSkip={() => advance()} />;
  }

  if (wearing && !finished) {
    return (
      <View style={styles.screen}>
        <TopBar close onBack={leave} />
        {wearing.person ? (
          <WornPicker key={taken.length} person={wearing.person} taken={taken} onTake={take} />
        ) : (
          <View style={[styles.waiting, { paddingBottom: insets.bottom + 24 }]}>
            <View style={styles.photo}>
              <Image source={{ uri: wearing.photo }} style={StyleSheet.absoluteFill} contentFit="cover" />
              <Scanner height={height * 0.6} />
            </View>
            <Txt kind="heading">{t('cutting')}</Txt>
          </View>
        )}
      </View>
    );
  }

  if (finished) {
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
      // What was just added should not be under yesterday's coat.
      if (!added.some((g) => g.category === 'outer') && added.some((g) => g.category === 'top' || g.category === 'dress')) delete outfit.outer;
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
          {wearing ? (
            <Button testID="more-pieces" kind="quiet" icon="plus" label={t('morePieces')} onPress={() => setJobs([])} />
          ) : (
            <Button kind="quiet" icon="plus" label={t('addMore')} onPress={() => setJobs([])} />
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <TopBar close />
      <ScrollView contentContainerStyle={styles.pick}>
        <Txt kind="hero">{t('addTitle')}</Txt>
        <View style={styles.modes} accessibilityRole="tablist">
          <Chip testID="mode-laid" icon="closet" label={t('laid')} on={mode === 'laid'} onPress={() => setMode('laid')} />
          <Chip testID="mode-worn" icon="me" label={t('worn_')} on={mode === 'worn'} onPress={() => setMode('worn')} />
        </View>
        <Txt color={C.muted}>{t(mode === 'laid' ? 'addLead' : 'wornLead')}</Txt>
        <View key={mode} style={styles.tips}>
          {(mode === 'laid' ? ([['closet', 'tip1'], ['clear', 'tip2'], ['photos', 'tip3']] as const) : ([['me', 'wornTip1'], ['clear', 'wornTip2'], ['plus', 'wornTip3']] as const)).map(([icon, key], i) => (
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
        onDone={(piece, box) => {
          if (piece.image !== cut.image) {
            deleteImage(cut.image);
            if (job.worn) job.worn = insideSpot(job.worn, box);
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
    onAdd({ id: uid(), name: draft.name.trim() || nameFor(draft), category: draft.category, colors: draft.colors, seasons: draft.seasons, image: cut.image, ratio: cut.ratio, createdAt: Date.now(), ...(job.worn && { worn: job.worn }) });
  };
  const skip = () => {
    if (cut) deleteImage(cut.image);
    onSkip();
  };

  return (
    <WritingScreen>
      <TopBar close={!job.worn} title={step} onBack={onLeave} />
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
        <Button testID="skip" kind="quiet" label={t(job.worn ? 'back' : 'skipPhoto')} onPress={skip} />
        <Button testID="put-away" label={t('putAway')} disabled={!cut || !draft.category} onPress={add} style={styles.flex} />
      </View>
    </WritingScreen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  flex: { flex: 1 },
  fill: { flex: 1 },
  centered: { textAlign: 'center' },
  pick: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12, gap: 14 },
  modes: { flexDirection: 'row', gap: 8, paddingTop: 6 },
  waiting: { flex: 1, paddingHorizontal: 20, gap: 16 },
  photo: { flex: 1, borderRadius: 24, overflow: 'hidden', backgroundColor: C.chip },
  tips: { gap: 0 },
  tip: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line },
  foot: { paddingHorizontal: 20, paddingTop: 12, gap: 10 },
  row: { flexDirection: 'row' },
  review: { paddingHorizontal: 20, paddingBottom: 24, gap: 22, alignSelf: 'center', width: '100%', maxWidth: 560 },
  stage: { borderRadius: 24, backgroundColor: '#FFFFFF', overflow: 'hidden', alignItems: 'center', justifyContent: 'center', gap: 8 },
  fixButton: { minHeight: 42, borderRadius: 21, paddingHorizontal: 16 },
  status: { gap: 6 },
  finish: { paddingHorizontal: 20, paddingTop: 12, gap: 28 },
  pile: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16 },
});
