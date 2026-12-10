import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';
import { tx, numberFmt, type Locale } from '@/lib/i18n';
import { href } from '@/lib/modules';
import { inSeason, unescoSites, bdSeason, districts, divisions } from '@/lib/geo';
import { getTrendStats } from '@/lib/data';
import { BentoLauncher } from '@/components/shell/bento-launcher';
import { HelplineGrid } from '@/components/shell/sos';
import { PlaceCard } from '@/components/place-card';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export const revalidate = 60;

export default async function Home({ params }: PageProps<'/[locale]'>) {
  const locale = (await params).locale as Locale;
  const t = tx(locale);
  const n = (x: number) => numberFmt(locale, x);
  const now = new Date();
  const month = Number(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Dhaka', month: 'numeric' }).format(now));
  const season = bdSeason(now);
  const seasonal = inSeason(month).slice(0, 6);
  const stats = await getTrendStats();

  return (
    <div className="space-y-12">
      <section className="relative overflow-hidden rounded-[2rem] bg-emerald px-6 py-10 text-white sm:px-10 sm:py-14">
        <span aria-hidden className="absolute -right-16 -top-16 size-72 rounded-full bg-crimson/90 sm:size-96" />
        <div className="relative max-w-2xl">
          <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wider"><Sparkles className="size-3.5" />#AmiBangladesh</p>
          <h1 className="text-4xl font-black leading-tight sm:text-5xl">{t('Everything Bangladesh, in one app.', 'পুরো বাংলাদেশ, এক অ্যাপে।')}</h1>
          <p className="mt-3 max-w-xl text-lg text-white/85">
            {t(`Explore ${divisions.length} divisions and ${districts.length} districts, volunteer for your district, plan trips, find blood, give safely and get help fast.`,
              `${n(divisions.length)} বিভাগ ও ${n(districts.length)} জেলা ঘুরে দেখুন, নিজের জেলার জন্য স্বেচ্ছাসেবক হোন, ভ্রমণ পরিকল্পনা করুন, রক্ত খুঁজুন, নিরাপদে দান করুন।`)}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={href(locale, '/volunteer/join')} className={buttonVariants({ variant: 'crimson', size: 'lg' })} data-testid="hero-join">{t('Join as a volunteer', 'স্বেচ্ছাসেবক হোন')}<ArrowRight className="size-4" /></Link>
            <Link href={href(locale, '/explore')} className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'border-white/40 bg-white/10 text-white hover:bg-white/20')}>{t('Explore 64 districts', '৬৪ জেলা ঘুরে দেখুন')}</Link>
          </div>
        </div>
      </section>

      {stats && (
        <section aria-label={t('Live numbers', 'লাইভ সংখ্যা')} className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="trend-stats">
          {[
            [stats.volunteers_total, t('verified volunteers', 'যাচাইকৃত স্বেচ্ছাসেবক')],
            [stats.districts_covered, t('districts covered', 'জেলায় উপস্থিতি')],
            [stats.countries_covered, t('countries (diaspora)', 'দেশে প্রবাসী')],
            [stats.shares_last_24h, t('card shares, 24h', 'কার্ড শেয়ার, ২৪ ঘণ্টা')],
          ].map(([v, l]) => (
            <div key={String(l)} className="bento p-4">
              <p className="text-3xl font-black text-emerald-700">{n(Number(v))}</p>
              <p className="text-sm text-ink/60">{l}</p>
            </div>
          ))}
        </section>
      )}

      <section>
        <div className="mb-4 flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-extrabold">{t('In season now', 'এখন ঘোরার সময়')}</h2>
            <p className="text-sm text-ink/60">{season === 'winter' ? t('Winter: dry, cool, best for travel', 'শীতকাল: শুকনো ও ঠান্ডা, ভ্রমণের সেরা সময়') : season === 'summer' ? t('Summer: hot; go early, stay hydrated', 'গ্রীষ্মকাল: গরম; সকালে বের হোন') : t('Monsoon: waterfalls, haors and green hills', 'বর্ষাকাল: ঝরনা, হাওর আর সবুজ পাহাড়')}</p>
          </div>
          <Link href={href(locale, '/explore')} className="text-sm font-semibold text-emerald-700">{t('All places', 'সব স্থান')} →</Link>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(seasonal.length ? seasonal : unescoSites()).map((p) => <PlaceCard key={p.slug} locale={locale} place={p} />)}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-extrabold">{t('Services', 'সেবাসমূহ')}</h2>
        <BentoLauncher locale={locale} />
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-extrabold">{t('One tap for help', 'এক ট্যাপে সাহায্য')}</h2>
        <HelplineGrid locale={locale} />
      </section>
    </div>
  );
}
