import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, MapPin, CalendarDays, Phone, ShieldCheck } from 'lucide-react';
import { tx, dateFmt, type Locale } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import { href } from '@/lib/modules';
import { lfCategory } from '@/lib/lostfound';
import { signedPhotos } from '@/lib/server/lostfound';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RelayButton } from '@/components/relay-button';
import { setItemStatus, deleteItem } from '../actions';

export async function generateMetadata({ params }: PageProps<'/[locale]/lost-found/[id]'>): Promise<Metadata> {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return { title: 'Lost & Found' };
  const supabase = await createClient();
  const { data } = await supabase.from('lost_and_found_items').select('title, kind').eq('id', id).maybeSingle();
  return { title: data ? `${data.kind === 'lost' ? 'Lost' : 'Found'}: ${data.title}` : 'Lost & Found' };
}

export default async function LfItemPage({ params, searchParams }: PageProps<'/[locale]/lost-found/[id]'>) {
  const { locale: l, id } = await params;
  const locale = l as Locale;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const t = tx(locale);
  const supabase = await createClient();
  const [{ data: item }, { data: auth }] = await Promise.all([
    supabase.from('lost_and_found_items').select('*, district:districts(name_en, name_bn, slug)').eq('id', id).maybeSingle(),
    supabase.auth.getUser(),
  ]);
  if (!item) notFound();
  const mine = auth.user?.id === item.reporter_id;
  const photos = await signedPhotos([item.photo_path]);
  const photo = item.photo_path ? photos.get(item.photo_path) : null;
  const cat = lfCategory(item.category);
  const d = item.district as { name_en: string; name_bn: string; slug: string } | null;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href={href(locale, '/lost-found')} className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700"><ArrowLeft className="size-4" />{t('Back to the board', 'বোর্ডে ফিরুন')}</Link>
      {sp.posted === '1' && <p className="rounded-xl bg-emerald-50 p-4 font-semibold text-emerald-800" data-testid="lf-posted">{item.status === 'pending_review' ? t('Sent for review. A moderator will check it soon; you will see it on the board once approved.', 'যাচাইয়ের জন্য পাঠানো হয়েছে। মডারেটর অনুমোদন দিলে বোর্ডে দেখা যাবে।') : t('Posted. People can now message you about it.', 'পোস্ট হয়েছে। এখন মানুষ এ বিষয়ে আপনাকে বার্তা পাঠাতে পারবে।')}</p>}
      <article className="bento overflow-hidden">
        {photo && <img src={photo} alt={item.title} className="max-h-[420px] w-full object-cover" data-testid="lf-photo-view" />}
        <div className="space-y-3 p-5">
          <div className="flex flex-wrap gap-1.5">
            <Badge tone={item.kind === 'lost' ? 'crimson' : 'emerald'}>{item.kind === 'lost' ? t('Lost', 'হারানো') : t('Found', 'পাওয়া গেছে')}</Badge>
            {cat && <Badge>{t(cat[1], cat[2])}</Badge>}
            <Badge tone={item.status === 'open' ? 'emerald' : 'gold'} data-testid="lf-status">{({ open: t('Open', 'চলমান'), reunited: t('Reunited', 'ফেরত পেয়েছে'), closed: t('Closed', 'বন্ধ'), pending_review: t('Awaiting review', 'যাচাই চলছে'), rejected: t('Not approved', 'অনুমোদিত হয়নি') } as Record<string, string>)[item.status]}</Badge>
          </div>
          <h1 className="text-2xl font-extrabold" data-testid="lf-title-view">{item.title}</h1>
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink/60">
            {d && <span className="flex items-center gap-1"><MapPin className="size-4" />{[item.area_text, item.upazila, t(d.name_en, d.name_bn)].filter(Boolean).join(', ')}{item.approx_lat && ` (±1 km)`}</span>}
            <span className="flex items-center gap-1"><CalendarDays className="size-4" />{dateFmt(locale, item.occurred_on)}</span>
            {item.contact_masked && <span className="flex items-center gap-1"><Phone className="size-4" />{item.contact_masked}</span>}
          </p>
          <p className="whitespace-pre-line leading-relaxed">{item.description}</p>
          {item.approx_lat && <a className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700" href={`https://www.openstreetmap.org/?mlat=${item.approx_lat}&mlon=${item.approx_lng}#map=14/${item.approx_lat}/${item.approx_lng}`} target="_blank" rel="noreferrer"><MapPin className="size-4" />{t('See the area on a map', 'মানচিত্রে এলাকা দেখুন')}</a>}
        </div>
      </article>
      {mine ? (
        <section className="bento space-y-3 p-5" data-testid="lf-owner-tools">
          <h2 className="font-bold">{t('Your post', 'আপনার পোস্ট')}</h2>
          <p className="text-sm text-ink/60">{t('Messages about this post arrive in My account.', 'এই পোস্ট নিয়ে বার্তা আসবে আমার অ্যাকাউন্টে।')} <Link className="font-semibold text-emerald-700" href={href(locale, '/me')}>{t('Open', 'খুলুন')}</Link></p>
          <form action={setItemStatus} className="flex flex-wrap gap-2">
            <input type="hidden" name="id" value={item.id} /><input type="hidden" name="locale" value={locale} />
            {item.status === 'open' && <><Button name="status" value="reunited" data-testid="lf-reunited">{t('Mark reunited', 'ফেরত পেয়েছে চিহ্নিত করুন')}</Button><Button name="status" value="closed" variant="outline">{t('Close post', 'পোস্ট বন্ধ করুন')}</Button></>}
            {item.status === 'closed' && <Button name="status" value="open" variant="outline">{t('Reopen', 'আবার খুলুন')}</Button>}
          </form>
          <form action={deleteItem}><input type="hidden" name="id" value={item.id} /><input type="hidden" name="locale" value={locale} /><Button variant="ghost" size="sm" className="text-crimson-700">{t('Delete post', 'পোস্ট মুছুন')}</Button></form>
        </section>
      ) : item.status === 'open' ? (
        <section className="bento space-y-3 p-5">
          <h2 className="font-bold">{item.kind === 'lost' ? t('Have you seen it?', 'আপনি কি এটি দেখেছেন?') : t('Is this yours?', 'এটি কি আপনার?')}</h2>
          <p className="flex items-start gap-1.5 text-sm text-ink/60"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-700" />{t('Your message goes to the reporter through the app. Meet in a public place, and never pay a “reward” before you see the item.', 'আপনার বার্তা অ্যাপের মাধ্যমে পোস্টদাতার কাছে যাবে। প্রকাশ্য স্থানে দেখা করুন, জিনিস না দেখে কোনো “পুরস্কার” দেবেন না।')}</p>
          <RelayButton locale={locale} kind="lost_found_item" id={item.id} signedIn={!!auth.user} label={item.kind === 'lost' ? t('I have information', 'আমার কাছে তথ্য আছে') : t('This is mine', 'এটি আমার')} urgentDefault={item.category === 'missing_person'} />
        </section>
      ) : null}
    </div>
  );
}
