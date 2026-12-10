import type { Metadata } from 'next';
import { tx, type Locale } from '@/lib/i18n';
import { usdBdtRate } from '@/lib/fx';
import { getUser } from '@/lib/supabase/server';
import { getPlace, getDistrict, placesIn } from '@/lib/geo';
import { Planner } from '@/components/plan/planner';

export const metadata: Metadata = { title: 'Smart Tour Planner' };

export default async function PlanPage({ params, searchParams }: PageProps<'/[locale]/plan'>) {
  const locale = (await params).locale as Locale;
  const sp = await searchParams;
  const t = tx(locale);
  const place = typeof sp.place === 'string' && getPlace(sp.place) ? [sp.place] : [];
  const district = typeof sp.district === 'string' ? getDistrict(sp.district) : undefined;
  const initial = place.length ? place : district ? placesIn(district.slug).slice(0, 2).map((p) => p.slug) : [];
  const [fx, user] = await Promise.all([usdBdtRate(), getUser()]);
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-extrabold">{t('Smart Tour Planner', 'স্মার্ট ভ্রমণ পরিকল্পনা')}</h1>
        <p className="text-ink/60">{t('Pick places, get a day-by-day plan with a budget in taka and dollars, and permit alerts.', 'স্থান বেছে নিন, টাকা ও ডলারে বাজেটসহ দিনভিত্তিক পরিকল্পনা ও অনুমতির সতর্কতা পান।')}</p>
      </header>
      <Planner locale={locale} rate={fx.rate} rateLive={fx.live} initialPlaces={initial} initialOrigin={district && !place.length ? 'dhaka' : 'dhaka'} signedIn={!!user} />
    </div>
  );
}
