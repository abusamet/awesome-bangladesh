'use server';
import { z } from 'zod';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { geoIds } from '@/lib/data';

export type PostState = { error?: string };

export async function createPost(_: PostState, form: FormData): Promise<PostState> {
  const bn = form.get('locale') !== 'en';
  const t = (en: string, b: string) => (bn ? b : en);
  const p = z.object({
    locale: z.enum(['bn', 'en']), kind: z.enum(['discussion', 'question', 'travel_buddy', 'event', 'local_alert']),
    title: z.string().trim().min(4).max(140), body: z.string().trim().min(1).max(5000),
    where: z.enum(['district', 'abroad']), district: z.string().optional(), country_code: z.string().optional(),
    event_starts_at: z.string().optional(), event_venue: z.string().max(200).optional(), travel_from: z.string().optional(), travel_to: z.string().optional(),
  }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: t('Add a title (4+ characters) and a message.', 'শিরোনাম (৪+ অক্ষর) ও বার্তা দিন।') };
  const v = p.data;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/${v.locale}/sign-in?next=/${v.locale}/community`);
  const row: Record<string, unknown> = { author_id: auth.user.id, kind: v.kind, title: v.title, body: v.body, locale: v.locale };
  if (v.where === 'district') {
    const d = v.district ? (await geoIds()).district.get(v.district) : undefined;
    if (!d) return { error: t('Choose a district.', 'জেলা বেছে নিন।') };
    row.district_id = d.id;
  } else {
    if (!v.country_code || !/^[A-Z]{2}$/.test(v.country_code)) return { error: t('Choose a country.', 'দেশ বেছে নিন।') };
    row.country_code = v.country_code;
  }
  if (v.kind === 'event') {
    if (!v.event_starts_at) return { error: t('Events need a date and time.', 'ইভেন্টে তারিখ ও সময় লাগবে।') };
    row.event_starts_at = new Date(`${v.event_starts_at}:00+06:00`).toISOString(); row.event_venue = v.event_venue || null;
  }
  if (v.kind === 'travel_buddy') {
    if (!v.travel_from || !v.travel_to || v.travel_to < v.travel_from) return { error: t('Give your travel dates.', 'ভ্রমণের তারিখ দিন।') };
    row.travel_from = v.travel_from; row.travel_to = v.travel_to;
  }
  const { data, error } = await supabase.from('community_posts').insert(row).select('id').single();
  if (error) return { error: error.message };
  revalidatePath(`/${v.locale}/community`);
  redirect(`/${v.locale}/community/${data.id}`);
}

export async function reply(_: PostState, form: FormData): Promise<PostState> {
  const body = String(form.get('body') ?? '').trim();
  const postId = String(form.get('post_id'));
  if (!body) return { error: form.get('locale') === 'en' ? 'Write a reply.' : 'উত্তর লিখুন।' };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: 'Sign in' };
  const { error } = await supabase.from('community_replies').insert({ post_id: postId, author_id: auth.user.id, body: body.slice(0, 2000) });
  if (error) return { error: error.message };
  revalidatePath(`/${form.get('locale')}/community/${postId}`);
  return {};
}

export async function hidePost(form: FormData) {
  const supabase = await createClient();
  await supabase.from('community_posts').update({ status: 'hidden' }).eq('id', String(form.get('id')));
  redirect(`/${form.get('locale') === 'en' ? 'en' : 'bn'}/community`);
}
