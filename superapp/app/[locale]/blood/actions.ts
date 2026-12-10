'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { geoIds } from '@/lib/data';
import { BLOOD_GROUPS } from '@/lib/volunteer';

export type DonorState = { ok?: boolean; error?: string };

export async function saveDonor(_: DonorState, form: FormData): Promise<DonorState> {
  const bn = form.get('locale') !== 'en';
  const p = z.object({
    display_name: z.string().trim().min(2).max(60), blood_group: z.enum(BLOOD_GROUPS), district: z.string().min(2), upazila: z.string().trim().max(80).optional(),
    last_donated_on: z.union([z.iso.date(), z.literal('')]).optional(), is_available: z.literal('on').optional(),
  }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: bn ? 'নাম, রক্তের গ্রুপ ও জেলা দিন।' : 'Give your name, blood group and district.' };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: bn ? 'সাইন ইন করুন।' : 'Please sign in.' };
  const d = (await geoIds()).district.get(p.data.district);
  if (!d) return { error: bn ? 'জেলা বেছে নিন।' : 'Choose a district.' };
  if (p.data.last_donated_on && p.data.last_donated_on > new Date().toISOString().slice(0, 10)) return { error: bn ? 'শেষ দানের তারিখ ভবিষ্যতে হতে পারে না।' : 'Last donation cannot be in the future.' };
  const { error } = await supabase.from('blood_donors').upsert({
    user_id: auth.user.id, display_name: p.data.display_name, blood_group: p.data.blood_group, district_id: d.id, upazila: p.data.upazila || null,
    last_donated_on: p.data.last_donated_on || null, is_available: p.data.is_available === 'on',
  }, { onConflict: 'user_id' });
  if (error) return { error: error.message };
  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function removeDonor() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (auth.user) await supabase.from('blood_donors').delete().eq('user_id', auth.user.id);
  revalidatePath('/', 'layout');
}
