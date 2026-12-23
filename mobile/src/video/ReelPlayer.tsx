import { memo, useEffect, useMemo } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';

import { FPS, HEIGHT, STRIDE, WIDTH, type Scene } from '@/lib/reel';
import type { Wardrobe } from '@/lib/types';
import { GarmentImage } from '@/ui/Garment';
import { F } from '@/ui/theme';

/** Seconds on the last frame before it starts again. */
const REST = 0.7;

/** Plays a scene straight from its numbers: no file is made, so every change shows at once. */
export function ReelPlayer({ scene, wardrobe, width, playing = true, style }: { scene: Scene; wardrobe: Wardrobe; width: number; playing?: boolean; style?: StyleProp<ViewStyle> }) {
  const k = width / WIDTH;
  const clock = useSharedValue(0);
  const frame = useSharedValue(0);
  const { frames, background } = scene;

  const ticker = useFrameCallback(({ timeSincePreviousFrame }) => {
    clock.value += Math.min(100, timeSincePreviousFrame ?? 0) / 1000;
    if (clock.value > frames / FPS + REST) clock.value = 0;
    const now = Math.min(frames - 1, Math.floor(clock.value * FPS));
    if (now !== frame.value) frame.value = now;
  }, false);
  useEffect(() => ticker.setActive(playing), [ticker, playing]);
  useEffect(() => {
    clock.value = 0;
    frame.value = 0;
  }, [scene, clock, frame]);

  const wall = useAnimatedStyle(() => ({ backgroundColor: background[Math.min(frame.value, background.length - 1)] ?? '#000000' }), [background]);
  // A new scene is a new set of layers, never the old ones moved around.
  const key = useMemo(() => `${Math.random()}`, [scene]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Animated.View style={[styles.screen, { width, height: (width * HEIGHT) / WIDTH }, wall, style]} accessible={false} importantForAccessibility="no-hide-descendants">
      <View key={key} style={StyleSheet.absoluteFill}>
        {scene.sprites.map((s, i) => (
          <Layer key={i} sprite={s} image={s.kind === 'image' ? wardrobe[s.garment]?.image : undefined} k={k} frame={frame} />
        ))}
      </View>
    </Animated.View>
  );
}

const Layer = memo(function Layer({ sprite, image, k, frame }: { sprite: Scene['sprites'][number]; image?: string; k: number; frame: SharedValue<number> }) {
  const { track } = sprite;
  const moving = useAnimatedStyle(() => {
    const i = Math.min(frame.value * STRIDE, track.length - STRIDE);
    const alpha = track[i + 4]!;
    if (alpha <= 0.002) return { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }, { rotate: '0deg' }, { scale: 0.01 }] };
    return {
      opacity: alpha,
      transform: [{ translateX: track[i]! * k }, { translateY: track[i + 1]! * k }, { rotate: `${track[i + 3]}deg` }, { scale: Math.max(0.01, track[i + 2]!) }],
    };
  }, [track, k]);

  // Every layer hangs from the middle of its own box, as in the encoders.
  const box = (w: number, h: number) => ({ width: w * k, height: h * k, left: (-w * k) / 2, top: (-h * k) / 2 });
  if (sprite.kind === 'image') {
    return (
      <Animated.View style={[styles.layer, box(sprite.w, sprite.h), moving]}>
        {image && <GarmentImage image={image} style={StyleSheet.absoluteFill} />}
      </Animated.View>
    );
  }
  if (sprite.kind === 'rect') {
    return <Animated.View style={[styles.layer, box(sprite.w, sprite.h), { backgroundColor: sprite.color, borderRadius: sprite.radius * k }, moving]} />;
  }
  const w = 2400;
  return (
    <Animated.View style={[styles.layer, box(w, sprite.size * 1.2), styles.text, moving]}>
      <Text
        allowFontScaling={false}
        numberOfLines={1}
        style={{
          width: sprite.anchor === 'left' ? (w * k) / 2 : w * k,
          marginLeft: sprite.anchor === 'left' ? (w * k) / 2 : 0,
          textAlign: sprite.anchor,
          fontFamily: sprite.font === 'display' ? F.display : F.medium,
          fontSize: sprite.size * k,
          lineHeight: sprite.size * 1.2 * k,
          color: sprite.color,
        }}>
        {sprite.text}
      </Text>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  screen: { overflow: 'hidden' },
  layer: { position: 'absolute' },
  text: { justifyContent: 'center', pointerEvents: 'none' },
});
