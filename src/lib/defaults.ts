import type { Product, StoreSettings } from '../types';

export const SUPER_ADMIN_EMAIL = (
  import.meta.env.VITE_SUPER_ADMIN_EMAIL || 'tayebkjl@gmail.com'
)
  .trim()
  .toLowerCase();

export const HERO_IMAGE_URL = '/src/assets/images/hero_atik_delivery_1798202579479.jpg';

export const IMAGE_PRESETS = [
  {
    label: 'এলপিজি ১২ কেজি রিফিল',
    url: '/src/assets/images/product_lpg_12kg_refill_1798202576676.jpg',
  },
  {
    label: 'নতুন সিলিন্ডার ও রেগুলেটর সেট',
    url: '/src/assets/images/product_lpg_new_regulator_1798202576884.jpg',
  },
  {
    label: 'কমার্শিয়াল সিলিন্ডার (৩৫ কেজি)',
    url: '/src/assets/images/product_lpg_commercial_1798202577517.jpg',
  },
  {
    label: 'পেট্রোল ও অকটেন',
    url: '/src/assets/images/product_fuel_petrol_octane_1798202579508.jpg',
  },
  {
    label: 'ডিজেল কনটেইনার',
    url: '/src/assets/images/product_fuel_diesel_1798202579484.jpg',
  },
] as const;

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  businessNameBn: 'আতিক ট্রেডার্স',
  proprietorBn: 'মোঃ জাহাঙ্গীর আলম',
  credibilityBn: 'প্রধান শিক্ষক, বদলগাছী লাবণ্য প্রভা পাইলট ও কমিউনিটি গার্লস হাইস্কুল',
  addressBn: 'ডাক বাংলোর উত্তরপূর্ব পার্শ্বে, বদলগাছী, নওগাঁ।',
  phonePrimary: '01753-683490',
  phoneSecondary: '01752-612103',
  whatsappNumber: '8801753683490',
  deliveryNoticeBn: 'বদলগাছী সদর ও পার্শ্ববর্তী এলাকায় সম্পূর্ণ ফ্রি হোম ডেলিভারি।',
  announcementBannerBn:
    'সকল এলপিজি গ্যাস সিলিন্ডারে ফ্রি হোম ডেলিভারি ও নিরাপদ ফিটিং সুবিধা চালু আছে।',
  showAnnouncement: true,
  bkashNagadNoteBn:
    'বিকাশ বা নগদে পেমেন্ট করতে চাইলে অর্ডার কনফার্ম করার পর ০১৭৫৩-৬৮৩৪৯০ নম্বরে সেন্ড মানি করে কল অথবা WhatsApp-এ জানান।',
  deliveryHoursBn: 'প্রতিদিন সকাল ৮:০০ টা থেকে রাত ৯:০০ টা',
};

