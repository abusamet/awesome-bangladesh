import { divisions, districts, places, type District, type Division, type Place } from '@/data/bangladesh-geo';

export { divisions, districts, places };
export type { District, Division, Place };

export const getDivision = (slug: string) => divisions.find((d) => d.slug === slug);
export const getDistrict = (slug: string) => districts.find((d) => d.slug === slug);
export const getPlace = (slug: string) => places.find((p) => p.slug === slug);
export const districtsOf = (division: string) => districts.filter((d) => d.division === division).sort((a, b) => a.nameEn.localeCompare(b.nameEn));
export const placesIn = (district: string) => places.filter((p) => p.district === district);
export const unescoSites = () => places.filter((p) => p.kind === 'unesco');

/** Places whose best months include `month` (1–12). */
export const inSeason = (month: number) => places.filter((p) => p.bestMonths.includes(month)).sort((a, b) => a.featuredRank - b.featuredRank);

export function bdSeason(d: Date): 'winter' | 'summer' | 'monsoon' {
  const m = d.getMonth() + 1;
  return [11, 12, 1, 2].includes(m) ? 'winter' : [3, 4, 5].includes(m) ? 'summer' : 'monsoon';
}

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371, toR = (x: number) => (x * Math.PI) / 180;
  const dLat = toR(b.lat - a.lat), dLng = toR(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function nearestDistricts(lat: number, lng: number, n = 3) {
  return [...districts].map((d) => ({ d, km: haversineKm({ lat, lng }, d) })).sort((a, b) => a.km - b.km).slice(0, n);
}

/** Deterministic accent colour per division for typographic tiles (no placeholder images). */
export const divisionTone: Record<string, string> = {
  barishal: 'from-sky-700 to-emerald-700', chattogram: 'from-emerald-700 to-teal-600', dhaka: 'from-crimson-700 to-terracotta',
  khulna: 'from-emerald-800 to-lime-700', mymensingh: 'from-indigo-700 to-sky-600', rajshahi: 'from-terracotta-700 to-amber-600',
  rangpur: 'from-amber-700 to-orange-600', sylhet: 'from-teal-700 to-emerald-600',
};
