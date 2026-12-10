import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { tx, numberFmt, type Locale } from '@/lib/i18n';
import { divisions, getDivision, districtsOf, places } from '@/lib/geo';
import { getMedia } from '@/lib/data';
import { href } from '@/lib/modules';
import { PlaceCard } from '@/components/place-card';
import { MediaGallery } from '@/components/media-gallery';
import { WikiSummary } from '@/components/wiki-summary';

export function generateStaticParams() { return divisions.map((d) => ({ division: d.slug })); }

export async function generateMetadata({ params }: PageProps<'/[locale]/explore/[division]'>): Promise<Metadata> {
  const { locale, division } = await params;
  const d = getDivision(division);
  return { title: d ? (locale === 'bn' ? `${d.nameBn} বিভাগ` : `${d.nameEn} Division`) : 'Division' };
}

export default async function DivisionPage({ params }: PageProps<'/[locale]/explore/[division]'>) {
  const { locale: l, division } = await params;
  const locale = l as Locale;
  const d = getDivision(division);
  if (!d) notFound();
  const t = tx(locale);
  const list = districtsOf(d.slug);
  const ps = places.filter((p) => list.some((x) => x.slug === p.district));
  const media = await getMedia('division', d.slug);
  return (
    <div className="space-y-8">
      <nav className="text-sm text-ink/55"><Link href={href(locale, '/explore')} className="hover:underline">{t('Explore', 'ঘুরে দেখুন')}</Link> /</nav>
      <h1 className="text-4xl font-black">{t(`${d.nameEn} Division`, `${d.nameBn} বিভাগ`)}</h1>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <MediaGallery locale={locale} media={media} subjectEn={`${d.nameEn} Division Bangladesh`} />
        <WikiSummary locale={locale} en={d.wikipediaEn} bn={d.wikipediaBn} topic="geography" />
      </div>
      <section>
        <h2 className="mb-3 text-2xl font-extrabold">{t(`${list.length} districts`, `${numberFmt(locale, list.length)}টি জেলা`)}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {list.map((x) => (
            <Link key={x.slug} href={href(locale, `/explore/${d.slug}/${x.slug}`)} className="bento p-4 hover:shadow-md" data-testid={`district-${x.slug}`}>
              <span className="block text-lg font-bold">{t(x.nameEn, x.nameBn)}</span>
              <span className="line-clamp-2 text-xs text-ink/55">{(locale === 'bn' ? x.highlightsBn : x.highlightsEn).join(' · ')}</span>
            </Link>
          ))}
        </div>
      </section>
      {ps.length > 0 && (
        <section>
          <h2 className="mb-3 text-2xl font-extrabold">{t('Places to visit', 'দর্শনীয় স্থান')}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{ps.map((p) => <PlaceCard key={p.slug} locale={locale} place={p} />)}</div>
        </section>
      )}
    </div>
  );
}
