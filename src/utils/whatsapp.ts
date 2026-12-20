export type SupportedLang = 'ar' | 'en';

export const ABRAZ_WHATSAPP_INTL = '9647809858673';
export const ABRAZ_WHATSAPP_LOCAL = '07809858673';
export const ABRAZ_EMAIL = 'admin@iraqabraz.com';

const TECHNICAL_ERROR_PATTERNS = [
  /supabase/i,
  /postgrest/i,
  /pgrst\d*/i,
  /postgres/i,
  /postgresql/i,
  /sql\b/i,
  /relation\s+"[^"]+"/i,
  /column\s+"[^"]+"/i,
  /row[- ]level security/i,
  /\brls\b/i,
  /violates\s+(foreign key|unique|not-null|check)/i,
  /duplicate key/i,
  /schema cache/i,
  /econnrefused/i,
  /enotfound/i,
  /etimedout/i,
  /socket hang up/i,
  /service_role/i,
  /secret[_ ]key/i,
  /api[_ ]key/i,
  /stack trace/i,
  /syntax error/i,
  /typeerror|referenceerror/i,
  /json\.parse/i,
  /unexpected token/i,
  /internal server error/i,
  /failed to fetch/i,
  /networkerror/i,
];

export const CUSTOMER_MESSAGES = {
  ar: {
    success: 'تم استلام طلبك بنجاح. يمكنك متابعة التفاصيل عبر واتساب.',
    validation: 'يرجى التأكد من إكمال جميع الحقول المطلوبة.',
    invalidEmail: 'يرجى إدخال بريد إلكتروني صحيح.',
    invalidPhone: 'يرجى إدخال رقم هاتف صحيح للتواصل.',
    rateLimited: 'تم استلام عدة طلبات متتالية. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.',
    failure: 'تعذر إرسال طلبك حالياً. يرجى المحاولة مرة أخرى.',
  },
  en: {
    success: 'Your request has been received successfully. You can follow up via WhatsApp.',
    validation: 'Please make sure all required fields are completed.',
    invalidEmail: 'Please enter a valid email address.',
    invalidPhone: 'Please enter a valid phone number.',
    rateLimited: 'Too many requests were sent. Please wait a moment and try again.',
    failure: 'We could not send your request right now. Please try again.',
  },
} as const;

export function isTechnicalErrorText(input: string): boolean {
  if (!input) return false;
  return TECHNICAL_ERROR_PATTERNS.some((pattern) => pattern.test(input));
}

export function sanitizeCustomerFacingError(
  rawError: unknown,
  lang: SupportedLang = 'ar',
  statusCode?: number
): string {
  const dict = CUSTOMER_MESSAGES[lang];

  if (statusCode === 429) {
    return dict.rateLimited;
  }

  const rawText =
    typeof rawError === 'string'
      ? rawError.trim()
      : rawError instanceof Error
      ? rawError.message.trim()
      : '';

  if (!rawText || isTechnicalErrorText(rawText)) {
    return dict.failure;
  }

  if (
    /too many|rate limit|wait before/i.test(rawText)
  ) {
    return dict.rateLimited;
  }

  if (/valid email/i.test(rawText)) {
    return dict.invalidEmail;
  }

  if (/valid phone/i.test(rawText)) {
    return dict.invalidPhone;
  }

  if (
    /required|complete all|enter your|missing/i.test(rawText) &&
    rawText.length < 140
  ) {
    return dict.validation;
  }

  if (statusCode && statusCode >= 500) {
    return dict.failure;
  }

  if (rawText.length > 180) {
    return dict.failure;
  }

  return rawText;
}

