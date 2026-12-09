import type { Metadata } from 'next';
import { tx, type Locale } from '@/lib/i18n';
import { requireUser } from '@/lib/auth';
import { ReportForm } from '@/components/lost-found/report-form';

export const metadata: Metadata = { title: 'Report lost or found' };

export default async function ReportPage({ params, searchParams }: PageProps<'/[locale]/lost-found/report'>) {
  const locale = (await params).locale as Locale;
  const sp = await searchParams;
  const { user } = await requireUser(locale, `/${locale}/lost-found/report`);
  const t = tx(locale);
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header>
        <h1 className="text-3xl font-extrabold">{t('Report lost or found', 'হারানো বা পাওয়া জিনিসের খবর দিন')}</h1>
        <p className="text-ink/60">{t('Posts stay up for 90 days. Mark them reunited when the item is back with its owner.', 'পোস্ট ৯০ দিন থাকবে। মালিকের কাছে ফিরলে “ফেরত পেয়েছে” চিহ্নিত করুন।')}</p>
      </header>
      <ReportForm locale={locale} email={user.email ?? null} defaultKind={sp.kind === 'found' ? 'found' : 'lost'} />
    </div>
  );
}
