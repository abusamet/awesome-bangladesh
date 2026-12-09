import type { WikiTopic } from './wiki';

export type Topic = { en: string; bn: string | null; labelEn: string; labelBn: string; topic: WikiTopic };

/** Civic reference pages. Neutral by construction: only encyclopedia articles, no commentary, no ratings. */
export const CIVIC: Topic[] = [
  { en: 'Constitution_of_Bangladesh', bn: 'বাংলাদেশের_সংবিধান', labelEn: 'The Constitution', labelBn: 'সংবিধান', topic: 'constitution' },
  { en: 'Jatiya_Sangsad', bn: 'জাতীয়_সংসদ', labelEn: 'Parliament (Jatiya Sangsad)', labelBn: 'জাতীয় সংসদ', topic: 'parliament' },
  { en: 'List_of_Jatiya_Sangsad_constituencies', bn: null, labelEn: 'The 300 constituencies', labelBn: '৩০০ সংসদীয় আসন', topic: 'constituency' },
  { en: 'Elections_in_Bangladesh', bn: 'বাংলাদেশের_নির্বাচন', labelEn: 'Elections', labelBn: 'নির্বাচন', topic: 'election' },
  { en: 'Bangladesh_Election_Commission', bn: 'বাংলাদেশ_নির্বাচন_কমিশন', labelEn: 'Election Commission', labelBn: 'নির্বাচন কমিশন', topic: 'election' },
  { en: 'Government_of_Bangladesh', bn: 'বাংলাদেশ_সরকার', labelEn: 'How the government works', labelBn: 'সরকার কীভাবে কাজ করে', topic: 'ministry' },
  { en: 'Local_government_in_Bangladesh', bn: null, labelEn: 'Local government', labelBn: 'স্থানীয় সরকার', topic: 'ministry' },
  { en: 'Human_rights_in_Bangladesh', bn: null, labelEn: 'Rights of citizens', labelBn: 'নাগরিক অধিকার', topic: 'citizen_rights' },
];

export const ENCYCLOPEDIA: Array<{ en: string; bn: string; items: Topic[] }> = [
  { en: 'History', bn: 'ইতিহাস', items: [
    { en: 'Bangladesh_Liberation_War', bn: 'বাংলাদেশের_স্বাধীনতা_যুদ্ধ', labelEn: 'Liberation War, 1971', labelBn: 'মুক্তিযুদ্ধ, ১৯৭১', topic: 'liberation_war' },
    { en: 'Bengali_language_movement', bn: 'ভাষা_আন্দোলন', labelEn: 'Language Movement, 1952', labelBn: 'ভাষা আন্দোলন, ১৯৫২', topic: 'history' },
    { en: 'Pala_Empire', bn: 'পাল_সাম্রাজ্য', labelEn: 'Pala Empire', labelBn: 'পাল সাম্রাজ্য', topic: 'ancient_bengal' },
    { en: 'Bengal_Sultanate', bn: 'বাংলা_সালতানাত', labelEn: 'Bengal Sultanate', labelBn: 'বাংলা সালতানাত', topic: 'history' },
  ] },
  { en: 'Land & rivers', bn: 'ভূমি ও নদী', items: [
    { en: 'Geography_of_Bangladesh', bn: 'বাংলাদেশের_ভূগোল', labelEn: 'Geography', labelBn: 'ভূগোল', topic: 'geography' },
    { en: 'Padma_River', bn: 'পদ্মা_নদী', labelEn: 'Padma River', labelBn: 'পদ্মা নদী', topic: 'river' },
    { en: 'Meghna_River', bn: 'মেঘনা_নদী', labelEn: 'Meghna River', labelBn: 'মেঘনা নদী', topic: 'river' },
    { en: 'Sundarbans', bn: 'সুন্দরবন', labelEn: 'Sundarbans', labelBn: 'সুন্দরবন', topic: 'place' },
  ] },
  { en: 'Culture', bn: 'সংস্কৃতি', items: [
    { en: 'Rabindranath_Tagore', bn: 'রবীন্দ্রনাথ_ঠাকুর', labelEn: 'Rabindranath Tagore', labelBn: 'রবীন্দ্রনাথ ঠাকুর', topic: 'literature' },
    { en: 'Kazi_Nazrul_Islam', bn: 'কাজী_নজরুল_ইসলাম', labelEn: 'Kazi Nazrul Islam', labelBn: 'কাজী নজরুল ইসলাম', topic: 'literature' },
    { en: 'Pohela_Boishakh', bn: 'পহেলা_বৈশাখ', labelEn: 'Pohela Boishakh', labelBn: 'পহেলা বৈশাখ', topic: 'arts' },
    { en: 'Baul', bn: 'বাউল', labelEn: 'Baul music', labelBn: 'বাউল গান', topic: 'music' },
    { en: 'Bangladeshi_cuisine', bn: 'বাংলাদেশি_রন্ধনশৈলী', labelEn: 'Food', labelBn: 'খাবার', topic: 'food' },
    { en: 'Bangladesh_national_cricket_team', bn: 'বাংলাদেশ_জাতীয়_ক্রিকেট_দল', labelEn: 'Cricket', labelBn: 'ক্রিকেট', topic: 'sports' },
  ] },
];

export const POLITICS_TOPICS: WikiTopic[] = ['constitution', 'parliament', 'constituency', 'ministry', 'election', 'citizen_rights'];
