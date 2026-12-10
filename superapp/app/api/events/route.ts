import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient, supabaseConfigured } from '@/lib/supabase/server';

const Event = z.object({
  type: z.enum(['card_downloaded', 'caption_copied', 'share_facebook', 'share_x', 'share_whatsapp', 'share_native', 'wall_viewed', 'referral_landed']),
  cardId: z.uuid().optional(),
  ref: z.string().regex(/^ABD-[0-9]{4}-[A-Z0-9]{6}$/).optional(),
  sessionId: z.uuid().optional(),
  hashtags: z.array(z.string()).max(15).optional(),
});

// Best-effort edge rate limit: 60 events per minute per IP per server instance.
const hits = new Map<string, { n: number; at: number }>();
function limited(ip: string) {
  const now = Date.now(), h = hits.get(ip);
  if (!h || now - h.at > 60_000) { hits.set(ip, { n: 1, at: now }); return false; }
  h.n += 1;
  if (hits.size > 5000) hits.clear();
  return h.n > 60;
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
  if (limited(ip)) return NextResponse.json({ ok: false }, { status: 429 });
  const parsed = Event.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !supabaseConfigured()) return NextResponse.json({ ok: false }, { status: 400 });
  const e = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from('social_trend_events').insert({
    event_type: e.type, card_id: e.cardId ?? null, referrer_member_id: e.ref ?? null, anon_session_id: e.sessionId ?? null,
    hashtags: (e.hashtags ?? []).filter((t) => /^#[\p{L}\p{N}_]{2,50}$/u.test(t)),
  });
  return NextResponse.json({ ok: !error }, { status: error ? 400 : 200 });
}
