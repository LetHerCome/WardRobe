export type Picture = {
  width: number;
  height: number;
  /** 32x32 premultiplied RGBA, for working out the main colours. */
  pixels: number[];
};

export type CutoutResult = Picture & {
  /** `none` when the phone could not tell the garment from the background. */
  method: 'subject' | 'none';
  labels: { text: string; confidence: number }[];
};

export type StudioSprite = {
  kind: 'image' | 'text' | 'rect';
  uri?: string;
  text?: string;
  fontUri?: string;
  size?: number;
  color?: string;
  w?: number;
  h?: number;
  radius?: number;
  anchor?: 'left' | 'center';
  track: number[];
};

export type StudioScene = {
  width: number;
  height: number;
  fps: number;
  frames: number;
  /** `Date.now()` when the video was asked for: a later stop cancels it, even while it waits its turn. */
  startedAt: number;
  designWidth: number;
  background: string[];
  sprites: StudioSprite[];
};

export type Studio = {
  cutout(input: string, output: string): Promise<CutoutResult>;
  /** `points` are x, y pairs from 0 to 1. `width` is the brush, as a share of the picture's width. */
  edit(input: string, output: string, mode: 'keep' | 'erase', points: number[], width: number): Promise<Picture>;
  /** Resolves with no file written when cancelled. */
  renderVideo(scene: StudioScene, output: string): Promise<void>;
  cancelVideo(): void;
  saveToGallery(uri: string): Promise<'saved' | 'denied' | 'unsupported'>;
  addListener(event: 'onProgress', listener: (e: { progress: number }) => void): { remove(): void };
};
