import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { tx, type Locale } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import { href } from '@/lib/modules';
import { buttonVariants } from '@/components/ui/button';
import { TripSummary, DayList, type TripRow, type StopRow } from '@/components/plan/trip-view';

async function load(slug: string) {
  const supabase = await createClient();
  const { data: trip } = await supabase.from('tour_itineraries').select('*').eq('share_slug', slug).eq('is_public', true).maybeSingle();
  if (!trip) return null;
  const { data: stops } = await supabase.from('tour_itinerary_stops').select('*, district:districts(slug)').eq('itinerary_id', trip.id);
  return { trip: trip as TripRow, stops: (stops ?? []) as StopRow[] };
}

export async function generateMetadata({ params }: PageProps<'/[locale]/trip/[slug]'>): Promise<Metadata> {
  const d = await load((await params).slug);
  return { title: d?.trip.title ?? 'Trip' };
}

export default async function SharedTrip({ params }: PageProps<'/[locale]/trip/[slug]'>) {
  const { locale: l, slug } = await params;
  const locale = l as Locale;
  const t = tx(locale);
  const d = await load(slug);
  if (!d) notFound();
  return (
    <div className="space-y-6">
      <TripSummary locale={locale} trip={d.trip} stops={d.stops} />
      <DayList locale={locale} trip={d.trip} stops={d.stops} />
      <Link href={href(locale, '/plan')} className={buttonVariants({ variant: 'crimson' })}>{t('Plan your own trip', 'নিজের ভ্রমণ পরিকল্পনা করুন')}</Link>
    </div>
  );
}
