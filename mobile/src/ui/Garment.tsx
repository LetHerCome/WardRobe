import { Image } from 'expo-image';
import { useMemo } from 'react';
import type { StyleProp, ImageStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';

import { spotOf } from '@/lib/body';
import { compose, DRAW_ORDER, FRAME_RATIO } from '@/lib/layout';
import { imageSource } from '@/lib/media';
import { madeKey, useStore } from '@/lib/store';
import { onBody } from '@/lib/tailor';
import type { Outfit, Wardrobe } from '@/lib/types';

export function GarmentImage({ image, label, style }: { image: string; label?: string; style?: StyleProp<ImageStyle> }) {
  return (
    <Image
      source={imageSource(image)}
      recyclingKey={image}
      contentFit="contain"
      cachePolicy="memory-disk"
      accessible={!!label}
      accessibilityLabel={label}
      style={style}
    />
  );
}

/** A garment on somebody: the soft shadow under its edge is what keeps it from looking glued on. */
export function Worn({ image, height }: { image: string; height: number }) {
  const drop = height * 0.012;
  return (
    <>
      <Image source={imageSource(image)} recyclingKey={image} contentFit="fill" cachePolicy="memory-disk" tintColor="#17181B" blurRadius={8} style={[StyleSheet.absoluteFill, { overflow: 'visible', opacity: 0.3, transform: [{ translateY: drop }, { scale: 1.012 }] }]} />
      <Image source={imageSource(image)} recyclingKey={image} contentFit="fill" cachePolicy="memory-disk" style={StyleSheet.absoluteFill} />
    </>
  );
}

/** Clothes on their own, laid out as they are worn. */
function Laid({ outfit, wardrobe, width }: { outfit: Outfit; wardrobe: Wardrobe; width: number }) {
  return (
    <View style={{ width, height: width * FRAME_RATIO }}>
      {compose(outfit, wardrobe).map((p) => (
        <GarmentImage
          key={p.slot}
          image={wardrobe[p.id]!.image}
          style={[
            styles.piece,
            { left: (p.x - p.w / 2) * width, top: (p.y - p.h / 2) * width, width: p.w * width, height: p.h * width, transform: [{ rotate: `${p.rot}deg` }] },
          ]}
        />
      ))}
    </View>
  );
}

/** An outfit on the person, or on its own when there is no photo of them yet. As wide as asked, `FRAME_RATIO` times as tall. */
export function OutfitView({ outfit, wardrobe, width, label }: { outfit: Outfit; wardrobe: Wardrobe; width: number; label?: string }) {
  const avatar = useStore((s) => s.avatar);
  const shaped = useStore((s) => s.shaped);
  const key = avatar ? madeKey(avatar.id, outfit, wardrobe) : '';
  const made = useStore((s) => s.made[key]);
  const height = width * FRAME_RATIO;
  const pieces = useMemo(() => DRAW_ORDER.flatMap((slot) => (outfit[slot] && wardrobe[outfit[slot]] ? [wardrobe[outfit[slot]]!] : [])), [outfit, wardrobe]);
  if (!avatar) return <View accessible={!!label} accessibilityLabel={label}><Laid outfit={outfit} wardrobe={wardrobe} width={width} /></View>;
  const tall = height * 0.97;
  const person = made ?? avatar;
  return (
    <View accessible={!!label} accessibilityLabel={label} style={{ width, height, alignItems: 'center' }}>
      <Image source={imageSource(person.image)} contentFit="fill" cachePolicy="memory-disk" style={{ width: tall * person.ratio, height: tall, borderRadius: person.cut ? 0 : 10 }} />
      {!made &&
        pieces.map((piece) => {
          const g = onBody(piece, avatar, shaped[piece.id]);
          const s = spotOf(g, avatar.body);
          const middle = width / 2 + (avatar.body.axis - avatar.ratio / 2) * tall;
          return (
            <View key={g.id} style={[styles.piece, { left: middle + (s.x - s.w / 2) * tall, top: (s.y - s.h / 2) * tall, width: s.w * tall, height: s.h * tall }]}>
              <Worn image={g.image} height={s.h * tall} />
            </View>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({ piece: { position: 'absolute' } });
