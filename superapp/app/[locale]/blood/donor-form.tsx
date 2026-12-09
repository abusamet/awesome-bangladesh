'use client';
import { useActionState } from 'react';
import { tx, type Locale } from '@/lib/i18n';
import { BLOOD_GROUPS } from '@/lib/volunteer';
import { Button } from '@/components/ui/button';
import { Field, FormMessage, Input, Select } from '@/components/ui/form';
import { DistrictPicker } from '@/components/district-picker';
import { saveDonor, type DonorState } from './actions';

export type DonorDefaults = { display_name?: string; blood_group?: string; district?: string; upazila?: string | null; last_donated_on?: string | null; is_available?: boolean };

export function DonorForm({ locale, d }: { locale: Locale; d: DonorDefaults }) {
  const t = tx(locale);
  const [state, action, pending] = useActionState<DonorState, FormData>(saveDonor, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2" data-testid="donor-form">
      <input type="hidden" name="locale" value={locale} />
      <Field label={t('Name shown to seekers', 'যে নাম দেখানো হবে')} htmlFor="dn"><Input id="dn" name="display_name" required minLength={2} maxLength={60} defaultValue={d.display_name} data-testid="donor-name" /></Field>
      <Field label={t('Blood group', 'রক্তের গ্রুপ')} htmlFor="bg"><Select id="bg" name="blood_group" required defaultValue={d.blood_group ?? ''} data-testid="donor-group"><option value="">—</option>{BLOOD_GROUPS.map((g) => <option key={g}>{g}</option>)}</Select></Field>
      <div className="sm:col-span-2"><DistrictPicker locale={locale} defaultDistrict={d.district} /></div>
      <Field label={t('Upazila / area', 'উপজেলা / এলাকা')} htmlFor="up"><Input id="up" name="upazila" maxLength={80} defaultValue={d.upazila ?? ''} /></Field>
      <Field label={t('Last donated (optional)', 'শেষ রক্তদান (ঐচ্ছিক)')} htmlFor="ld" hint={t('Donors are shown as eligible 120 days after donating.', 'দানের ১২০ দিন পর আবার যোগ্য দেখানো হয়।')}><Input id="ld" name="last_donated_on" type="date" max={new Date().toISOString().slice(0, 10)} defaultValue={d.last_donated_on ?? ''} /></Field>
      <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="is_available" defaultChecked={d.is_available ?? true} className="accent-emerald" />{t('Available to donate now', 'এখন রক্ত দিতে প্রস্তুত')}</label>
      <div className="sm:col-span-2 space-y-2"><FormMessage error={state.error} ok={state.ok ? t('Saved. Thank you, Blood Hero!', 'সংরক্ষিত। ধন্যবাদ, রক্তবীর!') : null} />
        <Button type="submit" variant="crimson" disabled={pending} data-testid="donor-save">{t('Save donor profile', 'রক্তদাতা প্রোফাইল সংরক্ষণ')}</Button></div>
    </form>
  );
}
