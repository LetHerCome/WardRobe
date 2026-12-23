import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { useWords } from '@/lib/i18n';
import { contain } from '@/lib/layout';
import { deleteImage, editCut, imageFile, imageSource, type Cut } from '@/lib/media';
import { Button, Chip, RoundButton } from '@/ui/Button';
import { haptic } from '@/ui/haptics';
import { TopBar } from '@/ui/Screen';
import { C } from '@/ui/theme';
import { toast } from '@/ui/Toast';
import { Txt } from '@/ui/Txt';
import { useBack } from '@/ui/useBack';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const BRUSH = 34;

type Piece = Pick<Cut, 'image' | 'ratio' | 'colors'>;
type Box = [left: number, top: number, w: number, h: number];
const WHOLE: Box = [0, 0, 1, 1];
/** Where a cut of a cut is in the first picture. */
const inside = ([l, t, w, h]: Box, [l2, t2, w2, h2]: Box): Box => [l + l2 * w, t + t2 * h, w * w2, h * h2];

/** Cutting by hand: draw around the garment, or rub away what does not belong. */
export function CutEditor({ start, tool: first, title, help, onDone, onCancel }: {
  start: Piece; tool: 'keep' | 'erase'; title: string; help?: string; onDone: (piece: Piece, box: Box) => void; onCancel: () => void;
}) {
  const { t } = useWords();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [tool, setTool] = useState(first);
  const [steps, setSteps] = useState<(Piece & { at: Box })[]>([{ image: start.image, ratio: start.ratio, colors: start.colors, at: WHOLE }]);
  const [busy, setBusy] = useState(false);
  const now = steps[steps.length - 1]!;
  const size = contain(now.ratio, { w: Math.min(width, 560) - 40, h: Math.max(220, height - insets.top - insets.bottom - 330) });
  const points = useSharedValue<number[]>([]);
  useBack(onCancel);

  // Whatever way the editor closes, only the piece that was kept stays on the phone.
  const steps_ = useRef(steps);
  const kept = useRef(start.image);
  useEffect(() => {
    steps_.current = steps;
  }, [steps]);
  useEffect(() => () => steps_.current.forEach((s) => s.image !== kept.current && s.image !== start.image && deleteImage(s.image)), [start.image]);

  const apply = async (stroke: number[]) => {
    points.value = [];
    if (stroke.length < (tool === 'keep' ? 20 : 4)) return;
    setBusy(true);
    try {
      const relative = stroke.map((v, i) => v / (i % 2 ? size.h : size.w));
      const { image, ratio, colors, box } = await editCut(await imageFile(now.image), tool, relative, BRUSH / size.w);
      haptic.tap();
      setSteps((s) => [...s, { image, ratio, colors, at: inside(now.at, box) }]);
      // After the outline, what is left to do is tidying up.
      if (tool === 'keep') setTool('erase');
    } catch {
      haptic.warn();
      toast(t('cutFailed'));
    } finally {
      setBusy(false);
    }
  };

  const draw = Gesture.Pan()
    .minDistance(0)
    .maxPointers(1)
    .enabled(!busy)
    .onStart((e) => {
      points.value = [e.x, e.y];
    })
    .onUpdate((e) => {
      const p = points.value;
      if (Math.hypot(e.x - p[p.length - 2]!, e.y - p[p.length - 1]!) > 3) points.value = [...p, e.x, e.y];
    })
    .onEnd(() => {
      scheduleOnRN(apply, points.value);
    });
  const line = useAnimatedProps(() => {
    const p = points.value;
    let d = p.length ? `M${p[0]} ${p[1]}` : '';
    for (let i = 2; i + 1 < p.length; i += 2) d += `L${p[i]} ${p[i + 1]}`;
    return { d };
  });

  const undo = () => {
    deleteImage(now.image);
    setSteps((s) => s.slice(0, -1));
  };

  return (
    <View style={styles.screen}>
      <TopBar title={title} close onBack={onCancel} right={steps.length > 1 ? <RoundButton icon="undo" label={t('undo')} size={44} onPress={undo} disabled={busy} /> : undefined} />
      {help && steps.length === 1 && <Txt color={C.muted} style={styles.help}>{help}</Txt>}
      <View style={styles.middle}>
        <GestureDetector gesture={draw}>
          <View testID="cut-canvas" style={[styles.canvas, { width: size.w, height: size.h, opacity: busy ? 0.5 : 1 }]}>
            <Image source={imageSource(now.image)} style={StyleSheet.absoluteFill} contentFit="fill" />
            <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
              <AnimatedPath
                animatedProps={line}
                fill={tool === 'keep' ? 'rgba(116,27,47,0.16)' : 'none'}
                stroke={tool === 'keep' ? C.accent : C.paper}
                strokeWidth={tool === 'keep' ? 4 : BRUSH}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </View>
        </GestureDetector>
      </View>
      <View style={[styles.foot, { paddingBottom: insets.bottom + 16 }]}>
        <Txt kind="small" color={C.muted} style={styles.centered}>{t(tool === 'keep' ? 'outlineHelp' : 'eraseHelp')}</Txt>
        <View style={styles.tools}>
          <Chip icon="outline" label={t('outline')} on={tool === 'keep'} onPress={() => setTool('keep')} />
          <Chip icon="eraser" label={t('erase')} on={tool === 'erase'} onPress={() => setTool('erase')} />
        </View>
        <Button
          testID="cut-done"
          label={t('done')}
          busy={busy}
          onPress={() => {
            kept.current = now.image;
            onDone({ image: now.image, ratio: now.ratio, colors: now.colors }, now.at);
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  help: { paddingHorizontal: 20 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  canvas: { overflow: 'visible' },
  foot: { paddingHorizontal: 20, gap: 14 },
  tools: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  centered: { textAlign: 'center' },
});
