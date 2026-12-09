import type { Metadata } from 'next';
import Link from 'next/link';
import { Inbox, Send, LogOut, IdCard, Route, SearchCheck, HandCoins, Droplet, ShieldCheck, MessageSquare } from 'lucide-react';
import { tx, dateFmt, bdt, type Locale } from '@/lib/i18n';
import { requireUser } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { districts } from '@/lib/geo';
import { href } from '@/lib/modules';
import { Button, buttonVariants } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/form';
import { Badge } from '@/components/ui/badge';
import { signOut } from '../sign-in/actions';
import { setWallVisibility } from '../volunteer/actions';
import { answerRelay, updateProfile } from './actions';

export const metadata: Metadata = { title: 'My account', robots: { index: false } };

type Relay = { id: string; target_kind: string; message: string; requester_contact: string | null; urgency: string; status: string; created_at: string; requester_id: string };

export default async function MePage({ params }: PageProps<'/[locale]/me'>) {
  const locale = (await params).locale as Locale;
  const t = tx(locale);
  const { user, profile } = await requireUser(locale, `/${locale}/me`);
  const supabase = await createClient();
  const [vol, relays, trips, items, donations, campaigns, donor, posts] = await Promise.all([
    supabase.from('volunteers').select('member_id, status, show_on_wall').eq('user_id', user.id).maybeSingle(),
    supabase.from('contact_relay_requests').select('id, target_kind, message, requester_contact, urgency, status, created_at, requester_id').order('created_at', { ascending: false }).limit(30),
    supabase.from('tour_itineraries').select('id, title, start_date, day_count, budget_bdt, share_slug, is_public').eq('owner_id', user.id).order('start_date', { ascending: false }).limit(10),
    supabase.from('lost_and_found_items').select('id, title, kind, status, created_at').eq('reporter_id', user.id).order('created_at', { ascending: false }).limit(10),
    supabase.from('donations').select('id, amount_bdt, status, method, is_zakat, created_at, charity_campaigns(slug, title_en, title_bn)').eq('donor_id', user.id).order('created_at', { ascending: false }).limit(10),
    supabase.from('charity_campaigns').select('slug, title_en, title_bn, status').eq('organizer_id', user.id).order('created_at', { ascending: false }),
    supabase.from('blood_donors').select('blood_group, is_available').eq('user_id', user.id).maybeSingle(),
    supabase.from('community_posts').select('id, title, kind, reply_count, created_at').eq('author_id', user.id).order('created_at', { ascending: false }).limit(10),
  ]);
  const all = (relays.data ?? []) as Relay[];
  const incoming = all.filter((r) => r.requester_id !== user.id);
  const outgoing = all.filter((r) => r.requester_id === user.id);
  const { data: home } = profile?.home_district_id ? await supabase.from('districts').select('slug').eq('id', profile.home_district_id).maybeSingle() : { data: null };
  const isStaff = profile && ['admin', 'moderator'].includes(profile.role);
  const kindLabel = (k: string) => k === 'blood_donor' ? t('Blood donor', 'রক্তদাতা') : k === 'volunteer' ? t('Volunteer', 'স্বেচ্ছাসেবক') : t('Lost & Found', 'হারানো-প্রাপ্তি');

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">{t('My account', 'আমার অ্যাকাউন্ট')}</h1>
          <p className="text-ink/60" data-testid="me-email">{user.email}</p>
        </div>
        <div className="flex gap-2">
          {isStaff && <Link href={href(locale, '/admin')} className={buttonVariants({ variant: 'dark' })} data-testid="admin-link"><ShieldCheck />{t('Moderation', 'মডারেশন')}</Link>}
          <form action={signOut}><input type="hidden" name="locale" value={locale} /><Button variant="outline" data-testid="sign-out"><LogOut />{t('Sign out', 'সাইন আউট')}</Button></form>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="bento space-y-3 p-5">
          <h2 className="font-bold">{t('Profile', 'প্রোফাইল')}</h2>
          <form action={updateProfile} className="grid gap-3 sm:grid-cols-2">
            <Field label={t('Name', 'নাম')} htmlFor="display_name"><Input id="display_name" name="display_name" defaultValue={profile?.display_name ?? ''} maxLength={60} /></Field>
            <Field label={t('Language', 'ভাষা')} htmlFor="preferred_locale"><Select id="preferred_locale" name="preferred_locale" defaultValue={profile?.preferred_locale ?? locale}><option value="bn">বাংলা</option><option value="en">English</option></Select></Field>
            <Field label={t('Home district', 'নিজ জেলা')} htmlFor="home_district">
              <Select id="home_district" name="home_district" defaultValue={home?.slug ?? ''}><option value="">—</option>{[...districts].sort((a, b) => a.nameEn.localeCompare(b.nameEn)).map((d) => <option key={d.slug} value={d.slug}>{t(d.nameEn, d.nameBn)}</option>)}</Select>
            </Field>
            <div className="flex items-end"><Button type="submit" variant="soft" className="w-full">{t('Save', 'সংরক্ষণ')}</Button></div>
          </form>
        </section>

        <section className="bento space-y-3 p-5">
          <h2 className="flex items-center gap-2 font-bold"><IdCard className="size-4" />{t('Volunteer', 'স্বেচ্ছাসেবক')}</h2>
          {vol.data ? (
            <>
              <p className="font-mono text-xl font-black" data-testid="me-member-id">{vol.data.member_id} <Badge tone={vol.data.status === 'verified' ? 'emerald' : 'gold'}>{vol.data.status}</Badge></p>
              <div className="flex flex-wrap gap-2">
                <Link href={href(locale, '/volunteer/studio')} className={buttonVariants({ size: 'sm' })}>{t('Card Studio', 'কার্ড স্টুডিও')}</Link>
                <Link href={href(locale, '/volunteer/join')} className={buttonVariants({ size: 'sm', variant: 'outline' })}>{t('Edit', 'সম্পাদনা')}</Link>
                <form action={setWallVisibility}><input type="hidden" name="show" value={vol.data.show_on_wall ? '0' : '1'} />
                  <Button size="sm" variant="ghost">{vol.data.show_on_wall ? t('Hide me from the wall', 'ওয়াল থেকে লুকান') : t('Show me on the wall', 'ওয়ালে দেখান')}</Button></form>
              </div>
            </>
          ) : (
            <Link href={href(locale, '/volunteer/join')} className={buttonVariants({ variant: 'crimson' })}>{t('Become a volunteer', 'স্বেচ্ছাসেবক হোন')}</Link>
          )}
          <p className="flex items-center gap-2 text-sm text-ink/70"><Droplet className="size-4 text-crimson-700" />
            {donor.data ? t(`Blood donor ${donor.data.blood_group} · ${donor.data.is_available ? 'available' : 'paused'}`, `রক্তদাতা ${donor.data.blood_group} · ${donor.data.is_available ? 'প্রস্তুত' : 'বিরতিতে'}`) : t('Not listed as a blood donor', 'রক্তদাতা হিসেবে তালিকাভুক্ত নন')}
            <Link href={href(locale, '/blood#register')} className="font-semibold text-emerald-700 underline">{donor.data ? t('Manage', 'পরিচালনা') : t('Register', 'নিবন্ধন')}</Link>
          </p>
        </section>
      </div>

      <section className="bento p-5" data-testid="inbox">
        <h2 className="mb-1 flex items-center gap-2 font-bold"><Inbox className="size-4" />{t('Contact requests to you', 'আপনার কাছে যোগাযোগের অনুরোধ')}</h2>
        <p className="mb-3 text-xs text-ink/55">{t('People never see your phone or email. Accept to reply using the contact they shared.', 'কেউ আপনার ফোন বা ইমেইল দেখতে পায় না। গ্রহণ করে তাদের দেওয়া যোগাযোগে উত্তর দিন।')}</p>
        {incoming.length === 0 ? <p className="text-sm text-ink/55">{t('No requests yet.', 'এখনো কোনো অনুরোধ নেই।')}</p> : (
          <ul className="divide-y divide-ink/5">
            {incoming.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 py-3" data-testid="relay-incoming">
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-ink/50">{kindLabel(r.target_kind)} · {dateFmt(locale, r.created_at, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} {r.urgency === 'urgent' && <Badge tone="crimson">{t('Urgent', 'জরুরি')}</Badge>}</p>
                  <p className="mt-1">{r.message}</p>
                  {r.requester_contact && <p className="mt-1 text-sm font-semibold text-emerald-700" data-testid="relay-contact">{t('Reach them at', 'যোগাযোগ')}: {r.requester_contact}</p>}
                </div>
                {r.status === 'pending' ? (
                  <div className="flex gap-2">
                    <form action={answerRelay}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="accepted" /><Button size="sm" data-testid="relay-accept">{t('Accept', 'গ্রহণ')}</Button></form>
                    <form action={answerRelay}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="declined" /><Button size="sm" variant="ghost">{t('Decline', 'প্রত্যাখ্যান')}</Button></form>
                  </div>
                ) : <Badge tone={r.status === 'accepted' ? 'emerald' : 'ink'}>{r.status}</Badge>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {outgoing.length > 0 && (
        <section className="bento p-5">
          <h2 className="mb-3 flex items-center gap-2 font-bold"><Send className="size-4" />{t('Requests you sent', 'আপনার পাঠানো অনুরোধ')}</h2>
          <ul className="space-y-2 text-sm">{outgoing.map((r) => <li key={r.id} className="flex justify-between gap-3" data-testid="relay-outgoing"><span className="truncate">{kindLabel(r.target_kind)}: {r.message}</span><Badge tone={r.status === 'accepted' ? 'emerald' : r.status === 'declined' ? 'crimson' : 'gold'}>{r.status}</Badge></li>)}</ul>
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <MiniList title={t('My trips', 'আমার ভ্রমণ')} icon={<Route className="size-4" />} empty={t('No trips yet.', 'এখনো কোনো ভ্রমণ নেই।')} more={href(locale, '/plan')}
          items={(trips.data ?? []).map((x) => ({ key: x.id, href: href(locale, `/plan/${x.id}`), label: x.title, meta: `${dateFmt(locale, x.start_date)} · ${bdt(locale, Number(x.budget_bdt))}` }))} />
        <MiniList title={t('My Lost & Found reports', 'আমার হারানো-প্রাপ্তি')} icon={<SearchCheck className="size-4" />} empty={t('No reports.', 'কোনো রিপোর্ট নেই।')} more={href(locale, '/lost-found/report')}
          items={(items.data ?? []).map((x) => ({ key: x.id, href: href(locale, `/lost-found/${x.id}`), label: x.title, meta: x.status }))} />
        <MiniList title={t('My donations', 'আমার দান')} icon={<HandCoins className="size-4" />} empty={t('No donations yet.', 'এখনো কোনো দান নেই।')} more={href(locale, '/give')}
          items={(donations.data ?? []).map((x) => { const c = x.charity_campaigns as unknown as { slug: string; title_en: string; title_bn: string } | null; return { key: x.id, href: href(locale, `/give/${c?.slug ?? ''}`), label: `${bdt(locale, Number(x.amount_bdt))} · ${c ? t(c.title_en, c.title_bn) : ''}`, meta: `${x.method} · ${x.status}${x.is_zakat ? ' · zakat' : ''}` }; })} />
        <MiniList title={t('My campaigns', 'আমার উদ্যোগ')} icon={<HandCoins className="size-4" />} empty={t('You have not started a campaign.', 'আপনি কোনো উদ্যোগ শুরু করেননি।')} more={href(locale, '/give/new')}
          items={(campaigns.data ?? []).map((x) => ({ key: x.slug, href: href(locale, `/give/${x.slug}`), label: t(x.title_en, x.title_bn), meta: x.status }))} />
        <MiniList title={t('My community posts', 'আমার পোস্ট')} icon={<MessageSquare className="size-4" />} empty={t('No posts yet.', 'এখনো কোনো পোস্ট নেই।')} more={href(locale, '/community')}
          items={(posts.data ?? []).map((x) => ({ key: x.id, href: href(locale, `/community/${x.id}`), label: x.title, meta: `${x.reply_count} ${t('replies', 'উত্তর')}` }))} />
      </div>
    </div>
  );
}

function MiniList({ title, icon, items, empty, more }: { title: string; icon: React.ReactNode; items: Array<{ key: string; href: string; label: string; meta: string }>; empty: string; more: string }) {
  return (
    <section className="bento p-5">
      <h2 className="mb-3 flex items-center justify-between font-bold"><span className="flex items-center gap-2">{icon}{title}</span><Link href={more} className="text-sm font-semibold text-emerald-700">→</Link></h2>
      {items.length === 0 ? <p className="text-sm text-ink/55">{empty}</p> : (
        <ul className="space-y-2 text-sm">{items.map((i) => <li key={i.key} className="flex justify-between gap-3"><Link href={i.href} className="truncate hover:underline">{i.label}</Link><span className="shrink-0 text-ink/50">{i.meta}</span></li>)}</ul>
      )}
    </section>
  );
}
