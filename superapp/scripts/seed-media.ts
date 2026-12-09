/**
 * High-quality media hydrator.
 *
 * For each of 26 subjects (8 divisions, 3 UNESCO World Heritage Sites, top 15
 * destinations) it finds verified images at least 1600px on the long edge,
 * makes optimised WebP + AVIF copies (640/1280/1920/2400 widths), computes a
 * BlurHash and dominant colour, uploads them to Supabase Storage or
 * Cloudflare R2, and upserts a fully credited row into public.media_assets.
 *
 * Source order: Wikipedia lead image (via the REST API) → Wikimedia Commons
 * search → Unsplash → Pexels. Only freely licensed Commons files are accepted
 * (CC0, public domain, CC BY, CC BY-SA). Unsplash photos are hotlinked from
 * Unsplash's CDN, as its API guidelines require, and their download endpoint
 * is pinged when a photo is used.
 *
 * Usage
 *   npm run media:seed                        # everything, 3 images per subject
 *   npm run media:seed -- --only=sundarbans,sylhet
 *   npm run media:seed -- --per-target=5
 *   npm run media:seed:dry                    # search + rank only, no writes, no keys needed
 *
 * Env (see .env.example): NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
 * MEDIA_USER_AGENT, optional UNSPLASH_ACCESS_KEY / PEXELS_API_KEY,
 * MEDIA_STORAGE=supabase|r2 (+ R2_* when r2).
 */
import { parseArgs } from 'node:util';
import {
  attributionText, buildTargets, gatherCandidates, storageKey,
  type Candidate, type FetchLike, type MediaTarget,
} from './lib/media.ts';
import { optimiseImage } from './lib/optimise.ts';

const { values: args } = parseArgs({
  options: {
    'dry-run': { type: 'boolean', default: false },
    only: { type: 'string' },
    'per-target': { type: 'string', default: '3' },
  },
});
const DRY = args['dry-run'];
const PER_TARGET = Math.max(1, Math.min(10, Number(args['per-target']) || 3));
const ONLY = args.only ? new Set(args.only.split(',').map((s) => s.trim())) : null;

function env(name: string, required = !DRY): string {
  const v = process.env[name]?.trim() ?? '';
  if (required && !v) throw new Error(`Missing env ${name} (see .env.example)`);
  return v;
}

const userAgent = env('MEDIA_USER_AGENT', false)
  || 'AwesomeBangladeshMediaBot/0.1 (https://github.com/abusamet/awesome-bangladesh)';
const fetchImpl: FetchLike = (url, init) => fetch(url, init);

// ── Storage drivers ──────────────────────────────────────────────────────────

interface Store { put(key: string, body: Buffer, contentType: string): Promise<string> }

