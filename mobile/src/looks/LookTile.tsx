import { StyleSheet, View } from 'react-native';

import { ambient } from '@/lib/ambients';
import { FRAME_RATIO } from '@/lib/layout';
import type { Look, Wardrobe } from '@/lib/types';
import { OutfitView } from '@/ui/Garment';
import { Tap } from '@/ui/Tap';
import { C } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

/** A look in its own room. `badge` is its place in a video. */
export function LookTile({ look, wardrobe, width, onPress, badge, on, name = true, testID }: {
  look: Pick<Look, 'outfit' | 'ambient' | 'name'>; wardrobe: Wardrobe; width: number; onPress: () => void; badge?: string; on?: boolean; name?: boolean; testID?: string;
}) {
  const room = ambient(look.ambient);
  const inner = width * 0.72;
  return (
    <Tap testID={testID} accessibilityLabel={look.name} accessibilityState={{ selected: !!on }} onPress={onPress} style={{ width }}>
      <View style={[styles.room, { backgroundColor: room.bg, borderRadius: Math.min(22, width * 0.17), paddingVertical: width * 0.1 }, on !== undefined && { borderWidth: 3, borderColor: on ? C.ink : 'transparent' }]}>
        <OutfitView outfit={look.outfit} wardrobe={wardrobe} width={inner} />
        {badge && (
          <View style={styles.badge}>
            <Txt kind="small" color="#FFFFFF" style={styles.number}>{badge}</Txt>
          </View>
        )}
      </View>
      {name && <Txt kind="small" numberOfLines={1} style={styles.name}>{look.name}</Txt>}
    </Tap>
  );
}

export const tileHeight = (width: number) => width * (0.72 * FRAME_RATIO + 0.2);

const styles = StyleSheet.create({
  room: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  name: { marginTop: 8, marginLeft: 4 },
  badge: { position: 'absolute', top: 6, right: 6, minWidth: 26, height: 26, borderRadius: 13, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  number: { lineHeight: 18 },
});
