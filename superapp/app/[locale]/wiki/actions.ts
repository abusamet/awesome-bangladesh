'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

/** A signed-in reader flags a cached page as possibly non-neutral; it is hidden until a moderator reviews it. */
export type ReportState = { ok?: boolean; error?: string };
export async function reportNeutrality(_: ReportState, form: FormData): Promise<ReportState> {
  const p = z.object({ lang: z.enum(['en', 'bn']), title: z.string().min(1).max(300), reason: z.string().trim().min(10).max(500), locale: z.enum(['en', 'bn']) }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: form.get('locale') === 'en' ? 'Please explain the problem in at least 10 characters.' : 'কমপক্ষে ১০ অক্ষরে সমস্যাটি লিখুন।' };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: p.data.locale === 'en' ? 'Sign in to report.' : 'রিপোর্ট করতে সাইন ইন করুন।' };
  const { error } = await createAdminClient().from('wiki_politics_cache').update({
    neutrality_status: 'flagged', neutrality_notes: `[${new Date().toISOString()} ${auth.user.id}] ${p.data.reason}`,
  }).eq('lang', p.data.lang).eq('page_title', p.data.title);
  if (error) return { error: error.message };
  revalidatePath('/', 'layout');
  return { ok: true };
}
