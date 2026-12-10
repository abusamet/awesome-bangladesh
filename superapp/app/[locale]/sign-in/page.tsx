import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { tx, type Locale } from '@/lib/i18n';
import { getUser } from '@/lib/supabase/server';
import { safeNext } from '@/lib/auth';
import { SignInForm } from './sign-in-form';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };

export default async function SignInPage({ params, searchParams }: PageProps<'/[locale]/sign-in'>) {
  const locale = (await params).locale as Locale;
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === 'string' ? sp.next : null, `/${locale}/me`);
  if (await getUser()) redirect(next);
  const t = tx(locale);
  return (
    <div className="mx-auto max-w-md py-6">
      <div className="bento p-6 sm:p-8">
        <h1 className="text-2xl font-extrabold">{t('Sign in or create an account', 'সাইন ইন বা অ্যাকাউন্ট খুলুন')}</h1>
        <p className="mb-6 mt-1 text-sm text-ink/60">{t('No password needed. We email you a one-time code.', 'পাসওয়ার্ড লাগবে না। আমরা ইমেইলে এককালীন কোড পাঠাব।')}</p>
        <SignInForm locale={locale} next={next} />
      </div>
    </div>
  );
}
