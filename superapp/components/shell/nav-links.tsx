'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { tx, type Locale } from '@/lib/i18n';
import { href } from '@/lib/modules';
import { cn } from '@/lib/utils';

const links = [
  { path: '/explore', en: 'Explore', bn: 'ঘুরে দেখুন' },
  { path: '/volunteer', en: 'Volunteer', bn: 'স্বেচ্ছাসেবক' },
  { path: '/plan', en: 'Plan', bn: 'পরিকল্পনা' },
  { path: '/community', en: 'Community', bn: 'কমিউনিটি' },
  { path: '/give', en: 'Give', bn: 'দান' },
  { path: '/more', en: 'More', bn: 'আরও' },
];

export function NavLinks({ locale }: { locale: Locale }) {
  const t = tx(locale);
  const pathname = usePathname();
  return (
    <nav className="hidden items-center gap-1 lg:flex" aria-label={t('Main', 'প্রধান')}>
      {links.map((l) => {
        const h = href(locale, l.path);
        const on = pathname === h || pathname.startsWith(h + '/');
        return (
          <Link key={l.path} href={h} aria-current={on ? 'page' : undefined}
            className={cn('rounded-full px-3 py-1.5 text-sm font-semibold transition', on ? 'bg-emerald-50 text-emerald-700' : 'text-ink/70 hover:bg-ink/5 hover:text-ink')}>
            {t(l.en, l.bn)}
          </Link>
        );
      })}
    </nav>
  );
}
