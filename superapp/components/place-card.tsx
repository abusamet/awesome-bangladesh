import Link from 'next/link';
import { Award, ShieldAlert } from 'lucide-react';
import { tx, type Locale } from '@/lib/i18n';
import { getDistrict, divisionTone, type Place } from '@/lib/geo';
import { href } from '@/lib/modules';
import { cn } from '@/lib/utils';

export function PlaceCard({ locale, place, className }: { locale: Locale; place: Place; className?: string }) {
  const t = tx(locale);
  const d = getDistrict(place.district);
  return (
    <Link href={href(locale, `/places/${place.slug}`)} data-testid={`place-${place.slug}`}
      className={cn('group relative flex min-h-44 flex-col justify-end overflow-hidden rounded-3xl bg-gradient-to-br p-5 text-white shadow-sm transition hover:shadow-lg', divisionTone[d?.division ?? 'dhaka'], className)}>
      <span aria-hidden className="absolute -right-6 -top-8 text-[120px] font-black leading-none opacity-10">{(locale === 'bn' ? place.nameBn : place.nameEn).slice(0, 1)}</span>
      <span className="flex flex-wrap gap-1.5 text-[11px] font-bold uppercase tracking-wide">
        {place.kind === 'unesco' && <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5"><Award className="size-3" />UNESCO {place.unescoYear}</span>}
        {place.permitRequired && <span className="inline-flex items-center gap-1 rounded-full bg-gold/90 px-2 py-0.5 text-ink"><ShieldAlert className="size-3" />{t('Permit', 'অনুমতি')}</span>}
      </span>
      <span className="mt-2 text-xl font-extrabold leading-tight">{t(place.nameEn, place.nameBn)}</span>
      <span className="text-sm text-white/80">{d ? t(d.nameEn, d.nameBn) : ''}</span>
    </Link>
  );
}
