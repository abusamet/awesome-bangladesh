'use client';
import { useActionState, useRef } from 'react';
import { tx, type Locale } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import { FormMessage, Textarea } from '@/components/ui/form';
import { reply, type PostState } from '@/app/[locale]/community/actions';

export function ReplyForm({ locale, postId }: { locale: Locale; postId: string }) {
  const t = tx(locale);
  const ref = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<PostState, FormData>(async (s, f) => { const r = await reply(s, f); if (!r.error) ref.current?.reset(); return r; }, {});
  return (
    <form ref={ref} action={action} className="space-y-2">
      <input type="hidden" name="locale" value={locale} /><input type="hidden" name="post_id" value={postId} />
      <Textarea name="body" required maxLength={2000} placeholder={t('Write a reply…', 'উত্তর লিখুন…')} data-testid="reply-body" />
      <FormMessage error={state.error} />
      <Button type="submit" size="sm" disabled={pending} data-testid="reply-submit">{t('Reply', 'উত্তর দিন')}</Button>
    </form>
  );
}