async function makeStore(): Promise<{ store: Store; bucket: string }> {
  const driver = env('MEDIA_STORAGE', false) || 'supabase';
  if (driver === 'r2') {
    const { S3Client, PutObjectCommand } = await import('@aws-sdk/client-s3');
    const bucket = env('R2_BUCKET');
    const base = env('R2_PUBLIC_BASE_URL').replace(/\/$/, '');
    const s3 = new S3Client({
      region: 'auto', endpoint: `https://${env('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: env('R2_ACCESS_KEY_ID'), secretAccessKey: env('R2_SECRET_ACCESS_KEY') },
    });
    return {
      bucket: `r2:${bucket}`,
      store: {
        async put(key, body, contentType) {
          await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType, CacheControl: 'public, max-age=31536000, immutable' }));
          return `${base}/${key}`;
        },
      },
    };
  }
  const supabase = await db();
  return {
    bucket: 'media',
    store: {
      async put(key, body, contentType) {
        const { error } = await supabase.storage.from('media').upload(key, body, { contentType, upsert: true, cacheControl: '31536000' });
        if (error) throw new Error(`storage upload ${key}: ${error.message}`);
        return supabase.storage.from('media').getPublicUrl(key).data.publicUrl;
      },
    },
  };
}

let client: Awaited<ReturnType<typeof createDb>> | null = null;
async function createDb() {
  const { createClient } = await import('@supabase/supabase-js');
  return createClient(env('NEXT_PUBLIC_SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
}
async function db() { return (client ??= await createDb()); }

// ── Image processing ─────────────────────────────────────────────────────────

interface Processed {
  sha256: string; width: number; height: number; blurhash: string; color: string;
  variants: Array<{ width: number; webp_path: string; avif_path: string; webp_url: string; avif_url: string }>;
}

async function download(url: string): Promise<Buffer> {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': userAgent } });
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    if (res.status !== 429 && res.status < 500) throw new Error(`download ${res.status}: ${url}`);
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
  }
  throw new Error(`download failed: ${url}`);
}

async function processImage(t: MediaTarget, c: Candidate, store: Store): Promise<Processed> {
  const o = await optimiseImage(await download(c.downloadUrl));
  const variants: Processed['variants'] = [];
  for (const v of o.variants) {
    const webpPath = storageKey(t, o.sha256, v.width, 'webp');
    const avifPath = storageKey(t, o.sha256, v.width, 'avif');
    variants.push({
      width: v.width, webp_path: webpPath, avif_path: avifPath,
      webp_url: await store.put(webpPath, v.webp, 'image/webp'),
      avif_url: await store.put(avifPath, v.avif, 'image/avif'),
    });
  }
  return { sha256: o.sha256, width: o.width, height: o.height, blurhash: o.blurhash, color: o.color, variants };
}

// ── Database ─────────────────────────────────────────────────────────────────

async function subjectId(t: MediaTarget): Promise<{ column: 'division_id' | 'place_id'; id: string | number }> {
  const supabase = await db();
  const table = t.kind === 'division' ? 'divisions' : 'places';
  const { data, error } = await supabase.from(table).select('id').eq('slug', t.slug).single();
  if (error || !data) throw new Error(`${table}.${t.slug} not found — run the migrations and supabase/seed.sql first`);
  return { column: t.kind === 'division' ? 'division_id' : 'place_id', id: data.id as string | number };
}

async function upsertAsset(t: MediaTarget, c: Candidate, p: Processed | null, bucket: string, isPrimary: boolean, sortOrder: number) {
  const supabase = await db();
  const subject = await subjectId(t);
  const largest = p?.variants.at(-1);
  const row = {
    [subject.column]: subject.id,
    provider: c.provider, provider_asset_id: c.providerAssetId,
    source_page_url: c.sourcePageUrl, original_url: c.originalUrl,
    original_width: c.width, original_height: c.height, original_mime: c.mime,
    sha256: p?.sha256 ?? null,
    storage_bucket: c.hotlinkOnly ? 'unsplash-cdn' : bucket,
    webp_path: largest?.webp_path ?? null, avif_path: largest?.avif_path ?? null,
    webp_url: c.hotlink?.webpUrl ?? largest?.webp_url ?? null,
    avif_url: c.hotlink?.avifUrl ?? largest?.avif_url ?? null,
    output_width: p?.width ? Math.min(p.width, 2400) : Math.min(c.width, 2400),
    output_height: p ? Math.round(Math.min(p.width, 2400) * p.height / p.width) : Math.round(Math.min(c.width, 2400) * c.height / c.width),
    variants: p?.variants ?? [],
    blurhash: c.hotlink?.blurhash ?? p?.blurhash ?? null,
    dominant_color: c.hotlink?.color ?? p?.color ?? null,
    alt_en: c.description ? `${t.nameEn}: ${c.description}`.slice(0, 300) : `${t.nameEn}, Bangladesh`,
    alt_bn: `${t.nameBn}, বাংলাদেশ`,
    photographer_name: c.photographerName, photographer_url: c.photographerUrl,
    license_code: c.licenseCode, license_name: c.licenseName, license_url: c.licenseUrl,
    requires_attribution: c.requiresAttribution, attribution_text: attributionText(c),
    is_primary: isPrimary, sort_order: sortOrder, status: 'active', fetched_at: new Date().toISOString(),
  };

  if (isPrimary) {
    await supabase.from('media_assets').update({ is_primary: false }).eq(subject.column, subject.id).eq('is_primary', true);
  }
  const { data: existing } = await supabase.from('media_assets').select('id')
    .eq('provider', c.provider).eq('provider_asset_id', c.providerAssetId).eq(subject.column, subject.id).maybeSingle();
  const { error } = existing
    ? await supabase.from('media_assets').update(row).eq('id', existing.id)
    : await supabase.from('media_assets').insert(row);
  if (error) throw new Error(`media_assets upsert for ${t.slug}: ${error.message}`);

  if (c.hotlink?.downloadLocation) {
    // Unsplash API guideline: trigger the download endpoint when a photo is used.
    await fetch(c.hotlink.downloadLocation, { headers: { Authorization: `Client-ID ${env('UNSPLASH_ACCESS_KEY')}` } }).catch(() => {});
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  const targets = buildTargets().filter((t) => !ONLY || ONLY.has(t.slug));
  if (!targets.length) throw new Error(`no subjects match --only=${args.only}`);
  const unsplashKey = env('UNSPLASH_ACCESS_KEY', false) || undefined;
  const pexelsKey = env('PEXELS_API_KEY', false) || undefined;
  const storage = DRY ? null : await makeStore();
  console.log(`${DRY ? '[dry run] ' : ''}hydrating ${targets.length} subjects, ${PER_TARGET} image(s) each` +
    ` · fallbacks: ${[unsplashKey && 'Unsplash', pexelsKey && 'Pexels'].filter(Boolean).join(', ') || 'none'}`);

  const summary: Array<{ subject: string; images: number; sources: string }> = [];
  let failures = 0;
  for (const t of targets) {
    console.log(`\n▸ ${t.kind} ${t.slug} — ${t.nameEn}`);
    try {
      const picks = await gatherCandidates(t, { fetchImpl, userAgent, perTarget: PER_TARGET, unsplashKey, pexelsKey, log: console.log });
      if (!picks.length) {
        console.warn('  ⚠ no image ≥ 1600px with an allowed licence; add one by hand or set UNSPLASH_ACCESS_KEY / PEXELS_API_KEY');
        failures++;
      }
      for (const [i, c] of picks.entries()) {
        console.log(`  ${i === 0 ? '★' : '•'} ${c.provider} ${c.width}×${c.height} ${c.licenseCode} — ${c.providerAssetId}`);
        if (DRY || !storage) continue;
        const processed = c.hotlinkOnly ? null : await processImage(t, c, storage.store);
        await upsertAsset(t, c, processed, storage.bucket, i === 0, (i + 1) * 10);
      }
      summary.push({ subject: `${t.kind}:${t.slug}`, images: picks.length, sources: [...new Set(picks.map((c) => c.provider))].join(', ') });
    } catch (err) {
      failures++;
      console.error(`  ✗ ${(err as Error).message}`);
      summary.push({ subject: `${t.kind}:${t.slug}`, images: 0, sources: 'error' });
    }
    await new Promise((r) => setTimeout(r, 250)); // be polite to the Wikimedia APIs
  }
  console.log('');
  console.table(summary);
  if (failures) {
    console.error(`${failures} subject(s) need attention.`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
