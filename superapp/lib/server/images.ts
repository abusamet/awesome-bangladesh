import 'server-only';
import sharp from 'sharp';

const MAX_IN = 10 * 1024 * 1024;

/** Re-encode an uploaded photo: honour EXIF orientation, strip all metadata (incl. GPS), cap at `max` px. */
export async function reencodePhoto(file: File, max = 1600): Promise<Buffer> {
  if (file.size > MAX_IN) throw new Error('too_large');
  if (!/^image\/(jpeg|png|webp|heic|heif|avif)$/.test(file.type)) throw new Error('bad_type');
  const buf = Buffer.from(await file.arrayBuffer());
  return sharp(buf).rotate().resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85, mozjpeg: true }).toBuffer();
}

export function hasFile(v: FormDataEntryValue | null): v is File {
  return typeof v === 'object' && v !== null && 'size' in v && (v as File).size > 0;
}
