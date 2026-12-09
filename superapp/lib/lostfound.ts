export const LF_CATEGORIES = [
  ['missing_person', 'Missing person', 'নিখোঁজ ব্যক্তি'], ['nid_card', 'NID card', 'এনআইডি কার্ড'], ['passport', 'Passport', 'পাসপোর্ট'], ['document', 'Other document', 'অন্যান্য কাগজপত্র'],
  ['phone', 'Phone', 'ফোন'], ['wallet', 'Wallet / money', 'মানিব্যাগ / টাকা'], ['bag', 'Bag / luggage', 'ব্যাগ / লাগেজ'], ['jewellery', 'Jewellery', 'গহনা'],
  ['vehicle', 'Vehicle', 'যানবাহন'], ['pet', 'Pet / animal', 'পোষা প্রাণী'], ['other', 'Other', 'অন্যান্য'],
] as const;
export type LfCategory = (typeof LF_CATEGORIES)[number][0];
/** Posts that wait for a moderator before they appear, and never carry a photo of the document itself. */
export const REVIEWED: readonly string[] = ['missing_person', 'nid_card', 'passport'];
export const ID_DOCS: readonly string[] = ['nid_card', 'passport'];
export const lfCategory = (k: string) => LF_CATEGORIES.find((c) => c[0] === k);

/** "01712-345678" → "+8801712345678"; keeps other international numbers. */
export function normalizePhone(raw: string | null | undefined): string | undefined {
  const s = (raw ?? '').replace(/[\s()-]/g, '');
  if (!s || /^\+?\d{0,4}$/.test(s)) return undefined;
  if (/^01\d{9}$/.test(s)) return `+88${s}`;
  if (/^8801\d{9}$/.test(s)) return `+${s}`;
  return s;
}
