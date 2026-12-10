'use client';
import { useActionState, useState } from 'react';
import { Flag } from 'lucide-react';
import { tx, type Locale } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import { FormMessage, Textarea } from '@/components/ui/form';
import { reportNeutrality, type ReportState } from '@/app/[locale]/wiki/actions';

export function ReportNeutrality({ locale, lang, title }: { locale: Locale; lang: string; title: string }) {
  const t = tx(locale);
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ReportState, FormData>(reportNeutrality, {});
  if (state.ok) return <FormMessage ok={t('Thanks. A moderator will review this page; it is hidden until then.', 'ধন্যবাদ। একজন মডারেটর পাতাটি দেখবেন; ততক্ষণ এটি লুকানো থাকবে।')} />;
  return open ? (
    <form action={action} className="space-y-2">
      <input type="hidden" name="lang" value={lang} /><input type="hidden" name="title" value={title} /><input type="hidden" name="locale" value={locale} />
      <Textarea name="reason" required minLength={10} maxLength={500} placeholder={t('What is not neutral or not sourced?', 'কী নিরপেক্ষ বা তথ্যসূত্রভিত্তিক নয়?')} />
      <FormMessage error={state.error} />
      <Button size="sm" variant="crimson" disabled={pending}>{t('Send report', 'রিপোর্ট পাঠান')}</Button>
    </form>
  ) : <Button size="sm" variant="ghost" onClick={() => setOpen(true)}><Flag />{t('Report a neutrality problem', 'নিরপেক্ষতার সমস্যা জানান')}</Button>;
}
