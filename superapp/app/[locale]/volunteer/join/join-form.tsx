'use client';
import { useActionState, useMemo, useState } from 'react';
import { Lock, Globe2, Home } from 'lucide-react';
import { tx, type Locale } from '@/lib/i18n';
import { SQUADS, BLOOD_GROUPS, countryOptions } from '@/lib/volunteer';
import { districts } from '@/data/bangladesh-geo';
import { Button } from '@/components/ui/button';
import { Field, FormMessage, Input, Select, Textarea } from '@/components/ui/form';
import { DistrictPicker } from '@/components/district-picker';
import { cn } from '@/lib/utils';
import { registerVolunteer, type JoinState } from '../actions';

export type JoinDefaults = {
  display_name?: string; display_name_bn?: string | null; scope?: 'domestic' | 'abroad'; district?: string; upazila?: string | null;
  country_code?: string | null; city?: string | null; home_district?: string; squad_role?: string; blood_group?: string | null; pledge?: string | null;
  full_name?: string; phone_e164?: string | null; whatsapp_e164?: string | null; email?: string | null; consent_contact?: boolean; show_on_wall?: boolean;
};

const PLEDGES = {
  en: ['I will help a visitor discover my district.', 'I will donate blood when someone near me needs it.', 'I will keep our rivers and heritage sites clean.'],
  bn: ['আমি একজন পর্যটককে আমার জেলা চেনাতে সাহায্য করব।', 'কাছের কারও প্রয়োজনে আমি রক্ত দেব।', 'আমি আমাদের নদী ও ঐতিহ্য পরিষ্কার রাখব।'],
};

