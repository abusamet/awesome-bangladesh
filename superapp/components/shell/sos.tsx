'use client';
import { useEffect, useRef, useState } from 'react';
import { MapPin, Phone, Siren, X } from 'lucide-react';
import { tx, type Locale } from '@/lib/i18n';
import { nearestDistricts } from '@/lib/geo';
import { cn } from '@/lib/utils';

export const HELPLINES = [
  { number: '999', en: 'National Emergency', bn: 'জাতীয় জরুরি সেবা', subEn: 'Police · Fire · Ambulance', subBn: 'পুলিশ · ফায়ার · অ্যাম্বুলেন্স', tone: 'bg-crimson-700' },
  { number: '333', en: 'Govt. information', bn: 'সরকারি তথ্য', subEn: 'National Information Service', subBn: 'জাতীয় তথ্য বাতায়ন', tone: 'bg-ink' },
  { number: '109', en: 'Women & children', bn: 'নারী ও শিশু', subEn: 'Violence helpline', subBn: 'নির্যাতন প্রতিরোধ হেল্পলাইন', tone: 'bg-terracotta-700' },
  { number: '16263', en: 'Health line', bn: 'স্বাস্থ্য বাতায়ন', subEn: 'Doctor advice by phone', subBn: 'ফোনে চিকিৎসা পরামর্শ', tone: 'bg-emerald' },
];

export function HelplineGrid({ locale }: { locale: Locale }) {
  const t = tx(locale);
  return (
    <div className="grid grid-cols-2 gap-3">
      {HELPLINES.map((h) => (
        <a key={h.number} href={`tel:${h.number}`} data-testid={`call-${h.number}`}
          className={cn('flex flex-col rounded-2xl p-4 text-white shadow-sm transition active:scale-[.98]', h.tone)}>
          <span className="flex items-center gap-2 text-3xl font-extrabold tracking-tight"><Phone className="size-5" />{h.number}</span>
          <span className="mt-1 font-semibold">{t(h.en, h.bn)}</span>
          <span className="text-xs opacity-85">{t(h.subEn, h.subBn)}</span>
        </a>
      ))}
    </div>
  );
}

export function NearestHelp({ locale }: { locale: Locale }) {
  const t = tx(locale);
  const [state, setState] = useState<'idle' | 'loading' | 'denied' | 'done'>('idle');
  const [near, setNear] = useState<ReturnType<typeof nearestDistricts>>([]);
  const locate = () => {
    if (!navigator.geolocation) return setState('denied');
    setState('loading');
    navigator.geolocation.getCurrentPosition(
      (pos) => { setNear(nearestDistricts(pos.coords.latitude, pos.coords.longitude, 3)); setState('done'); },
      () => setState('denied'),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  };
  return (
    <div className="rounded-2xl border border-ink/10 bg-white p-4">
      <button type="button" onClick={locate} className="flex w-full items-center justify-between font-semibold">
        <span className="flex items-center gap-2"><MapPin className="size-4 text-crimson-700" />{t('Nearest hospital & police', 'নিকটস্থ হাসপাতাল ও থানা')}</span>
        <span className="text-sm text-emerald-700">{state === 'loading' ? t('Locating…', 'খোঁজা হচ্ছে…') : t('Use my location', 'আমার অবস্থান')}</span>
      </button>
      {state === 'denied' && <p className="mt-2 text-sm text-crimson-700">{t('Location is off. Call 999 for the nearest help.', 'লোকেশন বন্ধ। নিকটস্থ সাহায্যের জন্য ৯৯৯-এ কল করুন।')}</p>}
      {state === 'done' && (
        <ul className="mt-3 space-y-2 text-sm">
          {near.map(({ d, km }) => (
            <li key={d.slug} className="flex flex-wrap items-center justify-between gap-2">
              <span>{t(d.nameEn, d.nameBn)} · {Math.round(km)} km</span>
              <span className="flex gap-2">
                <a className="rounded-full bg-crimson-50 px-3 py-1 font-semibold text-crimson-700" target="_blank" rel="noreferrer"
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`hospital ${d.nameEn} Bangladesh`)}`}>{t('Hospitals', 'হাসপাতাল')}</a>
                <a className="rounded-full bg-ink/5 px-3 py-1 font-semibold" target="_blank" rel="noreferrer"
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`police station ${d.nameEn} Bangladesh`)}`}>{t('Police', 'থানা')}</a>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function SosButton({ locale, compact = false }: { locale: Locale; compact?: boolean }) {
  const t = tx(locale);
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => { if (open) ref.current?.showModal(); else ref.current?.close(); }, [open]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} data-testid="sos-button"
        className="inline-flex items-center gap-1.5 rounded-full bg-crimson-700 px-3 py-1.5 text-sm font-extrabold text-white shadow-sm hover:bg-crimson">
        <Siren className="size-4" />{compact ? 'SOS' : t('SOS 999', 'জরুরি ৯৯৯')}
      </button>
      <dialog ref={ref} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === ref.current) setOpen(false); }}
        className="m-auto w-[min(32rem,calc(100vw-1.5rem))] rounded-3xl bg-paper p-0 backdrop:bg-ink/50">
        <div className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-extrabold">{t('Emergency help', 'জরুরি সাহায্য')}</h2>
            <button type="button" onClick={() => setOpen(false)} aria-label={t('Close', 'বন্ধ')} className="rounded-full p-2 hover:bg-ink/5"><X className="size-5" /></button>
          </div>
          <HelplineGrid locale={locale} />
          <div className="mt-3"><NearestHelp locale={locale} /></div>
          <p className="mt-3 text-xs text-ink/60">{t('Calls to these numbers are free from any phone in Bangladesh.', 'বাংলাদেশের যেকোনো ফোন থেকে এই নম্বরগুলোতে কল বিনা মূল্যে।')}</p>
        </div>
      </dialog>
    </>
  );
}
