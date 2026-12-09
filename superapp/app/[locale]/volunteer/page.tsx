import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Palette, Users, IdCard } from 'lucide-react';
import { tx, numberFmt, type Locale } from '@/lib/i18n';
import { createClient, getUser } from '@/lib/supabase/server';
import { getTrendStats } from '@/lib/data';
import { SQUADS } from '@/lib/volunteer';
import { href } from '@/lib/modules';
import { buttonVariants } from '@/components/ui/button';
import { VolunteerTile, type WallRow } from '@/components/volunteer/volunteer-tile';

export const metadata: Metadata = { title: 'Volunteer' };

export default async function VolunteerHome({ params }: PageProps<'/[locale]/volunteer'>) {
  const locale = (await params).locale as Locale;
  const t = tx(locale);
  const n = (x: number) => numberFmt(locale, x);
  const supabase = await createClient();
  const user = await getUser();
  const [stats, { data: latest }, mine] = await Promise.all([
    getTrendStats(),
    supabase.rpc('search_volunteer_wall', { p_limit: 8 }),
    user ? supabase.from('volunteers').select('member_id').eq('user_id', user.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const me = mine.data as { member_id: string } | null;
  return (
    <div className="space-y-10">
      <section className="grid gap-6 rounded-[2rem] bg-ink p-6 text-white sm:p-10 lg:grid-cols-2">
        <div>
          <h1 className="text-4xl font-black leading-tight">{t('Volunteer for your district, from anywhere.', 'যেখানেই থাকুন, নিজের জেলার জন্য কাজ করুন।')}</h1>
          <p className="mt-3 text-white/75">{t('Join in two minutes, get a verified Member ID, make a shareable photo card and find your squad.', 'দুই মিনিটে যোগ দিন, যাচাইকৃত মেম্বার আইডি পান, শেয়ারযোগ্য ফটো কার্ড বানান ও স্কোয়াড খুঁজুন।')}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {me ? (
              <Link href={href(locale, '/volunteer/studio')} className={buttonVariants({ variant: 'crimson', size: 'lg' })} data-testid="open-studio"><Palette />{t('Open Card Studio', 'কার্ড স্টুডিও খুলুন')}</Link>
            ) : (
              <Link href={href(locale, '/volunteer/join')} className={buttonVariants({ variant: 'crimson', size: 'lg' })} data-testid="volunteer-join">{t('Join now', 'এখনই যোগ দিন')}<ArrowRight /></Link>
            )}
            <Link href={href(locale, '/volunteer/wall')} className={buttonVariants({ variant: 'outline', size: 'lg' })}><Users />{t('Volunteer Wall', 'স্বেচ্ছাসেবক ওয়াল')}</Link>
          </div>
          {me && <p className="mt-4 flex items-center gap-2 font-mono text-sm text-white/70"><IdCard className="size-4" />{me.member_id}</p>}
        </div>
        {stats && (
          <dl className="grid grid-cols-2 gap-3">
            {[[stats.volunteers_domestic, t('in Bangladesh', 'দেশে')], [stats.volunteers_abroad, t('abroad', 'প্রবাসে')], [stats.cards_last_24h, t('cards made today', 'আজ কার্ড তৈরি')], [stats.shares_last_24h, t('shares today', 'আজ শেয়ার')]].map(([v, l]) => (
              <div key={String(l)} className="rounded-2xl bg-white/10 p-4"><dt className="text-sm text-white/65">{l}</dt><dd className="text-3xl font-black">{n(Number(v))}</dd></div>
            ))}
            {stats.top_hashtags_7d.length > 0 && <div className="col-span-2 flex flex-wrap gap-2 text-xs">{stats.top_hashtags_7d.slice(0, 6).map((h) => <span key={h.tag} className="rounded-full bg-white/10 px-2 py-1">{h.tag} · {n(h.count)}</span>)}</div>}
          </dl>
        )}
      </section>
      <section>
        <h2 className="mb-3 text-2xl font-extrabold">{t('Six squads', 'ছয়টি স্কোয়াড')}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SQUADS.map((s) => (
            <Link key={s.key} href={href(locale, `/volunteer/wall?role=${s.key}`)} className="bento p-4 hover:shadow-md">
              <p className="font-bold">{t(s.en, s.bn)}</p>
              <p className="text-xs text-ink/55">{s.scope === 'abroad' ? t('For volunteers abroad', 'প্রবাসীদের জন্য') : s.scope === 'domestic' ? t('Inside Bangladesh', 'দেশের ভেতরে') : t('Anywhere', 'যেকোনো জায়গা')} · {s.tag}</p>
            </Link>
          ))}
        </div>
      </section>
      {!!latest?.length && (
        <section>
          <div className="mb-3 flex items-end justify-between"><h2 className="text-2xl font-extrabold">{t('Newest volunteers', 'নতুন স্বেচ্ছাসেবক')}</h2><Link href={href(locale, '/volunteer/wall')} className="text-sm font-semibold text-emerald-700">{t('See all', 'সব দেখুন')} →</Link></div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{(latest as WallRow[]).map((r) => <VolunteerTile key={r.member_id} locale={locale} r={r} />)}</div>
        </section>
      )}
    </div>
  );
}
