import type {
  CompanyInfo,
  ContactMessageRecord,
  DocumentPrintTemplateConfig,
  DynamicFormConfig,
  DynamicFormId,
  FileAttachmentMeta,
  FormFieldSchemaItem,
  Language,
  RecruitmentApplication,
  ServiceRequestRecord,
  SiteRequestRecord,
  VoiceMessageAttachment,
} from '../types/platform';

export type SubmissionKind =
  | 'site_request'
  | 'service_request'
  | 'recruitment'
  | 'contact_message';

export interface StructuredFieldRow {
  key: string;
  label: string;
  value: string;
  isMultiline?: boolean;
  isLink?: boolean;
}

export interface StructuredSection {
  id: string;
  title: string;
  rows: StructuredFieldRow[];
}

export interface NormalizedSubmissionReport {
  kind: SubmissionKind;
  referenceNumber: string;
  cleanTitle: string;
  subtitle: string;
  status: string;
  createdAt: string;
  requesterName: string;
  requesterContactSummary: string;
  metaCards: Array<{ label: string; value: string; mono?: boolean }>;
  sections: StructuredSection[];
  attachments: FileAttachmentMeta[];
  voiceMessages: VoiceMessageAttachment[];
  internalNotes?: string;
}

const KEY_LABELS: Record<string, { ar: string; en: string }> = {
  serviceCategory: { ar: 'فئة الخدمة', en: 'Service Category' },
  serviceId: { ar: 'معرف الخدمة', en: 'Service' },
  primaryGoal: { ar: 'الهدف الأساسي', en: 'Primary Goal' },
  currentChallenges: { ar: 'التحديات الحالية', en: 'Current Challenges' },
  targetMarket: { ar: 'السوق / الجمهور المستهدف', en: 'Target Market / Audience' },
  currentTools: { ar: 'الأدوات والأنظمة الحالية', en: 'Current Tools & Systems' },
  successMetrics: { ar: 'مؤشرات النجاح المطلوبة', en: 'Success Metrics' },
  decisionTimeline: { ar: 'جدول اتخاذ القرار', en: 'Decision Timeline' },
  budgetRange: { ar: 'الميزانية التقديرية', en: 'Estimated Budget' },
  timeline: { ar: 'المدة الزمنية المتوقعة', en: 'Expected Timeline' },
  referralSource: { ar: 'كيف تعرفت علينا', en: 'Referral Source' },
  projectNotes: { ar: 'تفاصيل وملاحظات المشروع', en: 'Project Brief & Notes' },
  businessStage: { ar: 'مرحلة النشاط التجاري', en: 'Business Stage' },
  serviceScope: { ar: 'نطاق الخدمة المطلوب', en: 'Service Scope' },
  organizationSize: { ar: 'حجم المؤسسة', en: 'Organization Size' },
  urgencyLevel: { ar: 'درجة الأولوية', en: 'Urgency Level' },
  preferredReplyChannel: { ar: 'قناة الرد المفضلة', en: 'Preferred Reply Channel' },
  mainSpecialization: { ar: 'التخصص الرئيسي', en: 'Main Specialization' },
  additionalSpecializations: { ar: 'التخصصات الإضافية', en: 'Additional Specializations' },
  professionalLevel: { ar: 'المستوى المهني', en: 'Professional Level' },
  yearsOfExperience: { ar: 'سنوات الخبرة', en: 'Years of Experience' },
  workLocationPreference: { ar: 'نمط العمل المفضل', en: 'Work Mode Preference' },
  availability: { ar: 'التفرغ والجاهزية', en: 'Availability' },
  expectedCompensation: { ar: 'التعويض المتوقع', en: 'Expected Compensation' },
  currentJobTitle: { ar: 'المسمى الوظيفي الحالي', en: 'Current Job Title' },
  educationSummary: { ar: 'المؤهل والتعليم', en: 'Education Background' },
  previousWorkSummary: { ar: 'ملخص الخبرات السابقة', en: 'Previous Work Experience' },
  certificationsSummary: { ar: 'الشهادات المهنية', en: 'Certifications' },
  skills: { ar: 'المهارات الأساسية', en: 'Core Skills' },
  bio: { ar: 'النبذة المهنية', en: 'Professional Bio' },
  careerGoals: { ar: 'الأهداف المهنية', en: 'Career Goals' },
  whyJoin: { ar: 'سبب الرغبة بالانضمام', en: 'Motivation to Join' },
  valueContribution: { ar: 'القيمة المضافة المتوقعة', en: 'Expected Value Contribution' },
  desiredProjects: { ar: 'المشاريع المرغوبة', en: 'Desired Projects' },
  differentiator: { ar: 'نقطة التميز', en: 'Key Differentiator' },
  professionalGoals: { ar: 'الأهداف المستقبلية', en: 'Professional Goals' },
  toolsAndSoftware: { ar: 'البرامج والأدوات المتقنة', en: 'Tools & Software' },
  languagesProficiency: { ar: 'اللغات وإجادتها', en: 'Language Proficiency' },
  weeklyHoursAvailable: { ar: 'الساعات الأسبوعية المتاحة', en: 'Weekly Hours Available' },
  message: { ar: 'نص الرسالة', en: 'Message' },
  subject: { ar: 'الموضوع', en: 'Subject' },
  notes: { ar: 'ملاحظات إضافية', en: 'Additional Notes' },
  companyName: { ar: 'الشركة / المؤسسة', en: 'Company / Organization' },
  organization: { ar: 'الجهة / المؤسسة', en: 'Organization' },
  courseId: { ar: 'معرف الدورة', en: 'Course ID' },
  courseTitle: { ar: 'عنوان الدورة', en: 'Course Title' },
  courseTitleAr: { ar: 'عنوان الدورة (عربي)', en: 'Course Title (AR)' },
  courseTitleEn: { ar: 'عنوان الدورة (إنجليزي)', en: 'Course Title (EN)' },
  paymentMethod: { ar: 'طريقة الدفع', en: 'Payment Method' },
  currency: { ar: 'العملة', en: 'Currency' },
  submittedVia: { ar: 'قناة الإرسال', en: 'Submission Channel' },
  gender: { ar: 'الجنس', en: 'Gender' },
  ageRange: { ar: 'الفئة العمرية', en: 'Age Range' },
  dateOfBirth: { ar: 'تاريخ الميلاد', en: 'Date of Birth' },
  address: { ar: 'العنوان', en: 'Address' },
  country: { ar: 'الدولة', en: 'Country' },
  city: { ar: 'المدينة', en: 'City' },
  phone: { ar: 'رقم الهاتف', en: 'Phone' },
  whatsapp: { ar: 'واتساب', en: 'WhatsApp' },
  email: { ar: 'البريد الإلكتروني', en: 'Email' },
  websiteUrl: { ar: 'الموقع الإلكتروني', en: 'Website' },
  instagramUrl: { ar: 'إنستغرام', en: 'Instagram' },
  linkedinUrl: { ar: 'لينكدإن', en: 'LinkedIn' },
  facebookUrl: { ar: 'فيسبوك', en: 'Facebook' },
  xUrl: { ar: 'منصة X', en: 'X (Twitter)' },
  tiktokUrl: { ar: 'تيك توك', en: 'TikTok' },
  whatsappChannelUrl: { ar: 'قناة واتساب', en: 'WhatsApp Channel' },
  summaryText: { ar: 'ملخص الطلب', en: 'Request Summary' },
};

