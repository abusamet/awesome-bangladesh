import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Users, Droplet, SearchCheck, Route, MessageSquare, MapPin } from 'lucide-react';
import { tx, type Locale } from '@/lib/i18n';
import { districts, getDistrict, getDivision, placesIn, nearestDistricts } from '@/lib/geo';
import { getMedia } from '@/lib/data';
import { href } from '@/lib/modules';
import { PlaceCard } from '@/components/place-card';
import { MediaGallery } from '@/components/media-gallery';
import { WikiSummary } from '@/components/wiki-summary';

export function generateStaticParams() { return districts.map((d) => ({ division: d.division, district: d.slug })); }

export async function generateMetadata({ params }: PageProps<'/[locale]/explore/[division]/[district]'>): Promise<Metadata> {
  const { locale, district } = await params;
  const d = getDistrict(district);
  return { title: d ? (locale === 'bn' ? `${d.nameBn} জেলা` : `${d.nameEn} District`) : 'District', description: d ? (locale === 'bn' ? d.highlightsBn : d.highlightsEn).join(', ') : undefined };
}

export default async function DistrictPage({ params }: PageProps<'/[locale]/explore/[division]/[district]'>) {
  const { locale: l, division, district } = await params;
  const locale = l as Locale;
  const d = getDistrict(district);
  const dv = getDivision(division);
  if (!d || !dv || d.division !== dv.slug) notFound();
  const t = tx(locale);
  const ps = placesIn(d.slug);
  const near = nearestDistricts(d.lat, d.lng, 5).filter((x) => x.d.slug !== d.slug).slice(0, 4);
  const media = await getMedia('district', d.slug);
  const links = [
    { h: `/community?district=${d.slug}`, icon: MessageSquare, en: 'District feed', bn: 'জেলার ফিড' },
    { h: `/volunteer/wall?district=${d.slug}`, icon: Users, en: 'Volunteers here', bn: 'এখানের স্বেচ্ছাসেবক' },
    { h: `/blood?district=${d.slug}`, icon: Droplet, en: 'Blood donors', bn: 'রক্তদাতা' },
    { h: `/lost-found?district=${d.slug}`, icon: SearchCheck, en: 'Lost & Found', bn: 'হারানো-প্রাপ্তি' },
    { h: `/plan/new?district=${d.slug}`, icon: Route, en: 'Plan a trip here', bn: 'এখানে ভ্রমণ পরিকল্পনা' },
  ];
  return (
    <div className="space-y-8">
      <nav className="text-sm text-ink/55"><Link href={href(locale, '/explore')} className="hover:underline">{t('Explore', 'ঘুরে দেখুন')}</Link> / <Link href={href(locale, `/explore/${dv.slug}`)} className="hover:underline">{t(dv.nameEn, dv.nameBn)}</Link> /</nav>
      <header>
        <h1 className="text-4xl font-black" data-testid="district-title">{t(`${d.nameEn} District`, `${d.nameBn} জেলা`)}</h1>
        <ul className="mt-3 flex flex-wrap gap-2">{(locale === 'bn' ? d.highlightsBn : d.highlightsEn).map((h) => <li key={h} className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-700">{h}</li>)}</ul>
      </header>
      <nav className="flex gap-2 overflow-x-auto pb-1">
        {links.map(({ h, icon: Icon, en, bn }) => <Link key={h} href={href(locale, h)} className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-semibold ring-1 ring-ink/10 hover:ring-emerald"><Icon className="size-4 text-emerald-700" />{t(en, bn)}</Link>)}
      </nav>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <MediaGallery locale={locale} media={media} subjectEn={`${d.nameEn} District Bangladesh`} />
        <div className="space-y-4">
          <WikiSummary locale={locale} en={d.wikipediaEn} bn={d.wikipediaBn} topic="geography" />
          <a className="bento flex items-center gap-2 p-4 text-sm font-semibold text-emerald-700" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${d.lat}&mlon=${d.lng}#map=10/${d.lat}/${d.lng}`}><MapPin className="size-4" />{t('Open map', 'মানচিত্র খুলুন')} ({d.lat.toFixed(2)}, {d.lng.toFixed(2)})</a>
        </div>
      </div>
      {ps.length > 0 && <section><h2 className="mb-3 text-2xl font-extrabold">{t('Places to visit', 'দর্শনীয় স্থান')}</h2><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{ps.map((p) => <PlaceCard key={p.slug} locale={locale} place={p} />)}</div></section>}
      <section>
        <h2 className="mb-3 text-xl font-bold">{t('Nearby districts', 'কাছের জেলা')}</h2>
        <div className="flex flex-wrap gap-2">{near.map(({ d: x, km }) => <Link key={x.slug} href={href(locale, `/explore/${x.division}/${x.slug}`)} className="rounded-full bg-white px-3 py-1.5 text-sm ring-1 ring-ink/10 hover:ring-emerald">{t(x.nameEn, x.nameBn)} · {Math.round(km)} km</Link>)}</div>
      </section>
    </div>
  );
}
