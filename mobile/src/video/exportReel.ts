import { imageFile, videoFile } from '@/lib/media';
import { FPS, HEIGHT, WIDTH, type Scene } from '@/lib/reel';
import type { Wardrobe } from '@/lib/types';
import Studio from '@/modules/studio';
import { F } from '@/ui/theme';

import { fontUri } from './fontUri';

/** Hands the scene to the phone's own encoder. Null when it was stopped halfway. */
export async function exportReel(scene: Scene, wardrobe: Wardrobe, { hd, onProgress, stopped }: { hd: boolean; onProgress: (share: number) => void; stopped: () => boolean }): Promise<string | null> {
  const startedAt = Date.now();
  const listener = Studio.addListener('onProgress', (e) => onProgress(e.progress));
  try {
    const ids = [...new Set(scene.sprites.flatMap((s) => (s.kind === 'image' ? [s.garment] : [])))];
    const files = new Map(await Promise.all(ids.map(async (id) => [id, await imageFile(wardrobe[id]!.image)] as const)));
    const fonts = { display: await fontUri(F.display), body: await fontUri(F.medium) };
    if (stopped()) return null;
    const output = videoFile();
    const width = hd ? WIDTH : 720;
    await Studio.renderVideo(
      {
        width,
        height: (width * HEIGHT) / WIDTH,
        fps: FPS,
        frames: scene.frames,
        startedAt,
        designWidth: WIDTH,
        background: scene.background,
        sprites: scene.sprites.map((s) => {
          if (s.kind === 'image') return { kind: s.kind, uri: files.get(s.garment)!, w: s.w, h: s.h, track: s.track };
          if (s.kind === 'text') return { ...s, fontUri: fonts[s.font] };
          return s;
        }),
      },
      output,
    );
    return stopped() ? null : output;
  } finally {
    listener.remove();
  }
}
