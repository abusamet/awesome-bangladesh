import 'server-only';
import { createClient, supabaseConfigured } from '@/lib/supabase/server';

export type TrendStats = {
  volunteers_total: number; volunteers_domestic: number; volunteers_abroad: number;
  districts_covered: number; countries_covered: number; cards_last_24h: number; shares_last_24h: number;
  top_hashtags_7d: Array<{ tag: string; count: number }>;
};

export async function getTrendStats(): Promise<TrendStats | null> {
  if (!supabaseConfigured()) return null;
  const supabase = await createClient();
  const { data } = await supabase.rpc('get_trend_stats');
  return (data as TrendStats) ?? null;
}

export type Media = {
  id: string; webp_url: string | null; original_url: string; alt_en: string; alt_bn: string; caption_en: string | null; caption_bn: string | null;
  attribution_text: string | null; license_name: string; license_url: string | null; source_page_url: string; output_width: number | null; output_height: number | null; dominant_color: string | null;
};

/** Optimised photos for a division, district or place (filled by `npm run media:seed`). */
export async function getMedia(target: 'division' | 'district' | 'place', slug: string, limit = 8): Promise<Media[]> {
  if (!supabaseConfigured()) return [];
  const supabase = await createClient();
  const table = target === 'division' ? 'divisions' : target === 'district' ? 'districts' : 'places';
  const { data: row } = await supabase.from(table).select('id').eq('slug', slug).maybeSingle();
  if (!row) return [];
  const { data } = await supabase.from('media_assets')
    .select('id, webp_url, original_url, alt_en, alt_bn, caption_en, caption_bn, attribution_text, license_name, license_url, source_page_url, output_width, output_height, dominant_color')
    .eq(`${target}_id`, row.id).eq('status', 'active').not('webp_url', 'is', null)
    .order('is_primary', { ascending: false }).order('sort_order').limit(limit);
  return (data as Media[]) ?? [];
}

/** smallint ids of reference rows, needed when writing foreign keys. */
export async function geoIds() {
  const supabase = await createClient();
  const [{ data: dv }, { data: ds }] = await Promise.all([
    supabase.from('divisions').select('id, slug'),
    supabase.from('districts').select('id, slug, division_id'),
  ]);
  return {
    division: new Map((dv ?? []).map((r) => [r.slug as string, r.id as number])),
    district: new Map((ds ?? []).map((r) => [r.slug as string, { id: r.id as number, division_id: r.division_id as number }])),
    districtById: new Map((ds ?? []).map((r) => [r.id as number, r.slug as string])),
  };
}
