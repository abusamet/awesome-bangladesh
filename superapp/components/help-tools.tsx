'use client';
import { useState } from 'react';
import { Share2, Copy, LocateFixed, ArrowLeftRight } from 'lucide-react';
import { tx, type Locale } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/form';

export function ShareLocation({ locale }: { locale: Locale }) {
  const t = tx(locale);
  const [msg, setMsg] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const get = () => {
    if (!navigator.geolocation) return setMsg(t('Location is not available on this device.', 'এই ডিভাইসে লোকেশন নেই।'));
    setMsg(t('Getting your location…', 'লোকেশন নেওয়া হচ্ছে…'));
    navigator.geolocation.getCurrentPosition((p) => {
      const url = `https://maps.google.com/?q=${p.coords.latitude.toFixed(5)},${p.coords.longitude.toFixed(5)}`;
      setLink(url); setMsg(null);
    }, () => setMsg(t('Location permission was denied.', 'লোকেশনের অনুমতি দেওয়া হয়নি।')), { enableHighAccuracy: true, timeout: 15000 });
  };
  const text = link ? t(`I need help. My location: ${link}`, `আমার সাহায্য দরকার। আমার অবস্থান: ${link}`) : '';
  return (
    <div className="bento space-y-3 p-4">
      <h2 className="font-bold">{t('Send my location to family', 'পরিবারকে আমার অবস্থান পাঠান')}</h2>
      {!link ? <Button onClick={get} variant="crimson" data-testid="get-location"><LocateFixed />{t('Get my location', 'আমার অবস্থান নিন')}</Button> : (
        <div className="space-y-2">
          <p className="break-all text-sm" data-testid="location-link">{link}</p>
          <div className="flex flex-wrap gap-2">
            <a className="inline-flex h-9 items-center rounded-full bg-emerald px-4 text-sm font-semibold text-white" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">WhatsApp</a>
            <a className="inline-flex h-9 items-center rounded-full bg-ink px-4 text-sm font-semibold text-white" href={`sms:?&body=${encodeURIComponent(text)}`}>SMS</a>
            <Button size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(text)}><Copy />{t('Copy', 'কপি')}</Button>
            {'share' in navigator && <Button size="sm" variant="soft" onClick={() => navigator.share({ text }).catch(() => undefined)}><Share2 />{t('Share', 'শেয়ার')}</Button>}
          </div>
        </div>
      )}
      {msg && <p className="text-sm text-ink/60">{msg}</p>}
    </div>
  );
}

export function CurrencyConverter({ locale, rate }: { locale: Locale; rate: number }) {
  const t = tx(locale);
  const [usd, setUsd] = useState('10');
  const [bdtv, setBdt] = useState((10 * rate).toFixed(0));
  return (
    <div className="bento space-y-3 p-4">
      <h2 className="font-bold">{t('Currency converter', 'মুদ্রা রূপান্তর')}</h2>
      <div className="flex items-center gap-2">
        <label className="flex-1"><span className="text-xs text-ink/55">USD</span><Input inputMode="decimal" value={usd} data-testid="fx-usd" onChange={(e) => { setUsd(e.target.value); const n = Number(e.target.value); if (!Number.isNaN(n)) setBdt((n * rate).toFixed(0)); }} /></label>
        <ArrowLeftRight className="mt-4 size-5 text-ink/40" />
        <label className="flex-1"><span className="text-xs text-ink/55">BDT ৳</span><Input inputMode="decimal" value={bdtv} data-testid="fx-bdt" onChange={(e) => { setBdt(e.target.value); const n = Number(e.target.value); if (!Number.isNaN(n)) setUsd((n / rate).toFixed(2)); }} /></label>
      </div>
      <p className="text-xs text-ink/50">1 USD = ৳{rate.toFixed(2)}</p>
    </div>
  );
}
