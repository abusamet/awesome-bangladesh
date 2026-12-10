import type { Metadata } from 'next';
import { Droplet, CheckCircle2, Clock } from 'lucide-react';
import { tx, dateFmt, type Locale } from '@/lib/i18n';
import { createClient, getUser } from '@/lib/supabase/server';
import { BLOOD_GROUPS } from '@/lib/volunteer';
import { districts } from '@/lib/geo';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/form';
import { RelayButton } from '@/components/relay-button';
import { DonorForm } from './donor-form';
import { removeDonor } from './actions';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Blood donors' };

type Donor = { donor_id: string; display_name: string; blood_group: string; district_name_en: string; district_name_bn: string; upazila: string | null; eligible: boolean; last_donated_on: string | null };

export default async function BloodPage({ params, searchParams }: PageProps<'/[locale]/blood'>) {
  const locale = (await params).locale as Locale;
  const sp = await searchParams;
  const t = tx(locale);
  const group = typeof sp.group === 'string' && (BLOOD_GROUPS as readonly string[]).includes(sp.group) ? sp.group : null;
  const district = typeof sp.district === 'string' && districts.some((d) => d.slug === sp.district) ? sp.district : null;
  const upazila = typeof sp.upazila === 'string' && sp.upazila.trim() ? sp.upazila.trim() : null;
  const supabase = await createClient();
  const user = await getUser();
  const [res, mine] = await Promise.all([
    group && district ? supabase.rpc('search_blood_donors', { p_group: group, p_district: district, p_upazila: upazila, p_limit: 50 }) : Promise.resolve({ data: null, error: null }),
    user ? supabase.from('blood_donors').select('display_name, blood_group, upazila, last_donated_on, is_available, district:districts(slug)').eq('user_id', user.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const donors = (res.data ?? []) as Donor[];
  const me = mine.data as { display_name: string; blood_group: string; upazila: string | null; last_donated_on: string | null; is_available: boolean; district: { slug: string } | null } | null;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="flex items-center gap-2 text-3xl font-extrabold"><Droplet className="size-7 text-crimson-700" />{t('Find blood donors', 'রক্তদাতা খুঁজুন')}</h1>
        <p className="text-ink/60">{t('Donors’ phone numbers are never shown. Send a private request and they reply to you.', 'রক্তদাতাদের ফোন নম্বর দেখানো হয় না। গোপন অনুরোধ পাঠান, তাঁরা আপনাকে উত্তর দেবেন।')}</p>
      </header>
      <form className="bento grid gap-3 p-4 sm:grid-cols-4" role="search">
        <Select name="group" required defaultValue={group ?? ''} data-testid="blood-q-group"><option value="">{t('Blood group', 'রক্তের গ্রুপ')}</option>{BLOOD_GROUPS.map((g) => <option key={g}>{g}</option>)}</Select>
        <Select name="district" required defaultValue={district ?? ''} data-testid="blood-q-district"><option value="">{t('District', 'জেলা')}</option>{[...districts].sort((a, b) => a.nameEn.localeCompare(b.nameEn)).map((d) => <option key={d.slug} value={d.slug}>{t(d.nameEn, d.nameBn)}</option>)}</Select>
        <Input name="upazila" defaultValue={upazila ?? ''} placeholder={t('Upazila (optional)', 'উপজেলা (ঐচ্ছিক)')} />
        <Button type="submit" variant="crimson" data-testid="blood-search">{t('Search', 'খুঁজুন')}</Button>
      </form>
      {group && district && (
        <section data-testid="blood-results">
          <h2 className="mb-3 font-bold">{t(`${donors.length} donors found`, `${donors.length} জন রক্তদাতা পাওয়া গেছে`)}</h2>
          {donors.length === 0 ? (
            <p className="bento p-4 text-sm">{t('No donors listed here yet. Call 16263 (Health line) or try a nearby district.', 'এখানে এখনো কোনো রক্তদাতা নেই। ১৬২৬৩-এ কল করুন বা কাছের জেলায় খুঁজুন।')}</p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {donors.map((d) => (
                <li key={d.donor_id} className="bento flex items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 font-bold"><span className="rounded-lg bg-crimson-700 px-2 py-0.5 text-sm text-white">{d.blood_group}</span><span className="truncate">{d.display_name}</span></p>
                    <p className="text-xs text-ink/55">{t(d.district_name_en, d.district_name_bn)}{d.upazila ? ` · ${d.upazila}` : ''}</p>
                    <p className="mt-1 flex items-center gap-1 text-xs">{d.eligible ? <><CheckCircle2 className="size-3.5 text-emerald-700" />{t('Eligible now', 'এখন দিতে পারবেন')}</> : <><Clock className="size-3.5 text-amber-700" />{t('Donated', 'দিয়েছেন')} {d.last_donated_on && dateFmt(locale, d.last_donated_on)}</>}</p>
                  </div>
                  <RelayButton locale={locale} kind="blood_donor" id={d.donor_id} signedIn={!!user} label={t('Request', 'অনুরোধ')} urgentDefault />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <section id="register" className="bento scroll-mt-20 p-5">
        <h2 className="mb-1 text-xl font-bold">{me ? t('Your donor profile', 'আপনার রক্তদাতা প্রোফাইল') : t('Become a donor', 'রক্তদাতা হোন')}</h2>
        <p className="mb-4 text-sm text-ink/60">{t('You choose when you are available. Requests arrive in My account.', 'কখন প্রস্তুত তা আপনি ঠিক করবেন। অনুরোধ আসবে আমার অ্যাকাউন্টে।')}</p>
        {user ? (
          <>
            <DonorForm locale={locale} d={me ? { ...me, district: me.district?.slug } : {}} />
            {me && <form action={removeDonor} className="mt-3"><Button variant="ghost" size="sm" className="text-crimson-700">{t('Remove me from the donor list', 'রক্তদাতা তালিকা থেকে সরান')}</Button></form>}
          </>
        ) : <Link href={`/${locale}/sign-in?next=/${locale}/blood%23register`} className="font-semibold text-emerald-700 underline">{t('Sign in to register as a donor', 'রক্তদাতা হতে সাইন ইন করুন')}</Link>}
      </section>
    </div>
  );
}
