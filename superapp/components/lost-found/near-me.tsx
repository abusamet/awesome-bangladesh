'use client';
import { useState } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { LocateFixed, X } from 'lucide-react';
import { tx, type Locale } from '@/lib/i18n';
import { Button } from '@/components/ui/button';

export function NearMe({ locale }: { locale: Locale }) {
  const t = tx(locale);
  const router = useRouter(), pathname = usePathname(), sp = useSearchParams();
  const [msg, setMsg] = useState<string | null>(null);
  const active = sp.get('lat') && sp.get('lng');
  const go = (lat?: number, lng?: number) => {
    const q = new URLSearchParams(sp.toString());
    if (lat === undefined) { q.delete('lat'); q.delete('lng'); q.delete('km'); }
    else { q.set('lat', lat.toFixed(3)); q.set('lng', lng!.toFixed(3)); q.set('km', q.get('km') ?? '10'); q.delete('district'); }
    router.push(`${pathname}?${q}`);
  };
  if (active) return <Button type="button" variant="soft" size="sm" onClick={() => go()} data-testid="near-me-clear"><X />{t(`Within ${sp.get('km') ?? 10} km of you`, `আপনার ${sp.get('km') ?? 10} কিমির মধ্যে`)}</Button>;
  return (
    <span className="inline-flex items-center gap-2">
      <Button type="button" variant="outline" size="sm" data-testid="near-me" onClick={() => {
        if (!navigator.geolocation) return setMsg(t('Location is not available.', 'লোকেশন পাওয়া যায় না।'));
        setMsg(t('Finding you…', 'খোঁজা হচ্ছে…'));
        navigator.geolocation.getCurrentPosition((p) => { setMsg(null); go(p.coords.latitude, p.coords.longitude); }, () => setMsg(t('Location permission was refused.', 'লোকেশনের অনুমতি দেওয়া হয়নি।')), { timeout: 10000 });
      }}><LocateFixed />{t('Near me', 'আমার কাছে')}</Button>
      {msg && <span className="text-xs text-ink/60">{msg}</span>}
    </span>
  );
}
