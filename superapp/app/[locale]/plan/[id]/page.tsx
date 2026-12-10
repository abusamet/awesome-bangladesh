import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Share2, Trash2, Lock } from 'lucide-react';
import { tx, type Locale } from '@/lib/i18n';
import { requireUser } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { href } from '@/lib/modules';
import { siteUrl } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { TripSummary, DayList, type TripRow, type StopRow } from '@/components/plan/trip-view';
import { AddStop } from '@/components/plan/add-stop';
import { deleteStop, deleteTrip, toggleShare } from '../actions';

export const metadata: Metadata = { title: 'My trip', robots: { index: false } };

export default async function TripEditor({ params }: PageProps<'/[locale]/plan/[id]'>) {
  const { locale: l, id } = await params;
  const locale = l as Locale;
  const t = tx(locale);
  const { user } = await requireUser(locale, `/${locale}/plan/${id}`);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createClient();
  const { data: trip } = await supabase.from('tour_itineraries').select('*').eq('id', id).eq('owner_id', user.id).maybeSingle();
  if (!trip) notFound();
  const { data: stops } = await supabase.from('tour_itinerary_stops').select('*, district:districts(slug)').eq('itinerary_id', id);
  const shareUrl = trip.share_slug ? `${siteUrl()}/${locale}/trip/${trip.share_slug}` : null;
  return (
    <div className="space-y-6">
      <nav className="text-sm text-ink/55"><Link href={href(locale, '/plan')} className="hover:underline">{t('Planner', 'পরিকল্পনা')}</Link> /</nav>
      <TripSummary locale={locale} trip={trip as TripRow} stops={(stops ?? []) as StopRow[]} />
      <div className="flex flex-wrap items-center gap-3">
        <form action={toggleShare}><input type="hidden" name="id" value={trip.id} />
          <Button variant={trip.is_public ? 'outline' : 'soft'} data-testid="trip-share">{trip.is_public ? <><Lock />{t('Make private', 'ব্যক্তিগত করুন')}</> : <><Share2 />{t('Share publicly', 'পাবলিক শেয়ার')}</>}</Button>
        </form>
        {trip.is_public && shareUrl && <a href={shareUrl} className="text-sm font-semibold text-emerald-700 underline" data-testid="trip-share-url">{shareUrl.replace(/^https?:\/\//, '')}</a>}
        <form action={deleteTrip} className="ml-auto"><input type="hidden" name="id" value={trip.id} /><input type="hidden" name="locale" value={locale} /><Button variant="ghost" className="text-crimson-700"><Trash2 />{t('Delete trip', 'ভ্রমণ মুছুন')}</Button></form>
      </div>
      <DayList locale={locale} trip={trip as TripRow} stops={(stops ?? []) as StopRow[]} actions={(s) => (
        <form action={deleteStop}><input type="hidden" name="id" value={s.id} /><button className="rounded-full p-1 text-ink/40 hover:bg-crimson-50 hover:text-crimson-700" aria-label={t('Remove stop', 'স্টপ মুছুন')}><Trash2 className="size-4" /></button></form>
      )} />
      <AddStop locale={locale} tripId={trip.id} days={trip.day_count} />
    </div>
  );
}
