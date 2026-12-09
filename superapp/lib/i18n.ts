export const locales = ['bn', 'en'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'bn';

export function isLocale(x: string | undefined | null): x is Locale {
  return x === 'bn' || x === 'en';
}

/** Bilingual picker: `const t = tx(locale); t('Explore', 'ঘুরে দেখুন')`. */
export function tx(locale: Locale) {
  return (en: string, bn: string) => (locale === 'bn' ? bn : en);
}

/** Picks the right column of a bilingual row, falling back to the other language. */
export function pick(locale: Locale, en: string | null | undefined, bn: string | null | undefined): string {
  return (locale === 'bn' ? bn || en : en || bn) ?? '';
}

export function numberFmt(locale: Locale, n: number, opts?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(locale === 'bn' ? 'bn-BD' : 'en-IN', opts).format(n);
}

export function bdt(locale: Locale, n: number) {
  return `৳${numberFmt(locale, Math.round(n))}`;
}

export function usd(locale: Locale, n: number) {
  return new Intl.NumberFormat(locale === 'bn' ? 'bn-BD' : 'en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
}

export function dateFmt(locale: Locale, d: string | Date, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  return new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', { timeZone: 'Asia/Dhaka', ...opts }).format(typeof d === 'string' ? new Date(d) : d);
}

export function countryName(locale: Locale, code: string) {
  try {
    return new Intl.DisplayNames([locale === 'bn' ? 'bn' : 'en'], { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** Swap the locale segment of a pathname: /bn/explore → /en/explore */
export function switchLocalePath(pathname: string, to: Locale) {
  const parts = pathname.split('/');
  if (isLocale(parts[1])) parts[1] = to;
  else parts.splice(1, 0, to);
  return parts.join('/') || `/${to}`;
}
