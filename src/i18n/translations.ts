import type { Language } from '../types/platform';

export const UI_TEXT = {
  brand: {
    ar: 'الأبرز',
    en: 'ABRAZ',
  },
  nav: {
    home: { ar: 'الرئيسية', en: 'Home' },
    about: { ar: 'من نحن', en: 'About Us' },
    team: { ar: 'فريق العمل', en: 'Our Team' },
    join: { ar: 'انضم إلينا', en: 'Join Us' },
    services: { ar: 'الخدمات', en: 'Services' },
    systems: { ar: 'الأنظمة', en: 'Systems' },
    portfolio: { ar: 'الأعمال', en: 'Portfolio' },
    courses: { ar: 'الدورات والكتيبات', en: 'Courses & Booklets' },
    library: { ar: 'المكتبة الرقمية', en: 'Digital Library' },
    pricing: { ar: 'الأسعار', en: 'Pricing' },
    request: { ar: 'طلب خدمة', en: 'Request a Service' },
    contact: { ar: 'تواصل معنا', en: 'Contact' },
    more: { ar: 'المزيد', en: 'Explore' },
    clientPortal: { ar: 'بوابة العملاء', en: 'Client Portal' },
    teamPortal: { ar: 'بوابة الفريق', en: 'Team Portal' },
    admin: { ar: 'لوحة الإدارة', en: 'Admin Console' },
  },
  actions: {
    exploreServices: { ar: 'استكشف خدماتنا', en: 'Explore Our Services' },
    requestService: { ar: 'اطلب خدمة الآن', en: 'Request a Service' },
    discoverSystems: { ar: 'اكتشف الأنظمة', en: 'Discover Our Systems' },
    contactUs: { ar: 'تواصل معنا', en: 'Contact Us' },
    viewProfile: { ar: 'عرض الملف المهني', en: 'View Full Profile' },
    viewDetails: { ar: 'عرض التفاصيل', en: 'View Details' },
    learnMore: { ar: 'اقرأ المزيد', en: 'Learn More' },
    download: { ar: 'تحميل الملف', en: 'Download File' },
    preview: { ar: 'معاينة', en: 'Preview' },
    submit: { ar: 'إرسال', en: 'Submit' },
    save: { ar: 'حفظ التغييرات', en: 'Save Changes' },
    cancel: { ar: 'إلغاء', en: 'Cancel' },
    edit: { ar: 'تعديل', en: 'Edit' },
    delete: { ar: 'حذف', en: 'Delete' },
    add: { ar: 'إضافة', en: 'Add' },
    back: { ar: 'رجوع', en: 'Back' },
    next: { ar: 'التالي', en: 'Next' },
    previous: { ar: 'السابق', en: 'Previous' },
    searchPlaceholder: { ar: 'ابحث هنا...', en: 'Search...' },
    all: { ar: 'الكل', en: 'All' },
  },
  pricing: {
    quoteFallback: {
      ar: 'تواصل معنا للحصول على عرض سعر مناسب.',
      en: 'Contact us for a quotation.',
    },
    currencyLabel: { ar: 'العملة', en: 'Currency' },
  },
  states: {
    loading: { ar: 'جاري التحميل...', en: 'Loading platform data...' },
    empty: { ar: 'لا توجد عناصر متاحة حالياً.', en: 'No items available yet.' },
    error: { ar: 'تعذر تحميل البيانات. يرجى المحاولة مجدداً.', en: 'Unable to load data. Please retry.' },
  },
};

export function t(entry: { ar: string; en: string }, lang: Language): string {
  return lang === 'ar' ? entry.ar : entry.en;
}
