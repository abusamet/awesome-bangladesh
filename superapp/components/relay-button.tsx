'use client';
import { useActionState, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MessageCircle, X } from 'lucide-react';
import { tx, type Locale } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import { Field, FormMessage, Input, Textarea } from '@/components/ui/form';
import { sendRelay, type RelayState } from '@/lib/actions/relay';

export function RelayButton({ locale, kind, id, signedIn, label, urgentDefault = false }: { locale: Locale; kind: 'blood_donor' | 'lost_found_item' | 'volunteer'; id: string; signedIn: boolean; label?: string; urgentDefault?: boolean }) {
  const t = tx(locale);
  const pathname = usePathname();
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<RelayState, FormData>(sendRelay, {});
  useEffect(() => { if (open) ref.current?.showModal(); else ref.current?.close(); }, [open]);
  if (!signedIn) return <Link href={`/${locale}/sign-in?next=${encodeURIComponent(pathname)}`} className="inline-flex h-9 items-center gap-2 rounded-full bg-emerald-50 px-4 text-sm font-semibold text-emerald-700"><MessageCircle className="size-4" />{t('Sign in to contact', 'যোগাযোগে সাইন ইন')}</Link>;
  return (
    <>
      <Button size="sm" variant="soft" onClick={() => setOpen(true)} data-testid={`relay-${id}`}><MessageCircle />{label ?? t('Contact privately', 'গোপনে যোগাযোগ')}</Button>
      <dialog ref={ref} onClose={() => setOpen(false)} className="m-auto w-[min(28rem,calc(100vw-1.5rem))] rounded-3xl bg-paper p-0 backdrop:bg-ink/50">
        <div className="p-5">
          <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold">{t('Send a private request', 'গোপন অনুরোধ পাঠান')}</h2><button type="button" onClick={() => setOpen(false)} className="rounded-full p-1.5 hover:bg-ink/5" aria-label={t('Close', 'বন্ধ')}><X className="size-5" /></button></div>
          {state.ok ? (
            <div className="space-y-3"><FormMessage ok={t('Sent. They will see your message and reply using the contact you shared. Track it in My account.', 'পাঠানো হয়েছে। তারা আপনার বার্তা দেখে আপনার দেওয়া যোগাযোগে উত্তর দেবেন। আমার অ্যাকাউন্টে দেখুন।')} /><Button variant="outline" onClick={() => setOpen(false)}>{t('Close', 'বন্ধ')}</Button></div>
          ) : (
            <form action={action} className="space-y-3">
              <input type="hidden" name="locale" value={locale} /><input type="hidden" name="target_kind" value={kind} /><input type="hidden" name="target_id" value={id} />
              <p className="text-xs text-ink/60">{t('Their phone and email stay hidden. Share your own contact only if you want them to reach you.', 'তাদের ফোন ও ইমেইল লুকানো থাকে। চাইলে আপনার যোগাযোগ দিন।')}</p>
              <Field label={t('Message', 'বার্তা')} htmlFor={`m-${id}`}><Textarea id={`m-${id}`} name="message" required minLength={5} maxLength={500} data-testid="relay-message" /></Field>
              <Field label={t('Your phone or email (optional)', 'আপনার ফোন বা ইমেইল (ঐচ্ছিক)')} htmlFor={`c-${id}`}><Input id={`c-${id}`} name="requester_contact" maxLength={120} data-testid="relay-contact-input" /></Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="urgency" value="urgent" defaultChecked={urgentDefault} className="accent-crimson" />{t('Urgent', 'জরুরি')}</label>
              <FormMessage error={state.error} />
              <Button type="submit" disabled={pending} className="w-full" data-testid="relay-send">{t('Send request', 'অনুরোধ পাঠান')}</Button>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
