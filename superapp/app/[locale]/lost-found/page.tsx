import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { Plus, Search } from 'lucide-react';
import { tx, numberFmt, type Locale } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import { href } from '@/lib/modules';
import { LF_CATEGORIES } from '@/lib/lostfound';
import { districts } from '@/lib/geo';
import { signedPhotos } from '@/lib/server/lostfound';
import { buttonVariants, Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/form';
import { LiveRefresh } from '@/components/live-refresh';
import { NearMe } from '@/components/lost-found/near-me';
import { LfCard, type LfItem } from '@/components/lost-found/item-card';

export const metadata: Metadata = { title: 'Lost & Found' };

const str = (v: string | string[] | undefined) => (typeof v === 'string' && v.trim() ? v.trim() : null);

export default async function LostFoundBoard({ params, searchParams }: PageProps<'/[locale]/lost-found'>) {
  const locale = (await params).locale as Locale;
  const sp = await searchParams;
  const t = tx(locale);
  const q = str(sp.q), kind = str(sp.kind), category = str(sp.category), district = str(sp.district);
  const status = sp.status === 'reunited' ? 'reunited' : 'open';
  const lat = Number(sp.lat), lng = Number(sp.lng), km = Math.min(200, Math.max(1, Number(sp.km) || 10));
  const near = Number.isFinite(lat) && Number.isFinite(lng) && str(sp.lat) !== null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('search_lost_found', {
    q, p_kind: kind as never, p_category: category as never, p_district: district, p_lat: near ? lat : null, p_lng: near ? lng : null, p_radius_km: km, p_status: status as never, p_limit: 60,
  });
  const items = (data ?? []) as LfItem[];
  const [photos, { data: ds }] = await Promise.all([signedPhotos(items.map((i) => i.photo_path)), supabase.from('districts').select('id, name_en, name_bn')]);
  const dmap = new Map((ds ?? []).map((d) => [d.id as number, d as { name_en: string; name_bn: string }]));
  const sorted = [...districts].sort((a, b) => (locale === 'bn' ? a.nameBn.localeCompare(b.nameBn, 'bn') : a.nameEn.localeCompare(b.nameEn)));

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">{t('Lost & Found', 'হারানো ও প্রাপ্তি')}</h1>
          <p className="text-ink/60">{t('Contact details stay private. Send a message through the app; the reporter decides whether to reply.', 'যোগাযোগের তথ্য গোপন থাকে। অ্যাপে বার্তা পাঠান; উত্তর দেবেন কিনা পোস্টদাতা ঠিক করবেন।')}</p>
          <div className="mt-1"><LiveRefresh locale={locale} /></div>
        </div>
        <div className="flex gap-2">
          <Link href={href(locale, '/lost-found/report?kind=lost')} className={buttonVariants({ variant: 'crimson' })} data-testid="report-lost"><Plus />{t('I lost something', 'আমি হারিয়েছি')}</Link>
          <Link href={href(locale, '/lost-found/report?kind=found')} className={buttonVariants({ variant: 'default' })} data-testid="report-found"><Plus />{t('I found something', 'আমি পেয়েছি')}</Link>
        </div>
      </header>
      <form className="bento grid gap-2 p-3 sm:grid-cols-[1fr_auto_auto_auto_auto_auto]" role="search" data-testid="lf-filters">
        {near && <><input type="hidden" name="lat" value={String(sp.lat)} /><input type="hidden" name="lng" value={String(sp.lng)} /><input type="hidden" name="km" value={km} /></>}
        <Input name="q" defaultValue={q ?? ''} placeholder={t('Search: phone, wallet, Sadarghat…', 'খুঁজুন: ফোন, মানিব্যাগ, সদরঘাট…')} aria-label={t('Search', 'খুঁজুন')} data-testid="lf-q" />
        <Select name="kind" defaultValue={kind ?? ''} aria-label={t('Lost or found', 'হারানো বা পাওয়া')}><option value="">{t('Lost and found', 'হারানো ও পাওয়া')}</option><option value="lost">{t('Lost', 'হারানো')}</option><option value="found">{t('Found', 'পাওয়া গেছে')}</option></Select>
        <Select name="category" defaultValue={category ?? ''} aria-label={t('Category', 'ধরন')}><option value="">{t('All kinds', 'সব ধরন')}</option>{LF_CATEGORIES.map(([k, en, bn]) => <option key={k} value={k}>{t(en, bn)}</option>)}</Select>
        {!near && <Select name="district" defaultValue={district ?? ''} aria-label={t('District', 'জেলা')} data-testid="lf-district"><option value="">{t('All districts', 'সব জেলা')}</option>{sorted.map((d) => <option key={d.slug} value={d.slug}>{t(d.nameEn, d.nameBn)}</option>)}</Select>}
        <Select name="status" defaultValue={status} aria-label={t('Status', 'অবস্থা')}><option value="open">{t('Still looking', 'এখনো খোঁজা হচ্ছে')}</option><option value="reunited">{t('Reunited', 'ফেরত পেয়েছে')}</option></Select>
        <Button type="submit" variant="dark"><Search />{t('Filter', 'ছাঁকুন')}</Button>
      </form>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-ink/60" data-testid="lf-count">{t(`${items.length} posts`, `${numberFmt(locale, items.length)}টি পোস্ট`)}</p>
        <Suspense><NearMe locale={locale} /></Suspense>
      </div>
      {error && <p className="rounded-xl bg-crimson-50 p-3 text-sm text-crimson-700">{error.message}</p>}
      {!items.length ? <p className="bento p-6 text-center text-ink/60">{t('Nothing matches yet. Try fewer filters, or post what you lost or found.', 'এখনো কিছু মেলেনি। কম ফিল্টার দিয়ে খুঁজুন বা হারানো/পাওয়া জিনিসের খবর দিন।')}</p> : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">{items.map((i) => <LfCard key={i.id} locale={locale} item={i} photo={i.photo_path ? photos.get(i.photo_path) : null} district={dmap.get(i.district_id)} />)}</div>
      )}
    </div>
  );
}
