import 'server-only';
import { redirect } from 'next/navigation';
import { getProfile } from '@/lib/supabase/server';
import type { Locale } from '@/lib/i18n';

/** Redirects to sign-in (then back to `next`) when signed out. */
export async function requireUser(locale: Locale, next: string) {
  const { user, profile } = await getProfile();
  if (!user) redirect(`/${locale}/sign-in?next=${encodeURIComponent(next)}`);
  return { user, profile };
}

export async function requireStaff(locale: Locale) {
  const { user, profile } = await requireUser(locale, `/${locale}/admin`);
  if (!profile || !['admin', 'moderator'].includes(profile.role)) redirect(`/${locale}/me?staff=0`);
  return { user, profile };
}

/** Only allow same-site relative paths as post-login targets. */
export function safeNext(next: string | null | undefined, fallback: string) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : fallback;
}
