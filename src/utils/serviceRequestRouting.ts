export const ABRAZ_WA_NUMBER = '9647809858673';
export const ABRAZ_SITE_URL = 'https://iraqabraz.com/';

export type ServiceRequestSourceType =
  | 'direct'
  | 'home'
  | 'service'
  | 'project'
  | 'partner'
  | 'client'
  | 'brand_identity'
  | 'article'
  | 'post'
  | 'reel'
  | 'system'
  | 'pricing'
  | 'contact'
  | 'methodology'
  | 'about';

export type ServiceRequestIntent =
  | 'service_inquiry'
  | 'similar_project'
  | 'similar_website'
  | 'similar_system'
  | 'similar_branding'
  | 'partnership'
  | 'quote_request';

export interface CreateServiceRequestUrlParams {
  sourceType?: ServiceRequestSourceType;
  sourceId?: string;
  serviceId?: string;
  serviceSlug?: string;
  serviceCategory?: string;
  projectId?: string;
  projectName?: string;
  partnerId?: string;
  partnerName?: string;
  articleId?: string;
  reelId?: string;
  intent?: ServiceRequestIntent;
  label?: string;
}

export interface ParsedServiceRequestQuery {
  sourceType: ServiceRequestSourceType;
  sourceId?: string;
  serviceId?: string;
  serviceSlug?: string;
  serviceParam?: string;
  projectId?: string;
  projectParam?: string;
  partnerId?: string;
  partnerParam?: string;
  articleId?: string;
  reelId?: string;
  intent: ServiceRequestIntent;
  label?: string;
}

const VALID_SOURCE_TYPES = new Set<ServiceRequestSourceType>([
  'direct',
  'home',
  'service',
  'project',
  'partner',
  'client',
  'brand_identity',
  'article',
  'post',
  'reel',
  'system',
  'pricing',
  'contact',
  'methodology',
  'about',
]);

const VALID_INTENTS = new Set<ServiceRequestIntent>([
  'service_inquiry',
  'similar_project',
  'similar_website',
  'similar_system',
  'similar_branding',
  'partnership',
  'quote_request',
]);

function cleanParam(val: string | undefined, max = 180): string | undefined {
  if (!val) return undefined;
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, max);
}

/**
 * Unified URL generator for ALL service request entry points across ABRAZ.
 * Prevents broken/mismatched paths and preserves full source context via query params.
 */
export function createServiceRequestUrl(params: CreateServiceRequestUrlParams = {}): string {
  const qs = new URLSearchParams();

  if (params.serviceId?.trim()) qs.set('service_id', params.serviceId.trim().slice(0, 100));
  if (params.serviceSlug?.trim()) qs.set('service_slug', params.serviceSlug.trim().slice(0, 120));
  if (params.serviceCategory?.trim()) qs.set('service', params.serviceCategory.trim().slice(0, 100));
  if (params.projectId?.trim()) qs.set('project_id', params.projectId.trim().slice(0, 100));
  if (params.projectName?.trim()) qs.set('project', params.projectName.trim().slice(0, 180));
  if (params.partnerId?.trim()) qs.set('partner_id', params.partnerId.trim().slice(0, 100));
  if (params.partnerName?.trim()) qs.set('partner', params.partnerName.trim().slice(0, 180));
  if (params.articleId?.trim()) qs.set('article_id', params.articleId.trim().slice(0, 100));
  if (params.reelId?.trim()) qs.set('reel_id', params.reelId.trim().slice(0, 100));
  if (params.sourceType && VALID_SOURCE_TYPES.has(params.sourceType)) {
    qs.set('source_type', params.sourceType);
  }
  if (params.sourceId?.trim()) qs.set('source_id', params.sourceId.trim().slice(0, 120));
  if (params.intent && VALID_INTENTS.has(params.intent)) {
    qs.set('intent', params.intent);
  }
  if (params.label?.trim()) qs.set('label', params.label.trim().slice(0, 180));

  const query = qs.toString();
  return query ? `/request-service?${query}` : '/request-service';
}

