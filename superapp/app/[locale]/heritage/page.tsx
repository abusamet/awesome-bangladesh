import type { Metadata } from 'next';
import Link from 'next/link';
import { Award } from 'lucide-react';
import { tx, type Locale } from '@/lib/i18n';
import { unescoSites, places, getDistrict } from '@/lib/geo';
import { href } from '@/lib/modules';
import { WikiSummary } from '@/components/wiki-summary';
import { MonthChips } from '@/components/month-chips';
import { PlaceCard } from '@/components/place-card';

export const metadata: Metadata = { title: 'UNESCO heritage of Bangladesh' };

export default async function HeritagePage({ params }: PageProps<'/[locale]/heritage'>) {
  const locale = (await params).locale as Locale;
  const t = tx(locale);
  const history = places.filter((p) => ['fort', 'palace', 'archaeological', 'religious'].includes(p.kind));
  return (
    <div className="space-y-10">
      <header>
        <h1 className="flex items-center gap-3 text-4xl font-black"><Award className="size-9 text-gold" />{t('World Heritage in Bangladesh', 'বাংলাদেশের বিশ্ব ঐতিহ্য')}</h1>
        <p className="mt-2 text-ink/65">{t('Bangladesh has three sites on the UNESCO World Heritage List.', 'ইউনেস্কোর বিশ্ব ঐতিহ্যের তালিকায় বাংলাদেশের তিনটি স্থান রয়েছে।')}</p>
      </header>
      {unescoSites().map((p) => {
        const d = getDistrict(p.district)!;
        return (
          <section key={p.slug} className="grid gap-4 lg:grid-cols-[360px_1fr]" data-testid={`unesco-${p.slug}`}>
            <div className="space-y-3">
              <PlaceCard locale={locale} place={p} className="min-h-56" />
              <div className="bento space-y-2 p-4 text-sm">
                <p>{t('Inscribed', 'অন্তর্ভুক্ত')}: <strong>{p.unescoYear}</strong> · <a className="text-emerald-700 underline" href={`https://whc.unesco.org/en/list/${p.unescoRef}`} target="_blank" rel="noreferrer">whc.unesco.org/en/list/{p.unescoRef}</a></p>
                <p>{t('District', 'জেলা')}: <Link href={href(locale, `/explore/${d.division}/${d.slug}`)} className="underline">{t(d.nameEn, d.nameBn)}</Link></p>
                <MonthChips locale={locale} months={p.bestMonths} />
              </div>
            </div>
            <WikiSummary locale={locale} en={p.wikipediaEn} bn={p.wikipediaBn} topic="history" />
          </section>
        );
      })}
      {history.length > 0 && <section><h2 className="mb-3 text-2xl font-extrabold">{t('More historic sites', 'আরও ঐতিহাসিক স্থান')}</h2><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{history.map((p) => <PlaceCard key={p.slug} locale={locale} place={p} />)}</div></section>}
    </div>
  );
}
