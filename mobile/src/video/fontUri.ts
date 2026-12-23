import { sampleFile } from '@/lib/sampleFile';
import { FONT_FILES } from '@/ui/fonts';

/** The encoder draws text itself, so it needs the font as a file. */
export const fontUri = (name: keyof typeof FONT_FILES): Promise<string> => sampleFile(FONT_FILES[name]);
