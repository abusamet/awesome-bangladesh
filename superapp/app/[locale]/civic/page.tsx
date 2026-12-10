import type { Metadata } from 'next';
import Link from 'next/link';
import { Scale, ShieldCheck, BookOpen } from 'lucide-react';
import { tx, type Locale } from '@/lib/i18n';
import { CIVIC } from '@/lib/topics';
import { getSummary, type WikiLang } from '@/lib/wiki';
import { href } from '@/lib/modules';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Civic & politics reference' };

export default async function CivicPage({ params }: PageProps<'/[locale]/civic'>) {
  const locale = (await params).locale as Locale;
  const t = tx(locale);
  const items = await Promise.all(CIVIC.map(async (c) => {
    const lang: WikiLang = locale === 'bn' && c.bn ? 'bn' : 'en';
    const title = lang === 'bn' ? c.bn! : c.en;
    return { c, lang, title, s: await getSummary(lang, title, c.topic) };
  }));
  const { count } = await (await createClient()).from('parliament_constituencies').select('*', { count: 'exact', head: true });
  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <h1 className="text-3xl font-extrabold">{t('Civic & politics reference', 'নাগরিক ও রাজনীতি তথ্য')}</h1>
        <div className="grid gap-3 md:grid-cols-3" data-testid="neutrality-policy">
          {[
            [Scale, t('Strictly neutral', 'কঠোরভাবে নিরপেক্ষ'), t('No ratings, rankings, endorsements or opinions. We never promote a party or a candidate.', 'কোনো রেটিং, র‍্যাংকিং, সমর্থন বা মতামত নেই। আমরা কোনো দল বা প্রার্থীর প্রচার করি না।')],
            [BookOpen, t('Sourced only', 'শুধু তথ্যসূত্রভিত্তিক'), t('Every page is a Wikipedia article shown with its citations, revision and licence.', 'প্রতিটি পাতা উইকিপিডিয়ার নিবন্ধ, তথ্যসূত্র, সংস্করণ ও লাইসেন্সসহ।')],
            [ShieldCheck, t('Reader reports', 'পাঠকের রিপোর্ট'), t('Anyone signed in can flag a page; it is hidden until a moderator reviews it.', 'সাইন ইন করা যে কেউ পাতা রিপোর্ট করতে পারেন; মডারেটর না দেখা পর্যন্ত তা লুকানো থাকে।')],
          ].map(([Icon, title, body]) => {
            const I = Icon as typeof Scale;
            return <div key={String(title)} className="bento p-4"><I className="mb-2 size-5 text-emerald-700" /><p className="font-bold">{title as string}</p><p className="text-sm text-ink/65">{body as string}</p></div>;
          })}
        </div>
      </header>
      <section className="grid gap-4 md:grid-cols-2">
        {items.map(({ c, lang, title, s }) => (
          <article key={c.en} className="bento flex flex-col p-5" data-testid={`civic-${c.topic}`}>
            <h2 className="text-lg font-bold">{t(c.labelEn, c.labelBn)}</h2>
            <p className="mt-1 line-clamp-5 flex-1 text-sm text-ink/70">{s?.extract ?? t('Summary unavailable right now; open the article to read it.', 'সারাংশ এখন পাওয়া যাচ্ছে না; পড়তে নিবন্ধটি খুলুন।')}</p>
            <Link href={href(locale, `/wiki/${lang}/${encodeURIComponent(title)}`)} className="mt-3 text-sm font-semibold text-emerald-700 underline">{t('Read the article', 'নিবন্ধটি পড়ুন')}</Link>
          </article>
        ))}
      </section>
      {!count && (
        <p className="text-sm text-ink/55">{t('Constituency-by-district lookup appears here once staff import the 300 seats; until then use the constituency list above.', 'কর্মীরা ৩০০ আসন যুক্ত করলে জেলাভিত্তিক আসন খোঁজা এখানে দেখা যাবে; ততক্ষণ ওপরের আসন তালিকা দেখুন।')}</p>
      )}
    </div>
  );
}
