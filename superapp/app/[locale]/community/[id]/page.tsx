import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { tx, dateFmt, countryName, type Locale } from '@/lib/i18n';
import { createClient, getUser } from '@/lib/supabase/server';
import { href } from '@/lib/modules';
import { Button } from '@/components/ui/button';
import { ReplyForm } from '@/components/community/reply-form';
import { hidePost } from '../actions';

export const metadata: Metadata = { title: 'Post' };

export default async function PostPage({ params }: PageProps<'/[locale]/community/[id]'>) {
  const { locale: l, id } = await params;
  const locale = l as Locale;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const t = tx(locale);
  const supabase = await createClient();
  const user = await getUser();
  const { data: p } = await supabase.from('community_posts').select('*, district:districts(slug, name_en, name_bn)').eq('id', id).maybeSingle();
  if (!p || p.status !== 'published') notFound();
  const { data: replies } = await supabase.from('community_replies').select('id, body, created_at, author_id').eq('post_id', id).eq('status', 'published').order('created_at');
  const d = p.district as { slug: string; name_en: string; name_bn: string } | null;
  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <nav className="text-sm text-ink/55"><Link href={href(locale, d ? `/community?district=${d.slug}` : '/community')} className="hover:underline">{d ? t(d.name_en, d.name_bn) : countryName(locale, p.country_code ?? '')}</Link> /</nav>
      <header>
        <h1 className="text-3xl font-extrabold" data-testid="post-heading">{p.title}</h1>
        <p className="text-sm text-ink/55">{dateFmt(locale, p.created_at, { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}</p>
      </header>
      {p.event_starts_at && <p className="rounded-2xl bg-emerald-50 p-3 font-semibold text-emerald-700">{dateFmt(locale, p.event_starts_at, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}{p.event_venue ? ` · ${p.event_venue}` : ''}</p>}
      {p.travel_from && <p className="rounded-2xl bg-emerald-50 p-3 font-semibold text-emerald-700">{t('Travelling', 'ভ্রমণ')}: {dateFmt(locale, p.travel_from)} – {dateFmt(locale, p.travel_to)}</p>}
      <p className="whitespace-pre-line text-lg leading-relaxed">{p.body}</p>
      {user?.id === p.author_id && <form action={hidePost}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="locale" value={locale} /><Button size="sm" variant="ghost">{t('Hide my post', 'আমার পোস্ট লুকান')}</Button></form>}
      <section className="space-y-3">
        <h2 className="font-bold">{t('Replies', 'উত্তর')} ({replies?.length ?? 0})</h2>
        <ul className="space-y-2" data-testid="replies">{(replies ?? []).map((r) => <li key={r.id} className="bento p-3"><p className="whitespace-pre-line">{r.body}</p><p className="mt-1 text-xs text-ink/45">{dateFmt(locale, r.created_at, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}{r.author_id === p.author_id ? ` · ${t('author', 'লেখক')}` : ''}</p></li>)}</ul>
        {user ? <ReplyForm locale={locale} postId={p.id} /> : <Link href={`/${locale}/sign-in?next=/${locale}/community/${p.id}`} className="font-semibold text-emerald-700 underline">{t('Sign in to reply', 'উত্তর দিতে সাইন ইন করুন')}</Link>}
      </section>
    </article>
  );
}
