import type { Metadata } from 'next';
import { tx, type Locale } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import { ZakatCalculator } from '@/components/zakat-calculator';

export const metadata: Metadata = { title: 'Zakat calculator' };

export default async function ZakatPage({ params }: PageProps<'/[locale]/zakat'>) {
  const locale = (await params).locale as Locale;
  const t = tx(locale);
  const supabase = await createClient();
  const [{ data: rate }, { data: campaigns }] = await Promise.all([
    supabase.from('zakat_nisab_rates').select('effective_date, gold_22k_bdt_per_gram, silver_22k_bdt_per_gram, source_name, source_url').order('effective_date', { ascending: false }).limit(1).maybeSingle(),
    supabase.from('charity_campaigns').select('slug, title_en, title_bn, organization_name').eq('status', 'active').eq('is_zakat_eligible', true).order('created_at', { ascending: false }).limit(6),
  ]);
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-extrabold">{t('Zakat calculator', 'যাকাত ক্যালকুলেটর')}</h1>
        <p className="text-ink/60">{t('Add up what you own, subtract what you owe now, and compare with the nisab. Zakat is 2.5% of the total. Everything stays on your device.', 'আপনার সম্পদ যোগ করুন, এখনকার দেনা বাদ দিন, তারপর নিসাবের সাথে তুলনা করুন। যাকাত মোটের ২.৫%। সব হিসাব আপনার ডিভাইসেই থাকে।')}</p>
      </header>
      <ZakatCalculator locale={locale} rate={rate ? { ...rate, gold_22k_bdt_per_gram: Number(rate.gold_22k_bdt_per_gram), silver_22k_bdt_per_gram: Number(rate.silver_22k_bdt_per_gram) } : null} campaigns={campaigns ?? []} />
    </div>
  );
}
