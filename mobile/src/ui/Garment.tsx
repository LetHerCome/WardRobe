import { Image } from 'expo-image';
import type { StyleProp, ImageStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';

import { compose, FRAME_RATIO } from '@/lib/layout';
import { imageSource } from '@/lib/media';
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

/** A whole outfit, laid out as in the dressing room. */
export function OutfitView({ outfit, wardrobe, width, label }: { outfit: Outfit; wardrobe: Wardrobe; width: number; label?: string }) {
  return (
    <View accessible={!!label} accessibilityLabel={label} style={{ width, height: width * FRAME_RATIO }}>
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

const styles = StyleSheet.create({ piece: { position: 'absolute' } });
