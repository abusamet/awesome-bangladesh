'use client';
import { useActionState, useMemo, useState } from 'react';
import { ShieldAlert, Search, Save } from 'lucide-react';
import { tx, bdt, usd, numberFmt, dateFmt, type Locale } from '@/lib/i18n';
import { places, districts, divisions } from '@/data/bangladesh-geo';
import { buildPlan, CHT_NOTE, type Tier } from '@/lib/trip';
import { Button } from '@/components/ui/button';
import { Field, FormMessage, Input, Select } from '@/components/ui/form';
import { cn } from '@/lib/utils';
import { createTrip, type TripState } from '@/app/[locale]/plan/actions';

const modeLabel: Record<string, [string, string]> = { bus: ['Bus', 'বাস'], train: ['Train', 'ট্রেন'], flight: ['Flight', 'বিমান'], cng: ['CNG / local', 'সিএনজি / স্থানীয়'], launch: ['Launch', 'লঞ্চ'], car: ['Car', 'গাড়ি'], boat: ['Boat', 'নৌকা'], rickshaw: ['Rickshaw', 'রিকশা'], walk: ['Walk', 'হাঁটা'], bike: ['Bike', 'বাইক'] };

export function Planner({ locale, rate, rateLive, initialPlaces, initialOrigin, signedIn }: { locale: Locale; rate: number; rateLive: boolean; initialPlaces: string[]; initialOrigin: string; signedIn: boolean }) {
  const t = tx(locale);
  const [sel, setSel] = useState<string[]>(initialPlaces);
  const [q, setQ] = useState('');
  const today = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  const [start, setStart] = useState(today);
  const [days, setDays] = useState(Math.max(3, initialPlaces.length * 2));
  const [travelers, setTravelers] = useState(2);
  const [tier, setTier] = useState<Tier>('comfort');
  const [foreign, setForeign] = useState(false);
  const [origin, setOrigin] = useState(initialOrigin);
  const [fx, setFx] = useState(rate);
  const [title, setTitle] = useState('');
  const [state, action, pending] = useActionState<TripState, FormData>(createTrip, {});
  const plan = useMemo(() => buildPlan({ places: sel, startDate: start, days, travelers, tier, foreign, origin }), [sel, start, days, travelers, tier, foreign, origin]);
  const shown = places.filter((p) => !q || `${p.nameEn} ${p.nameBn} ${p.district}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.featuredRank - b.featuredRank);
  const toggle = (s: string) => setSel((x) => (x.includes(s) ? x.filter((y) => y !== s) : [...x, s]));
  const dayDate = (d: number) => dateFmt(locale, new Date(new Date(start).getTime() + (d - 1) * 864e5), { weekday: 'short', day: 'numeric', month: 'short' });
  const defaultTitle = sel.length ? sel.map((s) => { const p = places.find((x) => x.slug === s)!; return locale === 'bn' ? p.nameBn : p.nameEn; }).slice(0, 3).join(' · ') : t('My Bangladesh trip', 'আমার বাংলাদেশ ভ্রমণ');

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
      <div className="space-y-5">
        <section className="bento space-y-3 p-5">
          <h2 className="font-bold">1. {t('Where do you want to go?', 'কোথায় যেতে চান?')}</h2>
          <div className="relative"><Search className="absolute left-3 top-3 size-4 text-ink/40" /><Input value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" placeholder={t('Search places', 'স্থান খুঁজুন')} /></div>
          <div className="flex max-h-72 flex-wrap gap-2 overflow-y-auto">
            {shown.map((p) => (
              <button key={p.slug} type="button" onClick={() => toggle(p.slug)} aria-pressed={sel.includes(p.slug)} data-testid={`plan-place-${p.slug}`}
                className={cn('rounded-full px-3 py-1.5 text-sm font-semibold ring-1', sel.includes(p.slug) ? 'bg-emerald text-white ring-emerald' : 'bg-white ring-ink/10 hover:ring-emerald')}>
                {sel.includes(p.slug) && `${numberFmt(locale, sel.indexOf(p.slug) + 1)}. `}{t(p.nameEn, p.nameBn)}{p.permitRequired && ' ⚠'}
              </button>
            ))}
          </div>
        </section>
        <section className="bento grid gap-3 p-5 sm:grid-cols-2">
          <h2 className="font-bold sm:col-span-2">2. {t('Trip details', 'ভ্রমণের তথ্য')}</h2>
          <Field label={t('Start date', 'শুরুর তারিখ')} htmlFor="start"><Input id="start" type="date" value={start} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setStart(e.target.value)} /></Field>
          <Field label={t('Days', 'দিন')} htmlFor="days"><Input id="days" type="number" min={1} max={30} value={days} onChange={(e) => setDays(Math.max(1, Math.min(30, Number(e.target.value) || 1)))} data-testid="plan-days" /></Field>
          <Field label={t('Travellers', 'ভ্রমণকারী')} htmlFor="trav"><Input id="trav" type="number" min={1} max={50} value={travelers} onChange={(e) => setTravelers(Math.max(1, Math.min(50, Number(e.target.value) || 1)))} data-testid="plan-travelers" /></Field>
          <Field label={t('Starting from', 'যাত্রা শুরু')} htmlFor="origin">
            <Select id="origin" value={origin} onChange={(e) => setOrigin(e.target.value)}>
              {divisions.map((dv) => <optgroup key={dv.slug} label={t(dv.nameEn, dv.nameBn)}>{districts.filter((d) => d.division === dv.slug).map((d) => <option key={d.slug} value={d.slug}>{t(d.nameEn, d.nameBn)}</option>)}</optgroup>)}
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <p className="mb-1.5 text-sm font-semibold text-ink/80">{t('Travel style', 'ভ্রমণের ধরন')}</p>
            <div className="grid grid-cols-3 gap-2">
              {([['backpacker', 'Backpacker', 'ব্যাকপ্যাকার'], ['comfort', 'Comfort', 'আরামদায়ক'], ['premium', 'Premium', 'প্রিমিয়াম']] as const).map(([k, en, bn]) => (
                <button key={k} type="button" onClick={() => setTier(k)} aria-pressed={tier === k} data-testid={`tier-${k}`} className={cn('rounded-xl py-2 text-sm font-semibold ring-1', tier === k ? 'bg-ink text-white ring-ink' : 'bg-white ring-ink/10')}>{t(en, bn)}</button>
              ))}
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={foreign} onChange={(e) => setForeign(e.target.checked)} className="accent-emerald" data-testid="plan-foreign" />{t('I am a foreign visitor (shows permits and foreigner prices)', 'আমি বিদেশি পর্যটক (অনুমতি ও বিদেশিদের মূল্য দেখাবে)')}</label>
        </section>
        <section className="bento p-5">
          <h2 className="mb-3 font-bold">3. {t('Day by day', 'দিনভিত্তিক')}</h2>
          <ol className="space-y-2" data-testid="plan-days-list">
            {plan.stops.map((s) => (
              <li key={s.day} className="grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-2xl bg-paper p-3">
                <span className="grid size-10 place-items-center rounded-xl bg-emerald text-sm font-black text-white">{numberFmt(locale, s.day)}</span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{t(s.titleEn, s.titleBn)}</span>
                  <span className="block text-xs text-ink/55">{dayDate(s.day)}{s.km ? ` · ${s.mode ? t(...modeLabel[s.mode]) : ''} ${numberFmt(locale, s.km)} km` : ''}</span>
                </span>
                <span className="text-right text-sm font-bold">{bdt(locale, s.lodging + s.food + s.transport + s.activity)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <div className="rounded-3xl bg-ink p-5 text-white" data-testid="plan-total">
          <p className="text-sm text-white/60">{t('Estimated total', 'আনুমানিক মোট খরচ')}</p>
          <p className="text-4xl font-black">{bdt(locale, plan.total)}</p>
          <p className="text-lg font-semibold text-white/80">≈ {usd(locale, plan.total / fx)}</p>
          <p className="mt-1 text-sm text-white/60">{t(`${bdt(locale, plan.total / travelers)} per person`, `জনপ্রতি ${bdt(locale, plan.total / travelers)}`)}</p>
          <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
            {([['lodging', 'Stay', 'থাকা'], ['food', 'Food', 'খাবার'], ['transport', 'Transport', 'যাতায়াত'], ['activity', 'Tickets & tours', 'টিকিট ও ট্যুর']] as const).map(([k, en, bn]) => (
              <div key={k} className="rounded-xl bg-white/10 p-2"><dt className="text-white/60">{t(en, bn)}</dt><dd className="font-bold">{bdt(locale, plan.stops.reduce((a, s) => a + s[k], 0))}</dd></div>
            ))}
          </dl>
          <label className="mt-3 flex items-center gap-2 text-xs text-white/60">USD/BDT
            <input type="number" step="0.01" value={fx} onChange={(e) => setFx(Number(e.target.value) || rate)} className="w-24 rounded-md bg-white/10 px-2 py-1 text-white" />
            {rateLive ? t('live rate', 'লাইভ রেট') : t('Bangladesh Bank ref. rate', 'বাংলাদেশ ব্যাংক রেফারেন্স রেট')}
          </label>
          <p className="mt-2 text-[11px] text-white/45">{t('Estimates from typical 2026 prices. Real prices vary by season.', '২০২৬ সালের সাধারণ দামের ভিত্তিতে আনুমানিক। মৌসুমভেদে দাম বদলায়।')}</p>
        </div>
        {(plan.permits.length > 0 || plan.cht) && (
          <div className="space-y-2 rounded-3xl bg-amber-50 p-4 text-amber-900" data-testid="plan-permits">
            <p className="flex items-center gap-2 font-bold"><ShieldAlert className="size-5" />{t('Permits needed', 'অনুমতি প্রয়োজন')}</p>
            {plan.permits.map((p) => <p key={p.slug} className="text-sm"><strong>{t(p.nameEn, p.nameBn)}:</strong> {t(p.permitNoteEn ?? '', p.permitNoteBn ?? '')}</p>)}
            {plan.cht && <p className="text-sm">{t(CHT_NOTE.en, CHT_NOTE.bn)}</p>}
          </div>
        )}
        <form action={action} className="bento space-y-3 p-4">
          {(['locale', 'startDate', 'days', 'travelers', 'tier', 'foreign', 'origin', 'places', 'rate'] as const).map((k) => (
            <input key={k} type="hidden" name={k} value={{ locale, startDate: start, days, travelers, tier, foreign: foreign ? '1' : '0', origin, places: sel.join(','), rate: fx }[k]} />
          ))}
          <Field label={t('Trip name', 'ভ্রমণের নাম')} htmlFor="title"><Input id="title" name="title" value={title || defaultTitle} onChange={(e) => setTitle(e.target.value)} maxLength={120} /></Field>
          <FormMessage error={state.error} />
          <Button type="submit" className="w-full" disabled={pending || sel.length === 0} data-testid="plan-save"><Save />{signedIn ? t('Save trip & edit', 'ভ্রমণ সংরক্ষণ ও সম্পাদনা') : t('Sign in to save', 'সংরক্ষণে সাইন ইন করুন')}</Button>
          {sel.length === 0 && <p className="text-xs text-ink/55">{t('Pick at least one place.', 'অন্তত একটি স্থান বেছে নিন।')}</p>}
        </form>
      </aside>
    </div>
  );
}
