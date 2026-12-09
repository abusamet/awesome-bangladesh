import 'server-only';
import { createClient, supabaseConfigured } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export type WikiLang = 'en' | 'bn';
export type WikiSummary = { lang: WikiLang; title: string; displayTitle: string; description: string | null; extract: string; thumbnail: string | null; url: string; revision: number | null; cached: boolean };
export type WikiArticle = WikiSummary & { html: string; sections: Array<{ id: string; title: string; level: number }> };
export type WikiTopic = 'constitution' | 'parliament' | 'constituency' | 'ministry' | 'election' | 'citizen_rights' | 'liberation_war' | 'ancient_bengal' | 'history' | 'geography' | 'river' | 'literature' | 'arts' | 'music' | 'sports' | 'food' | 'person' | 'place' | 'other';

const UA = process.env.MEDIA_USER_AGENT ?? 'AwesomeBangladeshApp/0.1 (https://github.com/abusamet/awesome-bangladesh)';
const api = (lang: WikiLang) => `https://${lang}.wikipedia.org/api/rest_v1`;
export const wikiUrl = (lang: WikiLang, title: string) => `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;

async function getJson<T>(url: string, revalidate = 86400): Promise<T | null> {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA, Accept: 'application/json' }, next: { revalidate }, signal: AbortSignal.timeout(6000) });
    return r.ok ? ((await r.json()) as T) : null;
  } catch { return null; }
}

/** Strip anything executable from Wikipedia HTML, keep text, links, tables, images. */
export function sanitizeWikiHtml(html: string, lang: WikiLang) {
  return html
    .replace(/<(script|style|iframe|object|embed|form|link|meta)[\s\S]*?(<\/\1>|\/?>)/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(href|src)\s*=\s*"javascript:[^"]*"/gi, '')
    .replace(/href="\.\/([^"#]+)(#[^"]*)?"/g, (_, t: string) => `href="__WIKI__/${lang}/${t}"`)
    .replace(/src="\/\//g, 'src="https://').replace(/srcset="[^"]*"/g, '')
    .replace(/<section[^>]*>/g, '<section>').replace(/\sdata-mw[\w-]*="[^"]*"/g, '').replace(/\sabout="[^"]*"/g, '').replace(/\stypeof="[^"]*"/g, '');
}

/** Summary from the cache (fresh) or live from the REST API; refreshes the cache with the service role. */
export async function getSummary(lang: WikiLang, title: string, topic: WikiTopic = 'other'): Promise<WikiSummary | null> {
  const key = title.replace(/ /g, '_');
  if (supabaseConfigured()) {
    const supabase = await createClient();
    const { data } = await supabase.from('wiki_politics_cache').select('title, description, extract, thumbnail_url, source_url, revision_id, expires_at').eq('lang', lang).eq('page_title', key).maybeSingle();
    if (data && new Date(data.expires_at) > new Date()) return { lang, title: key, displayTitle: data.title, description: data.description, extract: data.extract ?? '', thumbnail: data.thumbnail_url, url: data.source_url, revision: data.revision_id, cached: true };
  }
  const j = await getJson<{ title: string; displaytitle?: string; description?: string; extract: string; thumbnail?: { source: string }; content_urls?: { desktop: { page: string } }; revision?: string; type?: string }>(`${api(lang)}/page/summary/${encodeURIComponent(key)}`);
  if (!j || j.type === 'disambiguation' && !j.extract) return null;
  const s: WikiSummary = { lang, title: key, displayTitle: j.title, description: j.description ?? null, extract: j.extract, thumbnail: j.thumbnail?.source ?? null, url: j.content_urls?.desktop.page ?? wikiUrl(lang, key), revision: j.revision ? Number(j.revision) : null, cached: false };
  await cacheSummary(s, topic);
  return s;
}

async function cacheSummary(s: WikiSummary, topic: WikiTopic, html?: string) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  try {
    await createAdminClient().from('wiki_politics_cache').upsert({
      source: 'wikipedia', lang: s.lang, page_title: s.title, topic, title: s.displayTitle, description: s.description, extract: s.extract,
      thumbnail_url: s.thumbnail, source_url: s.url, revision_id: s.revision, fetched_at: new Date().toISOString(), expires_at: new Date(Date.now() + 7 * 864e5).toISOString(),
      ...(html ? { content_html: html } : {}),
    }, { onConflict: 'source,lang,page_title' });
  } catch { /* cache is best-effort */ }
}

export async function getArticle(lang: WikiLang, title: string, topic: WikiTopic = 'other'): Promise<WikiArticle | null> {
  const summary = await getSummary(lang, title, topic);
  if (!summary) return null;
  const raw = await (async () => {
    try {
      const r = await fetch(`${api(lang)}/page/html/${encodeURIComponent(summary.title)}`, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA }, next: { revalidate: 86400 }, signal: AbortSignal.timeout(8000) });
      return r.ok ? await r.text() : null;
    } catch { return null; }
  })();
  let html = raw ? sanitizeWikiHtml(raw.replace(/^[\s\S]*?<body[^>]*>/, '').replace(/<\/body>[\s\S]*$/, ''), lang) : '';
  if (!html && supabaseConfigured()) {
    const { data } = await (await createClient()).from('wiki_politics_cache').select('content_html').eq('lang', lang).eq('page_title', summary.title).maybeSingle();
    html = data?.content_html ?? '';
  } else if (html) await cacheSummary(summary, topic, html);
  const sections: WikiArticle['sections'] = [];
  html = html.replace(/<h([23])([^>]*)>([\s\S]*?)<\/h\1>/g, (_m, lvl: string, attrs: string, inner: string) => {
    const text = inner.replace(/<[^>]+>/g, '').trim();
    const id = (attrs.match(/id="([^"]+)"/)?.[1] ?? text).replace(/[^\p{L}\p{N}_-]/gu, '_');
    sections.push({ id, title: text, level: Number(lvl) });
    return `<h${lvl} id="${id}">${inner}</h${lvl}>`;
  });
  return { ...summary, html, sections };
}

export async function searchWiki(lang: WikiLang, q: string) {
  const j = await getJson<{ pages: Array<{ key: string; title: string; description?: string; excerpt?: string; thumbnail?: { url: string } }> }>(`${api(lang).replace('/api/rest_v1', '/w/rest.php/v1')}/search/page?q=${encodeURIComponent(q)}&limit=12`, 3600);
  return j?.pages ?? null;
}

/** Other-language title via langlinks (e.g. en "Sylhet" → bn "সিলেট"). */
export async function langLink(from: WikiLang, title: string): Promise<string | null> {
  const to = from === 'en' ? 'bn' : 'en';
  const j = await getJson<{ query?: { pages?: Record<string, { langlinks?: Array<{ '*': string }> }> } }>(`https://${from}.wikipedia.org/w/api.php?action=query&format=json&prop=langlinks&lllang=${to}&titles=${encodeURIComponent(title)}&origin=*`);
  const page = j?.query?.pages ? Object.values(j.query.pages)[0] : null;
  return page?.langlinks?.[0]?.['*']?.replace(/ /g, '_') ?? null;
}
