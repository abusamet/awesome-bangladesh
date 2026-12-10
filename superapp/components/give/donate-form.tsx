'use client';
import { useActionState, useState } from 'react';
import { Lock } from 'lucide-react';
import { tx, bdt, type Locale } from '@/lib/i18n';
import { METHOD_LABEL } from '@/lib/give';
import { Button } from '@/components/ui/button';
import { Field, FormMessage, Input } from '@/components/ui/form';
import { cn } from '@/lib/utils';
import { startDonation, type GiveState } from '@/app/[locale]/give/actions';

export function DonateForm({ locale, campaignId, methods, test, zakatOk, signedIn, defaultZakat }: { locale: Locale; campaignId: string; methods: string[]; test: boolean; zakatOk: boolean; signedIn: boolean; defaultZakat?: number }) {
  const t = tx(locale);
  const [state, action, pending] = useActionState<GiveState, FormData>(startDonation, {});
  const [amount, setAmount] = useState(defaultZakat ? Math.ceil(defaultZakat) : 1000);
  const options = [...methods, ...(test ? ['test'] : [])];
  const [method, setMethod] = useState(options[0] ?? '');
  if (!options.length) return <p className="text-sm text-ink/65">{t('Online payments are not set up yet for this campaign.', 'এই উদ্যোগে এখনো অনলাইন পেমেন্ট চালু হয়নি।')}</p>;
  return (
    <form action={action} className="space-y-4" data-testid="donate-form">
      <input type="hidden" name="locale" value={locale} /><input type="hidden" name="campaign" value={campaignId} /><input type="hidden" name="method" value={method} />
      <div className="grid grid-cols-4 gap-2">
        {[500, 1000, 2500, 5000].map((a) => <button key={a} type="button" onClick={() => setAmount(a)} className={cn('rounded-xl py-2 text-sm font-bold ring-1', amount === a ? 'bg-emerald text-white ring-emerald' : 'bg-white ring-ink/10')}>{bdt(locale, a)}</button>)}
      </div>
      <Field label={t('Amount (৳)', 'পরিমাণ (৳)')} htmlFor="amount"><Input id="amount" name="amount" type="number" min={10} step={1} value={amount} onChange={(e) => setAmount(Number(e.target.value))} required data-testid="donate-amount" /></Field>
      <div>
        <p className="mb-1.5 text-sm font-semibold text-ink/80">{t('Pay with', 'পেমেন্ট মাধ্যম')}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {options.map((m) => (
            <button key={m} type="button" onClick={() => setMethod(m)} aria-pressed={method === m} data-testid={`pay-${m}`}
              className={cn('rounded-xl px-3 py-2.5 text-left text-sm font-semibold ring-1', method === m ? 'bg-ink text-white ring-ink' : 'bg-white ring-ink/10')}>
              {m === 'test' ? t('Test payment (local development only)', 'টেস্ট পেমেন্ট (শুধু লোকাল ডেভেলপমেন্ট)') : t(...METHOD_LABEL[m])}
            </button>
          ))}
        </div>
      </div>
      <Field label={t('Name shown to supporters (optional)', 'সমর্থকদের তালিকায় নাম (ঐচ্ছিক)')} htmlFor="dname"><Input id="dname" name="name" maxLength={60} /></Field>
      {!signedIn && <Field label={t('Email for the receipt (optional)', 'রসিদের জন্য ইমেইল (ঐচ্ছিক)')} htmlFor="demail"><Input id="demail" name="email" type="email" /></Field>}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="anonymous" className="accent-emerald" />{t('Give anonymously', 'নাম গোপন রাখুন')}</label>
      {zakatOk && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="zakat" defaultChecked={!!defaultZakat} className="accent-emerald" data-testid="donate-zakat" />{t('This is my Zakat', 'এটি আমার যাকাত')}</label>}
      <FormMessage error={state.error} />
      <Button type="submit" variant="crimson" size="lg" className="w-full" disabled={pending || !method || amount < 10} data-testid="donate-submit"><Lock />{t(`Donate ${bdt(locale, amount || 0)}`, `${bdt(locale, amount || 0)} দান করুন`)}</Button>
      <p className="text-xs text-ink/50">{t('You pay on the gateway’s secure page. We never see your PIN or card number.', 'আপনি গেটওয়ের নিরাপদ পাতায় পেমেন্ট করবেন। আমরা আপনার পিন বা কার্ড নম্বর দেখি না।')}</p>
    </form>
  );
}
