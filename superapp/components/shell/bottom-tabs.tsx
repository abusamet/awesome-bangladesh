'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Compass, HeartHandshake, Home, LayoutGrid, Users } from 'lucide-react';
import { tx, type Locale } from '@/lib/i18n';
import { href } from '@/lib/modules';
import { cn } from '@/lib/utils';

export function BottomTabs({ locale }: { locale: Locale }) {
  const t = tx(locale);
  const pathname = usePathname();
  const tabs = [
    { path: '/', icon: Home, label: t('Home', 'হোম') },
    { path: '/explore', icon: Compass, label: t('Explore', 'ঘুরুন') },
    { path: '/volunteer', icon: HeartHandshake, label: t('Volunteer', 'স্বেচ্ছাসেবক'), raised: true },
    { path: '/community', icon: Users, label: t('Community', 'কমিউনিটি') },
    { path: '/more', icon: LayoutGrid, label: t('More', 'আরও') },
  ];
  return (
    <nav className="glass safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-ink/5 lg:hidden" aria-label={t('Tabs', 'ট্যাব')}>
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {tabs.map(({ path, icon: Icon, label, raised }) => {
          const h = href(locale, path);
          const on = path === '/' ? pathname === h : pathname === h || pathname.startsWith(h + '/');
          return (
            <li key={path}>
              <Link href={h} aria-current={on ? 'page' : undefined} data-testid={`tab-${path.slice(1) || 'home'}`}
                className={cn('flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold', on ? 'text-emerald-700' : 'text-ink/55')}>
                {raised ? (
                  <span className={cn('-mt-6 grid size-12 place-items-center rounded-2xl text-white shadow-lg', on ? 'bg-crimson-700' : 'bg-emerald')}><Icon className="size-6" /></span>
                ) : <Icon className="size-5" />}
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
