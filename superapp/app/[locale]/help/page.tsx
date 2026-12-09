import type { Metadata } from 'next';
import { tx, type Locale } from '@/lib/i18n';
import { usdBdtRate } from '@/lib/fx';
import { HelplineGrid, NearestHelp } from '@/components/shell/sos';
import { ShareLocation, CurrencyConverter } from '@/components/help-tools';

export const metadata: Metadata = { title: 'Help & SOS' };

const PHRASES = [
  ['Help!', 'বাঁচাও! / সাহায্য করুন!', 'Bachao! / Shahajjo korun!'],
  ['Call the police', 'পুলিশ ডাকুন', 'Police dakun'],
  ['I need a doctor', 'আমার ডাক্তার দরকার', 'Amar daktar dorkar'],
  ['Where is the hospital?', 'হাসপাতাল কোথায়?', 'Haspatal kothay?'],
  ['I am lost', 'আমি পথ হারিয়েছি', 'Ami poth hariyechi'],
  ['How much is this?', 'এটার দাম কত?', 'Etar dam koto?'],
  ['Thank you', 'ধন্যবাদ', 'Dhonnobad'],
];

export default async function HelpPage({ params }: PageProps<'/[locale]/help'>) {
  const locale = (await params).locale as Locale;
  const t = tx(locale);
  const fx = await usdBdtRate();
  return (
    <div className="space-y-8">
      <header><h1 className="text-3xl font-extrabold">{t('Help & SOS', 'সাহায্য ও জরুরি')}</h1><p className="text-ink/60">{t('Tap a number to call. All four are free from any phone in Bangladesh.', 'নম্বরে ট্যাপ করে কল করুন। বাংলাদেশের যেকোনো ফোন থেকে চারটিই বিনা মূল্যে।')}</p></header>
      <HelplineGrid locale={locale} />
      <div className="grid gap-4 lg:grid-cols-2">
        <NearestHelp locale={locale} />
        <ShareLocation locale={locale} />
      </div>
      <section className="bento p-5">
        <h2 className="mb-2 font-bold">{t('When you call 999, say:', '৯৯৯-এ কল করলে বলুন:')}</h2>
        <ol className="list-decimal space-y-1 pl-5 text-ink/80">
          <li>{t('What happened (fire, accident, crime, medical).', 'কী হয়েছে (আগুন, দুর্ঘটনা, অপরাধ, অসুস্থতা)।')}</li>
          <li>{t('Exact place: district, upazila, road, a nearby landmark.', 'সঠিক জায়গা: জেলা, উপজেলা, রাস্তা, কাছের পরিচিত স্থান।')}</li>
          <li>{t('How many people are hurt.', 'কতজন আহত।')}</li>
          <li>{t('Your name and phone number. Stay on the line.', 'আপনার নাম ও ফোন নম্বর। লাইনে থাকুন।')}</li>
        </ol>
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="bento p-5">
          <h2 className="mb-3 font-bold">{t('Useful phrases', 'দরকারি বাক্য')}</h2>
          <table className="w-full text-sm"><tbody>{PHRASES.map(([en, bn, tr]) => <tr key={en} className="border-t border-ink/5"><td className="py-2 pr-2">{en}</td><td className="py-2 pr-2 font-semibold" lang="bn">{bn}</td><td className="py-2 text-ink/55">{tr}</td></tr>)}</tbody></table>
        </section>
        <CurrencyConverter locale={locale} rate={fx.rate} />
      </div>
    </div>
  );
}
