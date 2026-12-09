'use server';
import { createClient } from '@/lib/supabase/server';
import { recordEvent } from '@/lib/server/events';
import { hasFile, reencodePhoto } from '@/lib/server/images';
import { FORMATS, TEMPLATES, type FormatKey } from '@/lib/volunteer';
import { siteUrl } from '@/lib/utils';

export type SavedCard = { id: string; url: string; pageUrl: string } | { error: string };

export async function saveCard(form: FormData): Promise<SavedCard> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: 'signed_out' };
  const { data: v } = await supabase.from('volunteers').select('id, member_id, pledge, district_id, country_code').eq('user_id', auth.user.id).maybeSingle();
  if (!v) return { error: 'not_a_volunteer' };

  const png = form.get('png');
  const template = String(form.get('template'));
  const format = String(form.get('format')) as FormatKey;
  const locale = form.get('locale') === 'en' ? 'en' : 'bn';
  const caption = String(form.get('caption') ?? '').slice(0, 2200);
  const hashtags = JSON.parse(String(form.get('hashtags') ?? '[]')) as string[];
  if (!hasFile(png) || png.type !== 'image/png' || png.size > 10 * 1024 * 1024) return { error: 'bad_png' };
  if (!TEMPLATES.some((t) => t.key === template) || !(format in FORMATS)) return { error: 'bad_template' };

  // New portrait chosen in the studio → replace the avatar (EXIF already gone; re-encoded again server-side).
  const photo = form.get('photo');
  if (hasFile(photo)) {
    const jpg = await reencodePhoto(photo).catch(() => null);
    if (jpg) {
      const path = `${auth.user.id}/avatar-${Date.now()}.jpg`;
      const up = await supabase.storage.from('avatars').upload(path, jpg, { contentType: 'image/jpeg' });
      if (!up.error) await supabase.from('volunteers').update({ avatar_path: path }).eq('id', v.id);
    }
  }

  const id = crypto.randomUUID();
  const path = `${auth.user.id}/${id}.png`;
  const up = await supabase.storage.from('photo-cards').upload(path, png, { contentType: 'image/png' });
  if (up.error) return { error: up.error.message };
  const url = supabase.storage.from('photo-cards').getPublicUrl(path).data.publicUrl;
  const { w, h } = FORMATS[format];
  const ins = await supabase.from('volunteer_photo_cards').insert({
    id, volunteer_id: v.id, template, format, width: w, height: h, locale, storage_path: path, public_url: url, caption,
    hashtags: hashtags.length ? hashtags : ['#AwesomeBangladesh', '#AmiBangladesh'], pledge_snapshot: v.pledge,
  });
  if (ins.error) { await supabase.storage.from('photo-cards').remove([path]); return { error: ins.error.message }; }
  await recordEvent({ event_type: 'card_generated', card_id: id, hashtags, district_id: v.district_id, country_code: v.country_code });
  return { id, url, pageUrl: `${siteUrl()}/${locale}/v/${v.member_id}` };
}
