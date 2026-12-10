'use client';
import { useActionState, useState } from 'react';
import { LocateFixed, ShieldAlert } from 'lucide-react';
import { tx, type Locale } from '@/lib/i18n';
import { ID_DOCS, LF_CATEGORIES, REVIEWED } from '@/lib/lostfound';
import { Button } from '@/components/ui/button';
import { Field, FormMessage, Input, Select, Textarea } from '@/components/ui/form';
import { DistrictPicker } from '@/components/district-picker';
import { cn } from '@/lib/utils';
import { reportItem, type LfState } from '@/app/[locale]/lost-found/actions';

export function ReportForm({ locale, email, defaultKind }: { locale: Locale; email: string | null; defaultKind: 'lost' | 'found' }) {
  const t = tx(locale);
  const [state, action, pending] = useActionState<LfState, FormData>(reportItem, {});
  const [kind, setKind] = useState(defaultKind);
  const [category, setCategory] = useState('phone');
  const [pt, setPt] = useState<{ lat: number; lng: number } | null>(null);
  const [locMsg, setLocMsg] = useState<string | null>(null);
  const err = (k: string) => state.fieldErrors?.[k] && <p className="mt-1 text-xs font-semibold text-crimson-700">{state.fieldErrors[k]}</p>;
  const idDoc = ID_DOCS.includes(category);
  const locate = () => {
    if (!navigator.geolocation) return setLocMsg(t('Location is not available on this device.', 'এই ডিভাইসে লোকেশন পাওয়া যায় না।'));
    setLocMsg(t('Finding you…', 'খোঁজা হচ্ছে…'));
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const lat = p.coords.latitude, lng = p.coords.longitude;
        if (lat < 20 || lat > 27 || lng < 88 || lng > 93) { setPt(null); setLocMsg(t('That location is outside Bangladesh, so it was not added.', 'লোকেশনটি বাংলাদেশের বাইরে, তাই যোগ করা হয়নি।')); return; }
        setPt({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) });
        setLocMsg(t('Location added. The public board shows it only to about 1 km.', 'লোকেশন যোগ হয়েছে। বোর্ডে এটি প্রায় ১ কিমি পর্যন্ত আনুমানিক দেখাবে।'));
      },
      () => setLocMsg(t('Location permission was refused.', 'লোকেশনের অনুমতি দেওয়া হয়নি।')),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };
  return (
    <form action={action} className="bento space-y-4 p-5" data-testid="lf-form">
      <input type="hidden" name="locale" value={locale} /><input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="lat" value={pt?.lat ?? ''} /><input type="hidden" name="lng" value={pt?.lng ?? ''} />
      <div className="grid grid-cols-2 gap-2">
        {(['lost', 'found'] as const).map((k) => (
          <button key={k} type="button" onClick={() => setKind(k)} aria-pressed={kind === k} data-testid={`lf-kind-${k}`}
            className={cn('rounded-xl py-3 font-bold ring-1', kind === k ? (k === 'lost' ? 'bg-crimson-700 text-white ring-crimson-700' : 'bg-emerald text-white ring-emerald') : 'bg-white ring-ink/10')}>
            {k === 'lost' ? t('I lost something', 'আমি কিছু হারিয়েছি') : t('I found something', 'আমি কিছু পেয়েছি')}
          </button>
        ))}
      </div>
      <Field label={t('What is it?', 'কী?')} htmlFor="lf-cat">
        <Select id="lf-cat" name="category" value={category} onChange={(e) => setCategory(e.target.value)} data-testid="lf-category">
          {LF_CATEGORIES.filter(([k]) => kind === 'lost' || k !== 'missing_person').map(([k, en, bn]) => <option key={k} value={k}>{t(en, bn)}</option>)}
        </Select>{err('category')}
      </Field>
      {category === 'missing_person' && <p className="flex gap-2 rounded-xl bg-crimson-50 p-3 text-sm text-crimson-700"><ShieldAlert className="size-4 shrink-0" />{t('Call 999 and inform the nearest police station first. This post appears after a moderator checks it.', 'প্রথমে ৯৯৯-এ কল করুন ও নিকটস্থ থানায় জানান। মডারেটর যাচাইয়ের পর পোস্টটি দেখা যাবে।')}</p>}
      {idDoc && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{t('To protect the owner, never post a photo or the full number of an NID or passport. Give only the last 4 characters; we keep them private and use them to confirm the owner. A moderator checks the post first.', 'মালিকের সুরক্ষায় এনআইডি বা পাসপোর্টের ছবি বা পুরো নম্বর দেবেন না। শুধু শেষ ৪টি অক্ষর দিন; আমরা তা গোপন রাখি ও মালিক যাচাইয়ে ব্যবহার করি। মডারেটর আগে পোস্টটি দেখবেন।')}</p>}
      <Field label={t('Short title', 'সংক্ষিপ্ত শিরোনাম')} htmlFor="lf-title" hint={t('e.g. “Black Samsung phone, blue cover”', 'যেমন “কালো স্যামসাং ফোন, নীল কভার”')}><Input id="lf-title" name="title" required minLength={4} maxLength={120} data-testid="lf-title" />{err('title')}</Field>
      <Field label={t('Description', 'বিবরণ')} htmlFor="lf-desc" hint={t('Leave out one detail only the true owner would know, so you can check claims.', 'একটি বিবরণ বাদ রাখুন যা শুধু প্রকৃত মালিক জানবেন, যাতে দাবি যাচাই করতে পারেন।')}><Textarea id="lf-desc" name="description" required minLength={10} maxLength={2000} rows={4} data-testid="lf-desc" />{err('description')}</Field>
      <DistrictPicker locale={locale} error={state.fieldErrors?.district} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t('Upazila / thana (optional)', 'উপজেলা / থানা (ঐচ্ছিক)')} htmlFor="lf-upz"><Input id="lf-upz" name="upazila" maxLength={80} /></Field>
        <Field label={t('Near (optional)', 'কাছাকাছি (ঐচ্ছিক)')} htmlFor="lf-area"><Input id="lf-area" name="area_text" maxLength={120} placeholder={t('Sadarghat launch terminal', 'সদরঘাট লঞ্চ টার্মিনাল')} /></Field>
        <Field label={kind === 'lost' ? t('Date lost', 'হারানোর তারিখ') : t('Date found', 'পাওয়ার তারিখ')} htmlFor="lf-date"><Input id="lf-date" name="occurred_on" type="date" required max={new Date().toISOString().slice(0, 10)} defaultValue={new Date().toISOString().slice(0, 10)} />{err('occurred_on')}</Field>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" size="sm" onClick={locate} data-testid="lf-locate"><LocateFixed />{t('Add my current location', 'আমার বর্তমান লোকেশন যোগ করুন')}</Button>
        {locMsg && <span className="text-xs text-ink/60" data-testid="lf-loc-msg">{locMsg}</span>}
      </div>
      {idDoc ? (
        <Field label={t('Last 4 characters of the number', 'নম্বরের শেষ ৪টি অক্ষর')} htmlFor="lf-last4"><Input id="lf-last4" name="document_last4" maxLength={4} pattern="[0-9A-Za-z]{4}" className="uppercase" />{err('document_last4')}</Field>
      ) : (
        <Field label={t('Photo (optional)', 'ছবি (ঐচ্ছিক)')} htmlFor="lf-photo" hint={t('Location data is removed from the photo before it is stored.', 'সংরক্ষণের আগে ছবি থেকে লোকেশন তথ্য মুছে ফেলা হয়।')}><Input id="lf-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" data-testid="lf-photo" />{err('photo')}</Field>
      )}
      <fieldset className="space-y-3 rounded-xl bg-paper p-4 ring-1 ring-ink/5">
        <legend className="px-1 text-sm font-bold">{t('How people can reach you (kept private)', 'যেভাবে যোগাযোগ করবে (গোপন থাকবে)')}</legend>
        <p className="text-xs text-ink/60">{t('The board shows only a masked number. People send you a message through the app and you decide whether to reply.', 'বোর্ডে শুধু আংশিক লুকানো নম্বর দেখায়। মানুষ অ্যাপের মাধ্যমে বার্তা পাঠাবে, উত্তর দেবেন কিনা আপনি ঠিক করবেন।')}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('Phone', 'ফোন')} htmlFor="lf-phone"><Input id="lf-phone" name="phone" type="tel" placeholder="01XXXXXXXXX" data-testid="lf-phone" />{err('phone')}</Field>
          <Field label={t('Email', 'ইমেইল')} htmlFor="lf-email"><Input id="lf-email" name="email" type="email" defaultValue={email ?? ''} />{err('email')}</Field>
        </div>
        <Field label={t('Private note for moderators (optional)', 'মডারেটরের জন্য গোপন নোট (ঐচ্ছিক)')} htmlFor="lf-notes"><Textarea id="lf-notes" name="private_notes" maxLength={1000} rows={2} /></Field>
      </fieldset>
      <FormMessage error={state.error} />
      <Button type="submit" disabled={pending} size="lg" className="w-full" data-testid="lf-submit">{REVIEWED.includes(category) ? t('Send for review', 'যাচাইয়ের জন্য পাঠান') : t('Post to the board', 'বোর্ডে পোস্ট করুন')}</Button>
    </form>
  );
}
