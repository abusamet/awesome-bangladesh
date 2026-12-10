import type { Metadata } from 'next';
import Link from 'next/link';
import { Award } from 'lucide-react';
import { tx, numberFmt, type Locale } from '@/lib/i18n';
import { divisions, districtsOf, unescoSites, divisionTone, places } from '@/lib/geo';
import { href } from '@/lib/modules';
import { PlaceCard } from '@/components/place-card';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Explore 64 districts' };

export default async function ExplorePage({ params }: PageProps<'/[locale]/explore'>) {
  const locale = (await params).locale as Locale;
  const t = tx(locale);
  const n = (x: number) => numberFmt(locale, x);
  return (
    <div className="space-y-10">
      <header>
        <h1 className="text-3xl font-extrabold">{t('Explore Bangladesh', 'বাংলাদেশ ঘুরে দেখুন')}</h1>
        <p className="text-ink/60">{t('8 divisions, 64 districts, 3 UNESCO World Heritage Sites.', '৮ বিভাগ, ৬৪ জেলা, ৩টি ইউনেস্কো বিশ্ব ঐতিহ্য।')}</p>
      </header>
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label={t('Divisions', 'বিভাগ')}>
        {divisions.map((d) => (
          <Link key={d.slug} href={href(locale, `/explore/${d.slug}`)} data-testid={`division-${d.slug}`}
            className={cn('flex min-h-32 flex-col justify-end rounded-3xl bg-gradient-to-br p-4 text-white shadow-sm transition hover:shadow-lg', divisionTone[d.slug])}>
            <span className="text-2xl font-black">{t(d.nameEn, d.nameBn)}</span>
            <span className="text-sm text-white/80">{t(`${districtsOf(d.slug).length} districts`, `${n(districtsOf(d.slug).length)}টি জেলা`)}</span>
          </Link>
        ))}
      </section>
      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="flex items-center gap-2 text-2xl font-extrabold"><Award className="size-6 text-gold" />{t('UNESCO World Heritage', 'ইউনেস্কো বিশ্ব ঐতিহ্য')}</h2>
          <Link href={href(locale, '/heritage')} className="text-sm font-semibold text-emerald-700">{t('Heritage guide', 'ঐতিহ্য গাইড')} →</Link>
        </div>
        <div className="grid gap-3 md:grid-cols-3">{unescoSites().map((p) => <PlaceCard key={p.slug} locale={locale} place={p} />)}</div>
      </section>
      <section>
        <h2 className="mb-3 text-2xl font-extrabold">{t('Top places', 'সেরা গন্তব্য')}</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{places.filter((p) => p.kind !== 'unesco').sort((a, b) => a.featuredRank - b.featuredRank).map((p) => <PlaceCard key={p.slug} locale={locale} place={p} />)}</div>
      </section>
      <section>
        <h2 className="mb-3 text-2xl font-extrabold">{t('All 64 districts', 'সব ৬৪ জেলা')}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {divisions.map((d) => (
            <div key={d.slug}>
              <h3 className="mb-1 font-bold"><Link href={href(locale, `/explore/${d.slug}`)} className="hover:underline">{t(d.nameEn, d.nameBn)}</Link></h3>
              <ul className="flex flex-wrap gap-1.5 text-sm">
                {districtsOf(d.slug).map((x) => <li key={x.slug}><Link href={href(locale, `/explore/${d.slug}/${x.slug}`)} className="inline-block rounded-full bg-white px-2.5 py-0.5 ring-1 ring-ink/10 hover:ring-emerald">{t(x.nameEn, x.nameBn)}</Link></li>)}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
