import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import '../globals.css';
import { isLocale, locales, tx } from '@/lib/i18n';
import { getUser, supabaseConfigured } from '@/lib/supabase/server';
import { siteUrl } from '@/lib/utils';
import { TopNav } from '@/components/shell/top-nav';
import { BottomTabs } from '@/components/shell/bottom-tabs';
import { Footer } from '@/components/shell/footer';

export const viewport: Viewport = { themeColor: '#006A4E', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export async function generateMetadata({ params }: LayoutProps<'/[locale]'>): Promise<Metadata> {
  const { locale } = await params;
  const t = tx(isLocale(locale) ? locale : 'bn');
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: t('Awesome Bangladesh', 'অসাধারণ বাংলাদেশ'), template: `%s · ${t('Awesome Bangladesh', 'অসাধারণ বাংলাদেশ')}` },
    description: t('Explore 64 districts, volunteer, plan trips, find blood donors, give safely and get help — in Bangla and English.',
      '৬৪ জেলা ঘুরে দেখুন, স্বেচ্ছাসেবক হোন, ভ্রমণ পরিকল্পনা করুন, রক্তদাতা খুঁজুন, নিরাপদে দান করুন — বাংলা ও ইংরেজিতে।'),
    alternates: { languages: { bn: '/bn', en: '/en' } },
  };
}

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const user = supabaseConfigured() ? await getUser() : null;
  return (
    <html lang={locale}>
      <body className="min-h-dvh font-sans antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-white">
          {locale === 'bn' ? 'মূল অংশে যান' : 'Skip to content'}
        </a>
        <TopNav locale={locale} signedIn={!!user} />
        <main id="main" className="mx-auto max-w-7xl px-4 pt-6">{children}</main>
        <Footer locale={locale} />
        <BottomTabs locale={locale} />
      </body>
    </html>
  );
}
