import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {
  attributionText, buildTargets, commonsFileFromUploadUrl, gatherCandidates, meetsQuality,
  normaliseCommonsLicense, pickBest, stripHtml, type Candidate, type FetchLike,
} from './media.ts';
import { optimiseImage } from './optimise.ts';

test('targets: 8 divisions + 3 UNESCO + 15 destinations', () => {
  const t = buildTargets();
  assert.equal(t.length, 26);
  assert.equal(t.filter((x) => x.kind === 'division').length, 8);
  assert.deepEqual(t.filter((x) => x.kind === 'place').slice(0, 3).map((x) => x.slug),
    ['sundarbans', 'bagerhat-mosque-city', 'paharpur-vihara']);
});

test('licences: free licences accepted, NC/ND/fair use rejected', () => {
  assert.deepEqual(normaliseCommonsLicense('CC BY-SA 4.0'), { code: 'CC-BY-SA-4.0', name: 'CC BY-SA 4.0', requiresAttribution: true });
  assert.equal(normaliseCommonsLicense('CC BY 2.0')?.code, 'CC-BY-2.0');
  assert.equal(normaliseCommonsLicense('CC0')?.requiresAttribution, false);
  assert.equal(normaliseCommonsLicense('Public domain')?.code, 'PD');
  assert.equal(normaliseCommonsLicense('CC BY-NC-SA 2.0'), null);
  assert.equal(normaliseCommonsLicense('Fair use'), null);
  assert.equal(normaliseCommonsLicense(undefined), null);
});

test('commons file names from upload URLs (original and thumb)', () => {
  assert.equal(commonsFileFromUploadUrl('https://upload.wikimedia.org/wikipedia/commons/6/6b/Save_the_sundarbans_20.jpg'), 'File:Save_the_sundarbans_20.jpg');
  assert.equal(commonsFileFromUploadUrl('https://upload.wikimedia.org/wikipedia/commons/thumb/4/4f/Sixty_Dome_Mosque%2CBagerhat.jpg/1280px-Sixty_Dome_Mosque%2CBagerhat.jpg'),
    'File:Sixty_Dome_Mosque,Bagerhat.jpg');
  assert.equal(commonsFileFromUploadUrl('https://example.org/x.jpg'), null);
});

test('stripHtml cleans Commons artist markup', () => {
  assert.equal(stripHtml('<a href="//commons.wikimedia.org/wiki/User:X">Md. A &amp; B</a>'), 'Md. A & B');
});

const base: Candidate = {
  provider: 'wikimedia_commons', providerAssetId: 'File:a.jpg', sourcePageUrl: 'https://x', originalUrl: 'https://x', downloadUrl: 'https://x',
  width: 4000, height: 2667, mime: 'image/jpeg', description: null, photographerName: 'A', photographerUrl: null,
  licenseCode: 'CC-BY-SA-4.0', licenseName: 'CC BY-SA 4.0', licenseUrl: null, requiresAttribution: true, hotlinkOnly: false,
};

test('quality bar: long edge ≥ 1600px', () => {
  assert.equal(meetsQuality({ width: 1200, height: 756, mime: 'image/jpeg' }), false);   // Saint Martin's lead image
  assert.equal(meetsQuality({ width: 1600, height: 1200, mime: 'image/jpeg' }), true);   // Mahasthangarh lead image
  assert.equal(meetsQuality({ width: 3000, height: 2000, mime: 'image/svg+xml' }), false);
});

test('ranking prefers landscape, dedupes, caps', () => {
  const portrait = { ...base, providerAssetId: 'File:p.jpg', width: 2000, height: 3000 };
  const dup = { ...base, provider: 'wikipedia' as const };
  const small = { ...base, providerAssetId: 'File:s.jpg', width: 900, height: 600 };
  const picked = pickBest([portrait, base, dup, small], 5);
  assert.deepEqual(picked.map((c) => c.providerAssetId), ['File:a.jpg', 'File:p.jpg']);
  assert.equal(picked[0]!.provider, 'wikipedia');
});

