import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BadgeCheck, ArrowLeft, Clock, HeartHandshake } from 'lucide-react';
import { tx, bdt, dateFmt, numberFmt, type Locale } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import { href } from '@/lib/modules';
import { CATEGORIES } from '@/lib/give';
import { configuredMethods, testMode } from '@/lib/payments';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/give/campaign-card';
import { DonateForm } from '@/components/give/donate-form';

export async function generateMetadata({ params }: PageProps<'/[locale]/give/[slug]'>): Promise<Metadata> {
  const { locale, slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from('charity_campaigns').select('title_en, title_bn, summary_en, summary_bn').eq('slug', slug).maybeSingle();
  if (!data) return { title: 'Campaign' };
  return { title: locale === 'en' ? data.title_en : data.title_bn, description: locale === 'en' ? data.summary_en : data.summary_bn };
}

export default async function CampaignPage({ params, searchParams }: PageProps<'/[locale]/give/[slug]'>) {
  const { locale: l, slug } = await params;
  const locale = l as Locale;
  const sp = await searchParams;
  const t = tx(locale);
  const supabase = await createClient();
  const [{ data: c }, { data: auth }] = await Promise.all([
    supabase.from('charity_campaigns').select('*, district:districts(name_en, name_bn)').eq('slug', slug).maybeSingle(),
    supabase.auth.getUser(),
  ]);
  if (!c) notFound();
  const { data: sup } = await supabase.rpc('get_campaign_supporters', { p_slug: slug, p_limit: 20 });
  const supporters = (sup ?? []) as Array<{ name: string; amount_bdt: number; is_zakat: boolean; donated_at: string }>;
  const live = configuredMethods();
  const methods = (c.payment_methods as string[]).filter((m) => (live as string[]).includes(m));
  const cat = CATEGORIES.find((x) => x[0] === c.category);
  const district = c.district as { name_en: string; name_bn: string } | null;
  const zakatAmount = typeof sp.zakat === 'string' ? Number(sp.zakat) : undefined;
  const ended = c.ends_on && new Date(c.ends_on) < new Date(new Date().toDateString());
  const story = t(c.story_en ?? '', c.story_bn ?? '') || t(c.story_bn ?? '', c.story_en ?? '');

  return (
    <div className="space-y-6">
      <Link href={href(locale, '/give')} className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700"><ArrowLeft className="size-4" />{t('All campaigns', 'সব উদ্যোগ')}</Link>
      {sp.status === 'succeeded' && <p className="rounded-xl bg-emerald-50 p-4 font-semibold text-emerald-800" data-testid="donation-thanks"><HeartHandshake className="mr-2 inline size-5" />{t('Thank you! Your donation was received.', 'ধন্যবাদ! আপনার দান গ্রহণ করা হয়েছে।')}</p>}
      {(sp.status === 'failed' || sp.status === 'cancelled') && <p className="rounded-xl bg-crimson-50 p-4 font-semibold text-crimson-700" data-testid="donation-failed">{t('The payment did not complete. You have not been charged.', 'পেমেন্ট সম্পন্ন হয়নি। আপনার কাছ থেকে টাকা কাটা হয়নি।')}</p>}
      {sp.submitted === '1' && <p className="rounded-xl bg-amber-50 p-4 text-amber-900" data-testid="campaign-submitted">{t('Submitted. Our team will check the NGOAB registration before the campaign goes live. You can see its status in My account.', 'জমা হয়েছে। এনজিওবি নিবন্ধন যাচাইয়ের পর উদ্যোগটি চালু হবে। অবস্থা দেখতে পাবেন আমার অ্যাকাউন্টে।')}</p>}
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <article className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {cat && <Badge>{t(cat[1], cat[2])}</Badge>}
            {c.is_zakat_eligible && <Badge tone="emerald">{t('Zakat eligible', 'যাকাত গ্রহণযোগ্য')}</Badge>}
            {c.status !== 'active' && <Badge tone="crimson" data-testid="campaign-status">{t(`Status: ${c.status.replace('_', ' ')}`, `অবস্থা: ${c.status === 'pending_review' ? 'যাচাই চলছে' : c.status}`)}</Badge>}
          </div>
          <h1 className="text-3xl font-extrabold leading-tight">{t(c.title_en, c.title_bn)}</h1>
          <p className="text-lg text-ink/70">{t(c.summary_en, c.summary_bn)}</p>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink/60">
            <span className="flex items-center gap-1 font-semibold text-ink">{c.organization_name}{c.ngoab_verified && <BadgeCheck className="size-4 text-emerald-700" />}</span>
            {c.ngoab_registration_no && <span>{t(`NGOAB reg. ${c.ngoab_registration_no}`, `এনজিওবি নিবন্ধন ${c.ngoab_registration_no}`)}</span>}
            {district && <span>{t(district.name_en, district.name_bn)}</span>}
            {c.ends_on && <span className="flex items-center gap-1"><Clock className="size-3.5" />{t(`Ends ${dateFmt(locale, c.ends_on)}`, `শেষ ${dateFmt(locale, c.ends_on)}`)}</span>}
          </p>
          {story && <div className="bento whitespace-pre-line p-5 leading-relaxed">{story}</div>}
          <section className="bento p-5">
            <h2 className="mb-3 font-bold">{t('Recent supporters', 'সাম্প্রতিক দাতা')}</h2>
            {!supporters?.length ? <p className="text-sm text-ink/60">{t('Be the first to give.', 'প্রথম দাতা হোন।')}</p> : (
              <ul className="divide-y divide-ink/5" data-testid="supporters">
                {supporters.map((s, i) => (
                  <li key={i} className="flex items-center justify-between py-2 text-sm">
                    <span>{s.name === 'Anonymous' ? t('Anonymous', 'নাম প্রকাশে অনিচ্ছুক') : s.name}{s.is_zakat && <Badge tone="emerald" className="ml-2">{t('Zakat', 'যাকাত')}</Badge>}</span>
                    <span className="font-semibold">{bdt(locale, Number(s.amount_bdt))}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </article>
        <aside className="space-y-4">
          <div className="bento space-y-3 p-5 lg:sticky lg:top-20">
            <p className="text-2xl font-extrabold" data-testid="campaign-raised">{bdt(locale, Number(c.raised_bdt))}</p>
            <p className="-mt-2 text-sm text-ink/60">{t(`raised of ${bdt(locale, Number(c.goal_bdt))} · ${c.donor_count} donors`, `সংগৃহীত, লক্ষ্য ${bdt(locale, Number(c.goal_bdt))} · ${numberFmt(locale, c.donor_count)} জন দাতা`)}</p>
            <Progress raised={Number(c.raised_bdt)} goal={Number(c.goal_bdt)} />
            <hr className="border-ink/10" />
            {c.status === 'active' && !ended ? (
              <DonateForm locale={locale} campaignId={c.id} methods={methods} test={testMode()} zakatOk={c.is_zakat_eligible} signedIn={!!auth.user} defaultZakat={c.is_zakat_eligible && zakatAmount && zakatAmount >= 10 ? zakatAmount : undefined} />
            ) : (
              <p className="text-sm text-ink/65">{ended ? t('This campaign has ended.', 'এই উদ্যোগ শেষ হয়েছে।') : t('Donations open once the campaign is verified.', 'যাচাইয়ের পর দান নেওয়া শুরু হবে।')}</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