export function JoinForm({ locale, defaults, refCode, editing }: { locale: Locale; defaults: JoinDefaults; refCode?: string; editing: boolean }) {
  const t = tx(locale);
  const [state, action, pending] = useActionState<JoinState, FormData>(registerVolunteer, {});
  const [scope, setScope] = useState<'domestic' | 'abroad'>(defaults.scope ?? 'domestic');
  const [role, setRole] = useState(defaults.squad_role ?? '');
  const [pledge, setPledge] = useState(defaults.pledge ?? '');
  const countries = useMemo(() => countryOptions(locale), [locale]);
  const fe = state.fieldErrors ?? {};
  const err = (k: string) => fe[k] ? <p className="mt-1 text-xs font-medium text-crimson-700">{fe[k]}</p> : null;
  const roles = SQUADS.filter((s) => s.scope === 'any' || s.scope === scope);

  return (
    <form action={action} className="space-y-8" data-testid="join-form">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="ref" value={refCode ?? ''} />
      <input type="hidden" name="scope" value={scope} />

      <section className="space-y-3">
        <h2 className="text-lg font-bold">1. {t('Where are you?', 'আপনি কোথায় থাকেন?')}</h2>
        <div className="grid grid-cols-2 gap-3">
          {([['domestic', Home, t('Inside Bangladesh', 'বাংলাদেশে'), t('Pick your district', 'আপনার জেলা বেছে নিন')], ['abroad', Globe2, t('Abroad', 'প্রবাসে'), t('Country and city', 'দেশ ও শহর')]] as const).map(([k, Icon, title, sub]) => (
            <button key={k} type="button" onClick={() => { setScope(k); if (!SQUADS.find((s) => s.key === role && (s.scope === 'any' || s.scope === k))) setRole(''); }}
              data-testid={`scope-${k}`} aria-pressed={scope === k}
              className={cn('bento flex items-center gap-3 p-4 text-left transition', scope === k ? 'ring-2 ring-emerald' : 'opacity-75 hover:opacity-100')}>
              <Icon className="size-6 text-emerald-700" /><span><span className="block font-bold">{title}</span><span className="text-xs text-ink/55">{sub}</span></span>
            </button>
          ))}
        </div>
        {scope === 'domestic' ? (
          <div className="space-y-3">
            <DistrictPicker locale={locale} defaultDistrict={defaults.district} error={fe.district} />
            <Field label={t('Upazila / area (optional)', 'উপজেলা / এলাকা (ঐচ্ছিক)')} htmlFor="upazila"><Input id="upazila" name="upazila" maxLength={80} defaultValue={defaults.upazila ?? ''} /></Field>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('Country', 'দেশ')} htmlFor="country_code">
              <Select id="country_code" name="country_code" required defaultValue={defaults.country_code ?? ''} data-testid="pick-country">
                <option value="">{t('Choose country', 'দেশ বেছে নিন')}</option>
                {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
              </Select>{err('country_code')}
            </Field>
            <Field label={t('City', 'শহর')} htmlFor="city"><Input id="city" name="city" required maxLength={80} defaultValue={defaults.city ?? ''} data-testid="city" />{err('city')}</Field>
            <Field label={t('Home district in Bangladesh (optional)', 'দেশের বাড়ির জেলা (ঐচ্ছিক)')} htmlFor="home_district">
              <Select id="home_district" name="home_district" defaultValue={defaults.home_district ?? ''} data-testid="pick-home-district">
                <option value="">—</option>
                {[...districts].sort((a, b) => a.nameEn.localeCompare(b.nameEn)).map((d) => <option key={d.slug} value={d.slug}>{t(d.nameEn, d.nameBn)}</option>)}
              </Select>
            </Field>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">2. {t('Choose your squad', 'আপনার স্কোয়াড বেছে নিন')}</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {roles.map((s) => (
            <label key={s.key} className={cn('bento flex cursor-pointer items-center gap-3 p-3', role === s.key && 'ring-2 ring-emerald')}>
              <input type="radio" name="squad_role" value={s.key} checked={role === s.key} onChange={() => setRole(s.key)} required className="accent-emerald" data-testid={`role-${s.key}`} />
              <span className="font-semibold">{t(s.en, s.bn)}</span>
            </label>
          ))}
        </div>
        {err('squad_role')}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">3. {t('About you (public)', 'আপনার পরিচয় (প্রকাশ্য)')}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('Display name (English)', 'প্রদর্শিত নাম (ইংরেজি)')} htmlFor="display_name"><Input id="display_name" name="display_name" required minLength={2} maxLength={60} defaultValue={defaults.display_name} data-testid="display-name" />{err('display_name')}</Field>
          <Field label={t('Display name in Bangla (optional)', 'বাংলায় নাম (ঐচ্ছিক)')} htmlFor="display_name_bn"><Input id="display_name_bn" name="display_name_bn" lang="bn" maxLength={60} defaultValue={defaults.display_name_bn ?? ''} data-testid="display-name-bn" /></Field>
          <Field label={t('Blood group', 'রক্তের গ্রুপ')} htmlFor="blood_group" hint={role === 'blood_hero' ? t('Required for Blood Heroes', 'রক্তবীরদের জন্য আবশ্যক') : undefined}>
            <Select id="blood_group" name="blood_group" required={role === 'blood_hero'} defaultValue={defaults.blood_group ?? ''} data-testid="blood-group">
              <option value="">{t('Prefer not to say', 'বলতে চাই না')}</option>
              {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
            </Select>{err('blood_group')}
          </Field>
          <Field label={t('Photo for your card (optional)', 'কার্ডের ছবি (ঐচ্ছিক)')} htmlFor="photo" hint={t('Location data is removed from photos.', 'ছবির লোকেশন তথ্য মুছে ফেলা হয়।')}>
            <Input id="photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/heic" className="py-2 text-sm" />{err('photo')}
          </Field>
        </div>
        <Field label={t('Your pledge', 'আপনার অঙ্গীকার')} htmlFor="pledge">
          <Textarea id="pledge" name="pledge" maxLength={280} value={pledge} onChange={(e) => setPledge(e.target.value)} data-testid="pledge" />
        </Field>
        <div className="flex flex-wrap gap-2">
          {PLEDGES[locale].map((p) => <button type="button" key={p} onClick={() => setPledge(p)} className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">{p}</button>)}
        </div>
        {scope === 'domestic' && (
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="also_blood_donor" className="accent-emerald" data-testid="also-donor" />{t('Also list me in the blood donor finder (needs a blood group)', 'রক্তদাতা খোঁজার তালিকায়ও আমাকে রাখুন (রক্তের গ্রুপ লাগবে)')}</label>
        )}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="show_on_wall" defaultChecked={defaults.show_on_wall ?? true} className="accent-emerald" />{t('Show me on the Volunteer Wall', 'স্বেচ্ছাসেবক ওয়ালে আমাকে দেখান')}</label>
      </section>

      <section className="space-y-3 rounded-3xl bg-ink/[.03] p-4 sm:p-5">
        <h2 className="flex items-center gap-2 text-lg font-bold"><Lock className="size-4" />4. {t('Private contact', 'ব্যক্তিগত যোগাযোগ')}</h2>
        <p className="text-sm text-ink/60">{t('Never shown publicly. Only you and coordinators can see this.', 'কখনো প্রকাশ করা হয় না। শুধু আপনি ও সমন্বয়কারীরা দেখতে পান।')}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('Full legal name', 'পূর্ণ নাম')} htmlFor="full_name"><Input id="full_name" name="full_name" required minLength={2} maxLength={120} defaultValue={defaults.full_name} data-testid="full-name" />{err('full_name')}</Field>
          <Field label={t('Email', 'ইমেইল')} htmlFor="email"><Input id="email" name="email" type="email" defaultValue={defaults.email ?? ''} /></Field>
          <Field label={t('Phone (with country code)', 'ফোন (দেশের কোডসহ)')} htmlFor="phone_e164"><Input id="phone_e164" name="phone_e164" type="tel" placeholder={scope === 'domestic' ? '+8801XXXXXXXXX' : '+44…'} defaultValue={defaults.phone_e164 ?? (scope === 'domestic' ? '+880' : '')} data-testid="phone" />{err('phone_e164')}</Field>
          <Field label={t('WhatsApp (optional)', 'হোয়াটসঅ্যাপ (ঐচ্ছিক)')} htmlFor="whatsapp_e164"><Input id="whatsapp_e164" name="whatsapp_e164" type="tel" defaultValue={defaults.whatsapp_e164 ?? ''} />{err('whatsapp_e164')}</Field>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="consent_contact" defaultChecked={defaults.consent_contact} className="accent-emerald" />{t('Coordinators may contact me about drives and events', 'সমন্বয়কারীরা ড্রাইভ ও ইভেন্টের জন্য যোগাযোগ করতে পারবেন')}</label>
      </section>

      <FormMessage error={state.error} />
      <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={pending} data-testid="join-submit">
        {pending ? t('Saving…', 'সংরক্ষণ হচ্ছে…') : editing ? t('Save changes', 'পরিবর্তন সংরক্ষণ') : t('Join and get my Member ID', 'যোগ দিন ও মেম্বার আইডি নিন')}
      </Button>
    </form>
  );
}