const HIDDEN_INTERNAL_KEYS = new Set([
  'generatedMessage',
  'rawPayload',
  'adminNotes',
  'internalNotes',
  'consentSnapshot',
  'deviceInfo',
  'voiceMessages',
  'attachments',
]);

function humanizeKey(
  rawKey: string,
  lang: Language,
  schemaSnapshot?: FormFieldSchemaItem[],
  formConfig?: DynamicFormConfig
): string {
  const fromSnapshot = schemaSnapshot?.find((f) => f.key === rawKey);
  if (fromSnapshot) {
    return lang === 'ar' ? fromSnapshot.labelAr : fromSnapshot.labelEn;
  }
  const fromConfig = formConfig?.fields?.find((f) => f.key === rawKey);
  if (fromConfig) {
    return lang === 'ar' ? fromConfig.labelAr : fromConfig.labelEn;
  }
  const dict = KEY_LABELS[rawKey];
  if (dict) {
    return lang === 'ar' ? dict.ar : dict.en;
  }
  return rawKey
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatFieldValue(val: unknown, lang: Language): string {
  if (val === undefined || val === null || val === '') return '';
  if (typeof val === 'boolean') return val ? (lang === 'ar' ? 'نعم' : 'Yes') : lang === 'ar' ? 'لا' : 'No';
  if (Array.isArray(val)) {
    return val
      .map((item) => (typeof item === 'object' ? flattenObjectInline(item, lang) : String(item)))
      .filter(Boolean)
      .join(' · ');
  }
  if (typeof val === 'object') {
    return flattenObjectInline(val as Record<string, unknown>, lang);
  }
  return String(val).trim();
}

function flattenObjectInline(obj: unknown, lang: Language): string {
  if (!obj || typeof obj !== 'object') return String(obj ?? '');
  return Object.entries(obj as Record<string, unknown>)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${humanizeKey(k, lang)}: ${formatFieldValue(v, lang)}`)
    .join(' | ');
}

function parseLegacyGeneratedMessage(text?: string): Array<{ key: string; value: string }> {
  if (!text || typeof text !== 'string') return [];
  const rows: Array<{ key: string; value: string }> = [];
  const lines = text.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('---') || line.startsWith('===')) continue;
    const cleaned = line.replace(/^[-•*]\s*/, '');
    const colonIdx = cleaned.indexOf(':');
    if (colonIdx > 1 && colonIdx < 48) {
      const k = cleaned.slice(0, colonIdx).trim();
      const v = cleaned.slice(colonIdx + 1).trim();
      if (v) {
        rows.push({ key: k, value: v });
      }
    } else if (cleaned.length > 0) {
      rows.push({ key: 'note', value: cleaned });
    }
  }
  return rows;
}

function formatDateReadable(iso?: string, lang: Language = 'ar'): string {
  if (!iso) return '—';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return iso;
  try {
    return new Date(ts).toLocaleString(lang === 'ar' ? 'ar-IQ' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}

export function normalizeSubmissionData(
  record:
    | SiteRequestRecord
    | ServiceRequestRecord
    | RecruitmentApplication
    | ContactMessageRecord,
  kind: SubmissionKind,
  lang: Language,
  options?: {
    dynamicForms?: Partial<Record<DynamicFormId, DynamicFormConfig>>;
    includeInternalNotes?: boolean;
  }
): NormalizedSubmissionReport {
  const ar = lang === 'ar';
  const includeInternal = Boolean(options?.includeInternalNotes);

  if (kind === 'site_request') {
    const r = record as SiteRequestRecord;
    const formId: DynamicFormId | undefined =
      r.requestType === 'service_request' || r.requestType === 'quote_request'
        ? 'service_request'
        : r.requestType === 'contact_message'
        ? 'contact'
        : r.requestType === 'recruitment'
        ? 'join_us'
        : undefined;
    const formCfg = formId ? options?.dynamicForms?.[formId] : undefined;

    const detailsRows: StructuredFieldRow[] = [];
    const nestedObjectSections: StructuredSection[] = [];
    const detailsObj = r.details || {};

    for (const [k, v] of Object.entries(detailsObj)) {
      if (HIDDEN_INTERNAL_KEYS.has(k) || v === undefined || v === null || v === '') continue;
      if (typeof v === 'object' && !Array.isArray(v)) {
        const subRows: StructuredFieldRow[] = [];
        for (const [subK, subV] of Object.entries(v as Record<string, unknown>)) {
          if (HIDDEN_INTERNAL_KEYS.has(subK)) continue;
          const formatted = formatFieldValue(subV, lang);
          if (!formatted) continue;
          subRows.push({
            key: subK,
            label: humanizeKey(subK, lang, r.formSchemaSnapshot, formCfg),
            value: formatted,
            isMultiline: formatted.length > 90 || formatted.includes('\n'),
            isLink: /^https?:\/\//i.test(formatted),
          });
        }
        if (subRows.length > 0) {
          nestedObjectSections.push({
            id: `nested-${k}`,
            title: humanizeKey(k, lang, r.formSchemaSnapshot, formCfg),
            rows: subRows,
          });
        }
      } else {
        const formatted = formatFieldValue(v, lang);
        if (!formatted) continue;
        detailsRows.push({
          key: k,
          label: humanizeKey(k, lang, r.formSchemaSnapshot, formCfg),
          value: formatted,
          isMultiline: formatted.length > 90 || formatted.includes('\n'),
          isLink: /^https?:\/\//i.test(formatted),
        });
      }
    }

    if (detailsRows.length === 0 && typeof detailsObj.generatedMessage === 'string') {
      const parsed = parseLegacyGeneratedMessage(detailsObj.generatedMessage);
      for (const item of parsed) {
        detailsRows.push({
          key: item.key,
          label: item.key === 'note' ? (ar ? 'تفصيل' : 'Detail') : humanizeKey(item.key, lang),
          value: item.value,
          isMultiline: item.value.length > 90,
        });
      }
    }

    const clientRows: StructuredFieldRow[] = [
      { key: 'requesterName', label: ar ? 'الاسم الكامل' : 'Full Name', value: r.requesterName || '—' },
      r.contactInfo?.companyName
        ? { key: 'companyName', label: ar ? 'الشركة / الجهة' : 'Company', value: r.contactInfo.companyName }
        : null,
      r.contactInfo?.email
        ? { key: 'email', label: ar ? 'البريد الإلكتروني' : 'Email', value: r.contactInfo.email }
        : null,
      r.contactInfo?.phone
        ? { key: 'phone', label: ar ? 'رقم الهاتف' : 'Phone', value: r.contactInfo.phone }
        : null,
      r.contactInfo?.whatsapp
        ? { key: 'whatsapp', label: ar ? 'واتساب' : 'WhatsApp', value: r.contactInfo.whatsapp }
        : null,
      r.contactInfo?.city || r.contactInfo?.country
        ? {
            key: 'location',
            label: ar ? 'الموقع' : 'Location',
            value: [r.contactInfo?.city, r.contactInfo?.country].filter(Boolean).join(', '),
          }
        : null,
      r.contactInfo?.preferredContact
        ? {
            key: 'preferredContact',
            label: ar ? 'قناة التواصل المفضلة' : 'Preferred Channel',
            value: r.contactInfo.preferredContact,
          }
        : null,
    ].filter((row): row is StructuredFieldRow => Boolean(row && row.value));

    const sections: StructuredSection[] = [
      { id: 'client', title: ar ? 'بيانات مقدم الطلب' : 'Requester Profile', rows: clientRows },
      ...(detailsRows.length > 0
        ? [{ id: 'details', title: ar ? 'تفاصيل الطلب والنموذج' : 'Submission Details', rows: detailsRows }]
        : []),
      ...nestedObjectSections,
    ];

    if (r.paymentRequired || r.paymentReceiptUrl) {
      sections.push({
        id: 'payment',
        title: ar ? 'البيانات المالية والدفع' : 'Payment & Billing',
        rows: [
          {
            key: 'paymentAmount',
            label: ar ? 'المبلغ' : 'Amount',
            value: `${r.paymentAmount ?? '—'} ${r.paymentCurrency || ''}`.trim(),
          },
          { key: 'paymentStatus', label: ar ? 'حالة الدفع' : 'Payment Status', value: r.paymentStatus },
          ...(r.paymentMethod
            ? [{ key: 'paymentMethod', label: ar ? 'البوابة' : 'Method', value: String(r.paymentMethod) }]
            : []),
          ...(r.paymentSenderReference
            ? [{ key: 'paymentRef', label: ar ? 'مرجع التحويل' : 'Transfer Reference', value: r.paymentSenderReference }]
            : []),
        ],
      });
    }

    if (includeInternal && (r.deviceInfo?.deviceType || r.approxLocation)) {
      const telemetryRows: StructuredFieldRow[] = [];
      if (r.deviceInfo?.deviceType) {
        telemetryRows.push({
          key: 'device',
          label: ar ? 'الجهاز والمتصفح' : 'Device & Browser',
          value: [r.deviceInfo.deviceType, r.deviceInfo.osName, r.deviceInfo.browserName].filter(Boolean).join(' · '),
        });
      }
      if (r.deviceInfo?.trafficSource) {
        telemetryRows.push({
          key: 'trafficSource',
          label: ar ? 'مصدر الزيارة' : 'Traffic Source',
          value: r.deviceInfo.trafficSource,
        });
      }
      if (r.approxLocation) {
        telemetryRows.push({
          key: 'approxLocation',
          label: ar ? 'الموقع التقريبي (بموافقة)' : 'Approx. Location (Opt-in)',
          value:
            r.approxLocation.label ||
            [r.approxLocation.city, r.approxLocation.country].filter(Boolean).join(', ') ||
            `${r.approxLocation.lat}, ${r.approxLocation.lng}`,
        });
      }
      sections.push({
        id: 'attribution',
        title: ar ? 'المصدر والبيانات التقنية' : 'Attribution & Context',
        rows: telemetryRows,
      });
    }

    return {
      kind,
      referenceNumber: r.requestNumber,
      cleanTitle: r.title || (ar ? 'طلب خدمة / تواصل' : 'Platform Submission'),
      subtitle: `${r.requestType} · ${formatDateReadable(r.createdAt, lang)}`,
      status: r.status,
      createdAt: r.createdAt,
      requesterName: r.requesterName,
      requesterContactSummary: [r.contactInfo?.email, r.contactInfo?.phone].filter(Boolean).join(' · '),
      metaCards: [
        { label: ar ? 'رقم المرجع' : 'Reference #', value: r.requestNumber, mono: true },
        { label: ar ? 'نوع الطلب' : 'Type', value: r.requestType },
        { label: ar ? 'الحالة' : 'Status', value: r.status },
        { label: ar ? 'تاريخ التقديم' : 'Submitted', value: formatDateReadable(r.createdAt, lang) },
      ],
      sections,
      attachments: r.attachments || [],
      voiceMessages: r.voiceMessages || [],
      internalNotes: includeInternal ? r.adminNotes || undefined : undefined,
    };
  }

  if (kind === 'service_request') {
    const r = record as ServiceRequestRecord;
    const formCfg = options?.dynamicForms?.service_request;
    const dynamicRows: StructuredFieldRow[] = Object.entries(r.dynamicDetails || {})
      .map(([k, v]): StructuredFieldRow | null => {
        const val = formatFieldValue(v, lang);
        if (!val) return null;
        return {
          key: k,
          label: humanizeKey(k, lang, undefined, formCfg),
          value: val,
          isMultiline: val.length > 90 || val.includes('\n'),
        };
      })
      .filter((row): row is StructuredFieldRow => row !== null);

    if (dynamicRows.length === 0 && r.generatedMessage) {
      for (const item of parseLegacyGeneratedMessage(r.generatedMessage)) {
        dynamicRows.push({
          key: item.key,
          label: item.key === 'note' ? (ar ? 'بند' : 'Detail') : humanizeKey(item.key, lang),
          value: item.value,
          isMultiline: item.value.length > 90,
        });
      }
    }

    const socialRows: StructuredFieldRow[] = [
      { key: 'websiteUrl', label: ar ? 'الموقع الإلكتروني' : 'Website', value: r.customer.websiteUrl || '', isLink: true },
      { key: 'instagramUrl', label: 'Instagram', value: r.customer.instagramUrl || '', isLink: true },
      { key: 'linkedinUrl', label: 'LinkedIn', value: r.customer.linkedinUrl || '', isLink: true },
      { key: 'xUrl', label: 'X', value: r.customer.xUrl || '', isLink: true },
      { key: 'facebookUrl', label: 'Facebook', value: r.customer.facebookUrl || '', isLink: true },
      { key: 'tiktokUrl', label: 'TikTok', value: r.customer.tiktokUrl || '', isLink: true },
      { key: 'whatsappChannelUrl', label: ar ? 'قناة واتساب' : 'WhatsApp Channel', value: r.customer.whatsappChannelUrl || '', isLink: true },
    ].filter((row) => Boolean(row.value));

    const customerRows: StructuredFieldRow[] = [
      { key: 'fullName', label: ar ? 'الاسم الكامل' : 'Full Name', value: r.customer.fullName },
      ...(r.customer.companyName
        ? [{ key: 'companyName', label: ar ? 'الشركة / المؤسسة' : 'Company', value: r.customer.companyName }]
        : []),
      ...(r.customer.email
        ? [{ key: 'email', label: ar ? 'البريد الإلكتروني' : 'Email', value: r.customer.email }]
        : []),
      { key: 'phone', label: ar ? 'الهاتف' : 'Phone', value: r.customer.phone },
      ...(r.customer.whatsapp
        ? [{ key: 'whatsapp', label: ar ? 'واتساب' : 'WhatsApp', value: r.customer.whatsapp }]
        : []),
      {
        key: 'location',
        label: ar ? 'المدينة والدولة' : 'City & Country',
        value: [r.customer.city, r.customer.country].filter(Boolean).join(', '),
      },
      {
        key: 'preferredContact',
        label: ar ? 'قناة التواصل المفضلة' : 'Preferred Contact',
        value: r.customer.preferredContact,
      },
    ];

    const sections: StructuredSection[] = [
      {
        id: 'customer',
        title: ar ? 'معلومات العميل' : 'Client Information',
        rows: customerRows,
      },
      ...(dynamicRows.length > 0
        ? [{ id: 'scope', title: ar ? 'تفاصيل الخدمة ونطاق العمل' : 'Service Scope & Requirements', rows: dynamicRows }]
        : []),
      ...(socialRows.length > 0
        ? [{ id: 'social', title: ar ? 'الروابط الرقمية للعميل' : 'Client Digital Presence', rows: socialRows }]
        : []),
    ];

    return {
      kind,
      referenceNumber: r.id,
      cleanTitle: `${r.serviceCategory} — ${r.customer.fullName}`,
      subtitle: `${r.submittedVia} · ${formatDateReadable(r.createdAt, lang)}`,
      status: r.status,
      createdAt: r.createdAt,
      requesterName: r.customer.fullName,
      requesterContactSummary: [r.customer.email, r.customer.phone].filter(Boolean).join(' · '),
      metaCards: [
        { label: ar ? 'الخدمة' : 'Category', value: r.serviceCategory },
        { label: ar ? 'القناة' : 'Via', value: r.submittedVia },
        { label: ar ? 'الحالة' : 'Status', value: r.status },
        { label: ar ? 'التاريخ' : 'Submitted', value: formatDateReadable(r.createdAt, lang) },
      ],
      sections,
      attachments: (r.attachmentUrls || []).map((url, idx) => ({
        name: url.split('/').pop() || `Attachment ${idx + 1}`,
        url,
      })),
      voiceMessages: r.voiceMessages || [],
      internalNotes: includeInternal ? r.internalNotes || undefined : undefined,
    };
  }

  if (kind === 'recruitment') {
    const a = record as RecruitmentApplication;
    const attachments: FileAttachmentMeta[] = [];
    if (a.attachments?.cvUrl) {
      attachments.push({ name: a.attachments.cvFileName || 'CV / Resume', url: a.attachments.cvUrl });
    }
    if (a.attachments?.portfolioUrl) {
      attachments.push({ name: ar ? 'ملف الأعمال' : 'Portfolio Link', url: a.attachments.portfolioUrl });
    }
    (a.attachments?.certificatesUrls || []).forEach((u, i) =>
      attachments.push({ name: `${ar ? 'شهادة' : 'Certificate'} ${i + 1}`, url: u })
    );
    (a.attachments?.workSampleUrls || []).forEach((u, i) =>
      attachments.push({ name: `${ar ? 'نموذج عمل' : 'Work Sample'} ${i + 1}`, url: u })
    );

    const sections: StructuredSection[] = [
      {
        id: 'candidate',
        title: ar ? 'البيانات الشخصية والتواصل' : 'Candidate Profile',
        rows: [
          { key: 'fullName', label: ar ? 'الاسم' : 'Name', value: `${a.fullNameAr} / ${a.fullNameEn}` },
          { key: 'email', label: ar ? 'البريد الإلكتروني' : 'Email', value: a.email },
          { key: 'phone', label: ar ? 'الهاتف' : 'Phone', value: a.phone },
          ...(a.whatsapp ? [{ key: 'whatsapp', label: ar ? 'واتساب' : 'WhatsApp', value: a.whatsapp }] : []),
          { key: 'location', label: ar ? 'الموقع' : 'Location', value: `${a.city}, ${a.country}` },
          { key: 'currentJobTitle', label: ar ? 'المسمى الحالي' : 'Current Role', value: a.currentJobTitle },
          { key: 'mainSpecialization', label: ar ? 'التخصص الرئيسي' : 'Primary Specialization', value: a.mainSpecialization },
          {
            key: 'experience',
            label: ar ? 'المستوى وسنوات الخبرة' : 'Level & Experience',
            value: `${a.professionalLevel} · ${a.yearsOfExperience} ${ar ? 'سنة' : 'yrs'}`,
          },
          { key: 'workMode', label: ar ? 'نمط العمل' : 'Work Mode', value: a.workLocationPreference },
          { key: 'availability', label: ar ? 'التفرغ' : 'Availability', value: a.availability },
        ],
      },
      {
        id: 'background',
        title: ar ? 'الخلفية الأكاديمية والمهنية' : 'Academic & Professional Background',
        rows: [
          ...(a.educationSummary
            ? [{ key: 'educationSummary', label: ar ? 'التعليم' : 'Education', value: a.educationSummary, isMultiline: true }]
            : []),
          ...(a.previousWorkSummary
            ? [{ key: 'previousWorkSummary', label: ar ? 'الخبرات السابقة' : 'Previous Work', value: a.previousWorkSummary, isMultiline: true }]
            : []),
          ...(a.skills?.length
            ? [{ key: 'skills', label: ar ? 'المهارات' : 'Skills', value: a.skills.join(' · ') }]
            : []),
          ...(a.certificationsSummary
            ? [{ key: 'certificationsSummary', label: ar ? 'الشهادات' : 'Certifications', value: a.certificationsSummary, isMultiline: true }]
            : []),
          ...(a.bio
            ? [{ key: 'bio', label: ar ? 'النبذة' : 'Bio', value: a.bio, isMultiline: true }]
            : []),
        ],
      },
      {
        id: 'answers',
        title: ar ? 'الإجابات التفصيلية' : 'Qualification Answers',
        rows: Object.entries(a.answers || {})
          .map(([k, v]): StructuredFieldRow | null =>
            v
              ? {
                  key: k,
                  label: humanizeKey(k, lang),
                  value: String(v),
                  isMultiline: String(v).length > 80,
                }
              : null
          )
          .filter((row): row is StructuredFieldRow => row !== null),
      },
    ];

    return {
      kind,
      referenceNumber: a.id,
      cleanTitle: ar ? `${a.fullNameAr || a.fullNameEn} — ${a.mainSpecialization}` : `${a.fullNameEn} — ${a.mainSpecialization}`,
      subtitle: `${a.professionalLevel} · ${formatDateReadable(a.createdAt, lang)}`,
      status: a.status,
      createdAt: a.createdAt,
      requesterName: a.fullNameAr || a.fullNameEn,
      requesterContactSummary: [a.email, a.phone].filter(Boolean).join(' · '),
      metaCards: [
        { label: ar ? 'التخصص' : 'Specialization', value: a.mainSpecialization },
        { label: ar ? 'الخبرة' : 'Experience', value: `${a.yearsOfExperience} ${ar ? 'سنة' : 'yrs'}` },
        { label: ar ? 'الحالة' : 'Status', value: a.status },
        { label: ar ? 'التاريخ' : 'Submitted', value: formatDateReadable(a.createdAt, lang) },
      ],
      sections,
      attachments,
      voiceMessages: a.voiceMessages || [],
      internalNotes:
        includeInternal && a.internalNotes?.length
          ? a.internalNotes.map((n) => `${n.author}: ${n.text}`).join('\n')
          : undefined,
    };
  }

  // contact_message
  const m = record as ContactMessageRecord;
  return {
    kind,
    referenceNumber: m.id,
    cleanTitle: m.subject,
    subtitle: `${m.fullName} · ${formatDateReadable(m.createdAt, lang)}`,
    status: m.status,
    createdAt: m.createdAt,
    requesterName: m.fullName,
    requesterContactSummary: [m.email, m.phone].filter(Boolean).join(' · '),
    metaCards: [
      { label: ar ? 'المرسل' : 'Sender', value: m.fullName },
      { label: ar ? 'البريد' : 'Email', value: m.email },
      { label: ar ? 'الحالة' : 'Status', value: m.status },
      { label: ar ? 'التاريخ' : 'Submitted', value: formatDateReadable(m.createdAt, lang) },
    ],
    sections: [
      {
        id: 'contact_msg',
        title: ar ? 'تفاصيل الرسالة' : 'Message Details',
        rows: [
          { key: 'subject', label: ar ? 'الموضوع' : 'Subject', value: m.subject },
          { key: 'message', label: ar ? 'نص الرسالة' : 'Message', value: m.message, isMultiline: true },
        ],
      },
    ],
    attachments: m.attachments || [],
    voiceMessages: m.voiceMessages || [],
    internalNotes: includeInternal ? m.adminReplyNote || undefined : undefined,
  };
}

export function buildStructuredPlainTextReport(
  normalized: NormalizedSubmissionReport,
  lang: Language,
  options?: { includeInternalNotes?: boolean }
): string {
  const ar = lang === 'ar';
  const lines: string[] = [];
  lines.push(`ABRAZ+ | ${normalized.cleanTitle}`);
  lines.push(`${ar ? 'المرجع' : 'Reference'}: ${normalized.referenceNumber}`);
  lines.push(`${ar ? 'التاريخ' : 'Date'}: ${formatDateReadable(normalized.createdAt, lang)}`);
  lines.push('');

  for (const sec of normalized.sections) {
    if (sec.rows.length === 0) continue;
    lines.push(`══ ${sec.title} ══`);
    for (const row of sec.rows) {
      lines.push(`• ${row.label}: ${row.value}`);
    }
    lines.push('');
  }

  if (normalized.attachments.length > 0) {
    lines.push(`══ ${ar ? 'المرفقات' : 'Attachments'} ══`);
    normalized.attachments.forEach((att, idx) => {
      const target = att.shareUrl ? `${window.location.origin}${att.shareUrl}` : att.url;
      lines.push(`${idx + 1}. ${att.name}: ${target}`);
    });
    lines.push('');
  }

  if (normalized.voiceMessages.length > 0) {
    lines.push(`══ ${ar ? 'الرسائل الصوتية' : 'Voice Messages'} ══`);
    normalized.voiceMessages.forEach((vm, idx) => {
      const target = vm.shareUrl ? `${window.location.origin}${vm.shareUrl}` : vm.url;
      lines.push(`${idx + 1}. ${vm.name} (${vm.durationSeconds}s): ${target}`);
    });
    lines.push('');
  }

  if (options?.includeInternalNotes && normalized.internalNotes) {
    lines.push(`══ ${ar ? 'ملاحظات الإدارة' : 'Admin Notes'} ══`);
    lines.push(normalized.internalNotes);
  }

  return lines.join('\n').trim();
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildStructuredHtmlReport(
  normalized: NormalizedSubmissionReport,
  lang: Language,
  options?: {
    template?: DocumentPrintTemplateConfig;
    company?: CompanyInfo;
    includeInternalNotes?: boolean;
  }
): string {
  const ar = lang === 'ar';
  const tpl = options?.template;
  const accent = tpl?.accentColorHex || '#06B6D4';
  const dir = ar ? 'rtl' : 'ltr';

  const sectionHtml = normalized.sections
    .filter((s) => s.rows.length > 0)
    .map(
      (sec) => `
      <div style="margin-bottom:16px;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;">
        <div style="background:#f1f5f9;padding:8px 12px;font-weight:700;font-size:13px;border-bottom:1px solid #cbd5e1;color:#0f172a;">
          ${escapeHtml(sec.title)}
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:12px;">
          <tbody>
            ${sec.rows
              .map(
                (row) => `
              <tr>
                <td style="width:32%;padding:7px 12px;border-bottom:1px solid #e2e8f0;background:#f8fafc;font-weight:600;color:#334155;vertical-align:top;">
                  ${escapeHtml(row.label)}
                </td>
                <td style="padding:7px 12px;border-bottom:1px solid #e2e8f0;color:#0f172a;white-space:pre-wrap;vertical-align:top;">
                  ${escapeHtml(row.value)}
                </td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>`
    )
    .join('');

  const notesHtml =
    options?.includeInternalNotes && normalized.internalNotes
      ? `<div style="margin-top:14px;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;background:#fffbeb;">
           <strong>${escapeHtml(ar ? 'ملاحظات الإدارة' : 'Internal Notes')}:</strong>
           <div style="margin-top:4px;white-space:pre-wrap;">${escapeHtml(normalized.internalNotes)}</div>
         </div>`
      : '';

  return `<div dir="${dir}" style="font-family:'IBM Plex Sans Arabic','Tajawal','DM Sans',system-ui,sans-serif;color:#0f172a;line-height:1.6;">
    <div style="border-bottom:3px solid ${escapeHtml(accent)};padding-bottom:10px;margin-bottom:16px;">
      <div style="font-size:11px;color:#64748b;">${escapeHtml(
        ar ? tpl?.headerTitleAr || 'مؤسسة الأبرز للحلول الإدارية والرقمية' : tpl?.headerTitleEn || 'ABRAZ+ Enterprise Solutions'
      )}</div>
      <h2 style="margin:4px 0 0;font-size:17px;">${escapeHtml(normalized.cleanTitle)}</h2>
      <div style="font-size:12px;color:#475569;margin-top:2px;">${escapeHtml(normalized.referenceNumber)} · ${escapeHtml(
    formatDateReadable(normalized.createdAt, lang)
  )}</div>
    </div>
    ${sectionHtml}
    ${notesHtml}
  </div>`;
}

export async function copyFormattedSubmissionToClipboard(
  normalized: NormalizedSubmissionReport,
  lang: Language,
  options?: {
    template?: DocumentPrintTemplateConfig;
    company?: CompanyInfo;
    includeInternalNotes?: boolean;
  }
): Promise<void> {
  const plainText = buildStructuredPlainTextReport(normalized, lang, {
    includeInternalNotes: options?.includeInternalNotes,
  });
  const html = buildStructuredHtmlReport(normalized, lang, options);

  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/plain': new Blob([plainText], { type: 'text/plain' }),
          'text/html': new Blob([html], { type: 'text/html' }),
        }),
      ]);
      return;
    } catch {
      // fallback to plain text below
    }
  }
  await navigator.clipboard.writeText(plainText);
}