export const STARTER_PRODUCTS: Product[] = [
  {
    id: 'lpg-12kg-refill',
    nameBn: '১২ কেজি এলপিজি গ্যাস রিফিল',
    nameEn: '12kg LPG Gas Refill',
    category: 'lpg',
    unit: 'সিলিন্ডার',
    price: 1450,
    stock: 48,
    descriptionBn:
      'বাসাবাড়ির প্রতিদিনের রান্নার জন্য নির্ভুল ওজন ও সিল করা ১২ কেজি এলপিজি গ্যাস সিলিন্ডার রিফিল। খালি সিলিন্ডার বদলে দেওয়া হয়।',
    safetyNoteBn: 'ডেলিভারির সময় সিল ও ভাল্ভ লিক পরীক্ষা করে দেওয়া হয়।',
    imageUrl: '/src/assets/images/product_lpg_12kg_refill_1798202576676.jpg',
    isAvailable: true,
    sortOrder: 1,
  },
  {
    id: 'lpg-12kg-new-set',
    nameBn: 'নতুন ১২ কেজি সিলিন্ডার ও রেগুলেটর সেট',
    nameEn: 'New 12kg Cylinder with Regulator',
    category: 'lpg',
    unit: 'সেট',
    price: 3350,
    stock: 16,
    descriptionBn:
      'গ্যাসসহ নতুন ১২ কেজি সিলিন্ডার, মানসম্মত সেফটি রেগুলেটর, ১.৫ মিটার মজবুত গ্যাস পাইপ ও ২টি ক্ল্যাম্প সহ সম্পূর্ণ প্যাকেজ।',
    safetyNoteBn: 'চাহিদা অনুযায়ী নিরাপদ সংযোগে সহায়তা করা হয়।',
    imageUrl: '/src/assets/images/product_lpg_new_regulator_1798202576884.jpg',
    isAvailable: true,
    sortOrder: 2,
  },
  {
    id: 'lpg-35kg-commercial',
    nameBn: 'কমার্শিয়াল ৩৫ কেজি এলপিজি সিলিন্ডার',
    nameEn: '35kg Commercial LPG Cylinder',
    category: 'lpg',
    unit: 'সিলিন্ডার',
    price: 4100,
    stock: 12,
    descriptionBn:
      'হোটেল, রেস্টুরেন্ট, বেকারি ও কমিউনিটি রান্নার জন্য হেভি-ডিউটি ৩৫ কেজি কমার্শিয়াল এলপিজি গ্যাস সিলিন্ডার।',
    safetyNoteBn: 'নিয়মিত পাইকারি অর্ডারের জন্য সরাসরি ফোনে যোগাযোগ করুন।',
    imageUrl: '/src/assets/images/product_lpg_commercial_1798202577517.jpg',
    isAvailable: true,
    sortOrder: 3,
  },
  {
    id: 'fuel-petrol',
    nameBn: 'খাঁটি পেট্রোল',
    nameEn: 'Pure Petrol',
    category: 'fuel',
    unit: 'লিটার',
    price: 125,
    stock: 320,
    descriptionBn:
      'মোটরসাইকেল, জেনারেটর ও ছোট যানবাহনের জন্য সঠিক মাপের ও ভেজালমুক্ত পেট্রোল। সর্বনিম্ন ২ লিটার অর্ডার করা যাবে।',
    safetyNoteBn: 'নিরাপত্তার স্বার্থে সিল করা ফুয়েল কনটেইনারে সরবরাহ করা হয়।',
    imageUrl: '/src/assets/images/product_fuel_petrol_octane_1798202579508.jpg',
    isAvailable: true,
    sortOrder: 4,
  },
  {
    id: 'fuel-octane',
    nameBn: 'উচ্চ মানের অকটেন',
    nameEn: 'High-Grade Octane',
    category: 'fuel',
    unit: 'লিটার',
    price: 130,
    stock: 260,
    descriptionBn:
      'উচ্চক্ষমতার মোটরসাইকেল ও গাড়ির ইঞ্জিনের সুরক্ষায় নির্ভুল মাপের বিশুদ্ধ অকটেন।',
    safetyNoteBn: 'আগুন ও তাপ থেকে দূরে নিরাপদ পাত্রে সংরক্ষণ করুন।',
    imageUrl: '/src/assets/images/product_fuel_petrol_octane_1798202579508.jpg',
    isAvailable: true,
    sortOrder: 5,
  },
  {
    id: 'fuel-diesel',
    nameBn: 'খাঁটি ডিজেল',
    nameEn: 'Pure Diesel',
    category: 'fuel',
    unit: 'লিটার',
    price: 105,
    stock: 500,
    descriptionBn:
      'সেচ পাম্প, ট্রাক্টর, পাওয়ার টিলার, পিকআপ ও জেনারেটরের জন্য নির্ভুল মাপের বিশুদ্ধ ডিজেল।',
    safetyNoteBn: 'বড় পরিমাণে অর্ডারে বদলগাছী উপজেলার যেকোনো স্থানে ডেলিভারি আলোচনা সাপেক্ষে।',
    imageUrl: '/src/assets/images/product_fuel_diesel_1798202579484.jpg',
    isAvailable: true,
    sortOrder: 6,
  },
];
