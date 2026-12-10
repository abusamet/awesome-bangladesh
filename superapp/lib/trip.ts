import { getPlace, getDistrict, haversineKm, type Place } from './geo';

export type Tier = 'backpacker' | 'comfort' | 'premium';
export type Mode = 'bus' | 'train' | 'launch' | 'flight' | 'car' | 'cng' | 'rickshaw' | 'boat' | 'walk' | 'bike';

/** Per-person daily estimates in BDT (2026 prices, rounded). Lodging assumes 2 people share a room. */
export const DAILY: Record<Tier, { lodging: number; food: number; local: number; activity: number }> = {
  backpacker: { lodging: 900, food: 600, local: 300, activity: 200 },
  comfort: { lodging: 3000, food: 1400, local: 800, activity: 600 },
  premium: { lodging: 9000, food: 3000, local: 2500, activity: 1500 },
};
/** Entry/permit/guide costs that dominate some places (per person, foreigners pay more). */
const ACTIVITY_EXTRA: Record<string, { local: number; foreign: number }> = {
  sundarbans: { local: 9000, foreign: 22000 },        // 3-day licensed boat tour incl. permit
  'saint-martins-island': { local: 1500, foreign: 2500 },
  'paharpur-vihara': { local: 30, foreign: 600 },
  'bagerhat-mosque-city': { local: 30, foreign: 600 },
  'lalbagh-fort': { local: 30, foreign: 300 },
};
const PER_KM: Record<Tier, number> = { backpacker: 2.2, comfort: 4, premium: 14 };
export const defaultMode = (km: number, tier: Tier): Mode => (km < 25 ? 'cng' : tier === 'premium' && km > 200 ? 'flight' : km > 150 && tier !== 'backpacker' ? 'train' : 'bus');

export type PlanInput = { places: string[]; startDate: string; days: number; travelers: number; tier: Tier; foreign: boolean; origin: string | null };
/** Chittagong Hill Tracts: foreign visitors need prior permission (Ministry of CHT Affairs / district administration). */
export const CHT_DISTRICTS = ['rangamati', 'bandarban', 'khagrachhari'];
export const CHT_NOTE = {
  en: 'Foreign visitors to the Chittagong Hill Tracts (Rangamati, Bandarban, Khagrachhari) need permission in advance; apply through the district administration or a licensed tour operator at least 10 days before travel.',
  bn: 'পার্বত্য চট্টগ্রামে (রাঙামাটি, বান্দরবান, খাগড়াছড়ি) বিদেশি পর্যটকদের আগে থেকে অনুমতি লাগে; ভ্রমণের অন্তত ১০ দিন আগে জেলা প্রশাসন বা নিবন্ধিত ট্যুর অপারেটরের মাধ্যমে আবেদন করুন।',
};

export type PlanStop = { day: number; position: number; placeSlug: string | null; districtSlug: string; titleEn: string; titleBn: string; mode: Mode | null; lodging: number; food: number; transport: number; activity: number; km: number };

/** Builds a day-by-day plan: travel legs in visiting order, days split by place, costs for the whole group. */
export function buildPlan(input: PlanInput): { stops: PlanStop[]; total: number; permits: Place[]; cht: boolean } {
  const ps = input.places.map(getPlace).filter((p): p is Place => !!p);
  const n = Math.max(1, Math.min(30, input.days)), group = Math.max(1, input.travelers), rooms = Math.ceil(group / 2);
  const d = DAILY[input.tier];
  const stops: PlanStop[] = [];
  const origin = input.origin ? getDistrict(input.origin) : getDistrict('dhaka');
  let prev: { lat: number; lng: number } | undefined = origin ?? undefined;
  const perPlace = ps.length ? Math.max(1, Math.floor(n / ps.length)) : n;
  let day = 1;
  ps.forEach((p, i) => {
    const span = i === ps.length - 1 ? Math.max(1, n - day + 1) : perPlace;
    for (let k = 0; k < span && day <= n; k++, day++) {
      const km = k === 0 && prev ? Math.round(haversineKm(prev, p) * 1.3) : 0;   // road factor
      const extra = k === 0 ? ACTIVITY_EXTRA[p.slug]?.[input.foreign ? 'foreign' : 'local'] ?? 0 : 0;
      stops.push({
        day, position: 1, placeSlug: p.slug, districtSlug: p.district, titleEn: k === 0 ? p.nameEn : `${p.nameEn} (day ${k + 1})`, titleBn: k === 0 ? p.nameBn : `${p.nameBn} (দিন ${k + 1})`,
        mode: km ? defaultMode(km, input.tier) : 'cng', lodging: d.lodging * 2 * rooms, food: d.food * group,
        transport: Math.round(km * PER_KM[input.tier] * (input.tier === 'premium' ? Math.max(1, rooms) : group)) + d.local * group, activity: d.activity * group + extra * group, km,
      });
    }
    prev = p;
  });
  for (; day <= n; day++) stops.push({ day, position: 1, placeSlug: null, districtSlug: origin?.slug ?? 'dhaka', titleEn: 'Free day', titleBn: 'অবসর দিন', mode: null, lodging: d.lodging * 2 * rooms, food: d.food * group, transport: d.local * group, activity: 0, km: 0 });
  // The last night is at home: no lodging on the final day of a multi-day trip.
  if (stops.length > 1) stops[stops.length - 1].lodging = 0;
  const total = stops.reduce((s, x) => s + x.lodging + x.food + x.transport + x.activity, 0);
  const cht = input.foreign && ps.some((p) => CHT_DISTRICTS.includes(p.district));
  return { stops, total, permits: ps.filter((p) => p.permitRequired), cht };
}
