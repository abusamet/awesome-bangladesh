import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PartyPopper } from 'lucide-react';
import { tx, numberFmt, dateFmt, type Locale } from '@/lib/i18n';
import { requireUser } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { loadCardVolunteer } from '@/lib/server/volunteer';
import { href } from '@/lib/modules';
import { siteUrl } from '@/lib/utils';
import { Studio } from '@/components/studio/studio';

export const metadata: Metadata = { title: 'Photo Card Studio', robots: { index: false } };

export default async function StudioPage({ params, searchParams }: PageProps<'/[locale]/volunteer/studio'>) {
  const locale = (await params).locale as Locale;
  const welcome = (await searchParams).welcome === '1';
  const { user } = await requireUser(locale, `/${locale}/volunteer/studio`);
  const supabase = await createClient();
  const vol = await loadCardVolunteer(supabase, { user_id: user.id });
  if (!vol) redirect(`/${locale}/volunteer/join`);
  const t = tx(locale);
  const { data: cards } = await supabase.from('volunteer_photo_cards')
    .select('id, public_url, template, format, created_at, download_count, caption_copy_count, share_facebook, share_x, share_whatsapp, share_native')
    .eq('volunteer_id', vol.row.id).order('created_at', { ascending: false }).limit(12);

  return (
    <div className="space-y-8">
      {welcome && (
        <div className="flex items-center gap-3 rounded-3xl bg-emerald px-5 py-4 text-white" data-testid="welcome">
          <PartyPopper className="size-8 shrink-0" />
          <div>
            <p className="font-bold">{t('Welcome to the network! Your Member ID:', 'নেটওয়ার্কে স্বাগতম! আপনার মেম্বার আইডি:')}</p>
            <p className="font-mono text-2xl font-black tracking-wider" data-testid="member-id">{vol.card.memberId}</p>
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">{t('Photo Card Studio', 'ফটো কার্ড স্টুডিও')}</h1>
          <p className="text-ink/60">{t('Make your volunteer card, download it in HD and share it.', 'আপনার স্বেচ্ছাসেবক কার্ড বানান, HD-তে ডাউনলোড ও শেয়ার করুন।')}</p>
        </div>
        <div className="flex gap-3 text-sm font-semibold">
          <Link href={href(locale, '/volunteer/join')} className="text-emerald-700 underline">{t('Edit profile', 'প্রোফাইল সম্পাদনা')}</Link>
          <Link href={href(locale, `/v/${vol.card.memberId}`)} className="text-emerald-700 underline">{t('My public page', 'আমার পাবলিক পেজ')}</Link>
        </div>
      </div>
      <Studio locale={locale} v={vol.card} avatarUrl={vol.avatarUrl} site={siteUrl()} />
      {!!cards?.length && (
        <section>
          <h2 className="mb-3 text-xl font-bold">{t('My cards', 'আমার কার্ড')}</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6" data-testid="my-cards">
            {cards.map((c) => {
              const shares = c.share_facebook + c.share_x + c.share_whatsapp + c.share_native;
              return (
                <li key={c.id} className="bento overflow-hidden">
                  <a href={c.public_url ?? '#'} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={c.public_url ?? ''} alt="" className={c.format === 'story_9x16' ? 'aspect-[9/16] w-full object-cover' : 'aspect-square w-full object-cover'} loading="lazy" />
                  </a>
                  <p className="p-2 text-[11px] text-ink/60">{dateFmt(locale, c.created_at)} · {t(`${numberFmt(locale, shares)} shares · ${numberFmt(locale, c.download_count)} downloads`, `${numberFmt(locale, shares)} শেয়ার · ${numberFmt(locale, c.download_count)} ডাউনলোড`)}</p>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
