/** Turns one source image into WebP + AVIF variants, a BlurHash and a dominant colour. */
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { encode } from 'blurhash';

export const WIDTHS = [640, 1280, 1920, 2400];

export interface Optimised {
  sha256: string;
  width: number;
  height: number;
  blurhash: string;
  color: string;
  variants: Array<{ width: number; webp: Buffer; avif: Buffer }>;
}

export async function optimiseImage(input: Buffer): Promise<Optimised> {
  const sha256 = createHash('sha256').update(input).digest('hex');
  const base = sharp(input, { failOn: 'none' }).rotate();
  const { info: oriented } = await base.clone().toBuffer({ resolveWithObject: true });
  const width = oriented.width;
  const height = oriented.height;

  const { data, info } = await base.clone().resize(32, 32, { fit: 'inside' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const blurhash = encode(new Uint8ClampedArray(data), info.width, info.height, 4, 3);
  const { dominant } = await base.clone().stats();
  const color = '#' + [dominant.r, dominant.g, dominant.b].map((n) => n.toString(16).padStart(2, '0')).join('');

  const widths = WIDTHS.filter((w) => w <= width);
  if (!widths.length) widths.push(width);
  const variants: Optimised['variants'] = [];
  for (const w of widths) {
    const resized = base.clone().resize({ width: w, withoutEnlargement: true });
    variants.push({
      width: w,
      webp: await resized.clone().webp({ quality: 80, effort: 5 }).toBuffer(),
      avif: await resized.clone().avif({ quality: 50, effort: 5 }).toBuffer(),
    });
  }
  return { sha256, width, height, blurhash, color, variants };
}
