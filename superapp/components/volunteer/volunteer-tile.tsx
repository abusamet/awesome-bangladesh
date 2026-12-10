import Link from 'next/link';
import { tx, countryName, type Locale } from '@/lib/i18n';
import { squad } from '@/lib/volunteer';
import { href } from '@/lib/modules';
import { BadgeCheck } from 'lucide-react';

export type WallRow = {
  member_id: string; display_name: string; display_name_bn: string | null; scope: 'domestic' | 'abroad'; district_name_en: string | null; district_name_bn: string | null;
  country_code: string | null; city: string | null; squad_role: string; pledge: string | null; latest_card_url: string | null; avatar_url?: string | null; total_count: number;
};

export function VolunteerTile({ locale, r }: { locale: Locale; r: WallRow }) {
  const t = tx(locale);
  const s = squad(r.squad_role);
  const where = r.scope === 'domestic' ? t(r.district_name_en ?? '', r.district_name_bn ?? '') : `${r.city}, ${countryName(locale, r.country_code ?? '')}`;
  const name = locale === 'bn' ? r.display_name_bn || r.display_name : r.display_name;
  return (
    <Link href={href(locale, `/v/${r.member_id}`)} className="bento group block overflow-hidden transition hover:shadow-md" data-testid={`wall-${r.member_id}`}>
      {r.latest_card_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={r.latest_card_url} alt={t(`${name}'s volunteer card`, `${name}-এর স্বেচ্ছাসেবক কার্ড`)} loading="lazy" className="aspect-square w-full object-cover object-top" />
      ) : (
        <div className="grid aspect-square place-items-center bg-gradient-to-br from-emerald to-emerald-700 text-6xl font-black text-white">{Array.from(name)[0]}</div>
      )}
      <div className="p-3">
        <p className="flex items-center gap-1 truncate font-bold">{name}<BadgeCheck className="size-4 shrink-0 text-emerald-700" /></p>
        <p className="truncate text-xs text-ink/60">{t(s.en, s.bn)} · {where}</p>
        <p className="mt-1 font-mono text-[11px] text-ink/40">{r.member_id}</p>
      </div>
    </Link>
  );
}
