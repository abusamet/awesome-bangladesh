'use server';
import { z } from 'zod';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient, getProfile } from '@/lib/supabase/server';

/** Every moderation action re-checks the caller's role; RLS and table triggers enforce it again in the database. */
async function staff(form: FormData, adminOnly = false) {
  const locale = form.get('locale') === 'en' ? 'en' : 'bn';
  const { user, profile } = await getProfile();
  const ok = profile && (adminOnly ? profile.role === 'admin' : ['admin', 'moderator'].includes(profile.role));
  if (!user || !ok) redirect(`/${locale}/me?staff=0`);
  return { supabase: await createClient(), locale, back: (tab: string, msg = 'saved') => { revalidatePath('/', 'layout'); redirect(`/${locale}/admin?tab=${tab}&ok=${msg}`); } };
}
const fail = (locale: string, tab: string, e: { message: string }) => redirect(`/${locale}/admin?tab=${tab}&err=${encodeURIComponent(e.message.slice(0, 160))}`);

export async function reviewCampaign(form: FormData) {
  const { supabase, locale, back } = await staff(form, true);
  const p = z.object({ id: z.uuid(), decision: z.enum(['activate', 'reject']) }).parse(Object.fromEntries(form));
  const patch = p.decision === 'activate' ? { ngoab_verified: true, status: 'active' as const } : { ngoab_verified: false, status: 'rejected' as const };
  const { error } = await supabase.from('charity_campaigns').update(patch).eq('id', p.id);
  if (error) fail(locale, 'campaigns', error);
  back('campaigns');
}

export async function reviewLostFound(form: FormData) {
  const { supabase, locale, back } = await staff(form);
  const p = z.object({ id: z.uuid(), decision: z.enum(['open', 'rejected']) }).parse(Object.fromEntries(form));
  const { error } = await supabase.from('lost_and_found_items').update({ status: p.decision }).eq('id', p.id);
  if (error) fail(locale, 'lostfound', error);
  back('lostfound');
}

export async function addNisabRate(form: FormData) {
  const { supabase, locale, back } = await staff(form, true);
  const p = z.object({
    effective_date: z.iso.date(), gold: z.coerce.number().positive().max(1_000_000), silver: z.coerce.number().positive().max(100_000),
    source_name: z.string().trim().min(2).max(80), source_url: z.union([z.url({ protocol: /^https$/ }), z.literal('')]).optional(),
  }).safeParse(Object.fromEntries(form));
  if (!p.success) fail(locale, 'nisab', { message: 'Enter a date, both prices per gram, and a source.' });
  const v = p.data!;
  const { error } = await supabase.from('zakat_nisab_rates').upsert({ effective_date: v.effective_date, gold_22k_bdt_per_gram: v.gold, silver_22k_bdt_per_gram: v.silver, source_name: v.source_name, source_url: v.source_url || null }, { onConflict: 'effective_date' });
  if (error) fail(locale, 'nisab', error);
  back('nisab');
}

export async function reviewWiki(form: FormData) {
  const { supabase, locale, back } = await staff(form);
  const p = z.object({ id: z.uuid(), decision: z.enum(['reviewed', 'purge']), note: z.string().max(500).optional() }).parse(Object.fromEntries(form));
  const { error } = p.decision === 'purge'
    ? await supabase.from('wiki_politics_cache').delete().eq('id', p.id)
    : await supabase.from('wiki_politics_cache').update({ neutrality_status: 'reviewed', neutrality_notes: p.note || null }).eq('id', p.id);
  if (error) fail(locale, 'wiki', error);
  back('wiki');
}

export async function setVolunteerStatus(form: FormData) {
  const { supabase, locale, back } = await staff(form, true);
  const p = z.object({ id: z.uuid(), status: z.enum(['verified', 'suspended']), q: z.string().optional() }).parse(Object.fromEntries(form));
  const { error } = await supabase.from('volunteers').update({ status: p.status }).eq('id', p.id);
  if (error) fail(locale, 'volunteers', error);
  revalidatePath('/', 'layout');
  redirect(`/${locale}/admin?tab=volunteers&ok=saved${p.q ? `&q=${encodeURIComponent(p.q)}` : ''}`);
}

export async function setPostStatus(form: FormData) {
  const { supabase, locale, back } = await staff(form);
  const p = z.object({ id: z.uuid(), status: z.enum(['published', 'hidden', 'removed']) }).parse(Object.fromEntries(form));
  const { error } = await supabase.from('community_posts').update({ status: p.status }).eq('id', p.id);
  if (error) fail(locale, 'posts', error);
  back('posts');
}
