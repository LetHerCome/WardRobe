import { Image } from 'expo-image';
import { useCallback, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';

import { spotOf } from '@/lib/body';
import { useWords } from '@/lib/i18n';
import { DRAW_ORDER } from '@/lib/layout';
import { imageSource } from '@/lib/media';
import { useStore } from '@/lib/store';
import { byCategory } from '@/lib/style';
import { useDressed } from '@/lib/tailor';
import type { Avatar, Category, Garment, Made } from '@/lib/types';
import { Carousel, type Rect } from '@/room/Carousel';

import { Ground } from './Backdrop';
import { Silhouette } from './Silhouette';
import { fade } from '@/ui/motion';

/** The person fills this much of the stage, and the rest is air above the head and floor under the feet. */
const TALL = 0.96;
/** Rows stop from the head down. */
const STOP: Record<Category, number> = { accessory: 0, top: 0, dress: 0, outer: 1, bottom: 1, bag: 2, shoes: 2 };

type Props = {
  width: number;
  height: number;
  avatar: Avatar;
  ink: string;
  /** The photo of this very outfit, when there is one. */
  made?: Made;
  drawing: boolean;
  spin: number;
  /** Garment being adjusted by hand: it is drawn by somebody else. */
  without?: string;
  onSwipe: (slot: Category, id: string) => void;
  onTap: (slot: Category) => void;
  onHold: (id: string) => void;
};

export function figureOf(width: number, height: number, avatar: Avatar) {
  const h = Math.min(height * TALL, (width * 0.92) / avatar.ratio);
  const top = height * 0.982 - h;
  const left = (width - h * avatar.ratio) / 2;
  return { h, top, left, middle: left + avatar.body.axis * h };
}

/** The person, and the clothes on them: a finger on the chest changes the top, on the legs the trousers, on the feet the shoes. */
export function Figure({ width, height, avatar, ink, made, drawing, spin, without, onSwipe, onTap, onHold }: Props) {
  const outfit = useStore((s) => s.outfit);
  const garments = useDressed();
  const words = useWords();
  const rows = useMemo(() => byCategory(Object.values(garments).sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? -1 : 1))), [garments]);
  const held = useSharedValue(0);
  const { h, top, middle } = figureOf(width, height, avatar);
  const { body } = avatar;

  const place = useCallback(
    (g: Garment): Rect => {
      const s = spotOf(g, body);
      return { x: middle + s.x * h, y: top + s.y * h, w: s.w * h, h: s.h * h };
    },
    [body, middle, top, h],
  );
  const person = made ?? avatar;
  const dim = useAnimatedStyle(() => ({ opacity: 1 - held.value * 0.42 }));

  /** The strip of the body that answers to a finger, leaving the sides to the buttons. */
  const zone = (slot: Category): Rect | null => {
    const band = (from: number, to: number): Rect => ({ x: 68, y: top + from * h, w: width - 140, h: (to - from) * h });
    const dressed = !!outfit.dress;
    switch (slot) {
      case 'outer': return band(0.13, dressed ? 0.46 : 0.45);
      case 'top': return outfit.outer ? null : band(0.13, 0.45);
      case 'dress': return outfit.outer ? band(0.46, 0.86) : band(0.13, 0.86);
      case 'bottom': return band(0.45, 0.86);
      case 'shoes': return band(0.86, 1.03);
      case 'bag': return { x: Math.max(0, middle - 0.34 * h), y: top + 0.45 * h, w: 0.21 * h, h: 0.28 * h };
      case 'accessory': return band(0, 0.13);
    }
  };

  return (
    <View style={{ width, height }}>
      {person.cut && (
        <View style={[styles.free, { left: middle - h * 0.2, top: top + h - h * 0.036 }]}>
          <Ground width={h * 0.4} />
        </View>
      )}
      <Animated.View style={[StyleSheet.absoluteFill, dim]}>
        <Animated.View key={person.image} entering={fade(620)} exiting={FadeOut.duration(620)} style={[styles.free, { left: middle - (made ? made.ratio / 2 : body.axis) * h, top, width: h * person.ratio, height: h, borderRadius: person.cut ? 0 : 20, overflow: 'hidden' }]}>
          {!person.image ? <Silhouette height={h} color={ink} /> : <Image testID="person" source={imageSource(person.image)} contentFit="fill" cachePolicy="memory-disk" accessible accessibilityLabel={words.t('yourPhoto')} style={StyleSheet.absoluteFill} />}
        </Animated.View>
      </Animated.View>
      {DRAW_ORDER.map((slot) => {
        const id = outfit[slot];
        if (!id || id === without || !rows[slot].some((g) => g.id === id)) return null;
        const area = zone(slot);
        const at = rows[slot].findIndex((g) => g.id === id);
        return (
          <Row
            key={slot}
            slot={slot}
            items={rows[slot]}
            value={id}
            place={place}
            area={area ?? { x: 0, y: 0, w: 0, h: 0 }}
            gap={Math.max(width * 0.5, h * 0.4)}
            hidden={!!made}
            held={held}
            spin={spin}
            label={words.t('swipeA11y', { name: garments[id]!.name, index: at + 1, count: rows[slot].length })}
            onSwipe={onSwipe}
            onTap={onTap}
            onHold={onHold}
          />
        );
      })}
      {drawing && <Chalk width={h * Math.max(avatar.ratio, 0.4)} height={h} left={middle - (h * Math.max(avatar.ratio, 0.4)) / 2} top={top} />}
    </View>
  );
}

function Row({ slot, spin, onSwipe, onTap, ...rest }: {
  slot: Category; items: Garment[]; value: string; place: (g: Garment) => Rect; area: Rect; gap: number; hidden: boolean; held: SharedValue<number>;
  spin: number; label: string; onSwipe: Props['onSwipe']; onTap: Props['onTap']; onHold: Props['onHold'];
}) {
  const change = useCallback((id: string) => onSwipe(slot, id), [onSwipe, slot]);
  const tap = useCallback(() => onTap(slot), [onTap, slot]);
  const pull = useMemo(() => ({ nonce: spin, order: STOP[slot] }), [spin, slot]);
  const { label, ...row } = rest;
  return (
    <Animated.View entering={fade(160)} exiting={FadeOut.duration(160)} style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Carousel {...row} spin={pull} accessibilityLabel={label} onChange={change} onTap={tap} />
    </Animated.View>
  );
}

/** A tailor's line going down the body while the photo is being made. */
function Chalk({ width, height, left, top }: { width: number; height: number; left: number; top: number }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withRepeat(withTiming(1, { duration: 1900, easing: Easing.inOut(Easing.cubic) }), -1, true);
    return () => cancelAnimation(y);
  }, [y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value * height }] }));
  return (
    <Animated.View pointerEvents="none" entering={fade()} exiting={FadeOut} style={[styles.free, { left, top, width }, style]}>
      <View style={styles.glow} />
      <View style={styles.chalk} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  free: { position: 'absolute' },
  glow: { position: 'absolute', left: 0, right: 0, top: -14, height: 28, backgroundColor: 'rgba(255,255,255,0.34)', borderRadius: 14 },
  chalk: { height: 1.5, backgroundColor: '#FFFFFF' },
});
