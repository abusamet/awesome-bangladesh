'use client';
import { useActionState, useMemo, useState } from 'react';
import { tx, type Locale } from '@/lib/i18n';
import { countryOptions } from '@/lib/volunteer';
import { districts } from '@/data/bangladesh-geo';
import { Button } from '@/components/ui/button';
import { Field, FormMessage, Input, Select, Textarea } from '@/components/ui/form';
import { KINDS } from '@/lib/community';
import { createPost, type PostState } from '@/app/[locale]/community/actions';


export function PostForm({ locale, district }: { locale: Locale; district?: string }) {
  const t = tx(locale);
  const [state, action, pending] = useActionState<PostState, FormData>(createPost, {});
  const [kind, setKind] = useState('discussion');
  const [where, setWhere] = useState<'district' | 'abroad'>('district');
  const countries = useMemo(() => countryOptions(locale), [locale]);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2" data-testid="post-form">
      <input type="hidden" name="locale" value={locale} />
      <Field label={t('Type', 'ধরন')} htmlFor="kind"><Select id="kind" name="kind" value={kind} onChange={(e) => setKind(e.target.value)} data-testid="post-kind">{KINDS.map(([k, en, bn]) => <option key={k} value={k}>{t(en, bn)}</option>)}</Select></Field>
      <Field label={t('Where', 'কোথায়')} htmlFor="where">
        <div className="flex gap-2">
          <Select id="where" name="where" value={where} onChange={(e) => setWhere(e.target.value as 'district' | 'abroad')} className="w-36"><option value="district">{t('District', 'জেলা')}</option><option value="abroad">{t('Abroad', 'প্রবাসে')}</option></Select>
          {where === 'district'
            ? <Select name="district" defaultValue={district ?? ''} required data-testid="post-district"><option value="">—</option>{[...districts].sort((a, b) => a.nameEn.localeCompare(b.nameEn)).map((d) => <option key={d.slug} value={d.slug}>{t(d.nameEn, d.nameBn)}</option>)}</Select>
            : <Select name="country_code" required><option value="">—</option>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</Select>}
        </div>
      </Field>
      <div className="sm:col-span-2"><Field label={t('Title', 'শিরোনাম')} htmlFor="ptitle"><Input id="ptitle" name="title" required minLength={4} maxLength={140} data-testid="post-title" /></Field></div>
      <div className="sm:col-span-2"><Field label={t('Message', 'বার্তা')} htmlFor="pbody"><Textarea id="pbody" name="body" required maxLength={5000} data-testid="post-body" /></Field></div>
      {kind === 'event' && <>
        <Field label={t('Starts (Dhaka time)', 'শুরু (ঢাকা সময়)')} htmlFor="ev"><Input id="ev" name="event_starts_at" type="datetime-local" required /></Field>
        <Field label={t('Venue', 'স্থান')} htmlFor="venue"><Input id="venue" name="event_venue" maxLength={200} /></Field>
      </>}
      {kind === 'travel_buddy' && <>
        <Field label={t('From', 'থেকে')} htmlFor="tf"><Input id="tf" name="travel_from" type="date" required /></Field>
        <Field label={t('To', 'পর্যন্ত')} htmlFor="tt"><Input id="tt" name="travel_to" type="date" required /></Field>
      </>}
      <div className="space-y-2 sm:col-span-2"><FormMessage error={state.error} /><Button type="submit" disabled={pending} data-testid="post-submit">{t('Post', 'পোস্ট করুন')}</Button></div>
    </form>
  );
}
