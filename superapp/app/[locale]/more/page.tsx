import type { Metadata } from 'next';
import { tx, type Locale } from '@/lib/i18n';
import { BentoLauncher } from '@/components/shell/bento-launcher';
import { HelplineGrid } from '@/components/shell/sos';

export const metadata: Metadata = { title: 'All services' };

export default async function MorePage({ params }: PageProps<'/[locale]/more'>) {
  const locale = (await params).locale as Locale;
  const t = tx(locale);
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-extrabold">{t('Everything in one place', 'সব সেবা এক জায়গায়')}</h1>
      <BentoLauncher locale={locale} />
      <section>
        <h2 className="mb-3 text-lg font-bold">{t('Emergency numbers', 'জরুরি নম্বর')}</h2>
        <HelplineGrid locale={locale} />
      </section>
    </div>
  );
}
