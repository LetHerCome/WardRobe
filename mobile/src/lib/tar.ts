/** Just enough of the tar format to back up a wardrobe: any computer can open the file. */
const BLOCK = 512;
const text = new TextEncoder();

const field = (block: Uint8Array, value: string, at: number, length: number) => block.set(text.encode(value).slice(0, length), at);

export function tarHeader(name: string, size: number): Uint8Array {
  const block = new Uint8Array(BLOCK);
  field(block, name, 0, 100);
  field(block, '0000644\0', 100, 8);
  field(block, '0000000\0', 108, 8);
  field(block, '0000000\0', 116, 8);
  field(block, `${size.toString(8).padStart(11, '0')}\0`, 124, 12);
  field(block, '00000000000\0', 136, 12);
  field(block, '        ', 148, 8);
  field(block, '0', 156, 1);
  field(block, 'ustar\0' + '00', 257, 8);
  const sum = block.reduce((a, b) => a + b, 0);
  field(block, `${sum.toString(8).padStart(6, '0')}\0 `, 148, 8);
  return block;
}

export const tarPadding = (size: number) => new Uint8Array((BLOCK - (size % BLOCK)) % BLOCK);
export const tarEnd = () => new Uint8Array(BLOCK * 2);

/** Null at the end of the archive. Throws when the file is not a backup or is damaged. */
export function readTarHeader(block: Uint8Array): { name: string; size: number } | null {
  if (block.length < BLOCK) return null;
  if (block.every((b) => b === 0)) return null;
  const read = (at: number, length: number) => {
    let s = '';
    for (let i = at; i < at + length && block[i]; i++) s += String.fromCharCode(block[i]!);
    return s;
  };
  const expected = parseInt(read(148, 8), 8);
  const sum = block.reduce((a, b, i) => a + (i >= 148 && i < 156 ? 32 : b), 0);
  if (sum !== expected) throw new Error('Not a WardRobe backup');
  return { name: read(0, 100), size: parseInt(read(124, 12), 8) };
}

export const TAR_BLOCK = BLOCK;
