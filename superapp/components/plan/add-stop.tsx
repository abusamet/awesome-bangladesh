'use client';
import { useActionState } from 'react';
import { Plus } from 'lucide-react';
import { tx, numberFmt, type Locale } from '@/lib/i18n';
import { places, districts } from '@/data/bangladesh-geo';
import { Button } from '@/components/ui/button';
import { Field, FormMessage, Input, Select } from '@/components/ui/form';
import { addStop, type TripState } from '@/app/[locale]/plan/actions';

export function AddStop({ locale, tripId, days }: { locale: Locale; tripId: string; days: number }) {
  const t = tx(locale);
  const [state, action, pending] = useActionState<TripState, FormData>(addStop, {});
  return (
    <form action={action} className="bento grid gap-3 p-4 sm:grid-cols-4" data-testid="add-stop">
      <input type="hidden" name="trip" value={tripId} /><input type="hidden" name="locale" value={locale} />
      <h2 className="font-bold sm:col-span-4">{t('Add a stop', 'স্টপ যোগ করুন')}</h2>
      <Field label={t('Day', 'দিন')} htmlFor="day"><Select id="day" name="day">{Array.from({ length: days }, (_, i) => <option key={i} value={i + 1}>{numberFmt(locale, i + 1)}</option>)}</Select></Field>
      <Field label={t('Title', 'শিরোনাম')} htmlFor="stitle"><Input id="stitle" name="title" required minLength={2} maxLength={120} data-testid="stop-title" /></Field>
      <Field label={t('Place', 'স্থান')} htmlFor="splace"><Select id="splace" name="place"><option value="">—</option>{places.map((p) => <option key={p.slug} value={p.slug}>{t(p.nameEn, p.nameBn)}</option>)}</Select></Field>
      <Field label={t('or district', 'অথবা জেলা')} htmlFor="sdistrict"><Select id="sdistrict" name="district" data-testid="stop-district"><option value="">—</option>{[...districts].sort((a, b) => a.nameEn.localeCompare(b.nameEn)).map((d) => <option key={d.slug} value={d.slug}>{t(d.nameEn, d.nameBn)}</option>)}</Select></Field>
      <Field label={t('Transport', 'যাতায়াত')} htmlFor="mode"><Select id="mode" name="mode"><option value="">—</option>{['bus', 'train', 'launch', 'flight', 'car', 'cng', 'rickshaw', 'boat', 'walk', 'bike'].map((m) => <option key={m} value={m}>{m}</option>)}</Select></Field>
      {(['lodging', 'food', 'transport', 'activity'] as const).map((k) => (
        <Field key={k} label={`${t({ lodging: 'Stay', food: 'Food', transport: 'Travel', activity: 'Tickets' }[k], { lodging: 'থাকা', food: 'খাবার', transport: 'যাতায়াত', activity: 'টিকিট' }[k])} (৳)`} htmlFor={k}>
          <Input id={k} name={k} type="number" min={0} defaultValue={0} data-testid={`stop-${k}`} />
        </Field>
      ))}
      <Field label={t('Notes', 'নোট')} htmlFor="notes"><Input id="notes" name="notes" maxLength={1000} /></Field>
      <div className="flex items-end sm:col-span-2"><Button type="submit" disabled={pending} data-testid="stop-add"><Plus />{t('Add stop', 'স্টপ যোগ')}</Button></div>
      <div className="sm:col-span-4"><FormMessage error={state.error} /></div>
    </form>
  );
}
