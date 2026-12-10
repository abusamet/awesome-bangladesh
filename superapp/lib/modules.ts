import type { Locale } from './i18n';

export type ModuleKey = 'home' | 'volunteer' | 'explore' | 'plan' | 'wiki' | 'civic' | 'community' | 'blood' | 'help' | 'give' | 'zakat' | 'lostfound';

export const modules: Array<{ key: ModuleKey; href: string; en: string; bn: string; descEn: string; descBn: string; icon: string }> = [
  { key: 'volunteer', href: '/volunteer', en: 'Volunteer', bn: 'স্বেচ্ছাসেবক', descEn: 'Join, make your card, see the wall', descBn: 'যোগ দিন, কার্ড বানান, ওয়াল দেখুন', icon: 'HeartHandshake' },
  { key: 'explore', href: '/explore', en: 'Explore', bn: 'ঘুরে দেখুন', descEn: '8 divisions · 64 districts', descBn: '৮ বিভাগ · ৬৪ জেলা', icon: 'Compass' },
  { key: 'plan', href: '/plan', en: 'Plan a trip', bn: 'ভ্রমণ পরিকল্পনা', descEn: 'Budget in ৳ and $, permits', descBn: '৳ ও $ বাজেট, অনুমতিপত্র', icon: 'Route' },
  { key: 'wiki', href: '/wiki', en: 'Encyclopedia', bn: 'জ্ঞানকোষ', descEn: 'Wikipedia in Bangla & English', descBn: 'বাংলা ও ইংরেজি উইকিপিডিয়া', icon: 'BookOpen' },
  { key: 'civic', href: '/civic', en: 'Civic & Politics', bn: 'নাগরিক ও রাজনীতি', descEn: 'Neutral, sourced reference', descBn: 'নিরপেক্ষ, তথ্যসূত্রসহ', icon: 'Landmark' },
  { key: 'community', href: '/community', en: 'Community', bn: 'কমিউনিটি', descEn: 'District feeds & travel buddies', descBn: 'জেলার ফিড ও ভ্রমণসঙ্গী', icon: 'Users' },
  { key: 'blood', href: '/blood', en: 'Blood donors', bn: 'রক্তদাতা', descEn: 'Find by group & district', descBn: 'গ্রুপ ও জেলা দিয়ে খুঁজুন', icon: 'Droplet' },
  { key: 'help', href: '/help', en: 'Help & SOS', bn: 'সাহায্য ও জরুরি', descEn: '999 · 333 · 109 · 16263', descBn: '৯৯৯ · ৩৩৩ · ১০৯ · ১৬২৬৩', icon: 'Siren' },
  { key: 'give', href: '/give', en: 'Give', bn: 'দান', descEn: 'NGOAB-verified causes', descBn: 'এনজিওবি-যাচাইকৃত উদ্যোগ', icon: 'HandCoins' },
  { key: 'zakat', href: '/zakat', en: 'Zakat calculator', bn: 'যাকাত ক্যালকুলেটর', descEn: '2.5% in BDT', descBn: '২.৫% টাকায়', icon: 'Calculator' },
  { key: 'lostfound', href: '/lost-found', en: 'Lost & Found', bn: 'হারানো-প্রাপ্তি', descEn: 'Privacy-safe board', descBn: 'গোপনীয়তা-সুরক্ষিত বোর্ড', icon: 'SearchCheck' },
];

export const href = (locale: Locale, path: string) => `/${locale}${path === '/' ? '' : path}`;
