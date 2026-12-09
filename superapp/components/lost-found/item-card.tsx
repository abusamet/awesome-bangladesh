import Link from 'next/link';
import { MapPin, CalendarDays } from 'lucide-react';
import { tx, dateFmt, type Locale } from '@/lib/i18n';
import { href } from '@/lib/modules';
import { lfCategory } from '@/lib/lostfound';
import { Badge } from '@/components/ui/badge';

export type LfItem = { id: string; kind: 'lost' | 'found'; category: string; title: string; description: string; district_id: number; area_text: string | null; occurred_on: string; status: string; photo_path: string | null; created_at: string };

export function LfCard({ locale, item, photo, district }: { locale: Locale; item: LfItem; photo?: string | null; district?: { name_en: string; name_bn: string } }) {
  const t = tx(locale);
  const cat = lfCategory(item.category);
  return (
    <Link href={href(locale, `/lost-found/${item.id}`)} className="bento flex min-w-0 gap-4 p-4 hover:shadow-md" data-testid={`lf-item-${item.id}`}>
      {photo ? <img src={photo} alt="" className="size-24 shrink-0 rounded-xl object-cover" /> : <div className="grid size-24 shrink-0 place-items-center rounded-xl bg-paper text-3xl">{item.kind === 'lost' ? '🔎' : '📦'}</div>}
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap gap-1.5">
          <Badge tone={item.kind === 'lost' ? 'crimson' : 'emerald'}>{item.kind === 'lost' ? t('Lost', 'হারানো') : t('Found', 'পাওয়া গেছে')}</Badge>
          {cat && <Badge>{t(cat[1], cat[2])}</Badge>}
          {item.status === 'reunited' && <Badge tone="gold">{t('Reunited', 'ফেরত পেয়েছে')}</Badge>}
          {item.status === 'pending_review' && <Badge tone="gold">{t('Awaiting review', 'যাচাই চলছে')}</Badge>}
        </div>
        <h3 className="truncate font-bold">{item.title}</h3>
        <p className="line-clamp-2 text-sm text-ink/65">{item.description}</p>
        <p className="flex flex-wrap gap-x-3 text-xs text-ink/55">
          {district && <span className="flex items-center gap-1"><MapPin className="size-3" />{[item.area_text, t(district.name_en, district.name_bn)].filter(Boolean).join(', ')}</span>}
          <span className="flex items-center gap-1"><CalendarDays className="size-3" />{dateFmt(locale, item.occurred_on)}</span>
        </p>
      </div>
    </Link>
  );
}
