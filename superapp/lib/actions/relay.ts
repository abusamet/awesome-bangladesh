'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export type RelayState = { ok?: boolean; error?: string };

/** Private contact request: the recipient sees the message (and any contact the sender chose to share), never the other way round. */
export async function sendRelay(_: RelayState, form: FormData): Promise<RelayState> {
  const bn = form.get('locale') !== 'en';
  const t = (en: string, b: string) => (bn ? b : en);
  const p = z.object({
    target_kind: z.enum(['blood_donor', 'lost_found_item', 'volunteer']), target_id: z.uuid(),
    message: z.string().trim().min(5).max(500), requester_contact: z.string().trim().max(120).optional(), urgency: z.enum(['normal', 'urgent']).default('normal'),
  }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: t('Write a message of at least 5 characters.', 'কমপক্ষে ৫ অক্ষরের বার্তা লিখুন।') };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: t('Sign in to send a request.', 'অনুরোধ পাঠাতে সাইন ইন করুন।') };
  const { error } = await supabase.from('contact_relay_requests').insert({ ...p.data, requester_contact: p.data.requester_contact || null, requester_id: auth.user.id });
  if (error) {
    if (error.message.includes('yourself')) return { error: t('This is your own listing.', 'এটি আপনার নিজের তালিকা।') };
    if (error.message.includes('limit')) return { error: t('You have reached today’s limit of 10 requests.', 'আজকের ১০টি অনুরোধের সীমা শেষ।') };
    return { error: error.message };
  }
  revalidatePath('/', 'layout');
  return { ok: true };
}
