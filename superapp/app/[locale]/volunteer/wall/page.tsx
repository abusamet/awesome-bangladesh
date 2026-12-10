import type { Metadata } from 'next';
import Link from 'next/link';
import { tx, numberFmt, countryName, type Locale } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import { getTrendStats } from '@/lib/data';
import { SQUADS } from '@/lib/volunteer';
import { divisions, districts } from '@/lib/geo';
import { href } from '@/lib/modules';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/form';
import { VolunteerTile, type WallRow } from '@/components/volunteer/volunteer-tile';
import { TrackView } from '@/components/track-view';

export const metadata: Metadata = { title: 'Volunteer Wall' };
const PAGE = 24;

export default async function WallPage({ params, searchParams }: PageProps<'/[locale]/volunteer/wall'>) {
  const locale = (await params).locale as Locale;
  const sp = await searchParams;
  const s = (k: string) => (typeof sp[k] === 'string' && sp[k] ? (sp[k] as string) : null);
  const t = tx(locale);
  const n = (x: number) => numberFmt(locale, x);
  const pages = Math.max(1, Math.min(20, Number(s('pages') ?? 1)));
  const supabase = await createClient();
  const [{ data, error }, stats, { data: board }] = await Promise.all([
    supabase.rpc('search_volunteer_wall', { q: s('q'), p_scope: s('scope'), p_division: s('division'), p_district: s('district'), p_country: s('country'), p_role: s('role'), p_limit: PAGE * pages, p_offset: 0 }),
    getTrendStats(),
    supabase.rpc('get_volunteer_leaderboard', { p_limit: 5 }),
  ]);
  const rows = (data ?? []) as WallRow[];
  const total = rows[0]?.total_count ?? 0;
  const qs = new URLSearchParams(Object.entries(sp).filter(([k, v]) => typeof v === 'string' && v && k !== 'pages') as [string, string][]);
  const lb = (board ?? []) as Array<{ kind: string; key: string; name_en: string; name_bn: string; volunteers: number }>;

  return (
    <div className="space-y-6">
      <TrackView type="wall_viewed" />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">{t('Volunteer Wall', 'স্বেচ্ছাসেবক ওয়াল')}</h1>
          {stats && <p className="text-ink/60">{t(`${n(stats.volunteers_total)} verified volunteers · ${n(stats.districts_covered)}/64 districts · ${n(stats.countries_covered)} countries`, `${n(stats.volunteers_total)} যাচাইকৃত স্বেচ্ছাসেবক · ${n(stats.districts_covered)}/৬৪ জেলা · ${n(stats.countries_covered)} দেশ`)}</p>}
        </div>
        <Link href={href(locale, '/volunteer/join')} className={buttonVariants({ variant: 'crimson' })}>{t('Join the wall', 'ওয়ালে যোগ দিন')}</Link>
      </div>

      <form className="bento grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6" role="search">
        <Input name="q" defaultValue={s('q') ?? ''} placeholder={t('Name or Member ID', 'নাম বা মেম্বার আইডি')} className="lg:col-span-2" data-testid="wall-q" />
        <Select name="scope" defaultValue={s('scope') ?? ''}><option value="">{t('Everywhere', 'সব জায়গা')}</option><option value="domestic">{t('Inside Bangladesh', 'বাংলাদেশে')}</option><option value="abroad">{t('Abroad', 'প্রবাসে')}</option></Select>
        <Select name="division" defaultValue={s('division') ?? ''}><option value="">{t('All divisions', 'সব বিভাগ')}</option>{divisions.map((d) => <option key={d.slug} value={d.slug}>{t(d.nameEn, d.nameBn)}</option>)}</Select>
        <Select name="district" defaultValue={s('district') ?? ''}><option value="">{t('All districts', 'সব জেলা')}</option>{[...districts].sort((a, b) => a.nameEn.localeCompare(b.nameEn)).map((d) => <option key={d.slug} value={d.slug}>{t(d.nameEn, d.nameBn)}</option>)}</Select>
        <Select name="role" defaultValue={s('role') ?? ''}><option value="">{t('All squads', 'সব স্কোয়াড')}</option>{SQUADS.map((r) => <option key={r.key} value={r.key}>{t(r.en, r.bn)}</option>)}</Select>
        {s('country') && <input type="hidden" name="country" value={s('country')!} />}
        <Button type="submit" className="lg:col-start-6" data-testid="wall-search">{t('Search', 'খুঁজুন')}</Button>
      </form>

      {error && <p className="text-crimson-700">{error.message}</p>}
      {!error && rows.length === 0 && (
        <div className="bento p-8 text-center">
          <p className="font-semibold">{t('No volunteers match yet.', 'এখনো কোনো স্বেচ্ছাসেবক মেলেনি।')}</p>
          <Link href={href(locale, '/volunteer/join')} className="mt-2 inline-block font-semibold text-emerald-700 underline">{t('Be the first to join', 'প্রথম হিসেবে যোগ দিন')}</Link>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {rows.map((r) => <VolunteerTile key={r.member_id} locale={locale} r={r} />)}
      </div>
      {total > rows.length && (
        <div className="text-center">
          <Link scroll={false} href={`?${qs.toString()}${qs.size ? '&' : ''}pages=${pages + 1}`} className={buttonVariants({ variant: 'outline' })} data-testid="wall-more">
            {t(`Show more (${n(total - rows.length)} left)`, `আরও দেখুন (${n(total - rows.length)} বাকি)`)}
          </Link>
        </div>
      )}

      {lb.length > 0 && (
        <section className="grid gap-4 sm:grid-cols-2">
          {(['district', 'country'] as const).map((k) => (
            <div key={k} className="bento p-4">
              <h2 className="mb-2 font-bold">{k === 'district' ? t('Top districts', 'শীর্ষ জেলা') : t('Top countries', 'শীর্ষ দেশ')}</h2>
              <ol className="space-y-1 text-sm">
                {lb.filter((r) => r.kind === k).map((r, i) => (
                  <li key={r.key} className="flex justify-between">
                    <Link href={`?${k === 'district' ? `district=${r.key}` : `scope=abroad&country=${r.key}`}`} className="hover:underline">{n(i + 1)}. {k === 'district' ? t(r.name_en, r.name_bn) : countryName(locale, r.key)}</Link>
                    <span className="font-semibold">{n(r.volunteers)}</span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
