'use server';
import { z } from 'zod';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { geoIds } from '@/lib/data';
import { buildPlan } from '@/lib/trip';
import { randomSlug } from '@/lib/utils';
import { getPlace } from '@/lib/geo';

const Plan = z.object({
  locale: z.enum(['bn', 'en']), title: z.string().trim().min(3).max(120), startDate: z.iso.date(), days: z.coerce.number().int().min(1).max(30),
  travelers: z.coerce.number().int().min(1).max(50), tier: z.enum(['backpacker', 'comfort', 'premium']), foreign: z.enum(['0', '1']), origin: z.string().optional(),
  places: z.string(), rate: z.coerce.number().positive(),
});

export type TripState = { error?: string };

async function placeIds(slugs: string[]) {
  const supabase = await createClient();
  const { data } = await supabase.from('places').select('id, slug').in('slug', slugs.length ? slugs : ['-']);
  return new Map((data ?? []).map((r) => [r.slug as string, r.id as string]));
}

export async function createTrip(_: TripState, form: FormData): Promise<TripState> {
  const p = Plan.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: form.get('locale') === 'en' ? 'Check the trip details.' : 'ভ্রমণের তথ্যগুলো আবার দেখুন।' };
  const v = p.data;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/${v.locale}/sign-in?next=/${v.locale}/plan`);
  const slugs = v.places.split(',').filter((s) => getPlace(s));
  const plan = buildPlan({ places: slugs, startDate: v.startDate, days: v.days, travelers: v.travelers, tier: v.tier, foreign: v.foreign === '1', origin: v.origin || null });
  const ids = await geoIds();
  const end = new Date(new Date(v.startDate).getTime() + (v.days - 1) * 864e5).toISOString().slice(0, 10);
  const { data: trip, error } = await supabase.from('tour_itineraries').insert({
    owner_id: auth.user.id, title: v.title, start_date: v.startDate, end_date: end, travelers: v.travelers, tier: v.tier,
    origin_district_id: v.origin ? ids.district.get(v.origin)?.id ?? null : null, is_foreign_visitor: v.foreign === '1', usd_bdt_rate: v.rate,
  }).select('id').single();
  if (error) return { error: error.message };
  const pids = await placeIds(slugs);
  const rows = plan.stops.map((s) => ({
    itinerary_id: trip.id, day_number: s.day, position: s.position, place_id: s.placeSlug ? pids.get(s.placeSlug) ?? null : null,
    district_id: ids.district.get(s.districtSlug)?.id ?? null, title: v.locale === 'bn' ? s.titleBn : s.titleEn, transport_mode: s.mode,
    lodging_bdt: s.lodging, food_bdt: s.food, transport_bdt: s.transport, activity_bdt: s.activity,
    notes: s.km ? `${s.km} km` : null,
  }));
  const ins = await supabase.from('tour_itinerary_stops').insert(rows);
  if (ins.error) return { error: ins.error.message };
  redirect(`/${v.locale}/plan/${trip.id}`);
}

const Stop = z.object({
  trip: z.uuid(), locale: z.enum(['bn', 'en']), day: z.coerce.number().int().min(1).max(30), title: z.string().trim().min(2).max(120), place: z.string().optional(), district: z.string().optional(),
  mode: z.enum(['bus', 'train', 'launch', 'flight', 'car', 'cng', 'rickshaw', 'boat', 'walk', 'bike', '']).optional(),
  lodging: z.coerce.number().min(0).max(1e7), food: z.coerce.number().min(0).max(1e7), transport: z.coerce.number().min(0).max(1e7), activity: z.coerce.number().min(0).max(1e7), notes: z.string().max(1000).optional(),
});

export async function addStop(_: TripState, form: FormData): Promise<TripState> {
  const p = Stop.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: form.get('locale') === 'en' ? 'Check the stop details.' : 'স্টপের তথ্য আবার দেখুন।' };
  const v = p.data;
  const supabase = await createClient();
  const ids = await geoIds();
  const pid = v.place ? (await placeIds([v.place])).get(v.place) ?? null : null;
  const district = v.place ? getPlace(v.place)?.district : v.district;
  if (!pid && !district) return { error: v.locale === 'en' ? 'Pick a place or a district.' : 'একটি স্থান বা জেলা বেছে নিন।' };
  const { data: last } = await supabase.from('tour_itinerary_stops').select('position').eq('itinerary_id', v.trip).eq('day_number', v.day).order('position', { ascending: false }).limit(1).maybeSingle();
  const { error } = await supabase.from('tour_itinerary_stops').insert({
    itinerary_id: v.trip, day_number: v.day, position: (last?.position ?? 0) + 1, place_id: pid, district_id: district ? ids.district.get(district)?.id ?? null : null,
    title: v.title, transport_mode: v.mode || null, lodging_bdt: v.lodging, food_bdt: v.food, transport_bdt: v.transport, activity_bdt: v.activity, notes: v.notes || null,
  });
  if (error) return { error: error.message };
  revalidatePath(`/${v.locale}/plan/${v.trip}`);
  return {};
}

export async function deleteStop(form: FormData) {
  const supabase = await createClient();
  await supabase.from('tour_itinerary_stops').delete().eq('id', String(form.get('id')));
  revalidatePath('/', 'layout');
}

export async function toggleShare(form: FormData) {
  const supabase = await createClient();
  const id = String(form.get('id'));
  const { data: t } = await supabase.from('tour_itineraries').select('is_public, share_slug, title').eq('id', id).single();
  if (!t) return;
  await supabase.from('tour_itineraries').update({ is_public: !t.is_public, share_slug: t.share_slug ?? randomSlug('trip') }).eq('id', id);
  revalidatePath('/', 'layout');
}

export async function deleteTrip(form: FormData) {
  const supabase = await createClient();
  await supabase.from('tour_itineraries').delete().eq('id', String(form.get('id')));
  redirect(`/${form.get('locale') === 'en' ? 'en' : 'bn'}/me`);
}

