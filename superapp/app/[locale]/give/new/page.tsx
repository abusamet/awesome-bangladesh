import type { Metadata } from 'next';
import { ShieldCheck } from 'lucide-react';
import { tx, type Locale } from '@/lib/i18n';
import { requireUser } from '@/lib/auth';
import { CampaignForm } from '@/components/give/campaign-form';

export const metadata: Metadata = { title: 'Start a campaign' };

export default async function NewCampaign({ params }: PageProps<'/[locale]/give/new'>) {
  const locale = (await params).locale as Locale;
  await requireUser(locale, `/${locale}/give/new`);
  const t = tx(locale);
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header>
        <h1 className="text-3xl font-extrabold">{t('Start a campaign', 'উদ্যোগ শুরু করুন')}</h1>
        <p className="mt-1 flex items-start gap-1.5 text-ink/65"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-700" />{t('Only organisations registered with the NGO Affairs Bureau can raise money here. Your campaign stays hidden until our team verifies the registration.', 'শুধু এনজিও বিষয়ক ব্যুরোতে নিবন্ধিত প্রতিষ্ঠান এখানে অর্থ সংগ্রহ করতে পারে। নিবন্ধন যাচাই না হওয়া পর্যন্ত উদ্যোগটি লুকানো থাকবে।')}</p>
      </header>
      <CampaignForm locale={locale} />
    </div>
  );
}
