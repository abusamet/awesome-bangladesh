'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { HeartHandshake, Info } from 'lucide-react';
import { tx, bdt, dateFmt, type Locale } from '@/lib/i18n';
import { href } from '@/lib/modules';
import { Field, Input } from '@/components/ui/form';
import { cn } from '@/lib/utils';

const GOLD_NISAB_G = 87.48;   // 7.5 tola
const SILVER_NISAB_G = 612.36; // 52.5 tola
const BHORI_G = 11.664;

type Rate = { effective_date: string; gold_22k_bdt_per_gram: number; silver_22k_bdt_per_gram: number; source_name: string; source_url: string | null } | null;
type Camp = { slug: string; title_en: string; title_bn: string; organization_name: string };

const FIELDS = [
  ['cash', 'Cash in hand and in bank accounts / mobile wallets', 'হাতে, ব্যাংকে ও মোবাইল ওয়ালেটে নগদ'],
  ['investments', 'Shares, savings certificates, DPS, FDR', 'শেয়ার, সঞ্চয়পত্র, ডিপিএস, এফডিআর'],
  ['receivables', 'Money others owe you (that you expect back)', 'অন্যের কাছে পাওনা (ফেরত পাওয়ার আশা আছে)'],
  ['business', 'Business stock and goods for sale', 'ব্যবসার মজুদ ও বিক্রির পণ্য'],
] as const;

