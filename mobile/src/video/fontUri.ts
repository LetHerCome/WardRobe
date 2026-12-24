import { sampleFile } from '@/lib/sampleFile';
import { FONT_FILES } from '@/ui/fonts';

/** The encoder draws text itself, so it needs the font as a file. */
export const fontUri = (name: string): Promise<string> => sampleFile(FONT_FILES[name]!);
