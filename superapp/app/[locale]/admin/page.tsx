import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { tx, bdt, dateFmt, type Locale } from '@/lib/i18n';
import { requireStaff } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { href } from '@/lib/modules';
import { CATEGORIES } from '@/lib/give';
import { lfCategory } from '@/lib/lostfound';
import { signedPhotos } from '@/lib/server/lostfound';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Field, Textarea } from '@/components/ui/form';
import { cn } from '@/lib/utils';
import { reviewCampaign, reviewLostFound, addNisabRate, reviewWiki, setVolunteerStatus, setPostStatus } from './actions';

export const metadata: Metadata = { title: 'Moderation', robots: { index: false } };

const TABS = [
  ['campaigns', 'Campaigns', 'উদ্যোগ'], ['lostfound', 'Lost & Found', 'হারানো-প্রাপ্তি'], ['nisab', 'Nisab rates', 'নিসাব দর'],
  ['wiki', 'Flagged pages', 'চিহ্নিত পাতা'], ['volunteers', 'Volunteers', 'স্বেচ্ছাসেবক'], ['posts', 'Community posts', 'কমিউনিটি পোস্ট'],
] as const;

export default async function AdminPage({ params, searchParams }: PageProps<'/[locale]/admin'>) {
  const locale = (await params).locale as Locale;
  const { profile } = await requireStaff(locale);
  const sp = await searchParams;
  const t = tx(locale);
  const tab = (TABS.find((x) => x[0] === sp.tab)?.[0] ?? 'campaigns') as (typeof TABS)[number][0];
  const isAdmin = profile.role === 'admin';
  const supabase = await createClient();
  const [camps, lf, flagged] = await Promise.all([
    supabase.from('charity_campaigns').select('*').eq('status', 'pending_review').order('created_at'),
    supabase.from('lost_and_found_items').select('*, private:lost_found_private(*), district:districts(name_en, name_bn)').eq('status', 'pending_review').order('created_at'),
    supabase.from('wiki_politics_cache').select('id, lang, page_title, title, topic, neutrality_notes, source_url').eq('neutrality_status', 'flagged').order('fetched_at', { ascending: false }),
  ]);
  const counts: Record<string, number> = { campaigns: camps.data?.length ?? 0, lostfound: lf.data?.length ?? 0, wiki: flagged.data?.length ?? 0 };
  const L = <input type="hidden" name="locale" value={locale} />;

  return (
    <div className="space-y-5">
      <header>
        <h1 className="flex items-center gap-2 text-3xl font-extrabold"><ShieldCheck className="size-7 text-emerald-700" />{t('Moderation', 'মডারেশন')}</h1>
        <p className="text-ink/60">{t(`Signed in as ${profile.role}. Every action is checked again by the database.`, `ভূমিকা: ${profile.role}। প্রতিটি কাজ ডাটাবেস আবার যাচাই করে।`)}</p>
      </header>
      <nav className="flex gap-2 overflow-x-auto pb-1 text-sm font-semibold">
        {TABS.map(([k, en, bn]) => (
          <Link key={k} href={href(locale, `/admin?tab=${k}`)} className={cn('shrink-0 rounded-full px-3 py-1.5 ring-1 ring-ink/10', tab === k && 'bg-ink text-white')} data-testid={`admin-tab-${k}`}>
            {t(en, bn)}{counts[k] ? <span className="ml-1.5 rounded-full bg-crimson-700 px-1.5 text-xs text-white">{counts[k]}</span> : null}
          </Link>
        ))}
      </nav>
      {sp.ok && <p className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800" data-testid="admin-ok">{t('Saved.', 'সংরক্ষিত হয়েছে।')}</p>}
      {typeof sp.err === 'string' && <p className="rounded-xl bg-crimson-50 p-3 text-sm text-crimson-700" data-testid="admin-err">{sp.err}</p>}

      {tab === 'campaigns' && (
        <section className="space-y-3">
          {!isAdmin && <p className="text-sm text-ink/60">{t('Only admins can verify campaigns.', 'শুধু অ্যাডমিন উদ্যোগ যাচাই করতে পারেন।')}</p>}
          {!camps.data?.length ? <Empty t={t} /> : camps.data.map((c) => (
            <article key={c.id} className="bento space-y-2 p-4" data-testid={`review-campaign-${c.slug}`}>
              <div className="flex flex-wrap items-center gap-2"><h2 className="font-bold">{t(c.title_en, c.title_bn)}</h2><Badge>{t(...((CATEGORIES.find((x) => x[0] === c.category) ?? ['', c.category, c.category]).slice(1) as [string, string]))}</Badge>{c.is_zakat_eligible && <Badge tone="emerald">Zakat</Badge>}</div>
              <p className="text-sm">{c.organization_name} · <strong>{t('NGOAB reg.', 'এনজিওবি নিবন্ধন')} {c.ngoab_registration_no}</strong> · {t('Goal', 'লক্ষ্য')} {bdt(locale, Number(c.goal_bdt))} · {(c.payment_methods as string[]).join(', ')}</p>
              <p className="text-sm text-ink/65">{t(c.summary_en, c.summary_bn)}</p>
              <p className="text-xs text-ink/55">{t('Check the number on the NGO Affairs Bureau list before activating:', 'চালুর আগে এনজিও বিষয়ক ব্যুরোর তালিকায় নম্বরটি মিলিয়ে নিন:')} <a className="font-semibold text-emerald-700" href="https://ngoab.gov.bd" target="_blank" rel="noreferrer">ngoab.gov.bd</a> · <Link className="font-semibold text-emerald-700" href={href(locale, `/give/${c.slug}`)}>{t('Preview', 'প্রিভিউ')}</Link></p>
              {isAdmin && <form action={reviewCampaign} className="flex gap-2">{L}<input type="hidden" name="id" value={c.id} />
                <Button name="decision" value="activate" size="sm" data-testid="campaign-activate">{t('Verified, go live', 'যাচাইকৃত, চালু করুন')}</Button>
                <Button name="decision" value="reject" size="sm" variant="outline">{t('Reject', 'বাতিল')}</Button></form>}
            </article>
          ))}
        </section>
      )}

      {tab === 'lostfound' && <LostFoundQueue locale={locale} items={lf.data ?? []} L={L} />}

      {tab === 'nisab' && <NisabTab locale={locale} isAdmin={isAdmin} L={L} />}

      {tab === 'wiki' && (
        <section className="space-y-3">
          {!flagged.data?.length ? <Empty t={t} /> : flagged.data.map((w) => (
            <article key={w.id} className="bento space-y-2 p-4">
              <h2 className="font-bold">{w.title} <span className="text-xs font-normal text-ink/50">({w.lang} · {w.topic})</span></h2>
              <p className="whitespace-pre-line text-sm text-ink/70">{w.neutrality_notes}</p>
              <div className="flex flex-wrap gap-3 text-sm"><Link className="font-semibold text-emerald-700" href={href(locale, `/wiki/${w.lang}/${encodeURIComponent(w.page_title)}`)}>{t('Open in viewer', 'ভিউয়ারে খুলুন')}</Link><a className="font-semibold text-emerald-700" href={w.source_url} target="_blank" rel="noreferrer">Wikipedia</a></div>
              <form action={reviewWiki} className="space-y-2">{L}<input type="hidden" name="id" value={w.id} />
                <Textarea name="note" rows={2} maxLength={500} placeholder={t('Review note (optional)', 'পর্যালোচনা নোট (ঐচ্ছিক)')} />
                <div className="flex gap-2"><Button name="decision" value="reviewed" size="sm">{t('Reviewed, show again', 'পর্যালোচিত, আবার দেখান')}</Button><Button name="decision" value="purge" size="sm" variant="outline">{t('Drop cached copy', 'ক্যাশ কপি মুছুন')}</Button></div>
              </form>
            </article>
          ))}
        </section>
      )}

      {tab === 'volunteers' && <VolunteersTab locale={locale} q={typeof sp.q === 'string' ? sp.q : ''} isAdmin={isAdmin} L={L} />}
      {tab === 'posts' && <PostsTab locale={locale} L={L} />}
    </div>
  );
}

function Empty({ t }: { t: (en: string, bn: string) => string }) {
  return <p className="bento p-6 text-center text-ink/60">{t('Nothing waiting. 🎉', 'অপেক্ষমাণ কিছু নেই। 🎉')}</p>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function LostFoundQueue({ locale, items, L }: { locale: Locale; items: any[]; L: React.ReactNode }) {
  const t = tx(locale);
  const photos = await signedPhotos(items.map((i) => i.photo_path));
  if (!items.length) return <Empty t={t} />;
  return (
    <section className="space-y-3">
      {items.map((i) => {
        const cat = lfCategory(i.category);
        const pv = Array.isArray(i.private) ? i.private[0] : i.private;
        return (
          <article key={i.id} className="bento flex gap-4 p-4" data-testid={`review-lf-${i.id}`}>
            {i.photo_path && photos.get(i.photo_path) && <img src={photos.get(i.photo_path) ?? undefined} alt="" className="size-28 rounded-xl object-cover" />}
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap gap-1.5"><Badge tone={i.kind === 'lost' ? 'crimson' : 'emerald'}>{i.kind}</Badge>{cat && <Badge>{t(cat[1], cat[2])}</Badge>}</div>
              <h2 className="font-bold">{i.title}</h2>
              <p className="text-sm text-ink/70">{i.description}</p>
              <p className="text-xs text-ink/55">{[i.area_text, i.district && t(i.district.name_en, i.district.name_bn)].filter(Boolean).join(', ')} · {dateFmt(locale, i.occurred_on)}</p>
              {pv && <p className="rounded-lg bg-paper p-2 text-xs">{t('Private', 'গোপন')}: {[pv.reporter_phone_e164, pv.reporter_email, pv.document_last4 && `…${pv.document_last4}`, pv.private_notes].filter(Boolean).join(' · ')}</p>}
              <form action={reviewLostFound} className="flex gap-2 pt-1">{L}<input type="hidden" name="id" value={i.id} />
                <Button name="decision" value="open" size="sm" data-testid="lf-approve">{t('Approve', 'অনুমোদন')}</Button>
                <Button name="decision" value="rejected" size="sm" variant="outline">{t('Reject', 'বাতিল')}</Button></form>
            </div>
          </article>
        );
      })}
    </section>
  );
}

async function NisabTab({ locale, isAdmin, L }: { locale: Locale; isAdmin: boolean; L: React.ReactNode }) {
  const t = tx(locale);
  const supabase = await createClient();
  const { data } = await supabase.from('zakat_nisab_rates').select('*').order('effective_date', { ascending: false }).limit(10);
  return (
    <section className="grid gap-4 lg:grid-cols-2">
      {isAdmin ? (
        <form action={addNisabRate} className="bento space-y-3 p-4" data-testid="nisab-form">{L}
          <h2 className="font-bold">{t('Enter today’s BAJUS rate', 'আজকের বাজুস দর লিখুন')}</h2>
          <p className="text-xs text-ink/55">{t('BAJUS publishes 22K prices per bhori (11.664 g). Divide by 11.664 for the per-gram price.', 'বাজুস ২২ ক্যারেটের দাম প্রতি ভরি (১১.৬৬৪ গ্রাম) হিসেবে দেয়। প্রতি গ্রামের জন্য ১১.৬৬৪ দিয়ে ভাগ করুন।')}</p>
          <Field label={t('Effective date', 'কার্যকর তারিখ')} htmlFor="n-date"><Input id="n-date" name="effective_date" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('22K gold ৳/gram', '২২ক সোনা ৳/গ্রাম')} htmlFor="n-gold"><Input id="n-gold" name="gold" type="number" step="0.01" min={1} required data-testid="nisab-gold" /></Field>
            <Field label={t('22K silver ৳/gram', '২২ক রূপা ৳/গ্রাম')} htmlFor="n-silver"><Input id="n-silver" name="silver" type="number" step="0.01" min={1} required data-testid="nisab-silver" /></Field>
          </div>
          <Field label={t('Source', 'উৎস')} htmlFor="n-src"><Input id="n-src" name="source_name" defaultValue="BAJUS" required /></Field>
          <Field label={t('Source link (optional)', 'উৎসের লিংক (ঐচ্ছিক)')} htmlFor="n-url"><Input id="n-url" name="source_url" type="url" placeholder="https://www.bajus.org/" /></Field>
          <Button type="submit" data-testid="nisab-save">{t('Save rate', 'দর সংরক্ষণ')}</Button>
        </form>
      ) : <p className="text-sm text-ink/60">{t('Only admins can enter rates.', 'শুধু অ্যাডমিন দর দিতে পারেন।')}</p>}
      <div className="bento p-4">
        <h2 className="mb-2 font-bold">{t('Recent rates', 'সাম্প্রতিক দর')}</h2>
        {!data?.length ? <p className="text-sm text-ink/60">{t('No rates yet. The calculator asks people to type the price until one is saved.', 'এখনো কোনো দর নেই। দর সংরক্ষণ না হওয়া পর্যন্ত ক্যালকুলেটর ব্যবহারকারীকে দাম লিখতে বলবে।')}</p> : (
          <table className="w-full text-sm"><thead><tr className="text-left text-ink/55"><th className="py-1">{t('Date', 'তারিখ')}</th><th>{t('Gold/g', 'সোনা/গ্রাম')}</th><th>{t('Silver/g', 'রূপা/গ্রাম')}</th><th>{t('Source', 'উৎস')}</th></tr></thead>
            <tbody>{data.map((r) => <tr key={r.id} className="border-t border-ink/5"><td className="py-1.5">{dateFmt(locale, r.effective_date)}</td><td>{bdt(locale, Number(r.gold_22k_bdt_per_gram))}</td><td>{bdt(locale, Number(r.silver_22k_bdt_per_gram))}</td><td>{r.source_name}</td></tr>)}</tbody></table>
        )}
      </div>
    </section>
  );
}

async function VolunteersTab({ locale, q, isAdmin, L }: { locale: Locale; q: string; isAdmin: boolean; L: React.ReactNode }) {
  const t = tx(locale);
  const supabase = await createClient();
  let query = supabase.from('volunteers').select('id, member_id, display_name, status, scope, created_at').order('created_at', { ascending: false }).limit(30);
  const s = q.trim().replace(/[%,()]/g, '');
  if (s) query = query.or(`member_id.ilike.%${s}%,display_name.ilike.%${s}%`);
  const { data } = await query;
  return (
    <section className="space-y-3">
      <form className="flex gap-2"><input type="hidden" name="tab" value="volunteers" /><Input name="q" defaultValue={q} placeholder={t('Member ID or name', 'সদস্য আইডি বা নাম')} data-testid="vol-q" /><Button variant="dark">{t('Search', 'খুঁজুন')}</Button></form>
      {!isAdmin && <p className="text-sm text-ink/60">{t('Only admins can suspend volunteers.', 'শুধু অ্যাডমিন স্বেচ্ছাসেবক স্থগিত করতে পারেন।')}</p>}
      <div className="bento divide-y divide-ink/5">
        {(data ?? []).map((v) => (
          <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 p-3" data-testid={`vol-row-${v.member_id}`}>
            <div><p className="font-semibold">{v.display_name} <span className="font-mono text-xs text-ink/55">{v.member_id}</span></p><p className="text-xs text-ink/55">{v.scope} · {dateFmt(locale, v.created_at)}</p></div>
            <div className="flex items-center gap-2">
              <Badge tone={v.status === 'verified' ? 'emerald' : v.status === 'suspended' ? 'crimson' : 'gold'}>{v.status}</Badge>
              {isAdmin && <form action={setVolunteerStatus}>{L}<input type="hidden" name="id" value={v.id} /><input type="hidden" name="q" value={q} />
                {v.status === 'suspended' ? <Button name="status" value="verified" size="sm" variant="outline">{t('Reinstate', 'পুনর্বহাল')}</Button> : <Button name="status" value="suspended" size="sm" variant="outline" className="text-crimson-700" data-testid="vol-suspend">{t('Suspend', 'স্থগিত')}</Button>}
              </form>}
            </div>
          </div>
        ))}
        {!data?.length && <p className="p-4 text-sm text-ink/60">{t('No volunteers match.', 'কোনো স্বেচ্ছাসেবক মেলেনি।')}</p>}
      </div>
    </section>
  );
}

async function PostsTab({ locale, L }: { locale: Locale; L: React.ReactNode }) {
  const t = tx(locale);
  const supabase = await createClient();
  const { data } = await supabase.from('community_posts').select('id, title, body, kind, status, created_at').in('status', ['published', 'hidden']).order('created_at', { ascending: false }).limit(40);
  return (
    <section className="bento divide-y divide-ink/5">
      {(data ?? []).map((p) => (
        <div key={p.id} className="flex flex-wrap items-start justify-between gap-3 p-3" data-testid={`post-row-${p.id}`}>
          <div className="min-w-0 flex-1"><Link href={href(locale, `/community/${p.id}`)} className="font-semibold hover:underline">{p.title}</Link><p className="line-clamp-2 text-sm text-ink/60">{p.body}</p><p className="text-xs text-ink/50">{p.kind} · {dateFmt(locale, p.created_at)}</p></div>
          <form action={setPostStatus} className="flex items-center gap-2">{L}<input type="hidden" name="id" value={p.id} />
            <Badge tone={p.status === 'published' ? 'emerald' : 'gold'}>{p.status}</Badge>
            {p.status === 'published' ? <Button name="status" value="hidden" size="sm" variant="outline" data-testid="post-hide">{t('Hide', 'লুকান')}</Button> : <Button name="status" value="published" size="sm" variant="outline">{t('Restore', 'ফিরিয়ে আনুন')}</Button>}
            <Button name="status" value="removed" size="sm" variant="ghost" className="text-crimson-700">{t('Remove', 'সরান')}</Button>
          </form>
        </div>
      ))}
      {!data?.length && <p className="p-4 text-sm text-ink/60">{t('No posts yet.', 'এখনো কোনো পোস্ট নেই।')}</p>}
    </section>
  );
}
