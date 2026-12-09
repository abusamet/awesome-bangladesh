/**
 * Pure helpers for the media hydrator: provider clients, licence checks,
 * candidate ranking and attribution. No storage or database access here, so
 * everything can be unit-tested with a fake fetch.
 */
import { divisions, places } from '../../data/bangladesh-geo.ts';

export const MIN_LONG_EDGE = 1600;

export type SubjectKind = 'division' | 'place';
export type Provider = 'wikimedia_commons' | 'wikipedia' | 'unsplash' | 'pexels';

export interface MediaTarget {
  kind: SubjectKind;
  slug: string;
  nameEn: string;
  nameBn: string;
  wikipediaEn: string | null;
  searchTerms: string[];
}

export interface Candidate {
  provider: Provider;
  providerAssetId: string;
  sourcePageUrl: string;
  originalUrl: string;
  /** URL we actually download (a ≤2400px Commons thumbnail keeps transfers small). */
  downloadUrl: string;
  width: number;
  height: number;
  mime: string | null;
  description: string | null;
  photographerName: string | null;
  photographerUrl: string | null;
  licenseCode: string;
  licenseName: string;
  licenseUrl: string | null;
  requiresAttribution: boolean;
  /** Unsplash: must be served from its CDN, not re-hosted. */
  hotlinkOnly: boolean;
  hotlink?: { webpUrl: string; avifUrl: string; blurhash: string | null; color: string | null; downloadLocation: string };
}

export type FetchLike = (url: string, init?: { headers?: Record<string, string> }) => Promise<{
  ok: boolean; status: number; headers: { get(name: string): string | null }; json(): Promise<unknown>;
}>;

// ── Targets ──────────────────────────────────────────────────────────────────

