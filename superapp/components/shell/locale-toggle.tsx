'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { switchLocalePath, type Locale } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export function LocaleToggle({ locale, className }: { locale: Locale; className?: string }) {
  const pathname = usePathname();
  const search = useSearchParams();
  const qs = search.toString() ? `?${search.toString()}` : '';
  return (
    <div className={cn('flex rounded-full border border-ink/10 bg-white p-0.5 text-xs font-bold', className)} role="group" aria-label="Language">
      {(['bn', 'en'] as const).map((l) => (
        <Link key={l} href={switchLocalePath(pathname, l) + qs} hrefLang={l} aria-current={l === locale ? 'true' : undefined}
          className={cn('rounded-full px-2.5 py-1', l === locale ? 'bg-ink text-white' : 'text-ink/60 hover:text-ink')}>
          {l === 'bn' ? 'বাং' : 'EN'}
        </Link>
      ))}
    </div>
  );
}
