import type { Metadata } from 'next';
import Link from 'next/link';
import { Search, ExternalLink } from 'lucide-react';
import { tx, type Locale } from '@/lib/i18n';
import { searchWiki, wikiUrl, type WikiLang } from '@/lib/wiki';
import { ENCYCLOPEDIA } from '@/lib/topics';
import { href } from '@/lib/modules';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/form';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Encyclopedia' };

export default async function WikiHome({ params, searchParams }: PageProps<'/[locale]/wiki'>) {
  const locale = (await params).locale as Locale;
  const sp = await searchParams;
  const t = tx(locale);
  const q = typeof sp.q === 'string' ? sp.q.trim().slice(0, 100) : '';
  const lang: WikiLang = sp.lang === 'en' || sp.lang === 'bn' ? sp.lang : locale;
  const results = q ? await searchWiki(lang, q) : null;
  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-extrabold">{t('Encyclopedia', 'জ্ঞানকোষ')}</h1>
        <p className="text-ink/60">{t('Live Wikipedia in Bangla and English, cached for fast reading.', 'বাংলা ও ইংরেজি উইকিপিডিয়া, দ্রুত পড়ার জন্য সংরক্ষিত।')}</p>
      </header>
      <form className="flex flex-wrap gap-2" role="search">
        <div className="relative min-w-60 flex-1"><Search className="absolute left-3 top-3 size-4 text-ink/40" /><Input name="q" defaultValue={q} className="pl-9" placeholder={t('Search Wikipedia', 'উইকিপিডিয়ায় খুঁজুন')} data-testid="wiki-q" /></div>
        <div className="flex rounded-full bg-ink/5 p-1 text-sm font-semibold">
          {(['bn', 'en'] as const).map((l) => <label key={l} className={cn('cursor-pointer rounded-full px-3 py-1.5', lang === l && 'bg-white shadow-sm')}><input type="radio" name="lang" value={l} defaultChecked={lang === l} className="sr-only" />{l === 'bn' ? 'বাংলা' : 'English'}</label>)}
        </div>
        <Button type="submit">{t('Search', 'খুঁজুন')}</Button>
      </form>
      {q && (
        <section data-testid="wiki-results">
          {results === null ? (
            <p className="bento p-4 text-sm">{t('Wikipedia search is unreachable right now. ', 'উইকিপিডিয়া সার্চ এখন পাওয়া যাচ্ছে না। ')}
              <a className="font-semibold text-emerald-700 underline" href={`https://${lang}.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}`} target="_blank" rel="noreferrer">{t('Search on wikipedia.org', 'wikipedia.org-এ খুঁজুন')}</a></p>
          ) : results.length === 0 ? <p>{t('No articles found.', 'কোনো নিবন্ধ পাওয়া যায়নি।')}</p> : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {results.map((r) => (
                <li key={r.key} className="bento p-4">
                  <Link href={href(locale, `/wiki/${lang}/${encodeURIComponent(r.key)}`)} className="font-bold hover:underline">{r.title}</Link>
                  {r.description && <p className="text-sm text-ink/60">{r.description}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {ENCYCLOPEDIA.map((g) => (
        <section key={g.en}>
          <h2 className="mb-3 text-xl font-bold">{t(g.en, g.bn)}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {g.items.map((i) => {
              const l: WikiLang = locale === 'bn' && i.bn ? 'bn' : 'en';
              const title = l === 'bn' ? i.bn! : i.en;
              return <Link key={i.en} href={href(locale, `/wiki/${l}/${encodeURIComponent(title)}`)} className="bento p-4 font-semibold hover:shadow-md" data-testid={`topic-${i.en}`}>{t(i.labelEn, i.labelBn)}</Link>;
            })}
          </div>
        </section>
      ))}
      <p className="flex items-center gap-1 text-xs text-ink/45">{t('Content from Wikipedia under CC BY-SA 4.0.', 'বিষয়বস্তু উইকিপিডিয়া থেকে, CC BY-SA 4.0।')} <a href={wikiUrl(lang, 'Bangladesh')} target="_blank" rel="noreferrer"><ExternalLink className="size-3" /></a></p>
    </div>
  );
}
