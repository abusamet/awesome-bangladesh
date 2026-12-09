import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

type TrendEvent = {
  event_type: 'registration_completed' | 'card_generated' | 'card_downloaded' | 'caption_copied' | 'share_facebook' | 'share_x' | 'share_whatsapp' | 'share_native' | 'wall_viewed' | 'referral_landed';
  card_id?: string | null; hashtags?: string[]; referrer_member_id?: string | null; district_id?: number | null; country_code?: string | null; anon_session_id?: string | null; volunteer_id?: string | null;
};

/** Server-side event write (privileged, so volunteer_id is kept). Never throws: analytics must not break a flow. */
export async function recordEvent(e: TrendEvent) {
  try { await createAdminClient().from('social_trend_events').insert(e); } catch { /* ignore */ }
}
