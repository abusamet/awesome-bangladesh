import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { BadgeCheck } from 'lucide-react';
import { tx, countryName, dateFmt, type Locale } from '@/lib/i18n';
import { createAdminClient } from '@/lib/supabase/admin';
import { loadCardVolunteer } from '@/lib/server/volunteer';
import { squad, locationLabel } from '@/lib/volunteer';
import { href } from '@/lib/modules';
import { buttonVariants } from '@/components/ui/button';
import { TrackView } from '@/components/track-view';

/** Public card page. Reads with the service role but only exposes public-safe fields of verified, opted-in volunteers. */
const load = cache(async (memberId: string) => {
  if (!/^ABD-\d{4}-[A-Z0-9]{6}$/.test(memberId)) return null;
  const admin = createAdminClient();
  const vol = await loadCardVolunteer(admin, { member_id: memberId });
  if (!vol || vol.row.status !== 'verified' || !vol.row.show_on_wall) return null;
  const { data: card } = await admin.from('volunteer_photo_cards').select('public_url, width, height, caption, locale').eq('volunteer_id', vol.row.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
  return { ...vol, cardImg: card };
});

export async function generateMetadata({ params }: PageProps<'/[locale]/v/[memberId]'>): Promise<Metadata> {
  const { locale, memberId } = await params;
  const d = await load(memberId);
  if (!d) return { title: 'Volunteer' };
  const name = locale === 'bn' ? d.card.displayNameBn || d.card.displayName : d.card.displayName;
  const s = squad(d.card.squadRole);
  const title = locale === 'bn' ? `${name} · ${s.bn}` : `${name} · ${s.en}`;
  const description = d.card.pledge ?? (locale === 'bn' ? 'অসাধারণ বাংলাদেশ স্বেচ্ছাসেবক' : 'Awesome Bangladesh volunteer');
  const images = d.cardImg?.public_url ? [{ url: d.cardImg.public_url, width: d.cardImg.width, height: d.cardImg.height }] : undefined;
  return { title, description, openGraph: { title, description, images, type: 'profile' }, twitter: { card: 'summary_large_image', title, description, images: images?.map((i) => i.url) } };
}

export default async function CardPage({ params, searchParams }: PageProps<'/[locale]/v/[memberId]'>) {
  const { locale: l, memberId } = await params;
  const locale = l as Locale;
  const ref = (await searchParams).ref;
  const d = await load(memberId);
  if (!d) notFound();
  const t = tx(locale);
  const s = squad(d.card.squadRole);
  const name = locale === 'bn' ? d.card.displayNameBn || d.card.displayName : d.card.displayName;
  const where = locationLabel(d.card, locale, (c) => countryName(locale, c));
  const joinPlace = d.card.scope === 'domestic' ? where : t('the diaspora network', 'প্রবাসী নেটওয়ার্কে');

  return (
    <div className="mx-auto grid max-w-5xl gap-8 md:grid-cols-2">
      <TrackView type="referral_landed" refCode={typeof ref === 'string' && /^ABD-\d{4}-[A-Z0-9]{6}$/.test(ref) ? ref : memberId} />
      <div>
        {d.cardImg?.public_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={d.cardImg.public_url} alt={t(`${name}'s volunteer card`, `${name}-এর স্বেচ্ছাসেবক কার্ড`)} className="w-full rounded-3xl shadow-xl" data-testid="public-card" />
        ) : (
          <div className="grid aspect-square place-items-center rounded-3xl bg-gradient-to-br from-emerald to-emerald-700 text-8xl font-black text-white">{Array.from(name)[0]}</div>
        )}
      </div>
      <div className="flex flex-col justify-center gap-4">
        <p className="font-mono text-sm text-ink/50">{d.card.memberId}</p>
        <h1 className="flex items-center gap-2 text-4xl font-black">{name}<BadgeCheck className="size-7 text-emerald-700" aria-label={t('Verified', 'যাচাইকৃত')} /></h1>
        <p className="text-lg text-ink/70">{t(s.en, s.bn)} · {where}</p>
        {d.card.pledge && <blockquote className="border-l-4 border-crimson pl-4 text-xl italic">“{d.card.pledge}”</blockquote>}
        <p className="text-sm text-ink/50">{t('Volunteer since', 'স্বেচ্ছাসেবক')} {dateFmt(locale, d.row.created_at, { month: 'long', year: 'numeric' })}{locale === 'bn' ? ' থেকে' : ''}</p>
        <div className="flex flex-wrap gap-3">
          <Link href={href(locale, `/volunteer/join?ref=${d.card.memberId}`)} className={buttonVariants({ variant: 'crimson', size: 'lg' })} data-testid="join-via-ref">
            {t(`Join ${joinPlace} with ${name.split(' ')[0]}`, `${name.split(' ')[0]}-এর সাথে ${joinPlace} যোগ দিন`)}
          </Link>
          <Link href={href(locale, '/volunteer/wall')} className={buttonVariants({ variant: 'outline', size: 'lg' })}>{t('See the wall', 'ওয়াল দেখুন')}</Link>
        </div>
        <p className="text-sm font-semibold text-emerald-700">#AwesomeBangladesh #AmiBangladesh</p>
      </div>
    </div>
  );
}
