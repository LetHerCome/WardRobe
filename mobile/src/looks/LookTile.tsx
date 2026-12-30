import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';

import { ambient } from '@/lib/ambients';
import type { Look, Wardrobe } from '@/lib/types';
import { OutfitView } from '@/ui/Garment';
import { appear } from '@/ui/motion';
import { Tap } from '@/ui/Tap';
import { C, round, shine } from '@/ui/theme';
import { Txt } from '@/ui/Txt';
import { ZoomTap } from '@/ui/Zoom';

/** How an outfit sits on its tile, in parts of the tile's width. */
export const LOOK_TILE = { wide: 0.72, top: 0.1 } as const;

type Props = { look: Pick<Look, 'id' | 'outfit' | 'ambient' | 'name'>; wardrobe: Wardrobe; width: number; onPress: (id: string) => void; badge?: string; on?: boolean; name?: boolean; opens?: boolean; testID?: string };

/** A look in its own room. `badge` is its place in a video, `opens` is for tiles that become the page of the look. */
export const LookTile = memo(function LookTile({ look, wardrobe, width, onPress, badge, on, name = true, opens, testID }: Props) {
  const radius = Math.min(26, width * 0.18);
  const room = [styles.room, shine(ambient(look.ambient).bg), round(radius), { paddingVertical: width * LOOK_TILE.top }];
  const outfit = <OutfitView outfit={look.outfit} wardrobe={wardrobe} width={width * LOOK_TILE.wide} />;
  const label = name && <Txt kind="label" numberOfLines={1} style={styles.name}>{look.name}</Txt>;
  if (opens) {
    return (
      <View>
        <ZoomTap id={look.id} radius={radius} testID={testID} accessibilityLabel={look.name} onPress={() => onPress(look.id)} style={room}>{outfit}</ZoomTap>
        {label}
      </View>
    );
  }
  return (
    <Tap testID={testID} to={0.96} accessibilityLabel={look.name} accessibilityState={{ selected: !!on }} onPress={() => onPress(look.id)} style={{ width }}>
      <View style={room}>
        {outfit}
        {on && <View pointerEvents="none" style={[StyleSheet.absoluteFill, round(radius), styles.ring]} />}
        {badge && (
          <Animated.View key={badge} entering={appear()} exiting={FadeOut.duration(100)} style={styles.badge}>
            <Txt kind="label" color="#FFFFFF">{badge}</Txt>
          </Animated.View>
        )}
      </View>
      {label}
    </Tap>
  );
});

const styles = StyleSheet.create({
  room: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  ring: { borderWidth: 3, borderColor: C.accent },
  name: { marginTop: 8, marginHorizontal: 6 },
  badge: { position: 'absolute', top: 7, right: 7, minWidth: 24, height: 24, borderRadius: 12, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
});