export function parseServiceRequestQuery(search: string): ParsedServiceRequestQuery {
  const normalized = search.startsWith('?') ? search.slice(1) : search;
  const params = new URLSearchParams(normalized);

  const rawSourceType = (params.get('source_type') || '').trim().toLowerCase() as ServiceRequestSourceType;
  const rawIntent = (params.get('intent') || '').trim().toLowerCase() as ServiceRequestIntent;

  const projectId = cleanParam(params.get('project_id') || undefined, 100);
  const projectParam = cleanParam(params.get('project') || undefined, 180);
  const partnerId = cleanParam(params.get('partner_id') || undefined, 100);
  const partnerParam = cleanParam(params.get('partner') || undefined, 180);
  const serviceId = cleanParam(params.get('service_id') || undefined, 100);
  const serviceSlug = cleanParam(params.get('service_slug') || undefined, 120);
  const serviceParam = cleanParam(params.get('service') || undefined, 120);
  const articleId = cleanParam(params.get('article_id') || undefined, 100);
  const reelId = cleanParam(params.get('reel_id') || undefined, 100);

  let sourceType: ServiceRequestSourceType = 'direct';
  if (VALID_SOURCE_TYPES.has(rawSourceType)) {
    sourceType = rawSourceType;
  } else if (reelId) {
    sourceType = 'reel';
  } else if (articleId) {
    sourceType = 'article';
  } else if (partnerId || partnerParam) {
    sourceType = 'partner';
  } else if (projectId || projectParam) {
    sourceType = 'project';
  } else if (serviceId || serviceSlug || serviceParam) {
    sourceType = 'service';
  }

  let intent: ServiceRequestIntent = 'service_inquiry';
  if (VALID_INTENTS.has(rawIntent)) {
    intent = rawIntent;
  } else if (projectId || projectParam || partnerId || partnerParam) {
    intent = 'similar_project';
  }

  return {
    sourceType,
    sourceId: cleanParam(params.get('source_id') || undefined, 120) || projectId || partnerId || articleId || reelId || serviceId,
    serviceId,
    serviceSlug,
    serviceParam,
    projectId,
    projectParam,
    partnerId,
    partnerParam,
    articleId,
    reelId,
    intent,
    label: cleanParam(params.get('label') || undefined, 180),
  };
}

export function getSourceTypeLabel(sourceType: ServiceRequestSourceType, lang: 'ar' | 'en'): string {
  const map: Record<ServiceRequestSourceType, { ar: string; en: string }> = {
    direct: { ar: 'الموقع الرسمي', en: 'Official Website' },
    home: { ar: 'الصفحة الرئيسية', en: 'Homepage' },
    service: { ar: 'صفحة خدمة', en: 'Service Page' },
    project: { ar: 'صفحة مشروع', en: 'Portfolio Project' },
    partner: { ar: 'صفحة شريك', en: 'Partner Profile' },
    client: { ar: 'صفحة عميل', en: 'Client Profile' },
    brand_identity: { ar: 'دليل هوية بصرية', en: 'Brand Identity Showcase' },
    article: { ar: 'مقال / رؤى', en: 'Article / Insights' },
    post: { ar: 'منشور', en: 'Post' },
    reel: { ar: 'عرض Reel', en: 'Reel Showcase' },
    system: { ar: 'صفحة الأنظمة', en: 'Systems Page' },
    pricing: { ar: 'صفحة الباقات والأسعار', en: 'Pricing Page' },
    contact: { ar: 'صفحة التواصل', en: 'Contact Page' },
    methodology: { ar: 'صفحة المنهجية', en: 'Methodology Page' },
    about: { ar: 'صفحة عن الأبرز', en: 'About Page' },
  };
  return (map[sourceType] || map.direct)[lang];
}

export function getIntentLabel(intent: ServiceRequestIntent, lang: 'ar' | 'en'): string {
  const map: Record<ServiceRequestIntent, { ar: string; en: string }> = {
    service_inquiry: { ar: 'طلب خدمة', en: 'Service Inquiry' },
    similar_project: { ar: 'مشروع مشابه', en: 'Similar Project' },
    similar_website: { ar: 'موقع إلكتروني مشابه', en: 'Similar Website' },
    similar_system: { ar: 'نظام مشابه', en: 'Similar System' },
    similar_branding: { ar: 'هوية بصرية مشابهة', en: 'Similar Brand Identity' },
    partnership: { ar: 'تعاون وشراكة', en: 'Partnership' },
    quote_request: { ar: 'طلب عرض سعر', en: 'Quote Request' },
  };
  return (map[intent] || map.service_inquiry)[lang];
}

/**
 * Converts Arabic-Indic (٠-٩) and Eastern Arabic-Indic (۰-۹) digits to Western ASCII digits (0-9).
 */
export function normalizeArabicDigits(input: string): string {
  if (!input) return '';
  return input
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0));
}

/**
 * Normalizes an Iraqi mobile/phone number (accepting Arabic & English digits).
 * Examples:
 * - "٠٧٨٠٩٨٥٨٦٧٣" -> "07809858673"
 * - "+964 780 985 8673" -> "07809858673"
 * - "009647809858673" -> "07809858673"
 * - "7809858673" -> "07809858673"
 */
export function normalizeIraqiPhone(raw: string): string {
  const ascii = normalizeArabicDigits(raw || '');
  const digits = ascii.replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00964') && digits.length === 15) {
    return `0${digits.slice(5)}`;
  }
  if (digits.startsWith('964') && digits.length === 13) {
    return `0${digits.slice(3)}`;
  }
  if (digits.startsWith('7') && digits.length === 10) {
    return `0${digits}`;
  }
  return digits;
}

/**
 * Validates Iraqi mobile numbers (073/074/075/076/077/078/079 + 8 digits) or standard Iraqi landlines / international fallback.
 * Strictly requires valid Iraqi mobile format for local 07x numbers.
 */
