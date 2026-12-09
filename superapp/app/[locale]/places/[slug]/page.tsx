import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Award, ShieldAlert, MapPin, Route } from 'lucide-react';
import { tx, type Locale } from '@/lib/i18n';
import { places, getPlace, getDistrict, getDivision, haversineKm } from '@/lib/geo';
import { getMedia } from '@/lib/data';
import { href } from '@/lib/modules';
import { buttonVariants } from '@/components/ui/button';
import { MediaGallery } from '@/components/media-gallery';
import { WikiSummary } from '@/components/wiki-summary';
import { MonthChips } from '@/components/month-chips';
import { PlaceCard } from '@/components/place-card';

export function generateStaticParams() { return places.map((p) => ({ slug: p.slug })); }

export async function generateMetadata({ params }: PageProps<'/[locale]/places/[slug]'>): Promise<Metadata> {
  const { locale, slug } = await params;
  const p = getPlace(slug);
  return p ? { title: locale === 'bn' ? p.nameBn : p.nameEn, description: locale === 'bn' ? p.summaryBn : p.summaryEn } : { title: 'Place' };
}

export default async function PlacePage({ params }: PageProps<'/[locale]/places/[slug]'>) {
  const { locale: l, slug } = await params;
  const locale = l as Locale;
  const p = getPlace(slug);
  if (!p) notFound();
  const t = tx(locale);
  const d = getDistrict(p.district)!, dv = getDivision(d.division)!;
  const media = await getMedia('place', p.slug);
  const nearby = places.filter((x) => x.slug !== p.slug).map((x) => ({ x, km: haversineKm(p, x) })).sort((a, b) => a.km - b.km).slice(0, 3);
  return (
    <div className="space-y-8">
      <nav className="text-sm text-ink/55"><Link href={href(locale, `/explore/${dv.slug}`)} className="hover:underline">{t(dv.nameEn, dv.nameBn)}</Link> / <Link href={href(locale, `/explore/${dv.slug}/${d.slug}`)} className="hover:underline">{t(d.nameEn, d.nameBn)}</Link> /</nav>
      <header className="space-y-3">
        {p.kind === 'unesco' && <a href={`https://whc.unesco.org/en/list/${p.unescoRef}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-gold/15 px-3 py-1 text-sm font-bold text-amber-800"><Award className="size-4" />{t(`UNESCO World Heritage Site · ${p.unescoYear}`, `ইউনেস্কো বিশ্ব ঐতিহ্য · ${p.unescoYear}`)}</a>}
        <h1 className="text-4xl font-black" data-testid="place-title">{t(p.nameEn, p.nameBn)}</h1>
        <p className="max-w-2xl text-lg text-ink/70">{t(p.summaryEn, p.summaryBn)}</p>
        <div className="flex flex-wrap gap-3">
          <Link href={href(locale, `/plan/new?place=${p.slug}`)} className={buttonVariants({ variant: 'crimson' })} data-testid="add-to-trip"><Route />{t('Plan a trip here', 'এখানে ভ্রমণ পরিকল্পনা')}</Link>
          <a href={`https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'outline' })}><MapPin />{t('Directions', 'দিকনির্দেশনা')}</a>
        </div>
      </header>
      {p.permitRequired && (
        <div role="note" className="flex gap-3 rounded-2xl bg-amber-50 p-4 text-amber-900" data-testid="permit-alert">
          <ShieldAlert className="size-5 shrink-0" /><p><strong>{t('Permit needed. ', 'অনুমতি লাগবে। ')}</strong>{t(p.permitNoteEn ?? '', p.permitNoteBn ?? '')}</p>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <MediaGallery locale={locale} media={media} subjectEn={p.nameEn} />
        <div className="space-y-4">
          <div className="bento p-5"><MonthChips locale={locale} months={p.bestMonths} /></div>
          <WikiSummary locale={locale} en={p.wikipediaEn} bn={p.wikipediaBn} />
        </div>
      </div>
      <section><h2 className="mb-3 text-xl font-bold">{t('Nearby', 'কাছাকাছি')}</h2><div className="grid gap-3 md:grid-cols-3">{nearby.map(({ x }) => <PlaceCard key={x.slug} locale={locale} place={x} />)}</div></section>
    </div>
  );
}
