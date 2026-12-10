import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { CardVolunteer } from '@/lib/volunteer';

/** Maps a volunteers row (joined with districts) to the shape the card renderer needs. */
export async function loadCardVolunteer(supabase: SupabaseClient, filter: { user_id?: string; member_id?: string }) {
  let q = supabase.from('volunteers').select('id, member_id, display_name, display_name_bn, scope, squad_role, pledge, city, country_code, status, show_on_wall, avatar_path, blood_group, created_at, district:districts!volunteers_district_in_division(slug, name_en, name_bn), home:districts!volunteers_home_district_id_fkey(slug, name_en, name_bn)');
  if (filter.user_id) q = q.eq('user_id', filter.user_id);
  if (filter.member_id) q = q.eq('member_id', filter.member_id);
  const { data, error } = await q.maybeSingle();
  if (error || !data) return null;
  type D = { slug: string; name_en: string; name_bn: string } | null;
  const district = data.district as unknown as D, home = data.home as unknown as D;
  const card: CardVolunteer = {
    memberId: data.member_id, displayName: data.display_name, displayNameBn: data.display_name_bn, scope: data.scope, squadRole: data.squad_role,
    pledge: data.pledge, districtEn: district?.name_en ?? null, districtBn: district?.name_bn ?? null, city: data.city, countryCode: data.country_code,
    homeDistrictEn: home?.name_en ?? null, homeDistrictBn: home?.name_bn ?? null, verified: data.status === 'verified',
  };
  const avatarUrl = data.avatar_path ? supabase.storage.from('avatars').getPublicUrl(data.avatar_path).data.publicUrl : null;
  return { row: data, card, avatarUrl, districtSlug: district?.slug ?? null };
}
