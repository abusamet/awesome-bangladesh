import Link from 'next/link';
import { BookOpen, ExternalLink } from 'lucide-react';
import { tx, type Locale } from '@/lib/i18n';
import { getSummary, wikiUrl, type WikiLang, type WikiTopic } from '@/lib/wiki';
import { href } from '@/lib/modules';

/** Live Wikipedia summary in the reader's language (falls back to English when no Bangla title is known). */
export async function WikiSummary({ locale, en, bn, topic = 'place' }: { locale: Locale; en: string; bn: string | null; topic?: WikiTopic }) {
  const t = tx(locale);
  const lang: WikiLang = locale === 'bn' && bn ? 'bn' : 'en';
  const title = lang === 'bn' ? bn! : en;
  const s = await getSummary(lang, title, topic);
  return (
    <section className="bento p-5" data-testid="wiki-summary">
      <h2 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-ink/50"><BookOpen className="size-4" />{t('From Wikipedia', 'উইকিপিডিয়া থেকে')}</h2>
      {s ? (
        <>
          <p className="leading-relaxed">{s.extract}</p>
          <p className="mt-3 flex flex-wrap gap-4 text-sm">
            <Link href={href(locale, `/wiki/${lang}/${encodeURIComponent(s.title)}`)} className="font-semibold text-emerald-700 underline">{t('Read the full article', 'পুরো নিবন্ধ পড়ুন')}</Link>
            <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-ink/50">wikipedia.org <ExternalLink className="size-3" /></a>
          </p>
          <p className="mt-2 text-[11px] text-ink/45">{t('Text: Wikipedia contributors, CC BY-SA 4.0.', 'লেখা: উইকিপিডিয়া অবদানকারী, CC BY-SA 4.0।')}</p>
        </>
      ) : (
        <p className="text-sm text-ink/65">
          {t('Wikipedia could not be reached right now. ', 'এই মুহূর্তে উইকিপিডিয়ায় পৌঁছানো যাচ্ছে না। ')}
          <a href={wikiUrl(lang, title)} target="_blank" rel="noreferrer" className="font-semibold text-emerald-700 underline">{t('Open the article on Wikipedia', 'উইকিপিডিয়ায় নিবন্ধটি খুলুন')}</a>
        </p>
      )}
    </section>
  );
}
