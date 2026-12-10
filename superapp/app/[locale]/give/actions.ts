'use server';
import { z } from 'zod';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { configuredMethods, gateways, testMode, type Method } from '@/lib/payments';
import { geoIds } from '@/lib/data';
import { slugify, randomSlug } from '@/lib/utils';

export type GiveState = { error?: string };

export async function startDonation(_: GiveState, form: FormData): Promise<GiveState> {
  const bn = form.get('locale') !== 'en';
  const t = (en: string, b: string) => (bn ? b : en);
  const p = z.object({
    locale: z.enum(['bn', 'en']), campaign: z.uuid(), amount: z.coerce.number().min(10).max(10_000_000), method: z.enum(['bkash', 'nagad', 'sslcommerz', 'stripe', 'test']),
    name: z.string().trim().max(60).optional(), anonymous: z.literal('on').optional(), zakat: z.literal('on').optional(), email: z.union([z.email(), z.literal('')]).optional(),
  }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: t('Choose an amount of at least ৳10 and a payment method.', 'কমপক্ষে ৳১০ ও একটি পেমেন্ট মাধ্যম বেছে নিন।') };
  const v = p.data;
  const live = configuredMethods();
  if (v.method === 'test' ? !testMode() : !live.includes(v.method)) return { error: t('That payment method is not available.', 'এই পেমেন্ট মাধ্যমটি চালু নেই।') };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const { data: c } = await supabase.from('charity_campaigns').select('id, slug, title_en, title_bn, payment_methods, status').eq('id', v.campaign).single();
  if (!c || c.status !== 'active') return { error: t('This campaign is not accepting donations.', 'এই উদ্যোগে এখন দান নেওয়া হচ্ছে না।') };
  const method: Method = v.method === 'test' ? (c.payment_methods[0] as Method) : v.method;
  const row = {
    campaign_id: c.id, donor_id: auth.user?.id ?? null, donor_display_name: v.anonymous ? null : v.name || null, is_anonymous: !!v.anonymous, is_zakat: !!v.zakat,
    amount_bdt: Math.round(v.amount * 100) / 100, method, status: 'initiated' as const,
  };
  // Signed-in donors insert under RLS; guests are recorded by the server (donor_id stays empty).
  const db = auth.user ? supabase : createAdminClient();
  const { data: d, error } = await db.from('donations').insert(row).select('id').single();
  if (error) return { error: error.message.includes('Zakat') ? t('This campaign does not accept Zakat.', 'এই উদ্যোগ যাকাত নেয় না।') : error.message };

  if (v.method === 'test') redirect(`/${v.locale}/pay/test/${d.id}`);
  let url: string;
  try {
    url = (await gateways[method].start({ donationId: d.id, amountBdt: row.amount_bdt, campaignTitle: c.title_en, donorName: v.name || 'Donor', donorEmail: v.email || auth.user?.email || null, locale: v.locale })).redirectUrl;
  } catch (e) {
    await createAdminClient().from('donations').update({ status: 'failed' }).eq('id', d.id);
    return { error: t('The payment gateway did not respond. Please try again.', 'পেমেন্ট গেটওয়ে সাড়া দেয়নি। আবার চেষ্টা করুন।') + ` (${(e as Error).message})` };
  }
  redirect(url);
}

const Campaign = z.object({
  locale: z.enum(['bn', 'en']), organization_name: z.string().trim().min(2).max(140), ngoab_registration_no: z.string().trim().min(1).max(40),
  title_en: z.string().trim().min(5).max(140), title_bn: z.string().trim().min(3).max(140), summary_en: z.string().trim().min(10).max(400), summary_bn: z.string().trim().min(5).max(400),
  story_en: z.string().max(10000).optional(), story_bn: z.string().max(10000).optional(), category: z.string(), goal_bdt: z.coerce.number().min(1000).max(1e9),
  district: z.string().optional(), ends_on: z.union([z.iso.date(), z.literal('')]).optional(), is_zakat_eligible: z.literal('on').optional(),
});

export async function createCampaign(_: GiveState, form: FormData): Promise<GiveState> {
  const bn = form.get('locale') !== 'en';
  const p = Campaign.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: (bn ? 'এই ঘরগুলো ঠিক করুন: ' : 'Please fix: ') + [...new Set(p.error.issues.map((i) => String(i.path[0])))].join(', ') };
  const v = p.data;
  const methods = form.getAll('payment_methods').map(String).filter((m) => ['bkash', 'nagad', 'sslcommerz', 'stripe'].includes(m));
  if (!methods.length) return { error: bn ? 'অন্তত একটি পেমেন্ট মাধ্যম বেছে নিন।' : 'Choose at least one payment method.' };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/${v.locale}/sign-in?next=/${v.locale}/give/new`);
  const district = v.district ? (await geoIds()).district.get(v.district)?.id ?? null : null;
  const slug = `${slugify(v.title_en).slice(0, 50) || 'campaign'}-${randomSlug().slice(0, 5)}`;
  const { error } = await supabase.from('charity_campaigns').insert({
    slug, organizer_id: auth.user.id, organization_name: v.organization_name, ngoab_registration_no: v.ngoab_registration_no, title_en: v.title_en, title_bn: v.title_bn,
    summary_en: v.summary_en, summary_bn: v.summary_bn, story_en: v.story_en || null, story_bn: v.story_bn || null, category: v.category,
    is_zakat_eligible: v.category === 'zakat_fund' || !!v.is_zakat_eligible, goal_bdt: v.goal_bdt, district_id: district, ends_on: v.ends_on || null,
    payment_methods: methods, status: 'pending_review',
  });
  if (error) return { error: error.message };
  revalidatePath('/', 'layout');
  redirect(`/${v.locale}/give/${slug}?submitted=1`);
}
