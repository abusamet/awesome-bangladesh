import Link from 'next/link';
import { BadgeCheck } from 'lucide-react';
import { tx, bdt, numberFmt, type Locale } from '@/lib/i18n';
import { href } from '@/lib/modules';
import { CATEGORIES } from '@/lib/give';
import { Badge } from '@/components/ui/badge';

export type CampaignRow = { id: string; slug: string; title_en: string; title_bn: string; summary_en: string; summary_bn: string; organization_name: string; category: string; goal_bdt: number; raised_bdt: number; donor_count: number; is_zakat_eligible: boolean; ngoab_verified: boolean; ends_on: string | null; status: string };

export function Progress({ raised, goal }: { raised: number; goal: number }) {
  const pct = Math.min(100, Math.round((raised / goal) * 100));
  return <div className="h-2 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-emerald" style={{ width: `${pct}%` }} /></div>;
}

export function CampaignCard({ locale, c }: { locale: Locale; c: CampaignRow }) {
  const t = tx(locale);
  const cat = CATEGORIES.find((x) => x[0] === c.category);
  return (
    <Link href={href(locale, `/give/${c.slug}`)} className="bento flex flex-col gap-3 p-5 hover:shadow-md" data-testid={`campaign-${c.slug}`}>
      <div className="flex flex-wrap gap-1.5">{cat && <Badge>{t(cat[1], cat[2])}</Badge>}{c.is_zakat_eligible && <Badge tone="emerald">{t('Zakat eligible', 'যাকাত গ্রহণযোগ্য')}</Badge>}</div>
      <h3 className="text-lg font-bold leading-snug">{t(c.title_en, c.title_bn)}</h3>
      <p className="line-clamp-2 text-sm text-ink/65">{t(c.summary_en, c.summary_bn)}</p>
      <p className="flex items-center gap-1 text-xs text-ink/55">{c.organization_name}{c.ngoab_verified && <BadgeCheck className="size-3.5 text-emerald-700" />}</p>
      <div className="mt-auto space-y-1">
        <Progress raised={Number(c.raised_bdt)} goal={Number(c.goal_bdt)} />
        <p className="text-sm"><strong>{bdt(locale, Number(c.raised_bdt))}</strong> <span className="text-ink/55">{t(`of ${bdt(locale, Number(c.goal_bdt))} · ${c.donor_count} donors`, `/ ${bdt(locale, Number(c.goal_bdt))} · ${numberFmt(locale, c.donor_count)} জন দাতা`)}</span></p>
      </div>
    </Link>
  );
}
