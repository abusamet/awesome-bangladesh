import { redirect } from 'next/navigation';

export default async function NewPlan({ params, searchParams }: PageProps<'/[locale]/plan/new'>) {
  const { locale } = await params;
  const qs = new URLSearchParams(Object.entries(await searchParams).filter(([, v]) => typeof v === 'string') as [string, string][]);
  redirect(`/${locale}/plan${qs.size ? `?${qs}` : ''}`);
}
