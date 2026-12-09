import { NextResponse, type NextRequest } from 'next/server';
import { createClient, supabaseConfigured } from '@/lib/supabase/server';
import { districts, divisions, places } from '@/lib/geo';
import { isLocale } from '@/lib/i18n';

type Row = { kind: string; slug: string; title_en: string | null; title_bn: string | null; subtitle_en: string | null; subtitle_bn: string | null };

function hrefFor(locale: string, r: Row) {
  switch (r.kind) {
    case 'division': return `/${locale}/explore/${r.slug}`;
    case 'district': { const d = districts.find((x) => x.slug === r.slug); return `/${locale}/explore/${d?.division}/${r.slug}`; }
    case 'place': return `/${locale}/places/${r.slug}`;
    case 'campaign': return `/${locale}/give/${r.slug}`;
    case 'wiki': { const [lang, title] = r.slug.split(':'); return `/${locale}/wiki/${lang}/${encodeURIComponent(title)}`; }
    default: return `/${locale}`;
  }
}

/** Offline fallback (no Supabase): match the static reference data. */
function localSearch(q: string): Row[] {
  const n = q.toLowerCase();
  const m = (s: string[]) => s.some((x) => x.toLowerCase().includes(n));
  return [
    ...divisions.filter((d) => m([d.nameEn, d.nameBn, ...d.aliases])).map((d) => ({ kind: 'division', slug: d.slug, title_en: d.nameEn, title_bn: d.nameBn, subtitle_en: 'Division', subtitle_bn: 'বিভাগ' })),
    ...districts.filter((d) => m([d.nameEn, d.nameBn, ...d.aliases])).map((d) => ({ kind: 'district', slug: d.slug, title_en: d.nameEn, title_bn: d.nameBn, subtitle_en: 'District', subtitle_bn: 'জেলা' })),
    ...places.filter((p) => m([p.nameEn, p.nameBn])).map((p) => ({ kind: 'place', slug: p.slug, title_en: p.nameEn, title_bn: p.nameBn, subtitle_en: p.district, subtitle_bn: p.district })),
  ].slice(0, 20);
}

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 80);
  const lp = req.nextUrl.searchParams.get('locale');
  const locale = isLocale(lp) ? lp : 'bn';
  if (q.length < 2) return NextResponse.json({ results: [] });
  let rows: Row[] = [];
  if (supabaseConfigured()) {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc('search_all', { q, p_limit: 20 });
    rows = error ? localSearch(q) : (data as Row[]);
  } else rows = localSearch(q);
  return NextResponse.json({ results: rows.map((r) => ({ ...r, href: hrefFor(locale, r) })) }, { headers: { 'Cache-Control': 'public, max-age=60' } });
}
