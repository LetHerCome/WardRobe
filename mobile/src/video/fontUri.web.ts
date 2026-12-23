import type { FONT_FILES } from '@/ui/fonts';

export const fontUri = async (name: keyof typeof FONT_FILES): Promise<string> => `"${name}"`;
