import type { Locale } from './i18n';

export const SQUADS = [
  { key: 'district_ambassador', en: 'District Ambassador', bn: 'জেলা দূত', tag: '#DistrictAmbassador', scope: 'domestic' },
  { key: 'diaspora_champion', en: 'Diaspora Champion', bn: 'প্রবাসী চ্যাম্পিয়ন', tag: '#DiasporaChampion', scope: 'abroad' },
  { key: 'heritage_guardian', en: 'Heritage Guardian', bn: 'ঐতিহ্য রক্ষক', tag: '#HeritageGuardian', scope: 'any' },
  { key: 'emergency_flood_relief', en: 'Emergency & Flood Relief', bn: 'জরুরি ও বন্যা ত্রাণ', tag: '#FloodRelief', scope: 'any' },
  { key: 'blood_hero', en: 'Blood Hero', bn: 'রক্তবীর', tag: '#BloodHero', scope: 'any' },
  { key: 'eco_tourism_guide', en: 'Eco & Tourism Guide', bn: 'পরিবেশ ও পর্যটন গাইড', tag: '#EcoTourism', scope: 'any' },
] as const;
export type SquadKey = (typeof SQUADS)[number]['key'];
export const squad = (k: string) => SQUADS.find((s) => s.key === k) ?? SQUADS[2];

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export const TEMPLATES = [
  { key: 'emerald_pride', en: 'Emerald Pride', bn: 'সবুজ গর্ব', swatch: 'bg-gradient-to-br from-emerald to-emerald-700' },
  { key: 'crimson_viral', en: 'Crimson Viral', bn: 'লাল ভাইরাল', swatch: 'bg-gradient-to-br from-crimson to-crimson-700' },
  { key: 'golden_bengal', en: 'Golden Bengal', bn: 'সোনার বাংলা', swatch: 'bg-paper ring-2 ring-gold' },
  { key: 'global_bridge', en: 'Global Bridge', bn: 'বিশ্ব সেতু', swatch: 'bg-gradient-to-br from-ink to-slate-700' },
] as const;
export type TemplateKey = (typeof TEMPLATES)[number]['key'];
export const FORMATS = { post_1x1: { w: 1080, h: 1080 }, story_9x16: { w: 1080, h: 1920 } } as const;
export type FormatKey = keyof typeof FORMATS;

/** Hashtag-safe version of a place name: "Cox's Bazar" → "#CoxsBazar". */
export function tagify(s: string) {
  const t = s.normalize('NFKD').replace(/[^\p{L}\p{N}_ঀ-৿]/gu, '');
  return t.length >= 2 ? `#${t.slice(0, 50)}` : null;
}

export type CardVolunteer = {
  memberId: string; displayName: string; displayNameBn: string | null; scope: 'domestic' | 'abroad'; squadRole: string;
  pledge: string | null; districtEn: string | null; districtBn: string | null; city: string | null; countryCode: string | null;
  homeDistrictEn: string | null; homeDistrictBn: string | null; verified: boolean;
};

export function locationLabel(v: CardVolunteer, locale: Locale, countryName: (c: string) => string) {
  if (v.scope === 'domestic') return (locale === 'bn' ? v.districtBn : v.districtEn) ?? '';
  return [v.city, v.countryCode ? countryName(v.countryCode) : null].filter(Boolean).join(', ');
}

export function hashtagsFor(v: CardVolunteer) {
  const loc = v.scope === 'domestic' ? v.districtEn : v.city;
  return [
    '#AwesomeBangladesh', '#AmiBangladesh', v.scope === 'domestic' ? '#BangladeshVolunteer' : '#GlobalBangladeshi',
    loc ? tagify(loc) : null, squad(v.squadRole).tag,
  ].filter((x): x is string => !!x).slice(0, 6);
}

export function buildCaption(v: CardVolunteer, locale: Locale, link: string, countryName: (c: string) => string) {
  const s = squad(v.squadRole);
  const name = locale === 'bn' ? v.displayNameBn || v.displayName : v.displayName;
  const where = locationLabel(v, locale, countryName);
  const pledge = v.pledge?.trim();
  const tags = hashtagsFor(v).join(' ');
  return locale === 'bn'
    ? `আমি ${name}, ${where} থেকে ${s.bn} হিসেবে অসাধারণ বাংলাদেশ স্বেচ্ছাসেবক নেটওয়ার্কে যোগ দিয়েছি।${pledge ? ` আমার অঙ্গীকার: "${pledge}"` : ''} তুমিও যোগ দাও 👉 ${link}\n\n${tags}`
    : `I just joined the Awesome Bangladesh volunteer network as a ${s.en} from ${where}.${pledge ? ` My pledge: "${pledge}"` : ''} Join me 👉 ${link}\n\n${tags}`;
}

export const ALL_COUNTRIES = (() => {
  const codes: string[] = [];
  for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) codes.push(String.fromCharCode(a, b));
  return codes;
})();

/** Valid ISO region codes the runtime knows, minus Bangladesh, sorted by name. */
export function countryOptions(locale: Locale) {
  const dn = new Intl.DisplayNames([locale], { type: 'region', fallback: 'none' });
  const en = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });
  return ALL_COUNTRIES.map((c) => ({ code: c, name: dn.of(c), en: en.of(c) }))
    .filter((c): c is { code: string; name: string; en: string } => !!c.name && !!c.en && c.code !== 'BD' && !/^(AA|Q[M-Z]|X[A-Z]|ZZ|EU|EZ|UN)$/.test(c.code))
    .sort((a, b) => a.name.localeCompare(b.name, locale));
}
