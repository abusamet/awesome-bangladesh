import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FlaskConical } from 'lucide-react';
import { tx, bdt, type Locale } from '@/lib/i18n';
import { testMode } from '@/lib/payments';
import { createAdminClient } from '@/lib/supabase/admin';
import { METHOD_LABEL } from '@/lib/give';
import { Button } from '@/components/ui/button';
import { settleTest } from './actions';

export const metadata: Metadata = { title: 'Test payment', robots: { index: false } };

export default async function TestGateway({ params }: PageProps<'/[locale]/pay/test/[id]'>) {
  const { locale: l, id } = await params;
  const locale = l as Locale;
  if (!testMode() || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const t = tx(locale);
  const { data: d } = await createAdminClient().from('donations').select('id, amount_bdt, method, status, campaign:charity_campaigns(title_en, title_bn)').eq('id', id).maybeSingle();
  if (!d) notFound();
  const c = d.campaign as unknown as { title_en: string; title_bn: string };
  return (
    <div className="mx-auto max-w-md space-y-5 py-6">
      <div className="rounded-2xl border-2 border-dashed border-amber-400 bg-amber-50 p-4 text-sm text-amber-900">
        <p className="flex items-center gap-2 font-bold"><FlaskConical className="size-4" />{t('Local test gateway', 'লোকাল টেস্ট গেটওয়ে')}</p>
        <p>{t('No real money moves. This page exists only while PAYMENTS_TEST_MODE is on in development. In production the donor goes to bKash, Nagad, SSLCommerz or Stripe instead.', 'কোনো আসল টাকা লেনদেন হয় না। এই পাতা শুধু ডেভেলপমেন্টে PAYMENTS_TEST_MODE চালু থাকলে দেখা যায়। প্রোডাকশনে দাতা বিকাশ, নগদ, SSLCommerz বা Stripe-এ যাবেন।')}</p>
      </div>
      <div className="bento space-y-2 p-5">
        <p className="text-sm text-ink/60">{t(c.title_en, c.title_bn)}</p>
        <p className="text-3xl font-extrabold">{bdt(locale, Number(d.amount_bdt))}</p>
        <p className="text-sm text-ink/60">{t(`Simulating ${METHOD_LABEL[d.method]?.[0] ?? d.method}`, `${METHOD_LABEL[d.method]?.[1] ?? d.method} অনুকরণ`)}</p>
        {d.status !== 'initiated' ? <p className="font-semibold">{t(`Already ${d.status}.`, `ইতিমধ্যে ${d.status}।`)}</p> : (
          <form action={settleTest} className="grid grid-cols-2 gap-2 pt-2">
            <input type="hidden" name="id" value={d.id} /><input type="hidden" name="locale" value={locale} />
            <Button name="outcome" value="approve" variant="default" data-testid="test-approve">{t('Approve payment', 'পেমেন্ট অনুমোদন')}</Button>
            <Button name="outcome" value="decline" variant="outline" data-testid="test-decline">{t('Decline', 'বাতিল')}</Button>
          </form>
        )}
      </div>
    </div>
  );
}
