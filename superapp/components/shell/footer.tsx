import Link from 'next/link';
import { tx, type Locale } from '@/lib/i18n';
import { href } from '@/lib/modules';

export function Footer({ locale }: { locale: Locale }) {
  const t = tx(locale);
  return (
    <footer className="mt-16 border-t border-ink/5 pb-28 pt-8 lg:pb-10">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 text-sm text-ink/60 sm:flex-row sm:items-center sm:justify-between">
        <p>#AwesomeBangladesh · #AmiBangladesh</p>
        <nav className="flex flex-wrap gap-4">
          <Link href={href(locale, '/help')} className="hover:text-ink">{t('Emergency numbers', 'জরুরি নম্বর')}</Link>
          <Link href={href(locale, '/civic')} className="hover:text-ink">{t('Neutrality policy', 'নিরপেক্ষতা নীতি')}</Link>
          <a href="https://github.com/abusamet/awesome-bangladesh" className="hover:text-ink">GitHub</a>
        </nav>
        <p>{t('Encyclopedia text from Wikipedia, CC BY-SA 4.0.', 'জ্ঞানকোষের লেখা উইকিপিডিয়া থেকে, CC BY-SA 4.0।')}</p>
      </div>
    </footer>
  );
}
