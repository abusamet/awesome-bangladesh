import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck, Calculator, Plus } from 'lucide-react';
import { tx, type Locale } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import { href } from '@/lib/modules';
import { CATEGORIES } from '@/lib/give';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CampaignCard, type CampaignRow } from '@/components/give/campaign-card';

export const metadata: Metadata = { title: 'Give' };

export default async function GivePage({ params, searchParams }: PageProps<'/[locale]/give'>) {
  const locale = (await params).locale as Locale;
  const sp = await searchParams;
  const t = tx(locale);
  const cat = typeof sp.category === 'string' ? sp.category : null;
  const zakat = sp.zakat === '1';
  const supabase = await createClient();
  let q = supabase.from('charity_campaigns').select('*').eq('status', 'active').order('created_at', { ascending: false });
  if (cat) q = q.eq('category', cat);
  if (zakat) q = q.eq('is_zakat_eligible', true);
  const { data } = await q;
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">{t('Give', 'দান করুন')}</h1>
          <p className="flex items-center gap-1.5 text-ink/60"><ShieldCheck className="size-4 text-emerald-700" />{t('Only organisations verified with the NGO Affairs Bureau (NGOAB) can collect money here.', 'শুধু এনজিও বিষয়ক ব্যুরো (এনজিওবি) যাচাইকৃত প্রতিষ্ঠান এখানে অর্থ সংগ্রহ করতে পারে।')}</p>
        </div>
        <div className="flex gap-2">
          <Link href={href(locale, '/zakat')} className={buttonVariants({ variant: 'outline' })}><Calculator />{t('Zakat calculator', 'যাকাত ক্যালকুলেটর')}</Link>
          <Link href={href(locale, '/give/new')} className={buttonVariants({ variant: 'soft' })} data-testid="start-campaign"><Plus />{t('Start a campaign', 'উদ্যোগ শুরু করুন')}</Link>
        </div>
      </header>
      <nav className="flex gap-2 overflow-x-auto pb-1 text-sm font-semibold">
        <Link href={href(locale, '/give')} className={cn('shrink-0 rounded-full px-3 py-1.5 ring-1 ring-ink/10', !cat && !zakat && 'bg-ink text-white')}>{t('All', 'সব')}</Link>
        <Link href={href(locale, '/give?zakat=1')} className={cn('shrink-0 rounded-full px-3 py-1.5 ring-1 ring-ink/10', zakat && 'bg-ink text-white')}>{t('Zakat eligible', 'যাকাত গ্রহণযোগ্য')}</Link>
        {CATEGORIES.map(([k, en, bn]) => <Link key={k} href={href(locale, `/give?category=${k}`)} className={cn('shrink-0 rounded-full px-3 py-1.5 ring-1 ring-ink/10', cat === k && 'bg-ink text-white')}>{t(en, bn)}</Link>)}
      </nav>
      {sp.payment === 'failed' && <p className="rounded-xl bg-crimson-50 p-3 text-crimson-700">{t('The payment did not complete.', 'পেমেন্ট সম্পন্ন হয়নি।')}</p>}
      {!data?.length ? <p className="bento p-6 text-center text-ink/60">{t('No verified campaigns are live right now.', 'এই মুহূর্তে কোনো যাচাইকৃত উদ্যোগ চালু নেই।')}</p> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{(data as CampaignRow[]).map((c) => <CampaignCard key={c.id} locale={locale} c={c} />)}</div>
      )}
    </div>
  );
}
