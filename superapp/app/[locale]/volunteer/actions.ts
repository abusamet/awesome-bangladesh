'use server';
import { z } from 'zod';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { geoIds } from '@/lib/data';
import { recordEvent } from '@/lib/server/events';
import { hasFile, reencodePhoto } from '@/lib/server/images';
import { BLOOD_GROUPS, SQUADS } from '@/lib/volunteer';


export type JoinState = { error?: string; fieldErrors?: Record<string, string> };

const phone = z.preprocess((x) => {
  const s = typeof x === 'string' ? x.replace(/[\s()-]/g, '') : '';
  return /^\+?\d{0,4}$/.test(s) ? undefined : s;   // empty or just a country code
}, z.string().regex(/^\+[1-9][0-9]{7,14}$/).optional());

const Schema = z.object({
  locale: z.enum(['bn', 'en']),
  display_name: z.string().trim().min(2).max(60),
  display_name_bn: z.string().trim().max(60).optional().transform((s) => (s && s.length >= 2 ? s : null)),
  scope: z.enum(['domestic', 'abroad']),
  division: z.string().optional(),
  district: z.string().optional(),
  upazila: z.string().trim().max(80).optional().transform((s) => s || null),
  country_code: z.string().trim().toUpperCase().optional(),
  city: z.string().trim().max(80).optional(),
  home_district: z.string().optional(),
  squad_role: z.enum(SQUADS.map((s) => s.key) as [string, ...string[]]),
  blood_group: z.enum(BLOOD_GROUPS).optional().or(z.literal('').transform(() => undefined)),
  pledge: z.string().trim().max(280).optional().transform((s) => s || null),
  full_name: z.string().trim().min(2).max(120),
  phone_e164: phone,
  whatsapp_e164: phone,
  email: z.email().optional().or(z.literal('').transform(() => undefined)),
  consent_contact: z.literal('on').optional(),
  show_on_wall: z.literal('on').optional(),
  also_blood_donor: z.literal('on').optional(),
  ref: z.string().regex(/^ABD-[0-9]{4}-[A-Z0-9]{6}$/).optional().or(z.literal('').transform(() => undefined)),
});

