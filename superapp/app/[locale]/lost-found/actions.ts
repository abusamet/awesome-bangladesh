'use server';
import { z } from 'zod';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { geoIds } from '@/lib/data';
import { reencodePhoto, hasFile } from '@/lib/server/images';
import { ID_DOCS, LF_CATEGORIES, normalizePhone } from '@/lib/lostfound';

export type LfState = { error?: string; fieldErrors?: Record<string, string> };

const Schema = z.object({
  locale: z.enum(['bn', 'en']), kind: z.enum(['lost', 'found']), category: z.enum(LF_CATEGORIES.map((c) => c[0]) as [string, ...string[]]),
  title: z.string().trim().min(4).max(120), description: z.string().trim().min(10).max(2000), district: z.string().min(1),
  upazila: z.string().trim().max(80).optional(), area_text: z.string().trim().max(120).optional(), occurred_on: z.iso.date(),
  phone: z.string().optional(), email: z.union([z.email(), z.literal('')]).optional(), document_last4: z.string().trim().toUpperCase().optional(),
  lat: z.union([z.coerce.number().min(20).max(27), z.literal('')]).optional(), lng: z.union([z.coerce.number().min(88).max(93), z.literal('')]).optional(),
  private_notes: z.string().trim().max(1000).optional(),
});

export async function reportItem(_: LfState, form: FormData): Promise<LfState> {
  const bn = form.get('locale') !== 'en';
  const t = (en: string, b: string) => (bn ? b : en);
  const photo = form.get('photo');
  form.delete('photo');
  const p = Schema.safeParse(Object.fromEntries(form));
  if (!p.success) {
    const fe: Record<string, string> = {};
    for (const i of p.error.issues) fe[String(i.path[0])] ??= t('Please check this field.', 'এই ঘরটি দেখুন।');
    return { error: t('Please fix the highlighted fields.', 'চিহ্নিত ঘরগুলো ঠিক করুন।'), fieldErrors: fe };
  }
  const v = p.data;
  if (v.kind === 'found' && v.category === 'missing_person') return { fieldErrors: { category: t('Use “Lost” for a missing person. For a found person, call 999.', 'নিখোঁজ ব্যক্তির জন্য “হারানো” বেছে নিন। কাউকে খুঁজে পেলে ৯৯৯-এ কল করুন।') } };
  if (v.occurred_on > new Date().toISOString().slice(0, 10)) return { fieldErrors: { occurred_on: t('The date cannot be in the future.', 'তারিখ ভবিষ্যতের হতে পারে না।') } };
  const phone = normalizePhone(v.phone);
  if (phone && !/^\+[1-9][0-9]{7,14}$/.test(phone)) return { fieldErrors: { phone: t('Use a number like 01712345678 or +44…', '০১৭১২৩৪৫৬৭৮ বা +৪৪… ধরনের নম্বর দিন।') } };
  const last4 = v.document_last4 || null;
  if (last4 && !/^[0-9A-Z]{4}$/.test(last4)) return { fieldErrors: { document_last4: t('Only the last 4 letters or digits.', 'শুধু শেষ ৪টি অক্ষর বা সংখ্যা।') } };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/${v.locale}/sign-in?next=/${v.locale}/lost-found/report`);
  const email = v.email || auth.user.email || null;
  if (!phone && !email) return { fieldErrors: { phone: t('Give a phone number or email so we can pass on messages.', 'বার্তা পৌঁছাতে ফোন নম্বর বা ইমেইল দিন।') } };
  const district = (await geoIds()).district.get(v.district);
  if (!district) return { fieldErrors: { district: t('Choose a district.', 'জেলা বেছে নিন।') } };

  let photo_path: string | null = null;
  if (hasFile(photo) && !ID_DOCS.includes(v.category)) {
    if (photo.size > 8 * 1024 * 1024) return { fieldErrors: { photo: t('Photo must be under 8 MB.', 'ছবি ৮ এমবির কম হতে হবে।') } };
    let buf: Buffer;
    try { buf = await reencodePhoto(photo, 1400); } catch { return { fieldErrors: { photo: t('That file is not a photo we can read.', 'ফাইলটি পড়া যায় এমন ছবি নয়।') } }; }
    photo_path = `${auth.user.id}/${crypto.randomUUID()}.jpg`;
    const up = await supabase.storage.from('lost-found').upload(photo_path, buf, { contentType: 'image/jpeg' });
    if (up.error) return { error: up.error.message };
  }

  const { data: item, error } = await supabase.from('lost_and_found_items').insert({
    kind: v.kind, category: v.category as never, title: v.title, description: v.description, locale: v.locale, district_id: district.id,
    upazila: v.upazila || null, area_text: v.area_text || null, occurred_on: v.occurred_on, photo_path,
  }).select('id, status').single();
  if (error) return { error: error.message };
  const hasPoint = typeof v.lat === 'number' && typeof v.lng === 'number';
  const { error: pe } = await supabase.from('lost_found_private').insert({
    item_id: item.id, reporter_phone_e164: phone ?? null, reporter_email: email, document_last4: last4,
    exact_lat: hasPoint ? v.lat as number : null, exact_lng: hasPoint ? v.lng as number : null, private_notes: v.private_notes || null,
  });
  if (pe) {
    await supabase.from('lost_and_found_items').delete().eq('id', item.id);
    return { error: pe.message };
  }
  revalidatePath('/', 'layout');
  redirect(`/${v.locale}/lost-found/${item.id}?posted=1`);
}

export async function setItemStatus(form: FormData) {
  const p = z.object({ id: z.uuid(), locale: z.enum(['bn', 'en']), status: z.enum(['reunited', 'closed', 'open']) }).parse(Object.fromEntries(form));
  const supabase = await createClient();
  const { error } = await supabase.from('lost_and_found_items').update({ status: p.status }).eq('id', p.id);
  if (error) throw new Error(error.message);
  revalidatePath('/', 'layout');
  redirect(`/${p.locale}/lost-found/${p.id}`);
}

export async function deleteItem(form: FormData) {
  const p = z.object({ id: z.uuid(), locale: z.enum(['bn', 'en']) }).parse(Object.fromEntries(form));
  const supabase = await createClient();
  const { data } = await supabase.from('lost_and_found_items').select('photo_path').eq('id', p.id).single();
  const { error } = await supabase.from('lost_and_found_items').delete().eq('id', p.id);
  if (error) throw new Error(error.message);
  if (data?.photo_path) await supabase.storage.from('lost-found').remove([data.photo_path]);
  revalidatePath('/', 'layout');
  redirect(`/${p.locale}/me`);
}
