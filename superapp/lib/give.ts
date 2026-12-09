export const CATEGORIES = [
  ['disaster_relief', 'Disaster relief', 'দুর্যোগ ত্রাণ'], ['health', 'Health', 'স্বাস্থ্য'], ['education', 'Education', 'শিক্ষা'], ['food_security', 'Food security', 'খাদ্য নিরাপত্তা'],
  ['shelter', 'Shelter', 'আশ্রয়'], ['winter_relief', 'Winter relief', 'শীতবস্ত্র'], ['zakat_fund', 'Zakat fund', 'যাকাত তহবিল'], ['environment', 'Environment', 'পরিবেশ'], ['heritage', 'Heritage', 'ঐতিহ্য'], ['other', 'Other', 'অন্যান্য'],
] as const;
export const METHOD_LABEL: Record<string, [string, string]> = { bkash: ['bKash', 'বিকাশ'], nagad: ['Nagad', 'নগদ'], sslcommerz: ['Card / bank (SSLCommerz)', 'কার্ড / ব্যাংক (SSLCommerz)'], stripe: ['International card (Stripe)', 'আন্তর্জাতিক কার্ড (Stripe)'] };