export async function registerVolunteer(_: JoinState, form: FormData): Promise<JoinState> {
  const raw = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === 'string'));
  const parsed = Schema.safeParse(raw);
  const bn = raw.locale !== 'en';
  const t = (en: string, b: string) => (bn ? b : en);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= t('Please check this field.', 'এই ঘরটি আবার দেখুন।');
    return { error: t('Some fields need attention.', 'কিছু ঘর ঠিক করতে হবে।'), fieldErrors };
  }
  const v = parsed.data;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/${v.locale}/sign-in?next=/${v.locale}/volunteer/join`);

  const ids = await geoIds();
  const row: Record<string, unknown> = {
    user_id: auth.user.id, display_name: v.display_name, display_name_bn: v.display_name_bn, scope: v.scope,
    squad_role: v.squad_role, blood_group: v.blood_group ?? null, pledge: v.pledge, preferred_locale: v.locale,
    show_on_wall: v.show_on_wall === 'on', referred_by: v.ref ?? null,
  };
  const fe: Record<string, string> = {};
  if (v.scope === 'domestic') {
    const d = v.district ? ids.district.get(v.district) : undefined;
    if (!d) fe.district = t('Choose your district.', 'আপনার জেলা বেছে নিন।');
    else Object.assign(row, { division_id: d.division_id, district_id: d.id, upazila: v.upazila });
    if (v.squad_role === 'diaspora_champion') fe.squad_role = t('Diaspora Champion is for volunteers abroad.', 'প্রবাসী চ্যাম্পিয়ন শুধু প্রবাসীদের জন্য।');
  } else {
    if (!v.country_code || !/^[A-Z]{2}$/.test(v.country_code) || v.country_code === 'BD') fe.country_code = t('Choose the country you live in.', 'আপনি যে দেশে থাকেন তা বেছে নিন।');
    if (!v.city) fe.city = t('Enter your city.', 'আপনার শহরের নাম লিখুন।');
    const hd = v.home_district ? ids.district.get(v.home_district) : undefined;
    Object.assign(row, { country_code: v.country_code, city: v.city, home_district_id: hd?.id ?? null });
    if (v.squad_role === 'district_ambassador') fe.squad_role = t('District Ambassador is for volunteers inside Bangladesh.', 'জেলা দূত শুধু দেশের ভেতরের স্বেচ্ছাসেবকদের জন্য।');
  }
  if (v.squad_role === 'blood_hero' && !v.blood_group) fe.blood_group = t('Blood Heroes need a blood group.', 'রক্তবীরের রক্তের গ্রুপ লাগবে।');
  if (!v.phone_e164 && !v.email && !auth.user.email) fe.phone_e164 = t('Give a phone number or email.', 'ফোন নম্বর বা ইমেইল দিন।');
  if (Object.keys(fe).length) return { error: t('Some fields need attention.', 'কিছু ঘর ঠিক করতে হবে।'), fieldErrors: fe };

  // Optional portrait → avatars/<uid>/avatar.jpg (EXIF stripped).
  const photo = form.get('photo');
  if (hasFile(photo)) {
    try {
      const jpg = await reencodePhoto(photo);
      const path = `${auth.user.id}/avatar-${Date.now()}.jpg`;
      const up = await supabase.storage.from('avatars').upload(path, jpg, { contentType: 'image/jpeg', upsert: true });
      if (!up.error) row.avatar_path = path;
    } catch {
      return { error: t('That photo could not be used. Try a JPEG or PNG under 10 MB.', 'ছবিটি ব্যবহার করা যায়নি। ১০ MB-এর কম JPEG বা PNG দিন।'), fieldErrors: { photo: '!' } };
    }
  }

  const existing = await supabase.from('volunteers').select('id').eq('user_id', auth.user.id).maybeSingle();
  const res = existing.data
    ? await supabase.from('volunteers').update(row).eq('id', existing.data.id).select('id, member_id, district_id, country_code').single()
    : await supabase.from('volunteers').insert(row).select('id, member_id, district_id, country_code').single();
  if (res.error) {
    const msg = res.error.message.includes('referred_by') ? t('That referral code does not exist.', 'রেফারেল কোডটি নেই।') : res.error.message;
    return { error: msg };
  }
  const vol = res.data;

  const contact = await supabase.from('volunteer_contacts').upsert({
    volunteer_id: vol.id, full_name: v.full_name, phone_e164: v.phone_e164 ?? null, whatsapp_e164: v.whatsapp_e164 ?? null,
    email: v.email ?? auth.user.email ?? null, consent_contact: v.consent_contact === 'on', consent_at: v.consent_contact === 'on' ? new Date().toISOString() : null,
  });
  if (contact.error) return { error: contact.error.message };

  // The email one-time code proved the account, so the volunteer is verified (privileged write).
  const admin = createAdminClient();
  if (!existing.data) await admin.from('volunteers').update({ status: 'verified' }).eq('id', vol.id).eq('status', 'pending');

  if (v.also_blood_donor === 'on' && v.blood_group && v.scope === 'domestic' && v.district) {
    const d = ids.district.get(v.district)!;
    await supabase.from('blood_donors').upsert({ user_id: auth.user.id, display_name: v.display_name, blood_group: v.blood_group, district_id: d.id, upazila: v.upazila }, { onConflict: 'user_id' });
  }
  if (!existing.data) {
    await recordEvent({ event_type: 'registration_completed', volunteer_id: vol.id, referrer_member_id: v.ref ?? null, district_id: vol.district_id, country_code: vol.country_code,
      hashtags: ['#AwesomeBangladesh', '#AmiBangladesh'] });
  }
  revalidatePath(`/${v.locale}/volunteer`, 'layout');
  redirect(`/${v.locale}/volunteer/studio?welcome=${existing.data ? '0' : '1'}`);
}

export async function setWallVisibility(form: FormData) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;
  await supabase.from('volunteers').update({ show_on_wall: form.get('show') === '1' }).eq('user_id', auth.user.id);
  revalidatePath('/', 'layout');
}