export function isValidIraqiPhone(raw: string): boolean {
  const normalized = normalizeIraqiPhone(raw);
  if (!normalized) return false;
  // Standard Iraqi mobile numbers: 07[3-9]xxxxxxxx (11 digits)
  if (/^07[3-9][0-9]{8}$/.test(normalized)) {
    return true;
  }
  // Iraqi Baghdad/provincial landlines (01/02/03/04/05/06 + 7-8 digits)
  if (/^0[1-6][0-9]{7,8}$/.test(normalized)) {
    return true;
  }
  return false;
}

export function mapRawServiceHintToCategory(hint?: string): string | null {
  if (!hint) return null;
  const h = hint.toLowerCase().trim();
  const known = new Set([
    'websites',
    'erp_systems',
    'feasibility_studies',
    'financial',
    'administrative',
    'consulting',
    'design_branding',
    'training',
    'digital',
    'other',
  ]);
  if (known.has(h)) return h;
  if (/(web|site|platform|portal|commerce|موقع|منصة)/.test(h)) return 'websites';
  if (/(erp|crm|system|inventory|pos|نظام|إدارة أعمال)/.test(h)) return 'erp_systems';
  if (/(feasib|جدوى)/.test(h)) return 'feasibility_studies';
  if (/(financ|audit|account|tax|report|مالي|تدقيق|محاسب|تقارير|عقود)/.test(h)) return 'financial';
  if (/(admin|org|archiv|governance|إدار|تنظيم|أرشف)/.test(h)) return 'administrative';
  if (/(brand|logo|ui|ux|design|هوية|تصميم)/.test(h)) return 'design_branding';
  if (/(train|course|workshop|تدريب|دور)/.test(h)) return 'training';
  if (/(auto|data|digital|database|api|أتمت|بيانات|رقم)/.test(h)) return 'digital';
  if (/(consult|strategy|business|استشار|استراتيج|تطوير)/.test(h)) return 'consulting';
  return null;
}

export interface ServiceRequestWhatsAppTemplateInput {
  requestNumber: string;
  customerName: string;
  companyName?: string;
  phone: string;
  email?: string;
  businessActivity?: string;
  serviceName: string;
  relatedReference?: string;
  description: string;
  budget?: string;
  additionalNotes?: string;
}

/**
 * Exact approved WhatsApp Click-to-Chat message template for ABRAZ.
 * No Webhook or Cloud API is used — the user reviews and presses Send in WhatsApp.
 */
export function buildServiceRequestWhatsAppMessage(
  input: ServiceRequestWhatsAppTemplateInput
): string {
  const dash = '—';
  const lines = [
    'مرحباً الأبرز ABRAZ،',
    '',
    'أرغب بتقديم طلب خدمة جديد.',
    '',
    `رقم الطلب: ${input.requestNumber || dash}`,
    '',
    `الاسم: ${input.customerName?.trim() || dash}`,
    '',
    `الشركة: ${input.companyName?.trim() || dash}`,
    '',
    `رقم الهاتف: ${input.phone?.trim() || dash}`,
    '',
    `البريد الإلكتروني: ${input.email?.trim() || dash}`,
    '',
    `النشاط: ${input.businessActivity?.trim() || dash}`,
    '',
    `الخدمة المطلوبة: ${input.serviceName?.trim() || dash}`,
    '',
    `المشروع أو الشريك المرتبط: ${input.relatedReference?.trim() || dash}`,
    '',
    'تفاصيل الطلب:',
    input.description?.trim() || dash,
    '',
    'الميزانية المتوقعة:',
    input.budget?.trim() || dash,
    '',
    'ملاحظات إضافية:',
    input.additionalNotes?.trim() || dash,
    '',
    'تم تقديم هذا الطلب من خلال موقع الأبرز:',
    ABRAZ_SITE_URL,
  ];
  return lines.join('\n');
}

export function buildServiceRequestWhatsAppUrl(
  input: ServiceRequestWhatsAppTemplateInput,
  phoneIntl: string = ABRAZ_WA_NUMBER
): string {
  const digits = normalizeArabicDigits(phoneIntl || ABRAZ_WA_NUMBER).replace(/[^0-9]/g, '') || ABRAZ_WA_NUMBER;
  const target = digits.startsWith('0') && digits.length === 11 ? `964${digits.slice(1)}` : digits;
  const message = buildServiceRequestWhatsAppMessage(input);
  return `https://wa.me/${target}?text=${encodeURIComponent(message)}`;
}

export function splitRouteAndSearch(rawPath: string): { pathname: string; search: string } {
  const safe = (rawPath || '/').trim() || '/';
  const hashIdx = safe.indexOf('#');
  const withoutHash = hashIdx >= 0 ? safe.slice(0, hashIdx) : safe;
  const qIdx = withoutHash.indexOf('?');
  if (qIdx < 0) {
    return {
      pathname: withoutHash === '/' ? '/' : withoutHash.replace(/\/+$/, '') || '/',
      search: '',
    };
  }
  const pathname = (withoutHash.slice(0, qIdx) || '/').replace(/\/+$/, '') || '/';
  const search = withoutHash.slice(qIdx);
  return { pathname, search };
}
