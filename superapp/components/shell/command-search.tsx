'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X, MapPin, Landmark, HandCoins, BookOpen, Compass, CornerDownLeft } from 'lucide-react';
import { tx, type Locale } from '@/lib/i18n';
import { modules, href } from '@/lib/modules';
import { ModuleIcon } from './icon';
import { cn } from '@/lib/utils';

type Hit = { kind: string; slug: string; title_en: string | null; title_bn: string | null; subtitle_en: string | null; subtitle_bn: string | null; href: string };

const kindIcon: Record<string, typeof MapPin> = { division: Compass, district: MapPin, place: Landmark, campaign: HandCoins, wiki: BookOpen };

export function CommandSearch({ locale, variant = 'bar' }: { locale: Locale; variant?: 'bar' | 'icon' }) {
  const t = tx(locale);
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => { if (open) { ref.current?.showModal(); } else { ref.current?.close(); } }, [open]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(true); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setHits([]); return; }
    const ctl = new AbortController();
    setLoading(true);
    const id = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(term)}&locale=${locale}`, { signal: ctl.signal })
        .then((r) => r.json()).then((d) => { setHits(d.results ?? []); setActive(0); })
        .catch(() => {}).finally(() => setLoading(false));
    }, 180);
    return () => { clearTimeout(id); ctl.abort(); };
  }, [q, locale]);

  const actions = modules.filter((m) => q.trim().length < 2 || `${m.en} ${m.bn}`.toLowerCase().includes(q.trim().toLowerCase()))
    .map((m) => ({ kind: 'module', slug: m.key, title_en: m.en, title_bn: m.bn, subtitle_en: m.descEn, subtitle_bn: m.descBn, href: href(locale, m.href), icon: m.icon }));
  const list: Array<Hit & { icon?: string }> = [...hits, ...actions.slice(0, hits.length ? 3 : 11)];
  const go = (h: Hit) => { setOpen(false); setQ(''); router.push(h.href); };

  return (
    <>
      {variant === 'bar' ? (
        <button type="button" onClick={() => setOpen(true)} data-testid="search-open"
          className="flex w-full max-w-xs items-center gap-2 rounded-full border border-ink/10 bg-white px-3.5 py-2 text-sm text-ink/55 hover:border-emerald/40">
          <Search className="size-4" />{t('Search districts, places, causes…', 'জেলা, স্থান, উদ্যোগ খুঁজুন…')}
          <kbd className="ml-auto hidden rounded bg-ink/5 px-1.5 text-[11px] lg:inline">⌘K</kbd>
        </button>
      ) : (
        <button type="button" onClick={() => setOpen(true)} aria-label={t('Search', 'খুঁজুন')} data-testid="search-open-icon"
          className="grid size-10 place-items-center rounded-full hover:bg-ink/5"><Search className="size-5" /></button>
      )}
      <dialog ref={ref} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === ref.current) setOpen(false); }}
        className="m-auto mt-[8vh] w-[min(640px,94vw)] rounded-3xl bg-paper p-0 shadow-2xl backdrop:bg-ink/50 backdrop:backdrop-blur-sm">
        <div className="flex items-center gap-2 border-b border-ink/10 px-4">
          <Search className="size-5 text-ink/50" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} data-testid="search-input"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, list.length - 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
              if (e.key === 'Enter' && list[active]) { e.preventDefault(); go(list[active]); }
            }}
            placeholder={t('Try “Cumilla”, “Sundarbans” or “সিলেট”', '“কুমিল্লা”, “সুন্দরবন” বা “Sylhet” লিখুন')}
            className="h-14 flex-1 bg-transparent text-base outline-none" />
          <button type="button" onClick={() => setOpen(false)} aria-label={t('Close', 'বন্ধ')} className="rounded-full p-1.5 hover:bg-ink/5"><X className="size-5" /></button>
        </div>
        <ul className="max-h-[60vh] overflow-y-auto p-2" role="listbox">
          {loading && hits.length === 0 && <li className="px-3 py-2 text-sm text-ink/50">{t('Searching…', 'খোঁজা হচ্ছে…')}</li>}
          {!loading && q.trim().length >= 2 && hits.length === 0 && (
            <li className="px-3 py-2 text-sm text-ink/60">
              {t('No places matched. ', 'কোনো স্থান মেলেনি। ')}
              <button type="button" className="font-semibold text-emerald-700 underline" onClick={() => go({ kind: 'wiki', slug: '', title_en: '', title_bn: '', subtitle_en: '', subtitle_bn: '', href: href(locale, `/wiki?q=${encodeURIComponent(q.trim())}`) })}>
                {t('Search the encyclopedia', 'জ্ঞানকোষে খুঁজুন')}
              </button>
            </li>
          )}
          {list.map((h, i) => {
            const Icon = kindIcon[h.kind];
            return (
              <li key={`${h.kind}:${h.slug}`} role="option" aria-selected={i === active}>
                <button type="button" onMouseEnter={() => setActive(i)} onClick={() => go(h)} data-testid={`search-hit-${h.kind}-${h.slug}`}
                  className={cn('flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left', i === active && 'bg-emerald-50')}>
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-emerald-700 shadow-sm">
                    {Icon ? <Icon className="size-4" /> : <ModuleIcon name={h.icon ?? 'Compass'} className="size-4" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{t(h.title_en || h.title_bn || '', h.title_bn || h.title_en || '')}</span>
                    <span className="block truncate text-xs text-ink/55">{t(h.subtitle_en ?? '', h.subtitle_bn ?? '')}</span>
                  </span>
                  {i === active && <CornerDownLeft className="size-4 text-ink/40" />}
                </button>
              </li>
            );
          })}
        </ul>
      </dialog>
    </>
  );
}
