import { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn, ZoomOut } from 'react-native-reanimated';

import type { Ambient } from '@/lib/ambients';
import { useWords } from '@/lib/i18n';
import { FRAME_RATIO, slotBox } from '@/lib/layout';
import { useStore } from '@/lib/store';
import { byCategory } from '@/lib/style';
import type { Category, Garment } from '@/lib/types';
import { Icon } from '@/ui/Icon';

import { Carousel, type Rect } from './Carousel';

/** Back to front, so that a jacket covers the shirt and a bag stays on top. */
const ORDER: Category[] = ['shoes', 'bottom', 'dress', 'top', 'outer', 'bag', 'accessory'];
const MAIN: ReadonlySet<Category> = new Set(['top', 'bottom', 'dress', 'shoes']);

type Props = {
  width: number;
  height: number;
  ambient: Ambient;
  spin: number;
  locked: ReadonlySet<Category>;
  onSwipe: (slot: Category, id: string) => void;
  onTap: (slot: Category) => void;
  onHold: (id: string) => void;
};

/** The place where the outfit hangs, one swipeable row per part of the body. */
export function Stage({ width, height, ambient, spin, locked, onSwipe, onTap, onHold }: Props) {
  const outfit = useStore((s) => s.outfit);
  const garments = useStore((s) => s.garments);
  const words = useWords();
  const rows = useMemo(() => byCategory(Object.values(garments).sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? -1 : 1))), [garments]);

  const unit = Math.min(width, height / FRAME_RATIO);
  const left = (width - unit) / 2;
  const top = (height - unit * FRAME_RATIO) / 2;
  const rect = (slot: Category): Rect => {
    const b = slotBox(slot, outfit);
    return { x: left + b.x * unit, y: top + b.y * unit, w: b.w * unit, h: b.h * unit, rot: b.rot };
  };

  return (
    <View style={{ width, height }}>
      {ORDER.map((slot) => {
        const id = outfit[slot];
        if (!id || !rows[slot].some((g) => g.id === id)) return null;
        const box = rect(slot);
        const main = MAIN.has(slot);
        const beside = !!outfit.outer && (slot === 'top' || slot === 'dress');
        // Main rows can be swiped from edge to edge; beside a jacket, only on their own half.
        const area = main
          ? { x: beside ? width * 0.5 : 0, y: box.y - box.h / 2, w: beside ? width * 0.5 : width, h: box.h }
          : { x: box.x - box.w / 2, y: box.y - box.h / 2, w: box.w, h: box.h };
        const at = rows[slot].findIndex((g) => g.id === id);
        return (
          <Row
            key={slot}
            slot={slot}
            items={rows[slot]}
            value={id}
            box={box}
            area={area}
            gap={main ? Math.max(unit * 0.62, width * 0.56) : unit * 0.7}
            peek={main && !beside ? 0.5 : 0}
            spin={spin}
            label={`${locked.has(slot) ? `${words.t('locked', { name: '' })} ` : ''}${words.t('swipeA11y', { name: garments[id]!.name, index: at + 1, count: rows[slot].length })}`}
            onSwipe={onSwipe}
            onTap={onTap}
            onHold={onHold}
          />
        );
      })}
      {ORDER.map((slot) => {
        if (!locked.has(slot) || !outfit[slot]) return null;
        const box = rect(slot);
        return (
          <Animated.View
            key={`lock-${slot}`}
            pointerEvents="none"
            entering={ZoomIn.springify().damping(12).stiffness(260)}
            exiting={ZoomOut.duration(120)}
            style={[styles.lock, { backgroundColor: ambient.ink, left: Math.min(width - 40, box.x + box.w * 0.34), top: box.y - box.h * 0.38 }]}>
            <Icon name="lock" size={17} color={ambient.bg} weight={2.2} />
          </Animated.View>
        );
      })}
    </View>
  );
}

function Row({ slot, items, value, box, area, gap, peek, spin, label, onSwipe, onTap, onHold }: {
  slot: Category; items: Garment[]; value: string; box: Rect; area: { x: number; y: number; w: number; h: number }; gap: number; peek: number;
  spin: number; label: string; onSwipe: Props['onSwipe']; onTap: Props['onTap']; onHold: Props['onHold'];
}) {
  const change = useCallback((id: string) => onSwipe(slot, id), [onSwipe, slot]);
  const tap = useCallback(() => onTap(slot), [onTap, slot]);
  // Rows stop from the head down.
  const pull = useMemo(() => ({ nonce: spin, order: STOP[slot] }), [spin, slot]);
  return (
    <Animated.View entering={FadeIn.duration(120)} exiting={FadeOut.duration(140)} style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Carousel items={items} value={value} box={box} area={area} gap={gap} peek={peek} spin={pull} accessibilityLabel={label} onChange={change} onTap={tap} onHold={onHold} />
    </Animated.View>
  );
}

const STOP: Record<Category, number> = { accessory: 0, top: 0, dress: 0, outer: 1, bottom: 1, bag: 2, shoes: 2 };

const styles = StyleSheet.create({
  lock: { position: 'absolute', width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
