'use client';
import { useActionState } from 'react';
import { tx, type Locale } from '@/lib/i18n';
import { CATEGORIES, METHOD_LABEL } from '@/lib/give';
import { Button } from '@/components/ui/button';
import { Field, FormMessage, Input, Select, Textarea } from '@/components/ui/form';
import { DistrictPicker } from '@/components/district-picker';
import { createCampaign, type GiveState } from '@/app/[locale]/give/actions';

export function CampaignForm({ locale }: { locale: Locale }) {
  const t = tx(locale);
  const [state, action, pending] = useActionState<GiveState, FormData>(createCampaign, {});
  return (
    <form action={action} className="bento space-y-4 p-5" data-testid="campaign-form">
      <input type="hidden" name="locale" value={locale} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('Organisation name', 'প্রতিষ্ঠানের নাম')} htmlFor="org"><Input id="org" name="organization_name" required minLength={2} maxLength={140} /></Field>
        <Field label={t('NGOAB registration number', 'এনজিওবি নিবন্ধন নম্বর')} htmlFor="ngoab" hint={t('We check this with the NGO Affairs Bureau before going live.', 'চালুর আগে এনজিও বিষয়ক ব্যুরোর সাথে যাচাই করা হয়।')}><Input id="ngoab" name="ngoab_registration_no" required maxLength={40} /></Field>
        <Field label={t('Title (English)', 'শিরোনাম (ইংরেজি)')} htmlFor="ten"><Input id="ten" name="title_en" required minLength={5} maxLength={140} /></Field>
        <Field label={t('Title (Bangla)', 'শিরোনাম (বাংলা)')} htmlFor="tbn"><Input id="tbn" name="title_bn" required minLength={3} maxLength={140} lang="bn" /></Field>
        <Field label={t('Short summary (English)', 'সংক্ষিপ্ত বিবরণ (ইংরেজি)')} htmlFor="sen"><Textarea id="sen" name="summary_en" required minLength={10} maxLength={400} rows={3} /></Field>
        <Field label={t('Short summary (Bangla)', 'সংক্ষিপ্ত বিবরণ (বাংলা)')} htmlFor="sbn"><Textarea id="sbn" name="summary_bn" required minLength={5} maxLength={400} rows={3} lang="bn" /></Field>
        <Field label={t('Full story (English, optional)', 'বিস্তারিত (ইংরেজি, ঐচ্ছিক)')} htmlFor="sten"><Textarea id="sten" name="story_en" maxLength={10000} rows={5} /></Field>
        <Field label={t('Full story (Bangla, optional)', 'বিস্তারিত (বাংলা, ঐচ্ছিক)')} htmlFor="stbn"><Textarea id="stbn" name="story_bn" maxLength={10000} rows={5} lang="bn" /></Field>
        <Field label={t('Category', 'ধরন')} htmlFor="cat"><Select id="cat" name="category" required defaultValue="disaster_relief">{CATEGORIES.map(([k, en, bn]) => <option key={k} value={k}>{t(en, bn)}</option>)}</Select></Field>
        <Field label={t('Goal (৳)', 'লক্ষ্য (৳)')} htmlFor="goal"><Input id="goal" name="goal_bdt" type="number" min={1000} max={1000000000} step={1} required /></Field>
        <Field label={t('End date (optional)', 'শেষ তারিখ (ঐচ্ছিক)')} htmlFor="ends"><Input id="ends" name="ends_on" type="date" min={new Date().toISOString().slice(0, 10)} /></Field>
      </div>
      <DistrictPicker locale={locale} required={false} />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_zakat_eligible" className="accent-emerald" />{t('Funds go only to people eligible to receive Zakat', 'অর্থ শুধু যাকাত পাওয়ার যোগ্য মানুষের কাছে যাবে')}</label>
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold text-ink/80">{t('Accept payments by', 'পেমেন্ট নেবেন যেভাবে')}</legend>
        <div className="flex flex-wrap gap-3">
          {Object.entries(METHOD_LABEL).map(([k, l]) => <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" name="payment_methods" value={k} defaultChecked={k !== 'stripe'} className="accent-emerald" />{t(...l)}</label>)}
        </div>
      </fieldset>
      <FormMessage error={state.error} />
      <Button type="submit" disabled={pending} data-testid="campaign-submit">{t('Submit for verification', 'যাচাইয়ের জন্য জমা দিন')}</Button>
    </form>
  );
}
