import type { Metadata } from 'next';
import Link from 'next/link';
import { MessageSquare, CalendarDays, Plane, AlertTriangle, HelpCircle } from 'lucide-react';
import { tx, dateFmt, numberFmt, countryName, type Locale } from '@/lib/i18n';
import { createClient, getUser } from '@/lib/supabase/server';
import { districts } from '@/lib/geo';
import { href } from '@/lib/modules';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/form';
import { Badge } from '@/components/ui/badge';
import { PostForm } from '@/components/community/post-form';
import { KINDS } from '@/lib/community';

export const metadata: Metadata = { title: 'Community' };
const icons = { discussion: MessageSquare, question: HelpCircle, travel_buddy: Plane, event: CalendarDays, local_alert: AlertTriangle } as const;

export default async function CommunityPage({ params, searchParams }: PageProps<'/[locale]/community'>) {
  const locale = (await params).locale as Locale;
  const sp = await searchParams;
  const t = tx(locale);
  const s = (k: string) => (typeof sp[k] === 'string' && sp[k] ? (sp[k] as string) : null);
  const supabase = await createClient();
  const user = await getUser();
  const district = s('district') ? districts.find((d) => d.slug === s('district')) : undefined;
  let q = supabase.from('community_posts').select('id, kind, title, body, reply_count, created_at, event_starts_at, event_venue, travel_from, travel_to, country_code, district:districts(slug, name_en, name_bn)')
    .eq('status', 'published').order('created_at', { ascending: false }).limit(40);
  if (district) { const { data: d } = await supabase.from('districts').select('id').eq('slug', district.slug).single(); q = q.eq('district_id', d!.id); }
  if (s('kind')) q = q.eq('kind', s('kind')!);
  if (s('abroad')) q = q.not('country_code', 'is', null);
  if (s('q')) q = q.ilike('search_text', `%${s('q')!.toLowerCase()}%`);
  const { data: posts } = await q;
  type P = { id: string; kind: keyof typeof icons; title: string; body: string; reply_count: number; created_at: string; event_starts_at: string | null; event_venue: string | null; travel_from: string | null; travel_to: string | null; country_code: string | null; district: { slug: string; name_en: string; name_bn: string } | null };

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-5">
        <header>
          <h1 className="text-3xl font-extrabold">{district ? t(`${district.nameEn} community`, `${district.nameBn} কমিউনিটি`) : t('Community', 'কমিউনিটি')}</h1>
          <p className="text-ink/60">{t('District feeds, diaspora groups, events and travel buddies.', 'জেলার ফিড, প্রবাসী গ্রুপ, ইভেন্ট ও ভ্রমণসঙ্গী।')}</p>
        </header>
        <form className="bento grid gap-2 p-3 sm:grid-cols-4" role="search">
          <Input name="q" defaultValue={s('q') ?? ''} placeholder={t('Search posts', 'পোস্ট খুঁজুন')} />
          <Select name="district" defaultValue={s('district') ?? ''}><option value="">{t('All districts', 'সব জেলা')}</option>{[...districts].sort((a, b) => a.nameEn.localeCompare(b.nameEn)).map((d) => <option key={d.slug} value={d.slug}>{t(d.nameEn, d.nameBn)}</option>)}</Select>
          <Select name="kind" defaultValue={s('kind') ?? ''}><option value="">{t('All types', 'সব ধরন')}</option>{KINDS.map(([k, en, bn]) => <option key={k} value={k}>{t(en, bn)}</option>)}</Select>
          <Button type="submit" variant="outline">{t('Filter', 'ফিল্টার')}</Button>
        </form>
        {!posts?.length ? <p className="bento p-6 text-center text-ink/60">{t('No posts yet. Start the conversation!', 'এখনো কোনো পোস্ট নেই। আলোচনা শুরু করুন!')}</p> : (
          <ul className="space-y-3" data-testid="feed">
            {(posts as unknown as P[]).map((p) => {
              const Icon = icons[p.kind];
              return (
                <li key={p.id} className="bento p-4">
                  <Link href={href(locale, `/community/${p.id}`)} className="block">
                    <p className="flex flex-wrap items-center gap-2 text-xs text-ink/55"><Icon className="size-3.5" />{t(KINDS.find((k) => k[0] === p.kind)![1], KINDS.find((k) => k[0] === p.kind)![2])} · {p.district ? t(p.district.name_en, p.district.name_bn) : countryName(locale, p.country_code ?? '')} · {dateFmt(locale, p.created_at)}
                      {p.kind === 'local_alert' && <Badge tone="crimson">{t('Alert', 'সতর্কতা')}</Badge>}</p>
                    <h2 className="mt-1 text-lg font-bold">{p.title}</h2>
                    <p className="line-clamp-2 text-sm text-ink/70">{p.body}</p>
                    {p.event_starts_at && <p className="mt-1 text-sm font-semibold text-emerald-700">{dateFmt(locale, p.event_starts_at, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}{p.event_venue ? ` · ${p.event_venue}` : ''}</p>}
                    {p.travel_from && <p className="mt-1 text-sm font-semibold text-emerald-700">{dateFmt(locale, p.travel_from)} – {dateFmt(locale, p.travel_to!)}</p>}
                    <p className="mt-2 text-xs text-ink/50">{numberFmt(locale, p.reply_count)} {t('replies', 'উত্তর')}</p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <aside className="bento h-fit p-5 lg:sticky lg:top-20">
        <h2 className="mb-3 text-lg font-bold">{t('New post', 'নতুন পোস্ট')}</h2>
        {user ? <PostForm locale={locale} district={district?.slug} /> : <Link href={`/${locale}/sign-in?next=/${locale}/community`} className="font-semibold text-emerald-700 underline">{t('Sign in to post', 'পোস্ট করতে সাইন ইন করুন')}</Link>}
      </aside>
    </div>
  );
}
