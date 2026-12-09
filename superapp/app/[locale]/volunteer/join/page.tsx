import type { Metadata } from 'next';
import Link from 'next/link';
import { tx, type Locale } from '@/lib/i18n';
import { requireUser } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { href } from '@/lib/modules';
import { JoinForm, type JoinDefaults } from './join-form';

export const metadata: Metadata = { title: 'Join the volunteer network' };

export default async function JoinPage({ params, searchParams }: PageProps<'/[locale]/volunteer/join'>) {
  const locale = (await params).locale as Locale;
  const sp = await searchParams;
  const refCode = typeof sp.ref === 'string' && /^ABD-\d{4}-[A-Z0-9]{6}$/.test(sp.ref) ? sp.ref : undefined;
  const { user, profile } = await requireUser(locale, `/${locale}/volunteer/join${refCode ? `?ref=${refCode}` : ''}`);
  const t = tx(locale);
  const supabase = await createClient();
  const { data: v } = await supabase.from('volunteers').select('*, volunteer_contacts(*)').eq('user_id', user.id).maybeSingle();
  const { data: ds } = await supabase.from('districts').select('id, slug');
  const slugOf = (id: number | null) => ds?.find((d) => d.id === id)?.slug;
  const c = v?.volunteer_contacts as Record<string, string | boolean | null> | null;
  const defaults: JoinDefaults = v ? {
    display_name: v.display_name, display_name_bn: v.display_name_bn, scope: v.scope, district: slugOf(v.district_id), upazila: v.upazila,
    country_code: v.country_code, city: v.city, home_district: slugOf(v.home_district_id), squad_role: v.squad_role, blood_group: v.blood_group, pledge: v.pledge,
    full_name: c?.full_name as string, phone_e164: c?.phone_e164 as string, whatsapp_e164: c?.whatsapp_e164 as string, email: c?.email as string, consent_contact: !!c?.consent_contact, show_on_wall: v.show_on_wall,
  } : { display_name: profile?.display_name ?? '', email: user.email };

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm font-semibold text-emerald-700"><Link href={href(locale, '/volunteer')}>{t('Volunteer', 'স্বেচ্ছাসেবক')}</Link></p>
      <h1 className="mt-1 text-3xl font-extrabold">{v ? t('Edit your volunteer profile', 'আপনার স্বেচ্ছাসেবক প্রোফাইল সম্পাদনা') : t('Join the volunteer network', 'স্বেচ্ছাসেবক নেটওয়ার্কে যোগ দিন')}</h1>
      {v && <p className="mt-1 font-mono text-sm text-ink/60" data-testid="member-id">{v.member_id}</p>}
      {refCode && !v && <p className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{t(`Invited by ${refCode}`, `${refCode} আপনাকে আমন্ত্রণ জানিয়েছেন`)}</p>}
      <p className="mb-6 mt-2 text-ink/65">{t('Your email is already verified, so you get your Member ID as soon as you submit.', 'আপনার ইমেইল যাচাই করা হয়েছে, তাই জমা দিলেই মেম্বার আইডি পাবেন।')}</p>
      <JoinForm locale={locale} defaults={defaults} refCode={refCode} editing={!!v} />
    </div>
  );
}
