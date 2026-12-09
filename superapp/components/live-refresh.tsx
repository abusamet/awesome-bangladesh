'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { tx, type Locale } from '@/lib/i18n';

/** Keeps a server-rendered board fresh: refetches every `seconds` and when the tab regains focus. */
export function LiveRefresh({ locale, seconds = 30 }: { locale: Locale; seconds?: number }) {
  const router = useRouter();
  const [at, setAt] = useState(() => new Date());
  useEffect(() => {
    const tick = () => { if (document.visibilityState === 'visible') { router.refresh(); setAt(new Date()); } };
    const id = setInterval(tick, seconds * 1000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }, [router, seconds]);
  const t = tx(locale);
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700" data-testid="live-indicator">
      <span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald opacity-60" /><span className="relative inline-flex size-2 rounded-full bg-emerald" /></span>
      {t(`Live · updated ${at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}`, `লাইভ · হালনাগাদ ${at.toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}`)}
    </span>
  );
}
