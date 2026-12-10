import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ExternalLink, Languages, Scale } from 'lucide-react';
import { tx, type Locale } from '@/lib/i18n';
import { getArticle, langLink, wikiUrl, type WikiLang } from '@/lib/wiki';
import { CIVIC, ENCYCLOPEDIA, POLITICS_TOPICS } from '@/lib/topics';
import { href } from '@/lib/modules';
import { ReportNeutrality } from '@/components/report-neutrality';

function topicFor(title: string) {
  const all = [...CIVIC, ...ENCYCLOPEDIA.flatMap((g) => g.items)];
  return all.find((x) => x.en === title || x.bn === title)?.topic ?? 'other';
}

export async function generateMetadata({ params }: PageProps<'/[locale]/wiki/[lang]/[title]'>): Promise<Metadata> {
  const { title } = await params;
  return { title: decodeURIComponent(title).replace(/_/g, ' ') };
}

export default async function ArticlePage({ params }: PageProps<'/[locale]/wiki/[lang]/[title]'>) {
  const { locale: l, lang: lg, title: raw } = await params;
  const locale = l as Locale;
  if (lg !== 'en' && lg !== 'bn') notFound();
  const lang = lg as WikiLang;
  const title = decodeURIComponent(raw);
  const t = tx(locale);
  const topic = topicFor(title);
  const [a, other] = await Promise.all([getArticle(lang, title, topic), langLink(lang, title)]);
  const politics = POLITICS_TOPICS.includes(topic);
  if (!a) {
    return (
      <div className="mx-auto max-w-2xl space-y-3 py-10 text-center">
        <h1 className="text-2xl font-bold">{title.replace(/_/g, ' ')}</h1>
        <p className="text-ink/65">{t('This article could not be loaded from Wikipedia right now.', 'এই নিবন্ধটি এখন উইকিপিডিয়া থেকে আনা যাচ্ছে না।')}</p>
        <a href={wikiUrl(lang, title)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-emerald-700 underline">{t('Read it on wikipedia.org', 'wikipedia.org-এ পড়ুন')}<ExternalLink className="size-4" /></a>
      </div>
    );
  }
  const html = a.html.replaceAll('__WIKI__', `/${locale}/wiki`);
  return (
    <div className="grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="hidden lg:block">
        <nav className="sticky top-20 max-h-[80vh] space-y-1 overflow-y-auto text-sm" aria-label={t('Contents', 'সূচিপত্র')}>
          <p className="mb-2 font-bold">{t('Contents', 'সূচিপত্র')}</p>
          {a.sections.map((s) => <a key={s.id} href={`#${s.id}`} className={s.level === 3 ? 'block pl-3 text-ink/55 hover:text-ink' : 'block text-ink/75 hover:text-ink'}>{s.title}</a>)}
        </nav>
      </aside>
      <article className="min-w-0">
        <header className="mb-6 space-y-2 border-b border-ink/10 pb-4">
          <h1 className="text-3xl font-black" data-testid="wiki-title">{a.displayTitle}</h1>
          {a.description && <p className="text-ink/60">{a.description}</p>}
          <div className="flex flex-wrap items-center gap-3 text-sm">
            {other && <Link href={href(locale, `/wiki/${lang === 'en' ? 'bn' : 'en'}/${encodeURIComponent(other)}`)} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-700"><Languages className="size-4" />{lang === 'en' ? 'বাংলায় পড়ুন' : 'Read in English'}</Link>}
            <a href={a.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-ink/55">{t('Source', 'উৎস')}: {lang}.wikipedia.org <ExternalLink className="size-3" /></a>
            {a.revision && <span className="text-ink/45">rev {a.revision}</span>}
          </div>
          {politics && (
            <div className="flex gap-2 rounded-2xl bg-ink/[.04] p-3 text-sm text-ink/70" data-testid="neutral-note">
              <Scale className="size-4 shrink-0" />
              <div className="space-y-2">
                <p>{t('Civic reference shown exactly as published on Wikipedia, with its citations. Awesome Bangladesh adds no commentary and endorses no party or person.', 'নাগরিক তথ্য উইকিপিডিয়ায় প্রকাশিত রূপে, তথ্যসূত্রসহ দেখানো হচ্ছে। অসাধারণ বাংলাদেশ কোনো মন্তব্য যোগ করে না এবং কোনো দল বা ব্যক্তিকে সমর্থন করে না।')}</p>
                <ReportNeutrality locale={locale} lang={lang} title={a.title} />
              </div>
            </div>
          )}
        </header>
        {a.html ? <div className="wiki-content" lang={lang} dangerouslySetInnerHTML={{ __html: html }} /> : <p className="text-lg leading-relaxed">{a.extract}</p>}
        <footer className="mt-10 border-t border-ink/10 pt-4 text-xs text-ink/50">
          {t('This article uses material from the Wikipedia article', 'এই নিবন্ধে উইকিপিডিয়ার নিবন্ধ থেকে বিষয়বস্তু নেওয়া হয়েছে')} “<a className="underline" href={a.url}>{a.displayTitle}</a>”, {t('released under', 'যা প্রকাশিত')} <a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.
        </footer>
      </article>
    </div>
  );
}
