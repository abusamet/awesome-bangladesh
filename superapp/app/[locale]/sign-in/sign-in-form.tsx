'use client';
import { useActionState } from 'react';
import { Mail, KeyRound } from 'lucide-react';
import { tx, type Locale } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import { Field, FormMessage, Input } from '@/components/ui/form';
import { sendCode, verifyCode, type SignInState } from './actions';

export function SignInForm({ locale, next }: { locale: Locale; next: string }) {
  const t = tx(locale);
  const [sent, send, sending] = useActionState<SignInState, FormData>(sendCode, { step: 'email' });
  const [verified, verify, verifying] = useActionState<SignInState, FormData>(verifyCode, { step: 'code' });
  const onCode = sent.step === 'code';
  return (
    <div className="space-y-4">
      <form action={send} className="space-y-3">
        <input type="hidden" name="locale" value={locale} />
        <Field label={t('Email', 'ইমেইল')} htmlFor="email">
          <Input id="email" name="email" type="email" required autoComplete="email" defaultValue={sent.email} placeholder="you@example.com" data-testid="signin-email" />
        </Field>
        {!onCode && <FormMessage error={sent.error} />}
        <Button type="submit" variant={onCode ? 'outline' : 'default'} className="w-full" disabled={sending} data-testid="signin-send">
          <Mail />{sending ? t('Sending…', 'পাঠানো হচ্ছে…') : onCode ? t('Send a new code', 'নতুন কোড পাঠান') : t('Email me a code', 'আমাকে কোড পাঠান')}
        </Button>
      </form>
      {onCode && (
        <form action={verify} className="space-y-3 border-t border-ink/10 pt-4">
          <FormMessage ok={sent.ok} />
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="email" value={sent.email} />
          <input type="hidden" name="next" value={next} />
          <Field label={t('6-digit code', '৬ সংখ্যার কোড')} htmlFor="token">
            <Input id="token" name="token" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required autoFocus
              className="text-center text-2xl tracking-[.5em]" data-testid="signin-code" />
          </Field>
          <FormMessage error={verified.error} />
          <Button type="submit" className="w-full" disabled={verifying} data-testid="signin-verify"><KeyRound />{verifying ? t('Checking…', 'যাচাই হচ্ছে…') : t('Sign in', 'সাইন ইন')}</Button>
        </form>
      )}
    </div>
  );
}