export function isValidEmailAddress(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > 180) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function isValidPhoneNumber(phone: string): boolean {
  const digits = phone.replace(/[^0-9]/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function normalizeWhatsAppDigits(rawNumber?: string): string {
  const digits = (rawNumber || ABRAZ_WHATSAPP_INTL).replace(/[^0-9]/g, '');
  if (!digits) return ABRAZ_WHATSAPP_INTL;
  if (digits.startsWith('0') && digits.length === 11) {
    return `964${digits.slice(1)}`;
  }
  return digits;
}

export interface WhatsAppSelectionItem {
  label: string;
  value: string;
}

export interface WhatsAppRequestParams {
  lang?: SupportedLang;
  whatsappNumber?: string;
  requestType: string;
  referenceNumber?: string;
  savedOnPlatform?: boolean;
  customerName?: string;
  phone?: string;
  email?: string;
  organization?: string;
  city?: string;
  itemName?: string;
  budget?: string;
  timeline?: string;
  additionalRequirements?: string;
  submissionDate?: string;
  selections?: WhatsAppSelectionItem[];
  details?: string;
}

export function buildWhatsAppMessage(params: WhatsAppRequestParams): string {
  const lang = params.lang || 'ar';
  const ar = lang === 'ar';
  const lines: string[] = [];

  lines.push(ar ? 'مرحباً فريق الأبرز (ABRAZ)،' : 'Hello ABRAZ Team,');

  if (params.savedOnPlatform === false) {
    lines.push(
      ar
        ? 'أود إرسال التفاصيل التالية مباشرة عبر واتساب:'
        : 'I would like to send the following inquiry directly via WhatsApp:'
    );
  } else if (params.referenceNumber) {
    lines.push(
      ar
        ? 'تم تسجيل طلبي عبر الموقع وأود المتابعة بالتفاصيل التالية:'
        : 'My request has been submitted on the website and I would like to follow up with these details:'
    );
  } else {
    lines.push(
      ar
        ? 'أود التواصل بخصوص الطلب التالي:'
        : 'I would like to reach out regarding the following request:'
    );
  }

  lines.push('');

  if (params.referenceNumber?.trim()) {
    lines.push(`${ar ? 'رقم المرجع' : 'Reference'}: ${params.referenceNumber.trim()}`);
  }
  if (params.submissionDate?.trim()) {
    lines.push(`${ar ? 'تاريخ الطلب' : 'Submission Date'}: ${params.submissionDate.trim()}`);
  }
  if (params.requestType.trim()) {
    lines.push(`${ar ? 'نوع الطلب' : 'Request Type'}: ${params.requestType.trim()}`);
  }
  if (params.itemName?.trim()) {
    lines.push(`${ar ? 'الخدمة / الدورة' : 'Service / Course'}: ${params.itemName.trim()}`);
  }
  if (params.customerName?.trim()) {
    lines.push(`${ar ? 'الاسم الكامل' : 'Full Name'}: ${params.customerName.trim()}`);
  }
  if (params.phone?.trim()) {
    lines.push(`${ar ? 'الهاتف' : 'Phone'}: ${params.phone.trim()}`);
  }
  if (params.email?.trim()) {
    lines.push(`${ar ? 'البريد الإلكتروني' : 'Email'}: ${params.email.trim()}`);
  }
  if (params.organization?.trim()) {
    lines.push(`${ar ? 'الجهة / الشركة' : 'Organization'}: ${params.organization.trim()}`);
  }
  if (params.city?.trim()) {
    lines.push(`${ar ? 'المدينة' : 'City'}: ${params.city.trim()}`);
  }
  if (params.budget?.trim()) {
    lines.push(`${ar ? 'الميزانية التقديرية' : 'Budget'}: ${params.budget.trim()}`);
  }
  if (params.timeline?.trim()) {
    lines.push(`${ar ? 'الإطار الزمني المتوقع' : 'Expected Timeline'}: ${params.timeline.trim()}`);
  }

  if (params.selections && params.selections.length > 0) {
    for (const sel of params.selections) {
      const lbl = sel.label.trim();
      const val = sel.value.trim();
      if (lbl && val) {
        lines.push(`${lbl}: ${val}`);
      }
    }
  }

  if (params.details?.trim()) {
    lines.push('');
    lines.push(`${ar ? 'وصف المشروع / التفاصيل' : 'Project Description'}:`);
    lines.push(params.details.trim());
  }

  if (params.additionalRequirements?.trim()) {
    lines.push('');
    lines.push(`${ar ? 'متطلبات إضافية' : 'Additional Requirements'}:`);
    lines.push(params.additionalRequirements.trim());
  }

  return lines.join('\n').trim();
}

export function buildWhatsAppUrl(params: WhatsAppRequestParams): string {
  const digits = normalizeWhatsAppDigits(params.whatsappNumber);
  const message = buildWhatsAppMessage(params);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildSimpleWhatsAppUrl(
  whatsappNumber?: string,
  prefill?: string
): string {
  const digits = normalizeWhatsAppDigits(whatsappNumber);
  if (!prefill || !prefill.trim()) {
    return `https://wa.me/${digits}`;
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(prefill.trim())}`;
}

export function buildClientEmailSubject(referenceNumber?: string): string {
  return referenceNumber?.trim()
    ? `New Client Request – ABRAZ (${referenceNumber.trim()})`
    : 'New Client Request – ABRAZ';
}

export function buildClientEmailBody(params: WhatsAppRequestParams): string {
  const extraSelections = (params.selections || [])
    .filter((s) => s.label.trim() && s.value.trim())
    .map((s) => `${s.label.trim()}: ${s.value.trim()}`)
    .join('\n');

  const combinedRequirements = [
    params.additionalRequirements?.trim(),
    extraSelections,
  ]
    .filter(Boolean)
    .join('\n');

  const lines = [
    'Hello ABRAZ Team,',
    '',
    'I would like to submit a new request.',
    '',
    'Client Information:',
    `Full Name: ${params.customerName?.trim() || '—'}`,
    `Phone: ${params.phone?.trim() || '—'}`,
    `Email: ${params.email?.trim() || '—'}`,
  ];

  if (params.organization?.trim()) {
    lines.push(`Organization: ${params.organization.trim()}`);
  }
  if (params.city?.trim()) {
    lines.push(`City: ${params.city.trim()}`);
  }

  lines.push(
    '',
    'Request Information:',
    `Request Type: ${params.requestType?.trim() || '—'}`,
    `Selected Service: ${params.itemName?.trim() || '—'}`,
    `Project Description: ${params.details?.trim() || '—'}`,
    `Additional Requirements: ${combinedRequirements || '—'}`,
    `Budget: ${params.budget?.trim() || '—'}`,
    `Expected Timeline: ${params.timeline?.trim() || '—'}`
  );

  if (params.submissionDate?.trim()) {
    lines.push(`Submission Date: ${params.submissionDate.trim()}`);
  }

  lines.push(
    '',
    `Reference Number: ${params.referenceNumber?.trim() || 'Not assigned yet'}`,
    '',
    'Please contact me to discuss the next steps.',
    '',
    'Best regards.'
  );

  return lines.join('\n');
}

export function buildMailtoUrl(
  params: WhatsAppRequestParams,
  emailAddress: string = ABRAZ_EMAIL
): string {
  const target = (emailAddress || ABRAZ_EMAIL).trim();
  const subject = buildClientEmailSubject(params.referenceNumber);
  const body = buildClientEmailBody(params);
  return `mailto:${target}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

