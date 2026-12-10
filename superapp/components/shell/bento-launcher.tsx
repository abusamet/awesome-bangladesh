import Link from 'next/link';
import { tx, type Locale } from '@/lib/i18n';
import { modules, href } from '@/lib/modules';
import { ModuleIcon } from './icon';
import { cn } from '@/lib/utils';

const tones: Record<string, string> = {
  volunteer: 'bg-emerald text-white', explore: 'bg-white', plan: 'bg-white', wiki: 'bg-white', civic: 'bg-white',
  community: 'bg-white', blood: 'bg-crimson-50', help: 'bg-crimson-700 text-white', give: 'bg-white', zakat: 'bg-white', lostfound: 'bg-white',
};

export function BentoLauncher({ locale }: { locale: Locale }) {
  const t = tx(locale);
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {modules.map((m, i) => (
        <Link key={m.key} href={href(locale, m.href)} data-testid={`bento-${m.key}`}
          className={cn('bento group flex flex-col justify-between p-4 transition hover:-translate-y-0.5 hover:shadow-md', tones[m.key], i === 0 && 'col-span-2 sm:row-span-2 sm:p-6')}>
          <span className={cn('grid size-10 place-items-center rounded-xl', tones[m.key].includes('text-white') ? 'bg-white/15' : 'bg-emerald-50 text-emerald-700')}>
            <ModuleIcon name={m.icon} className="size-5" />
          </span>
          <span className="mt-6">
            <span className={cn('block font-extrabold', i === 0 ? 'text-2xl' : 'text-base')}>{t(m.en, m.bn)}</span>
            <span className={cn('block text-xs', tones[m.key].includes('text-white') ? 'text-white/80' : 'text-ink/55')}>{t(m.descEn, m.descBn)}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}