export function ZakatCalculator({ locale, rate, campaigns }: { locale: Locale; rate: Rate; campaigns: Camp[] }) {
  const t = tx(locale);
  const [v, setV] = useState<Record<string, string>>({});
  const [basis, setBasis] = useState<'silver' | 'gold'>('silver');
  const [goldUnit, setGoldUnit] = useState<'g' | 'bhori'>('bhori');
  const [goldPrice, setGoldPrice] = useState(rate ? String(rate.gold_22k_bdt_per_gram) : '');
  const [silverPrice, setSilverPrice] = useState(rate ? String(rate.silver_22k_bdt_per_gram) : '');
  const n = (k: string) => Math.max(0, Number(v[k]) || 0);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setV((s) => ({ ...s, [k]: e.target.value }));

  const r = useMemo(() => {
    const gp = Math.max(0, Number(goldPrice) || 0), sp = Math.max(0, Number(silverPrice) || 0);
    const unit = goldUnit === 'bhori' ? BHORI_G : 1;
    const gold = n('gold') * unit * gp, silver = n('silver') * unit * sp;
    const total = n('cash') + n('investments') + n('receivables') + n('business') + gold + silver - n('liabilities');
    const nisab = basis === 'gold' ? GOLD_NISAB_G * gp : SILVER_NISAB_G * sp;
    const ready = nisab > 0;
    const due = ready && total >= nisab;
    return { gold, silver, total, nisab, ready, due, zakat: due ? Math.round(total * 0.025 * 100) / 100 : 0 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v, basis, goldUnit, goldPrice, silverPrice]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="bento space-y-5 p-5">
        <section className="space-y-3">
          <h2 className="font-bold">{t('1. What you own', '১. আপনার সম্পদ')}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {FIELDS.map(([k, en, bn]) => <Field key={k} label={t(en, bn) + ' (৳)'} htmlFor={`z-${k}`}><Input id={`z-${k}`} type="number" min={0} inputMode="decimal" value={v[k] ?? ''} onChange={set(k)} data-testid={`z-${k}`} /></Field>)}
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="font-semibold text-ink/80">{t('Gold and silver measured in', 'সোনা ও রূপার মাপ')}</span>
            {(['bhori', 'g'] as const).map((u) => <button key={u} type="button" onClick={() => setGoldUnit(u)} aria-pressed={goldUnit === u} className={cn('rounded-full px-3 py-1 ring-1 ring-ink/10', goldUnit === u && 'bg-ink text-white')}>{u === 'g' ? t('grams', 'গ্রাম') : t('bhori (11.664 g)', 'ভরি (১১.৬৬৪ গ্রাম)')}</button>)}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('Gold you own', 'আপনার সোনা')} htmlFor="z-gold"><Input id="z-gold" type="number" min={0} step="any" value={v.gold ?? ''} onChange={set('gold')} data-testid="z-gold" /></Field>
            <Field label={t('Silver you own', 'আপনার রূপা')} htmlFor="z-silver"><Input id="z-silver" type="number" min={0} step="any" value={v.silver ?? ''} onChange={set('silver')} data-testid="z-silver" /></Field>
          </div>
        </section>
        <section className="space-y-3">
          <h2 className="font-bold">{t('2. What you owe now', '২. আপনার বর্তমান দেনা')}</h2>
          <Field label={t('Debts and bills due now (৳)', 'এখন পরিশোধযোগ্য ঋণ ও বিল (৳)')} htmlFor="z-liab"><Input id="z-liab" type="number" min={0} value={v.liabilities ?? ''} onChange={set('liabilities')} data-testid="z-liabilities" /></Field>
        </section>
        <section className="space-y-3">
          <h2 className="font-bold">{t('3. Nisab', '৩. নিসাব')}</h2>
          <div className="flex flex-wrap gap-2 text-sm">
            {(['silver', 'gold'] as const).map((b) => (
              <button key={b} type="button" onClick={() => setBasis(b)} aria-pressed={basis === b} data-testid={`basis-${b}`} className={cn('rounded-xl px-3 py-2 font-semibold ring-1 ring-ink/10', basis === b && 'bg-emerald text-white ring-emerald')}>
                {b === 'silver' ? t('Silver: 612.36 g (52.5 tola)', 'রূপা: ৬১২.৩৬ গ্রাম (৫২.৫ তোলা)') : t('Gold: 87.48 g (7.5 tola)', 'সোনা: ৮৭.৪৮ গ্রাম (৭.৫ তোলা)')}
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('22K gold price per gram (৳)', '২২ ক্যারেট সোনার দাম প্রতি গ্রাম (৳)')} htmlFor="z-gp"><Input id="z-gp" type="number" min={0} step="any" value={goldPrice} onChange={(e) => setGoldPrice(e.target.value)} data-testid="z-gold-price" /></Field>
            <Field label={t('22K silver price per gram (৳)', '২২ ক্যারেট রূপার দাম প্রতি গ্রাম (৳)')} htmlFor="z-sp"><Input id="z-sp" type="number" min={0} step="any" value={silverPrice} onChange={(e) => setSilverPrice(e.target.value)} data-testid="z-silver-price" /></Field>
          </div>
          <p className="flex items-start gap-1.5 text-xs text-ink/55"><Info className="mt-0.5 size-3.5 shrink-0" />
            {rate ? t(`Prices from ${rate.source_name}, ${dateFmt(locale, rate.effective_date)}. You can change them to today’s rate.`, `দাম: ${rate.source_name}, ${dateFmt(locale, rate.effective_date)}। আজকের দাম দিয়ে বদলাতে পারেন।`)
              : t('No rate has been entered yet. Type today’s BAJUS price per gram to calculate.', 'এখনো কোনো দাম দেওয়া হয়নি। হিসাব করতে আজকের বাজুস দাম (প্রতি গ্রাম) লিখুন।')}
            {' '}{t('Many scholars in Bangladesh advise the silver nisab because it is lower and so includes more people. Ask a trusted scholar if unsure.', 'বাংলাদেশের অনেক আলেম রূপার নিসাব ব্যবহারের পরামর্শ দেন, কারণ এটি কম এবং বেশি মানুষকে অন্তর্ভুক্ত করে। নিশ্চিত না হলে একজন বিশ্বস্ত আলেমের পরামর্শ নিন।')}
          </p>
        </section>
      </div>
      <aside className="space-y-4">
        <div className="bento space-y-2 p-5 lg:sticky lg:top-20" data-testid="zakat-result">
          <Row k={t('Gold value', 'সোনার মূল্য')} v={bdt(locale, r.gold)} />
          <Row k={t('Silver value', 'রূপার মূল্য')} v={bdt(locale, r.silver)} />
          <Row k={t('Net zakatable wealth', 'যাকাতযোগ্য নিট সম্পদ')} v={bdt(locale, r.total)} strong />
          <Row k={t('Nisab threshold', 'নিসাব সীমা')} v={r.ready ? bdt(locale, r.nisab) : '—'} />
          <hr className="border-ink/10" />
          <p className="text-sm text-ink/60">{t('Zakat due (2.5%)', 'প্রদেয় যাকাত (২.৫%)')}</p>
          <p className="text-3xl font-extrabold text-emerald-700" data-testid="zakat-due">{bdt(locale, r.zakat)}</p>
          <p className="text-sm text-ink/65" data-testid="zakat-status">
            {!r.ready ? t('Enter the metal price to see the nisab.', 'নিসাব দেখতে ধাতুর দাম লিখুন।')
              : r.due ? t('Your wealth is above nisab. If you have held it for one lunar year, Zakat is due.', 'আপনার সম্পদ নিসাবের বেশি। এক চান্দ্র বছর ধরে থাকলে যাকাত ফরজ।')
              : t('Your wealth is below nisab, so no Zakat is due.', 'আপনার সম্পদ নিসাবের কম, তাই যাকাত প্রদেয় নয়।')}
          </p>
        </div>
        {r.due && (
          <div className="bento space-y-2 p-5">
            <h3 className="flex items-center gap-2 font-bold"><HeartHandshake className="size-4 text-crimson-700" />{t('Pay your Zakat', 'যাকাত দিন')}</h3>
            {!campaigns.length ? <p className="text-sm text-ink/60">{t('No verified Zakat campaigns are live right now.', 'এখন কোনো যাচাইকৃত যাকাত উদ্যোগ চালু নেই।')}</p> : (
              <ul className="space-y-2">
                {campaigns.map((c) => (
                  <li key={c.slug}><Link href={href(locale, `/give/${c.slug}?zakat=${r.zakat}`)} className="block rounded-xl p-3 ring-1 ring-ink/10 hover:bg-emerald-50" data-testid={`zakat-give-${c.slug}`}>
                    <span className="block font-semibold">{t(c.title_en, c.title_bn)}</span><span className="text-xs text-ink/55">{c.organization_name}</span>
                  </Link></li>
                ))}
              </ul>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return <div className="flex justify-between gap-3 text-sm"><span className="text-ink/60">{k}</span><span className={strong ? 'font-bold' : 'font-semibold'}>{v}</span></div>;
}
