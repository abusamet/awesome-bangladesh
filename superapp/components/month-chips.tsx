import { tx, type Locale } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export function MonthChips({ locale, months }: { locale: Locale; months: number[] }) {
  const t = tx(locale);
  const now = Number(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Dhaka', month: 'numeric' }).format(new Date()));
  const fmt = new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en', { month: 'short' });
  return (
    <div>
      <p className="mb-1 text-sm font-semibold text-ink/60">{t('Best months', 'সেরা সময়')}</p>
      <ul className="flex flex-wrap gap-1">
        {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
          <li key={m} className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', months.includes(m) ? 'bg-emerald text-white' : 'bg-ink/5 text-ink/40', m === now && 'ring-2 ring-crimson')}>
            {fmt.format(new Date(2026, m - 1, 15))}
          </li>
        ))}
      </ul>
    </div>
  );
}
