export type Picture = {
  width: number;
  height: number;
  /** 32x32 premultiplied RGBA, for working out the main colours. */
  pixels: number[];
  /** 48x96 silhouette, 0 to 255, for working out the shape. */
  mask: number[];
};

/** `box` is where the result was in the picture it came from: left, top, width and height, from 0 to 1. */
export type EditResult = Picture & { box: [number, number, number, number] };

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

/** Every point is five numbers: place in the photo, place in the result (0 to 1), and light. Triangles are drawn in their order. */
export type Bend = { width: number; height: number; points: number[]; triangles: number[] };

export type Studio = {
  cutout(input: string, output: string, what: 'person' | 'garment'): Promise<CutoutResult>;
  /** `points` are x, y pairs from 0 to 1. `width` is the brush, as a share of the picture's width. */
  edit(input: string, output: string, mode: 'keep' | 'erase', points: number[], width: number): Promise<EditResult>;
  /** How see-through a picture is, in `w` by `h` cells: 0 is empty, 255 is solid. */
  outline(input: string, w: number, h: number): Promise<{ width: number; height: number; mask: number[] }>;
  /**
   * Shoulders, elbows, wrists, hips, knees and ankles of the one person in the picture: left and right of each,
   * as x, y (0 to 1) and how sure (0 to 1). Empty when they cannot be found.
   */
  joints(input: string): Promise<number[]>;
  /** Bends a photo along a net of triangles. */
  bend(input: string, output: string, bend: Bend): Promise<void>;
  /** Resolves with no file written when cancelled. */
  renderVideo(scene: StudioScene, output: string): Promise<void>;
  cancelVideo(): void;
  saveToGallery(uri: string): Promise<'saved' | 'denied' | 'unsupported'>;
  addListener(event: 'onProgress', listener: (e: { progress: number }) => void): { remove(): void };
};
