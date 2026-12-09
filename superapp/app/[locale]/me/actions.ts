'use server';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export async function updateProfile(form: FormData) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;
  const slug = String(form.get('home_district') ?? '');
  const { data: d } = slug ? await supabase.from('districts').select('id').eq('slug', slug).maybeSingle() : { data: null };
  const name = String(form.get('display_name') ?? '').trim();
  await supabase.from('profiles').update({
    display_name: name.length >= 2 ? name.slice(0, 60) : null,
    preferred_locale: form.get('preferred_locale') === 'en' ? 'en' : 'bn',
    home_district_id: d?.id ?? null,
  }).eq('id', auth.user.id);
  revalidatePath('/', 'layout');
}

export async function answerRelay(form: FormData) {
  const supabase = await createClient();
  const status = form.get('status') === 'accepted' ? 'accepted' : 'declined';
  await supabase.from('contact_relay_requests').update({ status }).eq('id', String(form.get('id')));
  revalidatePath('/', 'layout');
}
