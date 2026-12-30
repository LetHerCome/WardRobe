import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** A copy no larger than `side`, light enough to travel. Keeps transparency when asked. */
export async function shrink(uri: string, side: number, see: 'solid' | 'clear'): Promise<{ uri: string; base64: string; width: number; height: number }> {
  const whole = await ImageManipulator.manipulate(uri).renderAsync();
  const scale = Math.min(1, side / Math.max(whole.width, whole.height));
  const small = scale < 1 ? await ImageManipulator.manipulate(whole).resize({ width: Math.round(whole.width * scale), height: Math.round(whole.height * scale) }).renderAsync() : whole;
  const saved = await small.saveAsync({ base64: true, compress: see === 'clear' ? 0.86 : 0.9, format: see === 'clear' ? SaveFormat.WEBP : SaveFormat.JPEG });
  if (!saved.base64) throw new Error('Could not read the picture');
  return { uri: saved.uri, base64: saved.base64.replace(/^data:[^,]*,/, ''), width: saved.width, height: saved.height };
}