/** 8 divisions + 3 UNESCO sites + top 15 destinations = 26 subjects. */
export function buildTargets(): MediaTarget[] {
  const divisionTargets: MediaTarget[] = divisions.map((d) => ({
    kind: 'division', slug: d.slug, nameEn: `${d.nameEn} Division`, nameBn: `${d.nameBn} বিভাগ`,
    wikipediaEn: d.wikipediaEn,
    searchTerms: [`${d.nameEn} Bangladesh`, ...d.aliases.map((a) => `${a} Bangladesh`)],
  }));
  const placeTargets: MediaTarget[] = [...places]
    .sort((a, b) => a.featuredRank - b.featuredRank)
    .map((p) => ({
      kind: 'place', slug: p.slug, nameEn: p.nameEn, nameBn: p.nameBn, wikipediaEn: p.wikipediaEn,
      searchTerms: [p.nameEn.replace(/[’']/g, "'"), `${p.nameEn.replace(/[’']/g, "'")} Bangladesh`],
    }));
  return [...divisionTargets, ...placeTargets];
}

// ── Licences ─────────────────────────────────────────────────────────────────

const ALLOWED_COMMONS = [
  { re: /^cc0/i, code: 'CC0-1.0', name: 'CC0 1.0', attribution: false },
  { re: /^public domain|^pd\b|^pd-/i, code: 'PD', name: 'Public domain', attribution: false },
  { re: /^cc[ -]by[ -]sa[ -]([0-9.]+)/i, code: 'CC-BY-SA-$1', name: 'CC BY-SA $1', attribution: true },
  { re: /^cc[ -]by[ -]([0-9.]+)/i, code: 'CC-BY-$1', name: 'CC BY $1', attribution: true },
];

/** Maps a Commons LicenseShortName to our licence code; null = not allowed (e.g. fair use, NC/ND). */
export function normaliseCommonsLicense(shortName: string | null | undefined):
  { code: string; name: string; requiresAttribution: boolean } | null {
  const s = (shortName ?? '').trim();
  if (!s || /\b(nc|nd)\b|non-?commercial|no-?deriv|fair use/i.test(s)) return null;
  for (const rule of ALLOWED_COMMONS) {
    const m = s.match(rule.re);
    if (m) {
      const v = m[1] ?? '';
      return { code: rule.code.replace('$1', v), name: rule.name.replace('$1', v), requiresAttribution: rule.attribution };
    }
  }
  return null;
}

export function stripHtml(html: string | null | undefined): string | null {
  if (!html) return null;
  const text = html.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  return text || null;
}

export function attributionText(c: Candidate): string {
  const via = { wikimedia_commons: 'Wikimedia Commons', wikipedia: 'Wikimedia Commons', unsplash: 'Unsplash', pexels: 'Pexels' }[c.provider];
  const who = c.photographerName ?? 'Unknown author';
  if (c.provider === 'unsplash') return `Photo by ${who} on Unsplash`;
  if (c.provider === 'pexels') return `Photo by ${who} on Pexels`;
  return `${who} / ${c.licenseName} via ${via}`;
}

// ── Ranking ──────────────────────────────────────────────────────────────────

export function meetsQuality(c: Pick<Candidate, 'width' | 'height' | 'mime'>): boolean {
  const okMime = c.mime == null || /^image\/(jpeg|png|webp|tiff)$/i.test(c.mime);
  return okMime && Math.max(c.width, c.height) >= MIN_LONG_EDGE;
}

/** Landscape heroes first, then resolution; Wikipedia lead images get a small boost (editor-curated). */
export function scoreCandidate(c: Candidate): number {
  const aspect = c.width / c.height;
  const landscape = aspect >= 1.3 && aspect <= 2.4 ? 1 : aspect >= 1 ? 0.6 : 0.2;
  const resolution = Math.min(Math.max(c.width, c.height), 6000) / 6000;
  const curated = c.provider === 'wikipedia' ? 0.25 : c.provider === 'wikimedia_commons' ? 0.1 : 0;
  return landscape * 2 + resolution + curated;
}

export function pickBest(cands: Candidate[], n: number): Candidate[] {
  const seen = new Set<string>();
  return cands
    .filter(meetsQuality)
    .sort((a, b) => scoreCandidate(b) - scoreCandidate(a))
    .filter((c) => {
      const key = c.provider === 'wikipedia' ? `wikimedia_commons:${c.providerAssetId}` : `${c.provider}:${c.providerAssetId}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, n);
}

// ── HTTP ─────────────────────────────────────────────────────────────────────

export async function fetchJson<T>(fetchImpl: FetchLike, url: string, headers: Record<string, string>, tries = 4): Promise<T | null> {
  for (let attempt = 1; attempt <= tries; attempt++) {
    const res = await fetchImpl(url, { headers });
    if (res.ok) return (await res.json()) as T;
    if (res.status === 404) return null;
    if (res.status === 429 || res.status >= 500) {
      const retryAfter = Number(res.headers.get('retry-after'));
      await new Promise((r) => setTimeout(r, Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 500 * 2 ** attempt));
      continue;
    }
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  throw new Error(`gave up after ${tries} tries: ${url}`);
}

// ── Wikipedia / Wikimedia Commons ────────────────────────────────────────────

/** Commons file title ("File:X.jpg") from an upload.wikimedia.org URL (original or /thumb/). */
export function commonsFileFromUploadUrl(url: string): string | null {
  const m = url.match(/upload\.wikimedia\.org\/wikipedia\/(?:commons|en)\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/?#]+)/);
  return m ? `File:${decodeURIComponent(m[1]!)}` : null;
}

interface WikiSummary { originalimage?: { source: string; width: number; height: number } }

export async function wikipediaLeadFile(fetchImpl: FetchLike, title: string, headers: Record<string, string>): Promise<string | null> {
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}?redirect=true`;
  const s = await fetchJson<WikiSummary>(fetchImpl, url, headers);
  return s?.originalimage ? commonsFileFromUploadUrl(s.originalimage.source) : null;
}

interface CommonsPage {
  title: string;
  missing?: boolean;
  imageinfo?: Array<{
    url: string; descriptionurl: string; width: number; height: number; mime?: string;
    thumburl?: string; extmetadata?: Record<string, { value: string } | undefined>;
  }>;
}

export function commonsPageToCandidate(p: CommonsPage, provider: 'wikipedia' | 'wikimedia_commons'): Candidate | null {
  const ii = p.imageinfo?.[0];
  if (!ii) return null;
  const meta = ii.extmetadata ?? {};
  const lic = normaliseCommonsLicense(meta.LicenseShortName?.value);
  if (!lic) return null;
  const artist = stripHtml(meta.Artist?.value) ?? stripHtml(meta.Credit?.value);
  return {
    provider,
    providerAssetId: p.title,
    sourcePageUrl: ii.descriptionurl,
    originalUrl: ii.url,
    downloadUrl: ii.thumburl ?? ii.url,
    width: ii.width,
    height: ii.height,
    mime: ii.mime ?? null,
    description: stripHtml(meta.ImageDescription?.value)?.slice(0, 300) ?? null,
    photographerName: artist?.slice(0, 120) ?? null,
    photographerUrl: null,
    licenseCode: lic.code,
    licenseName: lic.name,
    licenseUrl: meta.LicenseUrl?.value ?? null,
    requiresAttribution: lic.requiresAttribution || meta.AttributionRequired?.value === 'true',
    hotlinkOnly: false,
  };
}

const COMMONS_API = 'https://commons.wikimedia.org/w/api.php';
const II = 'prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=2400&format=json&formatversion=2';

export async function commonsFiles(fetchImpl: FetchLike, titles: string[], headers: Record<string, string>,
  provider: 'wikipedia' | 'wikimedia_commons' = 'wikimedia_commons'): Promise<Candidate[]> {
  if (!titles.length) return [];
  const url = `${COMMONS_API}?action=query&${II}&titles=${encodeURIComponent(titles.join('|'))}`;
  const r = await fetchJson<{ query?: { pages?: CommonsPage[] } }>(fetchImpl, url, headers);
  return (r?.query?.pages ?? []).filter((p) => !p.missing).map((p) => commonsPageToCandidate(p, provider)).filter((c): c is Candidate => !!c);
}

export async function searchCommons(fetchImpl: FetchLike, term: string, headers: Record<string, string>): Promise<Candidate[]> {
  const q = `${term} filetype:bitmap`;
  const url = `${COMMONS_API}?action=query&${II}&generator=search&gsrnamespace=6&gsrlimit=20&gsrsearch=${encodeURIComponent(q)}`;
  const r = await fetchJson<{ query?: { pages?: CommonsPage[] } }>(fetchImpl, url, headers);
  return (r?.query?.pages ?? []).map((p) => commonsPageToCandidate(p, 'wikimedia_commons')).filter((c): c is Candidate => !!c);
}

// ── Unsplash (hotlink-only) ──────────────────────────────────────────────────

const UTM = 'utm_source=awesome_bangladesh&utm_medium=referral';

interface UnsplashPhoto {
  id: string; width: number; height: number; color: string | null; blur_hash: string | null; alt_description: string | null;
  urls: { raw: string }; links: { html: string; download_location: string };
  user: { name: string; links: { html: string } };
}

export function unsplashToCandidate(p: UnsplashPhoto): Candidate {
  const withParams = (fm: 'webp' | 'avif') => `${p.urls.raw}${p.urls.raw.includes('?') ? '&' : '?'}fm=${fm}&w=2400&q=80&fit=max`;
  return {
    provider: 'unsplash', providerAssetId: p.id,
    sourcePageUrl: `${p.links.html}?${UTM}`, originalUrl: p.urls.raw, downloadUrl: p.urls.raw,
    width: p.width, height: p.height, mime: 'image/jpeg',
    description: p.alt_description, photographerName: p.user.name, photographerUrl: `${p.user.links.html}?${UTM}`,
    licenseCode: 'UNSPLASH', licenseName: 'Unsplash License', licenseUrl: 'https://unsplash.com/license',
    requiresAttribution: true, hotlinkOnly: true,
    hotlink: { webpUrl: withParams('webp'), avifUrl: withParams('avif'), blurhash: p.blur_hash,
               color: p.color?.toLowerCase() ?? null, downloadLocation: p.links.download_location },
  };
}

export async function searchUnsplash(fetchImpl: FetchLike, term: string, accessKey: string): Promise<Candidate[]> {
  const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(term)}&per_page=10&orientation=landscape&content_filter=high`;
  const r = await fetchJson<{ results: UnsplashPhoto[] }>(fetchImpl, url, { Authorization: `Client-ID ${accessKey}`, 'Accept-Version': 'v1' });
  return (r?.results ?? []).map(unsplashToCandidate);
}

// ── Pexels ───────────────────────────────────────────────────────────────────

interface PexelsPhoto {
  id: number; width: number; height: number; url: string; photographer: string; photographer_url: string;
  avg_color: string | null; alt: string | null; src: { original: string; large2x: string };
}

export function pexelsToCandidate(p: PexelsPhoto): Candidate {
  return {
    provider: 'pexels', providerAssetId: String(p.id), sourcePageUrl: p.url, originalUrl: p.src.original,
    downloadUrl: `${p.src.original}?auto=compress&cs=tinysrgb&w=2400`,
    width: p.width, height: p.height, mime: 'image/jpeg', description: p.alt || null,
    photographerName: p.photographer, photographerUrl: p.photographer_url,
    licenseCode: 'PEXELS', licenseName: 'Pexels License', licenseUrl: 'https://www.pexels.com/license/',
    requiresAttribution: true, hotlinkOnly: false,
  };
}

export async function searchPexels(fetchImpl: FetchLike, term: string, apiKey: string): Promise<Candidate[]> {
  const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(term)}&per_page=10&orientation=landscape`;
  const r = await fetchJson<{ photos: PexelsPhoto[] }>(fetchImpl, url, { Authorization: apiKey });
  return (r?.photos ?? []).map(pexelsToCandidate);
}

// ── Gathering ────────────────────────────────────────────────────────────────

export interface GatherOptions {
  fetchImpl: FetchLike;
  userAgent: string;
  perTarget: number;
  unsplashKey?: string;
  pexelsKey?: string;
  log?: (msg: string) => void;
}

/** Wikipedia lead image → Commons search → Unsplash → Pexels, stopping once enough ≥1600px images are found. */
export async function gatherCandidates(t: MediaTarget, o: GatherOptions): Promise<Candidate[]> {
  const headers = { 'User-Agent': o.userAgent, 'Api-User-Agent': o.userAgent };
  const found: Candidate[] = [];
  const enough = () => pickBest(found, o.perTarget).length >= o.perTarget;

  if (t.wikipediaEn) {
    const file = await wikipediaLeadFile(o.fetchImpl, t.wikipediaEn, headers);
    if (file) found.push(...(await commonsFiles(o.fetchImpl, [file], headers, 'wikipedia')));
  }
  for (const term of t.searchTerms) {
    if (enough()) break;
    found.push(...(await searchCommons(o.fetchImpl, term, headers)));
  }
  if (!enough() && o.unsplashKey) found.push(...(await searchUnsplash(o.fetchImpl, t.searchTerms[0]!, o.unsplashKey)));
  if (!enough() && o.pexelsKey) found.push(...(await searchPexels(o.fetchImpl, t.searchTerms[0]!, o.pexelsKey)));
  o.log?.(`  ${found.length} candidates, ${found.filter(meetsQuality).length} ≥ ${MIN_LONG_EDGE}px`);
  return pickBest(found, o.perTarget);
}

/** Storage key: <kind>/<slug>/<sha8>-<width>.<ext> */
export function storageKey(t: Pick<MediaTarget, 'kind' | 'slug'>, sha256: string, width: number, ext: 'webp' | 'avif'): string {
  return `${t.kind}/${t.slug}/${sha256.slice(0, 8)}-${width}.${ext}`;
}
