import Link from 'next/link';
import { Suspense } from 'react';
import { UserRound } from 'lucide-react';
import { tx, type Locale } from '@/lib/i18n';
import { href } from '@/lib/modules';
import { LocaleToggle } from './locale-toggle';
import { SosButton } from './sos';
import { CommandSearch } from './command-search';
import { NavLinks } from './nav-links';

export function Logo({ locale }: { locale: Locale }) {
  return (
    <Link href={href(locale, '/')} className="flex items-center gap-2 font-extrabold tracking-tight" data-testid="logo">
      <span aria-hidden className="relative grid size-9 place-items-center rounded-xl bg-emerald">
        <span className="size-4 rounded-full bg-crimson" />
      </span>
      <span className="leading-tight">
        <span className="block text-[15px]">{locale === 'bn' ? 'অসাধারণ বাংলাদেশ' : 'Awesome Bangladesh'}</span>
        <span className="block text-[10px] font-semibold uppercase tracking-[.18em] text-ink/50">{locale === 'bn' ? 'Awesome Bangladesh' : 'অসাধারণ বাংলাদেশ'}</span>
      </span>
    </Link>
  );
}

export function TopNav({ locale, signedIn }: { locale: Locale; signedIn: boolean }) {
  const t = tx(locale);
  return (
    <header className="glass sticky top-0 z-40 border-b border-ink/5">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4">
        <Logo locale={locale} />
        <NavLinks locale={locale} />
        <div className="ml-auto hidden flex-1 justify-end md:flex"><CommandSearch locale={locale} /></div>
        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <span className="md:hidden"><CommandSearch locale={locale} variant="icon" /></span>
          <Suspense fallback={null}><LocaleToggle locale={locale} /></Suspense>
          <SosButton locale={locale} compact />
          <Link href={href(locale, signedIn ? '/me' : '/sign-in')} data-testid="account-link"
            className="hidden items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-sm font-semibold text-white sm:inline-flex">
            <UserRound className="size-4" />{signedIn ? t('Account', 'অ্যাকাউন্ট') : t('Sign in', 'সাইন ইন')}
          </Link>
        </div>
      </div>
    </header>
  );
}