test('attribution lines', () => {
  assert.equal(attributionText(base), 'A / CC BY-SA 4.0 via Wikimedia Commons');
  assert.equal(attributionText({ ...base, provider: 'unsplash', photographerName: 'R' }), 'Photo by R on Unsplash');
});

test('gather: Wikipedia lead image too small → falls back to Commons search', async () => {
  const calls: string[] = [];
  const respond = (body: unknown) => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => body });
  const fakeFetch: FetchLike = async (url) => {
    calls.push(url);
    if (url.includes('/page/summary/')) {
      return respond({ originalimage: { source: 'https://upload.wikimedia.org/wikipedia/commons/d/db/Saint_Martins_Island_with_boats_in_foreground.jpg', width: 1200, height: 756 } });
    }
    if (url.includes('generator=search')) {
      return respond({ query: { pages: [
        { title: 'File:St Martin big.jpg', imageinfo: [{ url: 'https://upload.wikimedia.org/a.jpg', descriptionurl: 'https://commons.wikimedia.org/wiki/File:St_Martin_big.jpg',
          width: 4608, height: 3072, mime: 'image/jpeg', thumburl: 'https://upload.wikimedia.org/thumb/a.jpg',
          extmetadata: { LicenseShortName: { value: 'CC BY-SA 4.0' }, Artist: { value: '<b>Photographer</b>' } } }] },
        { title: 'File:NC.jpg', imageinfo: [{ url: 'https://u/b.jpg', descriptionurl: 'https://c/b', width: 5000, height: 3000,
          extmetadata: { LicenseShortName: { value: 'CC BY-NC 2.0' } } }] },
      ] } });
    }
    return respond({ query: { pages: [{ title: 'File:Saint_Martins_Island_with_boats_in_foreground.jpg', imageinfo: [{
      url: 'https://u/c.jpg', descriptionurl: 'https://c/c', width: 1200, height: 756, mime: 'image/jpeg',
      extmetadata: { LicenseShortName: { value: 'CC BY 2.0' } } }] }] } });
  };
  const target = buildTargets().find((t) => t.slug === 'saint-martins-island')!;
  const picks = await gatherCandidates(target, { fetchImpl: fakeFetch, userAgent: 'test', perTarget: 3 });
  assert.equal(picks.length, 1);
  assert.equal(picks[0]!.providerAssetId, 'File:St Martin big.jpg');
  assert.equal(picks[0]!.photographerName, 'Photographer');
  assert.equal(picks[0]!.downloadUrl, 'https://upload.wikimedia.org/thumb/a.jpg');
  assert.ok(calls.some((u) => u.includes('gsrsearch=')));
});

test('optimise: WebP + AVIF variants, BlurHash, dominant colour', async () => {
  const src = await sharp({ create: { width: 2000, height: 1250, channels: 3, background: { r: 0, g: 106, b: 78 } } }).jpeg().toBuffer();
  const o = await optimiseImage(src);
  assert.deepEqual(o.variants.map((v) => v.width), [640, 1280, 1920]);
  assert.equal((await sharp(o.variants[0]!.webp).metadata()).format, 'webp');
  assert.equal((await sharp(o.variants[0]!.avif).metadata()).format, 'heif');
  assert.match(o.blurhash, /^[0-9A-Za-z#$%*+,\-.:;=?@[\]^_{|}~]{20,40}$/);
  // sharp's dominant colour is histogram-binned, so expect "close to" Sundarbans Emerald #006A4E.
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(o.color.slice(i, i + 2), 16));
  assert.ok(Math.abs(r! - 0x00) <= 16 && Math.abs(g! - 0x6a) <= 16 && Math.abs(b! - 0x4e) <= 16, o.color);
  assert.equal(o.sha256.length, 64);
});
