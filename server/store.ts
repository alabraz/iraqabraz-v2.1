import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type {
  CompanyInfo,
  HomepageContent,
  ServiceItem,
  SystemProduct,
  PortfolioProject,
  PricingPackage,
  PricingSettings,
  TeamMember,
  LibraryCategory,
  LibraryItem,
  RecruitmentApplication,
  ServiceRequestRecord,
  ContactMessageRecord,
  TestimonialItem,
  ActivityLogItem,
  NotificationItem,
  AnalyticsSummary,
  PlatformPublicBootstrap,
  AdminRole,
  CourseItem,
  CourseEnrollmentRecord,
  PaymentMethodConfig,
  SiteRequestRecord,
  SiteRequestStatus,
  SiteRequestType,
  PaymentStatus,
  TeamWorkItem,
  CookieConsentPreferences,
  ConsentStatus,
  VisitorProfileSummary,
  VisitorLogRecord,
  PushSubscriptionRecord,
  ClientNotificationItem,
  ApproxLocation,
  SocialPlatformDefinition,
  DynamicFormConfig,
  DynamicFormId,
  DocumentPrintTemplateConfig,
  RbacRoleDefinition,
  CookieBannerConfig,
  ConsentHistoryItem,
  PrivacyDataRequest,
  BrandSettings,
  DocumentRecord,
  DocumentTemplateRecord,
  DocumentRevisionRecord,
  DocumentSettings,
  PortfolioClientRecord,
  BrandIdentityRecord,
  PortfolioAssetRecord,
  StrategicServiceCategory,
  MethodologyStage,
  ContentCategoryRecord,
  ArticleRecord,
  DigitalProductRecord,
  DataAuditLogRecord,
  ContentSocialLinkRecord,
} from '../src/types/platform.ts';
import {
  normalizeSocialPlatform,
  validateAndNormalizeExternalUrl,
  dedupeContentSocialLinks,
} from '../src/utils/contentSocialLinks.ts';
import { computePortfolioStats } from '../src/utils/portfolioMath.ts';
import type { CorporateExperienceConfig } from '../src/types/corporateExperience.ts';
import {
  createDefaultCorporateExperience,
  normalizeCorporateExperience,
} from '../src/utils/corporateExperience.ts';
import {
  createDefaultArticles,
  createDefaultContentCategories,
  createDefaultDigitalProducts,
  createDefaultMethodologyStages,
  createDefaultServiceCategories,
  enrichServiceRecord,
} from './architectureDefaults.ts';
import type { StoredAdminRecord, StoredTeamAccount, StoredClientAccount } from './auth.ts';
import {
  SEED_COMPANY,
  SEED_HOMEPAGE,
  SEED_SERVICES,
  SEED_SYSTEMS,
  SEED_PORTFOLIO,
  SEED_PRICING_PACKAGES,
  SEED_PRICING_SETTINGS,
  SEED_TEAM,
  SEED_LIBRARY_CATEGORIES,
  SEED_LIBRARY_ITEMS,
  SEED_COURSES,
} from './seedData.ts';

export interface StoredSiteRequestRecord extends SiteRequestRecord {
  proofUploadToken?: string;
}

export interface SharedMediaTokenRecord {
  token: string;
  fileUrl: string;
  fileName: string;
  mimeType: string;
  size: number;
  createdAt: string;
}

export interface PlatformDatabase {
  company: CompanyInfo;
  homepage: HomepageContent;
  services: ServiceItem[];
  systems: SystemProduct[];
  portfolio: PortfolioProject[];
  portfolioClients: PortfolioClientRecord[];
  brandIdentities: BrandIdentityRecord[];
  portfolioAssets: PortfolioAssetRecord[];
  serviceCategories: StrategicServiceCategory[];
  methodologyStages: MethodologyStage[];
  contentCategories: ContentCategoryRecord[];
  articles: ArticleRecord[];
  digitalProducts: DigitalProductRecord[];
  dataAuditLogs: DataAuditLogRecord[];
  corporateExperience?: CorporateExperienceConfig;
  pricingPackages: PricingPackage[];
  pricingSettings: PricingSettings;
  team: TeamMember[];
  teamWorks: TeamWorkItem[];
  courses: CourseItem[];
  courseEnrollments: CourseEnrollmentRecord[];
  libraryCategories: LibraryCategory[];
  libraryItems: LibraryItem[];
  recruitmentApplications: RecruitmentApplication[];
  serviceRequests: ServiceRequestRecord[];
  contactMessages: ContactMessageRecord[];
  siteRequests: StoredSiteRequestRecord[];
  paymentMethods: PaymentMethodConfig[];
  testimonials: TestimonialItem[];
  adminUsers: StoredAdminRecord[];
  teamAccounts: StoredTeamAccount[];
  clients: StoredClientAccount[];
  consentRecords: CookieConsentPreferences[];
  consentHistory: ConsentHistoryItem[];
  privacyRequests: PrivacyDataRequest[];
  visitorProfiles: VisitorProfileSummary[];
  visitorLogs: VisitorLogRecord[];
  pushSubscriptions: PushSubscriptionRecord[];
  clientNotifications: ClientNotificationItem[];
  socialPlatforms: SocialPlatformDefinition[];
  contentSocialLinks: ContentSocialLinkRecord[];
  dynamicForms: Record<DynamicFormId, DynamicFormConfig>;
  documentTemplate: DocumentPrintTemplateConfig;
  brandSettings: BrandSettings;
  documents: DocumentRecord[];
  documentTemplates: DocumentTemplateRecord[];
  documentRevisions: DocumentRevisionRecord[];
  documentSettings: DocumentSettings;
  rbacRoles: RbacRoleDefinition[];
  cookieBannerConfig: CookieBannerConfig;
  sharedMediaTokens: SharedMediaTokenRecord[];
  activityLogs: ActivityLogItem[];
  notifications: NotificationItem[];
  analytics: AnalyticsSummary;
}

export function createDefaultBrandSettings(): BrandSettings {
  return {
    version: 2,
    primaryLogoUrl: '/assets/brand/abraz-mark-dark-v2.png',
    darkLogoUrl: '/assets/brand/abraz-mark-dark-v2.png',
    lightLogoUrl: '/assets/brand/abraz-mark-light-v2.png',
    faviconUrl: '/favicon-v2.png',
    pwaIconUrl: '/pwa-512x512-v2.png',
    ogImageUrl: '/assets/brand/og-abraz-v2.png',
    updatedAt: new Date().toISOString(),
    updatedBy: 'system',
    history: [
      {
        id: 'brand-v2-official',
        slot: 'dark',
        url: '/assets/brand/abraz-mark-dark-v2.png',
        fileName: 'abraz-mark-dark-v2.png',
        mimeType: 'image/png',
        sizeBytes: 18842,
        width: 512,
        height: 512,
        aspectRatio: 1,
        uploadedAt: '2026-12-19T00:00:00.000Z',
        uploadedBy: 'system',
        note: 'Official ABRAZ Logo (Dark Surface v2)',
      },
      {
        id: 'brand-v2-official-light',
        slot: 'light',
        url: '/assets/brand/abraz-mark-light-v2.png',
        fileName: 'abraz-mark-light-v2.png',
        mimeType: 'image/png',
        sizeBytes: 19488,
        width: 512,
        height: 512,
        aspectRatio: 1,
        uploadedAt: '2026-12-19T00:00:00.000Z',
        uploadedBy: 'system',
        note: 'Official ABRAZ Logo (Light Surface v2)',
      },
    ],
  };
}

export function createDefaultDocumentSettings(): DocumentSettings {
  return {
    numberPrefix: 'ABRAZ',
    defaultCurrency: 'IQD',
    defaultIssuerName: 'الأبرز | ABRAZ',
    defaultIssuerDetails: 'بغداد، العراق · admin@iraqabraz.com · 07809858673',
    defaultFooterText: 'iraqabraz.com  |  admin@iraqabraz.com  |  07809858673',
    defaultAccentColor: '#0F4C81',
    defaultPageSettings: {
      pageSize: 'A4',
      orientation: 'portrait',
      direction: 'rtl',
      marginTopMm: 16,
      marginRightMm: 16,
      marginBottomMm: 18,
      marginLeftMm: 16,
      fontSizePt: 10,
      fontFamily: 'NotoSansArabic',
      accentColor: '#0F4C81',
      showLogo: true,
      showHeader: true,
      showFooter: true,
      showPageNumbers: true,
      headerTitle: 'الأبرز | ABRAZ',
      headerSubtitle: 'للحلول الإدارية والمالية والتقنية وتطوير الأعمال',
      footerText: 'iraqabraz.com  |  admin@iraqabraz.com  |  07809858673',
    },
  };
}

export function createDefaultDocumentTemplates(): DocumentTemplateRecord[] {
  const now = new Date().toISOString();
  const basePage = createDefaultDocumentSettings().defaultPageSettings;
  return [
    {
      id: 'tpl-official-letter',
      nameAr: 'قالب كتاب رسمي — الأبرز',
      nameEn: 'ABRAZ Official Letterhead',
      documentType: 'official_letter',
      descriptionAr: 'ترويسة رسمية قياسية للكتب والمخاطبات الإدارية المعتمدة.',
      descriptionEn: 'Standard executive letterhead for formal correspondence.',
      isDefault: true,
      pageSettings: { ...basePage },
      issuerName: 'الأبرز | ABRAZ',
      issuerDetails: 'بغداد، العراق · admin@iraqabraz.com · 07809858673',
      defaultIntroText: 'تحية طيبة وبعد،',
      defaultNotesTerms: 'وتفضلوا بقبول فائق الاحترام والتقدير.',
      defaultSignatoryName: 'محمد عمر الأبرز',
      defaultSignatoryRole: 'المؤسس والمدير العام',
      enableFinancialByDefault: false,
      defaultCurrency: 'IQD',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tpl-quotation-iqd',
      nameAr: 'قالب عرض سعر فني ومالي (IQD)',
      nameEn: 'Quotation Template (IQD)',
      documentType: 'quotation',
      descriptionAr: 'عرض سعر مع جدول بنود مالية تلقائي الحساب ودعم الخصم والضريبة.',
      descriptionEn: 'Financial quotation template with dynamic line-item table and IQD totals.',
      isDefault: true,
      pageSettings: { ...basePage, accentColor: '#0F4C81' },
      issuerName: 'الأبرز | ABRAZ',
      issuerDetails: 'بغداد، العراق · admin@iraqabraz.com · 07809858673',
      defaultIntroText: 'يسر مؤسسة الأبرز تقديم عرض السعر الفني والمالي وفق المتطلبات الموضحة أدناه:',
      defaultNotesTerms: 'صلاحية هذا العرض 30 يوماً من تاريخ الإصدار. تبدأ مدة التنفيذ بعد الموافقة الخطية وتأكيد الدفعة الأولى.',
      defaultSignatoryName: 'محمد عمر الأبرز',
      defaultSignatoryRole: 'المدير العام — الأبرز',
      enableFinancialByDefault: true,
      defaultCurrency: 'IQD',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tpl-invoice-standard',
      nameAr: 'قالب فاتورة رسمية',
      nameEn: 'Commercial Invoice Template',
      documentType: 'invoice',
      descriptionAr: 'فاتورة مالية احترافية قابلة للطباعة مع تفاصيل الدفع والملخص النهائي.',
      descriptionEn: 'Structured invoice with itemized table, taxes, discounts, and signature.',
      isDefault: true,
      pageSettings: { ...basePage, accentColor: '#0A3358' },
      issuerName: 'الأبرز | ABRAZ',
      issuerDetails: 'بغداد، العراق · admin@iraqabraz.com · 07809858673',
      defaultIntroText: 'تفاصيل الفاتورة المالية للخدمات والحلول المنفذة:',
      defaultNotesTerms: 'يرجى تسوية قيمة الفاتورة عبر القنوات الرسمية المعتمدة وإرفاق إشعار التحويل.',
      defaultSignatoryName: 'الإدارة المالية',
      defaultSignatoryRole: 'الأبرز | ABRAZ',
      enableFinancialByDefault: true,
      defaultCurrency: 'IQD',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tpl-meeting-minutes',
      nameAr: 'قالب محضر اجتماع تنفيذي',
      nameEn: 'Executive Meeting Minutes',
      documentType: 'meeting_minutes',
      descriptionAr: 'تنسيق منظم لتوثيق جدول الأعمال والقرارات والتوصيات والمسؤوليات.',
      descriptionEn: 'Clean layout for recording agendas, action items, and approvals.',
      isDefault: true,
      pageSettings: { ...basePage, accentColor: '#1E3A5F' },
      issuerName: 'الأبرز | ABRAZ',
      issuerDetails: 'بغداد، العراق · admin@iraqabraz.com',
      defaultIntroText: 'تم عقد الاجتماع وفق جدول الأعمال والمحاور الموثقة في هذا المحضر:',
      defaultNotesTerms: 'يرجى مراجعة البنود وإبداء الملاحظات خلال 48 ساعة من تاريخ التعميم.',
      defaultSignatoryName: 'أمين سر الاجتماع',
      defaultSignatoryRole: 'الأبرز | ABRAZ',
      enableFinancialByDefault: false,
      defaultCurrency: 'IQD',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'abraz-platform.json');

export function createDefaultPaymentMethods(): PaymentMethodConfig[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'pm-zaincash',
      code: 'zaincash',
      titleAr: 'زين كاش (ZainCash)',
      titleEn: 'ZainCash Wallet',
      isEnabled: false,
      qrImageUrl: '',
      accountHolderName: '',
      walletNumber: '',
      instructionsAr: 'امسح رمز QR عبر تطبيق زين كاش أو حوّل المبلغ إلى رقم المحفظة ثم ارفع صورة إشعار التحويل.',
      instructionsEn: 'Scan the QR code in ZainCash or transfer to the wallet number, then upload your transfer receipt.',
      displayOrder: 1,
      updatedAt: now,
    },
    {
      id: 'pm-superqi',
      code: 'superqi',
      titleAr: 'سوبر كي (SuperQi)',
      titleEn: 'SuperQi Wallet',
      isEnabled: false,
      qrImageUrl: '',
      accountHolderName: '',
      walletNumber: '',
      instructionsAr: 'امسح رمز QR عبر تطبيق سوبر كي أو حوّل المبلغ إلى الحساب ثم ارفع صورة إشعار التحويل.',
      instructionsEn: 'Scan the QR code in SuperQi or transfer to the account, then upload your transfer receipt.',
      displayOrder: 2,
      updatedAt: now,
    },
  ];
}

export function createDefaultSocialPlatforms(): SocialPlatformDefinition[] {
  return [
    { id: 'sp-instagram', key: 'instagram', nameAr: 'إنستغرام', nameEn: 'Instagram', iconKind: 'builtin', iconValue: 'Instagram', baseUrlPrefix: 'https://www.instagram.com/', placeholder: 'https://www.instagram.com/iqabraz', defaultLinkType: 'social', isBuiltIn: true, isActive: true, order: 1 },
    { id: 'sp-whatsapp', key: 'whatsapp', nameAr: 'واتساب', nameEn: 'WhatsApp', iconKind: 'builtin', iconValue: 'WhatsApp', baseUrlPrefix: 'https://wa.me/', placeholder: 'https://wa.me/9647809858673', defaultLinkType: 'contact', isBuiltIn: true, isActive: true, order: 2 },
    { id: 'sp-linkedin', key: 'linkedin', nameAr: 'لينكدإن', nameEn: 'LinkedIn', iconKind: 'builtin', iconValue: 'Linkedin', baseUrlPrefix: 'https://www.linkedin.com/in/', placeholder: 'https://www.linkedin.com/in/alabraz11/', defaultLinkType: 'professional', isBuiltIn: true, isActive: true, order: 3 },
    { id: 'sp-x', key: 'x', nameAr: 'منصة X', nameEn: 'X (Twitter)', iconKind: 'builtin', iconValue: 'X', baseUrlPrefix: 'https://x.com/', placeholder: 'https://x.com/handle', defaultLinkType: 'social', isBuiltIn: true, isActive: true, order: 4 },
    { id: 'sp-facebook', key: 'facebook', nameAr: 'فيسبوك', nameEn: 'Facebook', iconKind: 'builtin', iconValue: 'Facebook', baseUrlPrefix: 'https://www.facebook.com/', placeholder: 'https://www.facebook.com/page', defaultLinkType: 'social', isBuiltIn: true, isActive: true, order: 5 },
    { id: 'sp-tiktok', key: 'tiktok', nameAr: 'تيك توك', nameEn: 'TikTok', iconKind: 'builtin', iconValue: 'TikTok', baseUrlPrefix: 'https://www.tiktok.com/@', placeholder: 'https://www.tiktok.com/@handle', defaultLinkType: 'social', isBuiltIn: true, isActive: true, order: 6 },
    { id: 'sp-youtube', key: 'youtube', nameAr: 'يوتيوب', nameEn: 'YouTube', iconKind: 'builtin', iconValue: 'Youtube', baseUrlPrefix: 'https://www.youtube.com/@', placeholder: 'https://www.youtube.com/@channel', defaultLinkType: 'social', isBuiltIn: true, isActive: true, order: 7 },
    { id: 'sp-telegram', key: 'telegram', nameAr: 'تيليجرام', nameEn: 'Telegram', iconKind: 'builtin', iconValue: 'Telegram', baseUrlPrefix: 'https://t.me/', placeholder: 'https://t.me/channel', defaultLinkType: 'contact', isBuiltIn: true, isActive: true, order: 8 },
    { id: 'sp-github', key: 'github', nameAr: 'جيت هاب', nameEn: 'GitHub', iconKind: 'builtin', iconValue: 'Github', baseUrlPrefix: 'https://github.com/', placeholder: 'https://github.com/username', defaultLinkType: 'professional', isBuiltIn: true, isActive: true, order: 9 },
    { id: 'sp-behance', key: 'behance', nameAr: 'بيهانس', nameEn: 'Behance', iconKind: 'builtin', iconValue: 'Behance', baseUrlPrefix: 'https://www.behance.net/', placeholder: 'https://www.behance.net/username', defaultLinkType: 'professional', isBuiltIn: true, isActive: true, order: 10 },
    { id: 'sp-website', key: 'website', nameAr: 'الموقع الإلكتروني', nameEn: 'Website', iconKind: 'lucide', iconValue: 'Globe', baseUrlPrefix: 'https://', placeholder: 'https://iraqabraz.com/', defaultLinkType: 'website', isBuiltIn: true, isActive: true, order: 11 },
    { id: 'sp-email', key: 'email', nameAr: 'البريد الإلكتروني', nameEn: 'Email', iconKind: 'lucide', iconValue: 'Mail', baseUrlPrefix: 'mailto:', placeholder: 'mailto:admin@iraqabraz.com', defaultLinkType: 'contact', isBuiltIn: true, isActive: true, order: 12 },
    { id: 'sp-phone', key: 'phone', nameAr: 'الهاتف المباشر', nameEn: 'Phone', iconKind: 'lucide', iconValue: 'Phone', baseUrlPrefix: 'tel:', placeholder: 'tel:+9647809858673', defaultLinkType: 'contact', isBuiltIn: true, isActive: true, order: 13 },
  ];
}

export function createDefaultDynamicForms(): Record<DynamicFormId, DynamicFormConfig> {
  const now = new Date().toISOString();
  return {
    service_request: {
      formId: 'service_request',
      titleAr: 'نموذج طلب خدمة ومشروع',
      titleEn: 'Service & Project Intake Form',
      schemaVersion: 1,
      updatedAt: now,
      fields: [
        {
          id: 'fld-sr-urgency',
          key: 'urgencyLevel',
          labelAr: 'أولوية البدء بالتنفيذ',
          labelEn: 'Project Priority / Urgency',
          sectionAr: 'متطلبات إضافية مخصصة',
          sectionEn: 'Additional Custom Scope',
          fieldType: 'select',
          required: false,
          isVisible: true,
          order: 1,
          options: [
            { value: 'standard', labelAr: 'اعتيادية (خلال أسبوعين)', labelEn: 'Standard (Within 2 weeks)' },
            { value: 'high', labelAr: 'عاجلة (خلال 48 ساعة)', labelEn: 'Priority (Within 48 hours)' },
            { value: 'exploratory', labelAr: 'استكشافية / جمع عروض', labelEn: 'Exploratory / Benchmarking' },
          ],
        },
        {
          id: 'fld-sr-teamsize',
          key: 'organizationSize',
          labelAr: 'حجم الفريق أو المؤسسة التقريبي',
          labelEn: 'Approximate Team / Organization Size',
          placeholderAr: 'مثال: 10 - 25 موظفاً',
          placeholderEn: 'e.g. 10 - 25 team members',
          sectionAr: 'متطلبات إضافية مخصصة',
          sectionEn: 'Additional Custom Scope',
          fieldType: 'text',
          required: false,
          isVisible: true,
          order: 2,
        },
      ],
    },
    contact: {
      formId: 'contact',
      titleAr: 'نموذج التواصل المباشر',
      titleEn: 'Direct Contact Form',
      schemaVersion: 1,
      updatedAt: now,
      fields: [
        {
          id: 'fld-ct-channel',
          key: 'preferredReplyChannel',
          labelAr: 'قناة الرد المفضلة',
          labelEn: 'Preferred Reply Channel',
          fieldType: 'select',
          required: false,
          isVisible: true,
          order: 1,
          options: [
            { value: 'whatsapp', labelAr: 'واتساب', labelEn: 'WhatsApp' },
            { value: 'email', labelAr: 'البريد الإلكتروني', labelEn: 'Email' },
            { value: 'phone', labelAr: 'اتصال هاتفي', labelEn: 'Phone Call' },
          ],
        },
      ],
    },
    join_us: {
      formId: 'join_us',
      titleAr: 'نموذج الانضمام لشبكة الأبرز',
      titleEn: 'Professional Network Application Form',
      schemaVersion: 1,
      updatedAt: now,
      fields: [
        {
          id: 'fld-jn-notice',
          key: 'noticePeriod',
          labelAr: 'فترة الإشعار / الجاهزية للمباشرة',
          labelEn: 'Notice Period / Start Readiness',
          placeholderAr: 'مثال: فوري أو أسبوعين',
          placeholderEn: 'e.g. Immediate or 2 weeks',
          fieldType: 'text',
          required: false,
          isVisible: true,
          order: 1,
        },
      ],
    },
  };
}

export function createDefaultDocumentTemplate(): DocumentPrintTemplateConfig {
  return {
    id: 'tpl-default-a4',
    headerTitleAr: 'منصة الأبرز للحلول الإدارية والمالية والرقمية',
    headerTitleEn: 'ABRAZ+ Integrated Consulting & Digital Systems',
    headerSubtitleAr: 'نحوّل الأفكار إلى حلول، والأعمال إلى فرص نمو',
    headerSubtitleEn: 'Empowering Projects, Enabling Growth',
    accentColorHex: '#0F4C81',
    showLogo: true,
    showContactMeta: true,
    showAttachmentsList: true,
    showVoiceTranscriptMeta: true,
    showSignatureBlock: true,
    signatureLabelAr: 'اعتماد الإدارة التنفيذية / الختم الرسمي',
    signatureLabelEn: 'Executive Approval & Official Verification',
    footerNoticeAr: 'وثيقة رسمية صادرة من نظام الأبرز — سرية ومخصصة للمراجعة والطباعة الإدارية.',
    footerNoticeEn: 'Official structured document issued by ABRAZ+ Platform — Confidential.',
    showInternalNotesInAdminPrint: true,
    pageSize: 'A4',
    defaultDensity: 'standard',
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultRbacRoles(): RbacRoleDefinition[] {
  return [
    {
      id: 'role-super-admin',
      code: 'super_admin',
      nameAr: 'المدير الأعلى للنظام',
      nameEn: 'Super Administrator',
      descriptionAr: 'الصلاحية الحصرية الفعالة والموثقة عبر Supabase Auth للتحكم الشامل بالنظام والأمان.',
      descriptionEn: 'Sole active authority authenticated via Supabase Auth with full system and security control.',
      permissions: ['*'],
      isSystem: true,
    },
    {
      id: 'role-requests-manager',
      code: 'requests_manager',
      nameAr: 'مدير الطلبات والعملاء',
      nameEn: 'Requests & CRM Manager',
      descriptionAr: 'نطاق معرف لإدارة الطلبات الموحدة، التعيين، حالة الدفع اليدوي، وسجلات CRM.',
      descriptionEn: 'Policy scope for managing unified requests, assignments, manual payments, and CRM records.',
      permissions: ['requests', 'contact', 'payments'],
      isSystem: true,
    },
    {
      id: 'role-recruitment-manager',
      code: 'recruitment_manager',
      nameAr: 'مدير التوظيف والشبكة المهنية',
      nameEn: 'Recruitment & Talent Manager',
      descriptionAr: 'نطاق معرف لفرز طلبات الانضمام والمرفقات والمقابلات المهنية.',
      descriptionEn: 'Policy scope for evaluating team applications, CVs, voice intros, and interviews.',
      permissions: ['recruitment', 'team'],
      isSystem: true,
    },
    {
      id: 'role-library-manager',
      code: 'library_manager',
      nameAr: 'مدير المكتبة الرقمية',
      nameEn: 'Digital Library Manager',
      descriptionAr: 'نطاق معرف لاعتماد النشر وتصنيفات المكتبة الرقمية والملفات العامة.',
      descriptionEn: 'Policy scope for approving digital library publications and taxonomy.',
      permissions: ['library'],
      isSystem: true,
    },
    {
      id: 'role-team-manager',
      code: 'team_manager',
      nameAr: 'مدير الفريق والأعمال',
      nameEn: 'Team & Showcase Manager',
      descriptionAr: 'نطاق معرف لتحديث ملفات الخبراء وأعمالهم الظاهرة للجمهور.',
      descriptionEn: 'Policy scope for curating team member profiles and published achievements.',
      permissions: ['team', 'portfolio'],
      isSystem: true,
    },
    {
      id: 'role-editor',
      code: 'editor',
      nameAr: 'محرر المحتوى المؤسسي',
      nameEn: 'Editorial & CMS Editor',
      descriptionAr: 'نطاق معرف لتحديث النصوص التعريفية، الخدمات، الأنظمة، والتواصل الاجتماعي.',
      descriptionEn: 'Policy scope for updating corporate CMS copy, services, systems, and social channels.',
      permissions: ['content', 'services', 'systems', 'portfolio'],
      isSystem: true,
    },
  ];
}

export function createDefaultCookieBannerConfig(): CookieBannerConfig {
  return {
    titleAr: 'إعدادات الخصوصية وملفات الارتباط (Cookies)',
    titleEn: 'Privacy & Cookie Preferences',
    bodyAr:
      'نستخدم ملفات الارتباط الضرورية لتشغيل الموقع بشكل آمن، ونطلب موافقتك الواضحة والمستقلة لتفعيل التحليلات أو حفظ التفضيلات أو إشعارات العروض. يمكنك التعديل أو سحب الموافقة في أي وقت.',
    bodyEn:
      'We use strictly necessary cookies to keep ABRAZ secure and functional. Optional analytics, preference persistence, and marketing notifications remain off unless you choose to enable them.',
    acceptAllLabelAr: 'قبول الكل',
    acceptAllLabelEn: 'Accept All',
    rejectLabelAr: 'رفض غير الضروري',
    rejectLabelEn: 'Reject Non-Essential',
    customizeLabelAr: 'تخصيص التفضيلات',
    customizeLabelEn: 'Customize Preferences',
    saveLabelAr: 'حفظ اختياراتي',
    saveLabelEn: 'Save My Preferences',
    categoryDescriptions: {
      necessary: {
        titleAr: 'ملفات ضرورية للنظام (مفعّلة دائماً)',
        titleEn: 'Strictly Necessary (Always Active)',
        descriptionAr: 'تحفظ حالة الجلسة الأساسية والأمان وإعدادات الموافقة نفسها.',
        descriptionEn: 'Maintains essential security, navigation continuity, and your consent choice.',
      },
      analytics: {
        titleAr: 'التحليلات وذكاء الزوار',
        titleEn: 'Analytics & Visitor Intelligence',
        descriptionAr: 'تقيس الزيارات المجهولة، نوع الجهاز، ومصادر الزيارات لتحسين تجربة المنصة دون ملفات تجارية طرف ثالث.',
        descriptionEn: 'Measures consented anonymized page visits, device diagnostics, and traffic referrals.',
      },
      preferences: {
        titleAr: 'تفضيلات الواجهة (اللغة، الثيم، العملة)',
        titleEn: 'Interface Preferences (Language, Theme, Currency)',
        descriptionAr: 'تحفظ اختيارك بين العربية والإنجليزية، والوضع الداكن أو الفاتح، والعملة المفضلة.',
        descriptionEn: 'Remembers your Arabic/English language, Dark/Light appearance, and preferred currency.',
      },
      notifications_marketing: {
        titleAr: 'العروض والتحديثات التسويقية',
        titleEn: 'Marketing & Updates',
        descriptionAr: 'موافقة اختيارية للبقاء على اطلاع بالدورات الجديدة والإصدارات والخدمات.',
        descriptionEn: 'Optional consent for receiving announcements on new courses, systems, and publications.',
      },
    },
    policyVersion: '2026.12',
    expirationDays: 180,
    showFloatingTrigger: true,
    updatedAt: new Date().toISOString(),
  };
}

function createDefaultPortfolioClients(): PortfolioClientRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'cli-abraz-official',
      nameAr: 'الأبرز للحلول المؤسسية | ABRAZ',
      nameEn: 'ABRAZ Enterprise Solutions',
      slug: 'abraz-enterprise-solutions',
      logoUrl: '/assets/brand/abraz-mark-light-v2.png',
      businessActivityAr: 'الاستشارات والحلول الرقمية والمؤسسية',
      businessActivityEn: 'Enterprise Consulting & Digital Solutions',
      industry: 'Consulting & Technology',
      descriptionAr:
        'المنصة الرسمية لشركة الأبرز لتقديم خدمات التحول الرقمي وبناء الأنظمة الإدارية والمالية والهويات البصرية.',
      descriptionEn:
        'The official corporate platform of ABRAZ delivering digital transformation, ERP/financial architecture, and brand systems.',
      websiteUrl: 'https://iraqabraz.com/',
      relationshipType: 'strategic_partner',
      relationshipStatus: 'active',
      cooperationStartDate: '2025-01-01',
      servicesDelivered: [
        'Websites & Digital Platforms',
        'Branding & Visual Identity',
        'Financial & Administrative Systems',
        'Digital Transformation',
      ],
      displayOrder: 1,
      isPublic: true,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function createDefaultBrandIdentities(): BrandIdentityRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'brand-abraz-official',
      clientId: 'cli-abraz-official',
      projectId: 'prj-abraz-platform',
      brandNameAr: 'الأبرز | ABRAZ',
      brandNameEn: 'ABRAZ Official Brand System',
      slug: 'abraz-official-brand-identity',
      primaryLogoUrl: '/assets/brand/abraz-mark-light-v2.png',
      logoVariations: [
        {
          id: 'var-abraz-light',
          labelAr: 'الشعار الرسمي للخلفيات الفاتحة',
          labelEn: 'Primary Mark — Light Surface',
          url: '/assets/brand/abraz-mark-light-v2.png',
          tone: 'light',
          format: 'PNG',
        },
        {
          id: 'var-abraz-dark',
          labelAr: 'الشعار الرسمي للخلفيات الداكنة',
          labelEn: 'Inverted Mark — Navy Surface',
          url: '/assets/brand/abraz-mark-dark-v2.png',
          tone: 'dark',
          format: 'PNG',
        },
      ],
      colorPalette: [
        { id: 'c-navy', name: 'ABRAZ Navy', hex: '#0F294A', role: 'primary', usage: 'العناوين والهيدر والأزرار الأساسية' },
        { id: 'c-cobalt', name: 'Corporate Blue', hex: '#0F4C81', role: 'primary', usage: 'الروابط والتفاصيل المعمارية' },
        { id: 'c-blue', name: 'Accent Blue', hex: '#2563EB', role: 'accent', usage: 'مؤشرات التركيز والتفاعل' },
        { id: 'c-surface', name: 'Off-White Canvas', hex: '#FAFBFD', role: 'neutral', usage: 'خلفية المنصة الرئيسية' },
        { id: 'c-red', name: 'Selection Signal', hex: '#DC2626', role: 'secondary', usage: 'مؤشر الاختيار والتنبيهات الحرجة فقط' },
      ],
      typography: [
        { id: 't-ar', family: 'IBM Plex Sans Arabic', weights: '400 · 500 · 600 · 700', role: 'Arabic UI & Headings', sampleText: 'نحوّل الأفكار إلى حلول، والأعمال إلى فرص نمو' },
        { id: 't-en', family: 'Plus Jakarta Sans / Inter', weights: '400 · 500 · 600 · 700', role: 'English Display & Body', sampleText: 'Empowering Projects, Enabling Growth' },
      ],
      usagePatternsAr:
        'يُستخدم الشعار بنسبه الأصلية دون تمديد أو تغيير ألوان مع مساحة أمان محيطة تعادل ربع عرض الرمز.',
      usagePatternsEn:
        'Always display the logo at original proportions with clear space equal to at least 25% of the mark width.',
      guidelinesPdfUrl: undefined,
      mockupUrls: ['/assets/hero-abraz.jpg', '/assets/portfolio-platform.jpg'],
      designDate: '2026-12-01',
      descriptionAr: 'دليل الهوية البصرية الرسمي لمنصة الأبرز، يضم الشعارات المعتمدة، نظام الألوان، الخطوط، ونماذج الاستخدام.',
      descriptionEn: 'Official visual identity showcase for ABRAZ covering approved logo marks, color palette, typography, and usage guidance.',
      displayOrder: 1,
      isPublic: true,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function createDefaultPortfolioAssets(): PortfolioAssetRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'ast-abraz-logo-light',
      clientId: 'cli-abraz-official',
      projectId: 'prj-abraz-platform',
      brandIdentityId: 'brand-abraz-official',
      fileName: 'abraz-mark-light-v2.png',
      fileUrl: '/assets/brand/abraz-mark-light-v2.png',
      fileType: 'png',
      mimeType: 'image/png',
      fileSizeBytes: 19488,
      fileCategory: 'logo',
      visibility: 'public',
      displayOrder: 1,
      createdAt: now,
    },
    {
      id: 'ast-abraz-logo-dark',
      clientId: 'cli-abraz-official',
      projectId: 'prj-abraz-platform',
      brandIdentityId: 'brand-abraz-official',
      fileName: 'abraz-mark-dark-v2.png',
      fileUrl: '/assets/brand/abraz-mark-dark-v2.png',
      fileType: 'png',
      mimeType: 'image/png',
      fileSizeBytes: 18842,
      fileCategory: 'logo',
      visibility: 'public',
      displayOrder: 2,
      createdAt: now,
    },
  ];
}

function createInitialDatabase(): PlatformDatabase {
  return {
    company: SEED_COMPANY,
    homepage: SEED_HOMEPAGE,
    services: SEED_SERVICES,
    systems: SEED_SYSTEMS,
    portfolio: SEED_PORTFOLIO,
    portfolioClients: createDefaultPortfolioClients(),
    brandIdentities: createDefaultBrandIdentities(),
    portfolioAssets: createDefaultPortfolioAssets(),
    serviceCategories: createDefaultServiceCategories(),
    methodologyStages: createDefaultMethodologyStages(),
    contentCategories: createDefaultContentCategories(),
    articles: createDefaultArticles(),
    digitalProducts: createDefaultDigitalProducts(),
    dataAuditLogs: [],
    corporateExperience: createDefaultCorporateExperience(),
    pricingPackages: SEED_PRICING_PACKAGES,
    pricingSettings: SEED_PRICING_SETTINGS,
    team: SEED_TEAM,
    teamWorks: [],
    courses: SEED_COURSES,
    courseEnrollments: [],
    libraryCategories: SEED_LIBRARY_CATEGORIES,
    libraryItems: SEED_LIBRARY_ITEMS,
    recruitmentApplications: [],
    serviceRequests: [],
    contactMessages: [],
    siteRequests: [],
    paymentMethods: createDefaultPaymentMethods(),
    testimonials: [],
    adminUsers: [],
    teamAccounts: [],
    clients: [],
    consentRecords: [],
    consentHistory: [],
    privacyRequests: [],
    visitorProfiles: [],
    visitorLogs: [],
    pushSubscriptions: [],
    clientNotifications: [],
    socialPlatforms: createDefaultSocialPlatforms(),
    contentSocialLinks: [],
    dynamicForms: createDefaultDynamicForms(),
    documentTemplate: createDefaultDocumentTemplate(),
    brandSettings: createDefaultBrandSettings(),
    documents: [],
    documentTemplates: createDefaultDocumentTemplates(),
    documentRevisions: [],
    documentSettings: createDefaultDocumentSettings(),
    rbacRoles: createDefaultRbacRoles(),
    cookieBannerConfig: createDefaultCookieBannerConfig(),
    sharedMediaTokens: [],
    activityLogs: [
      {
        id: 'log-init',
        actorUsername: 'system',
        actorEmail: 'system@abraz.local',
        actorRole: 'system',
        action: 'PLATFORM_INITIALIZED',
        entityType: 'system',
        details: 'Initialized ABRAZ database schema and verified baseline content.',
        timestamp: new Date().toISOString(),
      },
    ],
    notifications: [],
    analytics: {
      pageViews: {},
      totalSiteViews: 0,
      serviceRequestCountByCategory: {},
      trackingStartedAt: new Date().toISOString(),
    },
  };
}

function migrateDatabase(db: PlatformDatabase): boolean {
  let dirty = false;
  if (!Array.isArray(db.teamWorks)) {
    db.teamWorks = [];
    dirty = true;
  }
  if (!Array.isArray(db.portfolioClients)) {
    db.portfolioClients = createDefaultPortfolioClients();
    dirty = true;
  }
  if (!Array.isArray(db.brandIdentities)) {
    db.brandIdentities = createDefaultBrandIdentities();
    dirty = true;
  }
  if (!Array.isArray(db.portfolioAssets)) {
    db.portfolioAssets = createDefaultPortfolioAssets();
    dirty = true;
  }
  if (!Array.isArray(db.serviceCategories) || db.serviceCategories.length === 0) {
    db.serviceCategories = createDefaultServiceCategories();
    dirty = true;
  }
  if (!Array.isArray(db.methodologyStages) || db.methodologyStages.length === 0) {
    db.methodologyStages = createDefaultMethodologyStages();
    dirty = true;
  }
  if (!Array.isArray(db.contentCategories) || db.contentCategories.length === 0) {
    db.contentCategories = createDefaultContentCategories();
    dirty = true;
  }
  if (!Array.isArray(db.articles)) {
    db.articles = createDefaultArticles();
    dirty = true;
  }
  if (!Array.isArray(db.digitalProducts)) {
    db.digitalProducts = createDefaultDigitalProducts();
    dirty = true;
  }
  if (!Array.isArray(db.dataAuditLogs)) {
    db.dataAuditLogs = [];
    dirty = true;
  }
  if (!db.corporateExperience) {
    db.corporateExperience = createDefaultCorporateExperience();
    dirty = true;
  }
  // Non-destructively enrich existing service records & repair legacy broken 'srv-dev' link
  const allSrvIds = new Set((db.services || []).map((s) => s.id));
  db.services = (db.services || []).map((s) => {
    const hasLegacyBrokenRef = (s.relatedServiceIds || []).includes('srv-dev');
    const needsEnrich = !s.strategicCategoryId || !s.publicationStatus || hasLegacyBrokenRef;
    if (needsEnrich) {
      dirty = true;
      return enrichServiceRecord(s, allSrvIds);
    }
    return s;
  });
  // Ensure flagship ABRAZ project links cleanly to official ABRAZ partner & brand identity
  for (const p of db.portfolio || []) {
    if (p.id === 'prj-abraz-platform') {
      if (!p.partnerClientId) {
        p.partnerClientId = 'cli-abraz-official';
        dirty = true;
      }
      if (!p.brandIdentityId) {
        p.brandIdentityId = 'brand-abraz-official';
        dirty = true;
      }
      if (!p.liveUrl && p.externalUrl) {
        p.liveUrl = 'https://iraqabraz.com/';
        dirty = true;
      }
      if (!p.businessActivityAr) {
        p.businessActivityAr = 'الاستشارات والحلول الرقمية والمؤسسية';
        p.businessActivityEn = 'Enterprise Consulting & Digital Solutions';
        dirty = true;
      }
      if (!Array.isArray(p.workStages) || p.workStages.length === 0) {
        p.workStages = [
          {
            id: 'ws-1',
            titleAr: 'التحليل والهيكلة',
            titleEn: 'Discovery & Architecture',
            descAr: 'تحديد متطلبات المنصة ونموذج البيانات وهوية الاستخدام ثنائية اللغة.',
            descEn: 'Mapped platform requirements, data schema, and bilingual UX architecture.',
          },
          {
            id: 'ws-2',
            titleAr: 'التصميم وتجربة المستخدم',
            titleEn: 'UI/UX & Brand System',
            descAr: 'بناء نظام تصميم فاتح متسق مع الهوية الرسمية للأبرز وحركات مدروسة.',
            descEn: 'Built a cohesive light-mode design system aligned with ABRAZ brand identity.',
          },
          {
            id: 'ws-3',
            titleAr: 'التطوير والأمان والنشر',
            titleEn: 'Engineering, Security & Launch',
            descAr: 'تنفيذ الواجهة والخادم وسياسات RLS وربط بوابة الإدارة والمكتبة.',
            descEn: 'Implemented frontend, Express API, Supabase RLS, CMS, and digital library.',
          },
        ];
        dirty = true;
      }
    }
  }
  if (!Array.isArray(db.consentRecords)) {
    db.consentRecords = [];
    dirty = true;
  }
  for (const cr of db.consentRecords) {
    if (!cr.consentStatus) {
      cr.consentStatus =
        cr.analytics && cr.preferences && cr.notifications_marketing
          ? 'accepted_all'
          : !cr.analytics && !cr.preferences && !cr.notifications_marketing
          ? 'rejected_non_essential'
          : 'customized';
      dirty = true;
    }
    if (!cr.consentedAt) {
      cr.consentedAt = cr.updatedAt || new Date().toISOString();
      dirty = true;
    }
  }
  if (!Array.isArray(db.consentHistory)) {
    db.consentHistory = [];
    dirty = true;
  }
  if (!Array.isArray(db.privacyRequests)) {
    db.privacyRequests = [];
    dirty = true;
  }
  if (!Array.isArray(db.socialPlatforms) || db.socialPlatforms.length === 0) {
    db.socialPlatforms = createDefaultSocialPlatforms();
    dirty = true;
  }
  if (!Array.isArray(db.contentSocialLinks)) {
    const now = new Date().toISOString();
    const migrated: ContentSocialLinkRecord[] = [];
    for (const proj of db.portfolio || []) {
      const candidates: Array<{ platform: string; url: string; label?: string; kind: ContentSocialLinkRecord['linkKind'] }> = [];
      if (proj.liveUrl) candidates.push({ platform: 'website', url: proj.liveUrl, label: 'الموقع المباشر', kind: 'website' });
      for (const lnk of proj.entityLinks || []) {
        candidates.push({ platform: normalizeSocialPlatform(lnk.label || lnk.url), url: lnk.url, label: lnk.label, kind: 'project_showcase' });
      }
      candidates.forEach((c, idx) => {
        const res = validateAndNormalizeExternalUrl(c.url);
        if (!res.valid) return;
        migrated.push({
          id: `csl-proj-${proj.id}-${idx}`,
          entityType: 'project',
          entityId: proj.id,
          platform: normalizeSocialPlatform(c.platform),
          url: res.url,
          label: c.label || '',
          linkKind: c.kind,
          displayOrder: idx,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        });
      });
    }
    for (const partner of db.portfolioClients || []) {
      if (partner.websiteUrl) {
        const res = validateAndNormalizeExternalUrl(partner.websiteUrl);
        if (res.valid) {
          migrated.push({
            id: `csl-partner-${partner.id}-0`,
            entityType: 'partner',
            entityId: partner.id,
            platform: 'website',
            url: res.url,
            label: 'الموقع الرسمي',
            linkKind: 'website',
            displayOrder: 0,
            isActive: true,
            createdAt: now,
            updatedAt: now,
          });
        }
      }
    }
    for (const member of db.team || []) {
      (member.socialLinks || []).forEach((sl, idx) => {
        const res = validateAndNormalizeExternalUrl(sl.url);
        if (!res.valid) return;
        migrated.push({
          id: `csl-team-${member.id}-${idx}`,
          entityType: 'team_member',
          entityId: member.id,
          platform: normalizeSocialPlatform(sl.platform || sl.icon),
          url: res.url,
          label: sl.label || '',
          linkKind: 'social',
          displayOrder: idx,
          isActive: sl.isVisible !== false,
          createdAt: now,
          updatedAt: now,
        });
      });
    }
    db.contentSocialLinks = dedupeContentSocialLinks(migrated);
    dirty = true;
  }
  if (!db.dynamicForms || typeof db.dynamicForms !== 'object') {
    db.dynamicForms = createDefaultDynamicForms();
    dirty = true;
  }
  if (!db.documentTemplate || typeof db.documentTemplate !== 'object') {
    db.documentTemplate = createDefaultDocumentTemplate();
    dirty = true;
  }
  if (!db.brandSettings || typeof db.brandSettings !== 'object') {
    db.brandSettings = createDefaultBrandSettings();
    dirty = true;
  }
  if (!Array.isArray(db.documents)) {
    db.documents = [];
    dirty = true;
  }
  if (!Array.isArray(db.documentTemplates) || db.documentTemplates.length === 0) {
    db.documentTemplates = createDefaultDocumentTemplates();
    dirty = true;
  }
  if (!Array.isArray(db.documentRevisions)) {
    db.documentRevisions = [];
    dirty = true;
  }
  if (!db.documentSettings || typeof db.documentSettings !== 'object') {
    db.documentSettings = createDefaultDocumentSettings();
    dirty = true;
  }
  if (!Array.isArray(db.rbacRoles) || db.rbacRoles.length === 0) {
    db.rbacRoles = createDefaultRbacRoles();
    dirty = true;
  }
  if (!db.cookieBannerConfig || typeof db.cookieBannerConfig !== 'object') {
    db.cookieBannerConfig = createDefaultCookieBannerConfig();
    dirty = true;
  }
  if (!Array.isArray(db.sharedMediaTokens)) {
    db.sharedMediaTokens = [];
    dirty = true;
  }
  if (!Array.isArray(db.visitorProfiles)) {
    db.visitorProfiles = [];
    dirty = true;
  }
  if (!Array.isArray(db.visitorLogs)) {
    db.visitorLogs = [];
    dirty = true;
  }
  if (!Array.isArray(db.pushSubscriptions)) {
    db.pushSubscriptions = [];
    dirty = true;
  }
  if (!Array.isArray(db.clientNotifications)) {
    db.clientNotifications = [];
    dirty = true;
  }
  if (!Array.isArray(db.courses)) {
    db.courses = SEED_COURSES;
    dirty = true;
  }
  if (!Array.isArray(db.courseEnrollments)) {
    db.courseEnrollments = [];
    dirty = true;
  }
  if (!Array.isArray(db.teamAccounts)) {
    db.teamAccounts = [];
    dirty = true;
  }
  if (!Array.isArray(db.clients)) {
    db.clients = [];
    dirty = true;
  }
  for (const c of db.clients) {
    if (!c.segment) {
      c.segment = c.emailVerified ? 'active' : 'lead';
      dirty = true;
    }
    if (!Array.isArray(c.requestTypes)) {
      c.requestTypes = [];
      dirty = true;
    }
    if (!Array.isArray(c.tags)) {
      c.tags = [];
      dirty = true;
    }
  }
  for (const p of db.portfolio || []) {
    if (!p.entityType) {
      p.entityType = 'company';
      dirty = true;
    }
    if (p.showClientName === undefined) {
      p.showClientName = true;
      dirty = true;
    }
    if (p.showClientLogo === undefined) {
      p.showClientLogo = true;
      dirty = true;
    }
    if (!Array.isArray(p.servicesProvided)) {
      p.servicesProvided = [];
      dirty = true;
    }
    if (!Array.isArray(p.entityLinks)) {
      p.entityLinks = [];
      dirty = true;
    }
    if (!Array.isArray(p.pdfs)) {
      p.pdfs = [];
      dirty = true;
    }
    if (!Array.isArray(p.contributorRoles)) {
      p.contributorRoles = [];
      dirty = true;
    }
  }
  if (!Array.isArray(db.siteRequests)) {
    db.siteRequests = [];
    dirty = true;
  }
  if (!Array.isArray(db.paymentMethods) || db.paymentMethods.length === 0) {
    db.paymentMethods = createDefaultPaymentMethods();
    dirty = true;
  } else {
    for (const def of createDefaultPaymentMethods()) {
      if (!db.paymentMethods.some((pm) => pm.code === def.code)) {
        db.paymentMethods.push(def);
        dirty = true;
      }
    }
  }
  // Local admin password records are disabled; authentication relies strictly on Supabase Auth SUPER_ADMIN.
  if (Array.isArray(db.adminUsers) && db.adminUsers.length > 0) {
    db.adminUsers = [];
    dirty = true;
  }
  // Ensure existing teamAccounts have username & permissions
  for (const acc of db.teamAccounts || []) {
    if (!acc.username) {
      acc.username = (acc.email || acc.memberId || acc.id)
        .split('@')[0]
        .toLowerCase()
        .replace(/[^a-z0-9_.-]/g, '_');
      dirty = true;
    }
    if (!Array.isArray(acc.permissions)) {
      acc.permissions = [];
      dirty = true;
    }
  }
  // Backfill any legacy intake records into centralized siteRequests safely without duplicating
  const linkedIds = new Set(db.siteRequests.map((r) => `${r.linkedEntityType || ''}:${r.linkedEntityId || ''}`));
  const makeBackfillReqNum = (prefix: string, createdAt: string, idx: number) => {
    const day = (createdAt || new Date().toISOString()).slice(0, 10).replace(/-/g, '');
    return `REQ-${day}-${prefix}${String(idx + 1).padStart(3, '0')}`;
  };
  (db.serviceRequests || []).forEach((sr, idx) => {
    if (!linkedIds.has(`service_request:${sr.id}`)) {
      const mappedStatus: SiteRequestStatus =
        sr.status === 'in_review' || sr.status === 'quoted'
          ? 'under_review'
          : sr.status === 'in_progress'
          ? 'in_progress'
          : sr.status === 'completed'
          ? 'completed'
          : sr.status === 'archived'
          ? 'completed'
          : 'new';
      db.siteRequests.push({
        id: `sreq-sr-${sr.id}`,
        requestNumber: makeBackfillReqNum('SR', sr.createdAt, idx),
        requestType: 'service_request',
        requesterName: sr.customer?.fullName || 'Client',
        contactInfo: {
          email: sr.customer?.email,
          phone: sr.customer?.phone,
          whatsapp: sr.customer?.whatsapp,
          city: sr.customer?.city,
          country: sr.customer?.country,
          companyName: sr.customer?.companyName,
          preferredContact: sr.customer?.preferredContact,
        },
        title: `${sr.serviceCategory} — ${sr.customer?.companyName || sr.customer?.fullName || ''}`.trim(),
        details: { serviceCategory: sr.serviceCategory, ...(sr.dynamicDetails || {}), generatedMessage: sr.generatedMessage },
        attachments: (sr.attachmentUrls || []).map((url, i) => ({ name: `Attachment ${i + 1}`, url })),
        status: mappedStatus,
        assignedMemberName: sr.assignedTo,
        adminNotes: sr.internalNotes || '',
        isArchived: sr.status === 'archived',
        paymentRequired: false,
        paymentStatus: 'unpaid',
        linkedEntityType: 'service_request',
        linkedEntityId: sr.id,
        history: [
          {
            id: `hist-${sr.id}`,
            actorUsername: sr.customer?.fullName || 'visitor',
            actorRole: 'visitor',
            action: 'REQUEST_SUBMITTED',
            toStatus: mappedStatus,
            note: 'Imported into unified requests registry.',
            timestamp: sr.createdAt || new Date().toISOString(),
          },
        ],
        createdAt: sr.createdAt || new Date().toISOString(),
        updatedAt: sr.createdAt || new Date().toISOString(),
      });
      dirty = true;
    }
  });
  (db.recruitmentApplications || []).forEach((rec, idx) => {
    if (!linkedIds.has(`recruitment:${rec.id}`)) {
      const mappedStatus: SiteRequestStatus =
        rec.status === 'accepted'
          ? 'completed'
          : rec.status === 'rejected'
          ? 'rejected'
          : rec.status === 'new'
          ? 'new'
          : 'under_review';
      db.siteRequests.push({
        id: `sreq-rec-${rec.id}`,
        requestNumber: makeBackfillReqNum('RC', rec.createdAt, idx),
        requestType: 'recruitment',
        requesterName: rec.fullNameAr || rec.fullNameEn,
        contactInfo: {
          email: rec.email,
          phone: rec.phone,
          whatsapp: rec.whatsapp,
          city: rec.city,
          country: rec.country,
        },
        title: `${rec.mainSpecialization || 'Team Application'} — ${rec.fullNameAr || rec.fullNameEn}`,
        details: { mainSpecialization: rec.mainSpecialization, professionalLevel: rec.professionalLevel, yearsOfExperience: rec.yearsOfExperience },
        attachments: rec.attachments?.cvUrl
          ? [{ name: rec.attachments.cvFileName || 'CV', url: rec.attachments.cvUrl }]
          : [],
        status: mappedStatus,
        adminNotes: '',
        isArchived: rec.status === 'archived',
        paymentRequired: false,
        paymentStatus: 'unpaid',
        linkedEntityType: 'recruitment',
        linkedEntityId: rec.id,
        history: [
          {
            id: `hist-${rec.id}`,
            actorUsername: rec.fullNameEn || 'applicant',
            actorRole: 'visitor',
            action: 'RECRUITMENT_SUBMITTED',
            toStatus: mappedStatus,
            note: 'Imported into unified requests registry.',
            timestamp: rec.createdAt || new Date().toISOString(),
          },
        ],
        createdAt: rec.createdAt || new Date().toISOString(),
        updatedAt: rec.createdAt || new Date().toISOString(),
      });
      dirty = true;
    }
  });
  (db.courseEnrollments || []).forEach((enr, idx) => {
    if (!linkedIds.has(`course_enrollment:${enr.id}`)) {
      const payStatus: PaymentStatus = enr.status === 'confirmed' || enr.status === 'completed' ? 'paid' : 'unpaid';
      const reqStatus: SiteRequestStatus =
        enr.status === 'completed' ? 'completed' : enr.status === 'cancelled' ? 'cancelled' : 'new';
      db.siteRequests.push({
        id: `sreq-crs-${enr.id}`,
        requestNumber: makeBackfillReqNum('CR', enr.createdAt, idx),
        requestType: 'course_purchase',
        requesterName: enr.buyerName,
        contactInfo: {
          email: enr.email,
          phone: enr.phone,
          whatsapp: enr.whatsapp,
          city: enr.city,
          companyName: enr.organization,
        },
        title: enr.courseTitle,
        details: { courseId: enr.courseId, notes: enr.notes || '' },
        attachments: [],
        status: reqStatus,
        adminNotes: enr.notes || '',
        isArchived: false,
        paymentRequired: true,
        paymentAmount: enr.amountQuoted ?? null,
        paymentCurrency: enr.currency,
        paymentMethod: enr.paymentMethod,
        paymentStatus: payStatus,
        linkedEntityType: 'course_enrollment',
        linkedEntityId: enr.id,
        history: [
          {
            id: `hist-${enr.id}`,
            actorUsername: enr.buyerName,
            actorRole: 'visitor',
            action: 'COURSE_ORDER_CREATED',
            toStatus: reqStatus,
            note: 'Imported into unified requests registry.',
            timestamp: enr.createdAt || new Date().toISOString(),
          },
        ],
        createdAt: enr.createdAt || new Date().toISOString(),
        updatedAt: enr.createdAt || new Date().toISOString(),
      });
      dirty = true;
    }
  });
  (db.contactMessages || []).forEach((msg, idx) => {
    if (!linkedIds.has(`contact_message:${msg.id}`)) {
      const reqStatus: SiteRequestStatus = msg.status === 'replied' ? 'completed' : msg.status === 'unread' ? 'new' : 'under_review';
      db.siteRequests.push({
        id: `sreq-msg-${msg.id}`,
        requestNumber: makeBackfillReqNum('CT', msg.createdAt, idx),
        requestType: 'contact_message',
        requesterName: msg.fullName,
        contactInfo: { email: msg.email, phone: msg.phone },
        title: msg.subject,
        details: { message: msg.message },
        attachments: [],
        status: reqStatus,
        adminNotes: msg.adminReplyNote || '',
        isArchived: msg.status === 'archived',
        paymentRequired: false,
        paymentStatus: 'unpaid',
        linkedEntityType: 'contact_message',
        linkedEntityId: msg.id,
        history: [
          {
            id: `hist-${msg.id}`,
            actorUsername: msg.fullName,
            actorRole: 'visitor',
            action: 'CONTACT_SUBMITTED',
            toStatus: reqStatus,
            note: 'Imported into unified requests registry.',
            timestamp: msg.createdAt || new Date().toISOString(),
          },
        ],
        createdAt: msg.createdAt || new Date().toISOString(),
        updatedAt: msg.createdAt || new Date().toISOString(),
      });
      dirty = true;
    }
  });
  if (db.company?.email === 'iraqabraz@gmail.com') {
    db.company.email = 'admin@iraqabraz.com';
    dirty = true;
  }
  if (db.company?.websiteUrl === 'https://alabraziq.netlify.app/') {
    db.company.websiteUrl = 'https://iraqabraz.com/';
    dirty = true;
  }
  const webLink = db.company?.socialLinks?.find((s) => s.id === 'soc-web');
  if (webLink && webLink.url === 'https://alabraziq.netlify.app/') {
    webLink.url = 'https://iraqabraz.com/';
    webLink.label = 'iraqabraz.com';
    webLink.username = 'iraqabraz';
    dirty = true;
  }
  const mina = db.team?.find((m) => m.id === 'tm-mina-tawfiq');
  if (mina && (!mina.socialLinks || mina.socialLinks.length === 0)) {
    mina.socialLinks = [
      {
        id: 'sl-mina-li',
        platform: 'LinkedIn',
        icon: 'Linkedin',
        username: 'mina-tawfik-508592325',
        url: 'https://www.linkedin.com/in/mina-tawfik-508592325/',
        label: 'LinkedIn',
        linkType: 'professional',
        isVisible: true,
        order: 1,
      },
    ];
    dirty = true;
  }
  const existingLibIds = new Set((db.libraryItems || []).map((i) => i.id));
  for (const seedItem of SEED_LIBRARY_ITEMS) {
    if (!existingLibIds.has(seedItem.id)) {
      db.libraryItems.push(seedItem);
      dirty = true;
    }
  }
  const photoMigrations: Record<string, { from: string; to: string }> = {
    'tm-muhamad-alabraz': {
      from: '/assets/aistudio/muhamad_alabraz_789157d1.jpeg',
      to: '/assets/aistudio/muhamadalabraz_4474b58e.jpg',
    },
    'tm-tamara-naseer': {
      from: '/assets/aistudio/tamara_naseer_280894a6.jpeg',
      to: '/assets/aistudio/tamaranasser_80c1e377.jpg',
    },
    'tm-ahmed-alameen': {
      from: '/assets/aistudio/ahmed_alameen_8c7e3b58.jpeg',
      to: '/assets/aistudio/ahmedalameen_e04e9215.jpg',
    },
    'tm-tuqa-hurmuzi': {
      from: '/assets/aistudio/tuqa_hurmuzi_b2b3f39e.jpeg',
      to: '/assets/aistudio/tuqahurmuzi_929bd3d9.jpg',
    },
    'tm-mina-tawfiq': {
      from: '/assets/aistudio/mina_tawfiq_f232c400.jpeg',
      to: '/assets/aistudio/minatawfiq_46b0e942.jpg',
    },
  };
  for (const member of db.team || []) {
    const migration = photoMigrations[member.id];
    if (migration && member.photoUrl === migration.from) {
      member.photoUrl = migration.to;
      dirty = true;
    }
  }
  // Root-cause fix: migrate obsolete hero photo containing old diamond logo to clean architectural hero image
  if (
    db.homepage &&
    (!db.homepage.heroImageUrl ||
      db.homepage.heroImageUrl.includes('img-u7533726663467722118-1-edited_dc4f9c61.jpg'))
  ) {
    db.homepage.heroImageUrl = '/assets/hero-abraz.jpg';
    dirty = true;
  }
  // Root-cause fix: migrate unversioned legacy logo paths to versioned v2 official brand paths
  if (db.company) {
    if (!db.company.logoLightUrl || db.company.logoLightUrl === '/assets/abraz-logo-black.png') {
      db.company.logoLightUrl = db.brandSettings?.lightLogoUrl || '/assets/brand/abraz-mark-light-v2.png';
      dirty = true;
    }
    if (!db.company.logoDarkUrl || db.company.logoDarkUrl === '/assets/abraz-logo-white.png') {
      db.company.logoDarkUrl = db.brandSettings?.darkLogoUrl || '/assets/brand/abraz-mark-dark-v2.png';
      dirty = true;
    }
  }
  // Root-cause fix: migrate old diamond reference sheet in digital library to new v2 official emblem
  for (const libItem of db.libraryItems || []) {
    if (libItem.id === 'lib-brand-architecture-pack') {
      if (libItem.fileUrl?.includes('2x_4bb7bfdd.png')) {
        libItem.fileUrl = '/assets/brand/abraz-mark-light-v2.png';
        libItem.fileName = 'ABRAZ-Official-Logo-v2.png';
        dirty = true;
      }
      if (libItem.thumbnailUrl === '/assets/abraz-logo-black.png') {
        libItem.thumbnailUrl = '/assets/brand/abraz-mark-light-v2.png';
        dirty = true;
      }
      if (libItem.coverUrl === '/assets/abraz-logo-black.png') {
        libItem.coverUrl = '/assets/brand/abraz-mark-light-v2.png';
        dirty = true;
      }
    }
  }
  const stripPlus = (val: unknown): unknown => {
    if (typeof val === 'string') {
      if (val.includes('ABRAZ+')) {
        dirty = true;
        return val.replace(/ABRAZ\+/g, 'ABRAZ');
      }
      return val;
    }
    if (Array.isArray(val)) {
      return val.map(stripPlus);
    }
    if (val && typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      for (const k of Object.keys(obj)) {
        obj[k] = stripPlus(obj[k]);
      }
      return obj;
    }
    return val;
  };
  stripPlus(db);
  return dirty;
}

let cachedDb: PlatformDatabase | null = null;
let cachedBootstrapJson: string | null = null;

export function loadDatabase(): PlatformDatabase {
  if (cachedDb) return cachedDb;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialDatabase();
    saveDatabase(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as PlatformDatabase;
    const changed = migrateDatabase(parsed);
    cachedDb = parsed;
    if (changed) {
      saveDatabase(parsed);
    }
    return cachedDb;
  } catch {
    const initial = createInitialDatabase();
    saveDatabase(initial);
    return initial;
  }
}

export function saveDatabase(db: PlatformDatabase): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = path.resolve(DATA_DIR, `abraz-platform.${crypto.randomBytes(4).toString('hex')}.tmp`);
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
  cachedDb = db;
  cachedBootstrapJson = null;
}

export function appendActivityLog(
  db: PlatformDatabase,
  actorIdentifier: string,
  actorRole: AdminRole | 'team_member' | 'client' | 'visitor' | 'system',
  action: string,
  entityType: string,
  details: string,
  entityId?: string,
  actorUsername?: string
) {
  db.activityLogs.unshift({
    id: `log-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    actorUsername: actorUsername || (actorIdentifier.includes('@') ? actorIdentifier.split('@')[0] : actorIdentifier),
    actorEmail: actorIdentifier,
    actorRole,
    action,
    entityType,
    entityId,
    details,
    timestamp: new Date().toISOString(),
  });
  if (db.activityLogs.length > 500) {
    db.activityLogs = db.activityLogs.slice(0, 500);
  }
}

export function generateRequestNumber(db: PlatformDatabase): string {
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const existing = new Set((db.siteRequests || []).map((r) => r.requestNumber));
  for (let i = 0; i < 15; i++) {
    const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const candidate = `REQ-${day}-${suffix}`;
    if (!existing.has(candidate)) return candidate;
  }
  return `REQ-${day}-${Date.now().toString().slice(-5)}`;
}

export function stripSiteRequestSecrets(rec: StoredSiteRequestRecord): SiteRequestRecord {
  const { proofUploadToken: _tok, ...safe } = rec;
  return safe;
}

export function createSiteRequestRecord(
  db: PlatformDatabase,
  input: {
    requestType: SiteRequestType;
    requesterName: string;
    contactInfo: SiteRequestRecord['contactInfo'];
    title: string;
    details?: Record<string, unknown>;
    attachments?: Array<{ name: string; url: string; size?: number }>;
    paymentRequired?: boolean;
    paymentAmount?: number | null;
    paymentCurrency?: 'IQD' | 'USD';
    paymentMethod?: string;
    paymentStatus?: PaymentStatus;
    linkedEntityType?: string;
    linkedEntityId?: string;
    actorUsername?: string;
    clientId?: string;
    approxLocation?: ApproxLocation | null;
    deviceInfo?: SiteRequestRecord['deviceInfo'];
    consentSnapshot?: SiteRequestRecord['consentSnapshot'];
  }
): StoredSiteRequestRecord {
  const now = new Date().toISOString();
  const requestNumber = generateRequestNumber(db);
  const proofUploadToken = crypto.randomBytes(20).toString('hex');
  const record: StoredSiteRequestRecord = {
    id: `sreq-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    requestNumber,
    clientId: input.clientId,
    requestType: input.requestType,
    requesterName: input.requesterName,
    contactInfo: input.contactInfo,
    title: input.title,
    details: input.details || {},
    attachments: input.attachments || [],
    status: 'new',
    adminNotes: '',
    isArchived: false,
    paymentRequired: Boolean(input.paymentRequired),
    paymentAmount: input.paymentAmount ?? null,
    paymentCurrency: input.paymentCurrency,
    paymentMethod: input.paymentMethod,
    paymentStatus: input.paymentStatus || 'unpaid',
    linkedEntityType: input.linkedEntityType,
    linkedEntityId: input.linkedEntityId,
    approxLocation: input.approxLocation ?? null,
    deviceInfo: input.deviceInfo,
    consentSnapshot: input.consentSnapshot,
    proofUploadToken,
    history: [
      {
        id: `hist-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        actorUsername: input.actorUsername || input.requesterName || 'visitor',
        actorRole: 'visitor',
        action: 'REQUEST_CREATED',
        toStatus: 'new',
        note: `Created request ${requestNumber} (${input.requestType})`,
        timestamp: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
  db.siteRequests.unshift(record);
  return record;
}

export function normalizeEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

export function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function parseUserAgentInfo(userAgent = ''): {
  deviceType: string;
  osName: string;
  browserName: string;
} {
  const ua = userAgent || '';
  const isTablet = /iPad|Tablet|PlayBook|Silk/i.test(ua);
  const isMobile = !isTablet && /Mobile|Android|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const deviceType = isTablet ? 'tablet' : isMobile ? 'mobile' : 'desktop';

  let osName = 'Unknown OS';
  if (/Windows NT/i.test(ua)) osName = 'Windows';
  else if (/iPhone|iPad|iPod/i.test(ua)) osName = 'iOS';
  else if (/Mac OS X/i.test(ua)) osName = 'macOS';
  else if (/Android/i.test(ua)) osName = 'Android';
  else if (/Linux/i.test(ua)) osName = 'Linux';

  let browserName = 'Browser';
  if (/Edg\//i.test(ua)) browserName = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browserName = 'Opera';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browserName = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browserName = 'Safari';
  else if (/Firefox\//i.test(ua)) browserName = 'Firefox';

  return { deviceType, osName, browserName };
}

export function sanitizeApproxLocation(raw: unknown): ApproxLocation | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!obj.consentGranted) return null;
  const rawLat = typeof obj.lat === 'number' ? obj.lat : typeof obj.latitude === 'number' ? obj.latitude : undefined;
  const rawLng = typeof obj.lng === 'number' ? obj.lng : typeof obj.longitude === 'number' ? obj.longitude : undefined;
  const latNum = typeof rawLat === 'number' && Number.isFinite(rawLat) ? Math.round(rawLat * 100) / 100 : undefined;
  const lngNum = typeof rawLng === 'number' && Number.isFinite(rawLng) ? Math.round(rawLng * 100) / 100 : undefined;
  return {
    lat: latNum,
    lng: lngNum,
    label: typeof obj.label === 'string' ? obj.label.trim().slice(0, 120) : undefined,
    country: typeof obj.country === 'string' ? obj.country.trim().slice(0, 60) : undefined,
    city: typeof obj.city === 'string' ? obj.city.trim().slice(0, 60) : undefined,
    capturedAt: typeof obj.capturedAt === 'string' ? obj.capturedAt : new Date().toISOString(),
    consentGranted: true,
  };
}

export function linkVisitorToCustomerOnSubmission(
  db: PlatformDatabase,
  input: {
    visitorId?: string;
    clientId: string;
    email: string;
    country?: string;
    city?: string;
  }
): { consentRecord?: CookieConsentPreferences; visitorProfile?: VisitorProfileSummary } {
  const visitorId = typeof input.visitorId === 'string' ? input.visitorId.trim().slice(0, 120) : '';
  if (!visitorId) return {};
  const now = new Date().toISOString();
  const normalizedEmail = normalizeEmail(input.email);
  const consentRecord = db.consentRecords.find((c) => c.visitorId === visitorId);
  if (consentRecord) {
    consentRecord.customerId = input.clientId;
    consentRecord.email = normalizedEmail || consentRecord.email;
    consentRecord.updatedAt = now;
  }
  const visitorProfile = (db.visitorProfiles || []).find((v) => v.visitorId === visitorId);
  if (visitorProfile) {
    visitorProfile.customerId = input.clientId;
    visitorProfile.email = normalizedEmail || visitorProfile.email;
    if (input.country && !visitorProfile.country) visitorProfile.country = input.country;
    if (input.city && !visitorProfile.city) visitorProfile.city = input.city;
    visitorProfile.updatedAt = now;
  }
  return { consentRecord, visitorProfile };
}

export function deriveConsentStatus(input: {
  consentStatus?: unknown;
  analytics: boolean;
  preferences: boolean;
  notifications_marketing: boolean;
}): ConsentStatus {
  if (
    input.consentStatus === 'accepted_all' ||
    input.consentStatus === 'rejected_non_essential' ||
    input.consentStatus === 'customized' ||
    input.consentStatus === 'withdrawn'
  ) {
    return input.consentStatus;
  }
  if (input.analytics && input.preferences && input.notifications_marketing) {
    return 'accepted_all';
  }
  if (!input.analytics && !input.preferences && !input.notifications_marketing) {
    return 'rejected_non_essential';
  }
  return 'customized';
}

export function upsertCrmClientFromSubmission(
  db: PlatformDatabase,
  input: {
    email: string;
    fullName: string;
    companyName?: string;
    phone?: string;
    country?: string;
    city?: string;
    address?: string;
    gender?: 'male' | 'female';
    dateOfBirth?: string;
    requestType: SiteRequestType;
    source?: 'client_portal' | 'service_request' | 'website_crm';
    analyticsConsent?: boolean;
    trafficSource?: string;
    userAgent?: string;
    approxLocation?: ApproxLocation | null;
  }
): { client: StoredClientAccount; isNew: boolean } {
  const email = normalizeEmail(input.email);
  const now = new Date().toISOString();
  const uaInfo = parseUserAgentInfo(input.userAgent);
  const cleanLocation = sanitizeApproxLocation(input.approxLocation);

  let existing = db.clients.find((c) => c.email.toLowerCase() === email);
  if (existing) {
    if (input.fullName && (!existing.fullName || existing.fullName === 'Client')) {
      existing.fullName = input.fullName.trim();
    } else if (input.fullName) {
      existing.fullName = input.fullName.trim();
    }
    if (input.companyName) existing.companyName = input.companyName.trim();
    if (input.phone) existing.phone = input.phone.trim();
    if (input.country) existing.country = input.country.trim();
    if (input.city) existing.city = input.city.trim();
    if (input.address) existing.address = input.address.trim();
    if (input.gender) existing.gender = input.gender;
    if (input.dateOfBirth) existing.dateOfBirth = input.dateOfBirth;
    existing.deviceType = uaInfo.deviceType;
    existing.osName = uaInfo.osName;
    existing.browserName = uaInfo.browserName;
    if (!existing.firstVisitAt) existing.firstVisitAt = existing.createdAt || now;
    existing.lastVisitAt = now;
    if (input.analyticsConsent && input.trafficSource) {
      existing.trafficSource = input.trafficSource.slice(0, 120);
    }
    if (cleanLocation) {
      existing.approximateLocation = cleanLocation;
    }
    const prevTypes = Array.isArray(existing.requestTypes) ? existing.requestTypes : [];
    if (!prevTypes.includes(input.requestType)) {
      existing.requestTypes = [...prevTypes, input.requestType];
    }
    const priorRequestCount = (db.siteRequests || []).filter(
      (r) => (r.contactInfo?.email || '').toLowerCase() === email || r.clientId === existing!.id
    ).length;
    if (existing.segment === 'lead' && priorRequestCount >= 1) {
      existing.segment = 'repeat';
    }
    existing.updatedAt = now;
    return { client: existing, isNew: false };
  }

  const created: StoredClientAccount = {
    id: `cli-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    fullName: input.fullName.trim() || email.split('@')[0],
    companyName: input.companyName?.trim() || '',
    phone: input.phone?.trim() || '',
    email,
    gender: input.gender || 'male',
    dateOfBirth: input.dateOfBirth || '',
    address: input.address?.trim() || '',
    country: input.country?.trim() || 'Iraq',
    city: input.city?.trim() || '',
    approximateLocation: cleanLocation,
    deviceType: uaInfo.deviceType,
    osName: uaInfo.osName,
    browserName: uaInfo.browserName,
    trafficSource: input.analyticsConsent && input.trafficSource ? input.trafficSource.slice(0, 120) : 'direct',
    firstVisitAt: now,
    lastVisitAt: now,
    requestTypes: [input.requestType],
    segment: 'lead',
    tags: [],
    emailVerified: false,
    source: input.source || 'website_crm',
    isActive: true,
    adminNotes: '',
    passwordSalt: '',
    passwordHash: '',
    createdAt: now,
    updatedAt: now,
  };
  db.clients.unshift(created);
  return { client: created, isNew: true };
}

export function appendClientNotification(
  db: PlatformDatabase,
  input: Omit<ClientNotificationItem, 'id' | 'isRead' | 'createdAt'>
) {
  if (!Array.isArray(db.clientNotifications)) db.clientNotifications = [];
  db.clientNotifications.unshift({
    ...input,
    id: `cnotif-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    isRead: false,
    createdAt: new Date().toISOString(),
  });
  if (db.clientNotifications.length > 400) {
    db.clientNotifications = db.clientNotifications.slice(0, 400);
  }
}

export function appendNotification(
  db: PlatformDatabase,
  input: Omit<NotificationItem, 'id' | 'isRead' | 'createdAt'>
) {
  db.notifications.unshift({
    ...input,
    id: `notif-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    isRead: false,
    createdAt: new Date().toISOString(),
  });
  if (db.notifications.length > 200) {
    db.notifications = db.notifications.slice(0, 200);
  }
}

export function sanitizeTeamMemberForPublic(member: TeamMember): TeamMember {
  return {
    ...member,
    // Strip sensitive PII strictly
    dateOfBirth: undefined,
    gender: undefined,
    nationality: undefined,
    socialLinks: (member.socialLinks || [])
      .filter((s) => s.isVisible)
      .sort((a, b) => a.order - b.order),
    contact: {
      workEmail:
        member.contact?.showContactPublicly && member.contact?.showEmailPublicly
          ? member.contact.workEmail
          : undefined,
      personalEmail: undefined,
      workPhone:
        member.contact?.showContactPublicly && member.contact?.showPhonePublicly
          ? member.contact.workPhone
          : undefined,
      personalPhone: undefined,
      whatsapp:
        member.contact?.showContactPublicly && member.contact?.showPhonePublicly
          ? member.contact.whatsapp
          : undefined,
      altPhone: undefined,
      preferredContact: member.contact?.showContactPublicly
        ? member.contact.preferredContact
        : undefined,
      showContactPublicly: Boolean(member.contact?.showContactPublicly),
      showEmailPublicly: Boolean(member.contact?.showEmailPublicly),
      showPhonePublicly: Boolean(member.contact?.showPhonePublicly),
    },
    documents: (member.documents || []).filter((d) => d.visibility === 'public'),
  };
}

export function buildPublicBootstrap(db: PlatformDatabase): PlatformPublicBootstrap {
  const publishedTeam = db.team
    .filter((m) => m.status === 'published')
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map(sanitizeTeamMemberForPublic);

  const visibleServices = db.services
    .filter((s) => s.isVisible)
    .sort((a, b) => a.order - b.order);

  const visibleSystems = db.systems
    .filter((s) => s.isVisible)
    .sort((a, b) => a.order - b.order);

  const visiblePortfolio = db.portfolio
    .filter((p) => p.isVisible && !p.isArchived)
    .sort((a, b) => a.order - b.order)
    .map((p) => ({
      ...p,
      clientName: p.clientPermitted && p.showClientName !== false ? p.clientName : undefined,
      clientLogoUrl: p.clientPermitted && p.showClientLogo !== false ? p.clientLogoUrl : undefined,
    }));

  const publicPortfolioClients = (db.portfolioClients || [])
    .filter((c) => c.isPublic && !c.isArchived)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const publicBrandIdentities = (db.brandIdentities || [])
    .filter((b) => b.isPublic && !b.isArchived)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const publicPortfolioAssets = (db.portfolioAssets || [])
    .filter((a) => a.visibility === 'public')
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const portfolioStats = computePortfolioStats(
    visiblePortfolio,
    publicPortfolioClients,
    publicBrandIdentities
  );

  const visibleTeamWorks = (db.teamWorks || [])
    .filter((w) => w.isVisible)
    .sort((a, b) => a.order - b.order || b.date.localeCompare(a.date));

  const visiblePackages = db.pricingPackages
    .filter((p) => p.isVisible)
    .sort((a, b) => a.order - b.order);

  const publicLibrary = db.libraryItems
    .filter((item) => item.approvalStatus === 'approved' && item.accessLevel === 'public')
    .sort((a, b) => b.publicationDate.localeCompare(a.publicationDate));

  const visibleCourses = (db.courses || [])
    .filter((c) => c.approvalStatus === 'approved' && c.isVisible)
    .sort((a, b) => a.order - b.order);

  const visibleTestimonials = db.testimonials.filter((t) => t.isVisible && t.isVerified);
  const enabledPaymentMethods = (db.paymentMethods || [])
    .filter((pm) => pm.isEnabled)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const publicServiceCategories = (db.serviceCategories || [])
    .filter((c) => c.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const publicMethodologyStages = (db.methodologyStages || [])
    .filter((m) => m.status === 'published')
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const publicContentCategories = (db.contentCategories || [])
    .filter((c) => c.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const nowIso = new Date().toISOString();
  const publicArticles = (db.articles || [])
    .filter((a) => a.status === 'published' && (!a.scheduledPublishAt || a.scheduledPublishAt <= nowIso))
    .sort((a, b) => (b.publishedAt || b.createdAt).localeCompare(a.publishedAt || a.createdAt));

  const publicDigitalProducts = (db.digitalProducts || [])
    .filter((dp) => dp.status === 'published')
    .sort((a, b) => a.displayOrder - b.displayOrder);

  return {
    company: {
      ...db.company,
      socialLinks: db.company.socialLinks.filter((s) => s.isVisible).sort((a, b) => a.order - b.order),
    },
    homepage: db.homepage,
    services: visibleServices,
    systems: visibleSystems,
    portfolio: visiblePortfolio,
    portfolioClients: publicPortfolioClients,
    brandIdentities: publicBrandIdentities,
    portfolioAssets: publicPortfolioAssets,
    pricingPackages: visiblePackages,
    pricingSettings: db.pricingSettings,
    team: publishedTeam,
    teamWorks: visibleTeamWorks,
    courses: visibleCourses,
    libraryCategories: [...db.libraryCategories].sort((a, b) => a.order - b.order),
    libraryItems: publicLibrary,
    testimonials: visibleTestimonials,
    paymentMethods: enabledPaymentMethods,
    socialPlatforms: (db.socialPlatforms || []).filter((sp) => sp.isActive).sort((a, b) => a.order - b.order),
    contentSocialLinks: (db.contentSocialLinks || [])
      .filter((lnk) => lnk.isActive && validateAndNormalizeExternalUrl(lnk.url).valid)
      .sort((a, b) => a.displayOrder - b.displayOrder),
    dynamicForms: db.dynamicForms || createDefaultDynamicForms(),
    cookieBannerConfig: db.cookieBannerConfig || createDefaultCookieBannerConfig(),
    brandSettings: db.brandSettings || createDefaultBrandSettings(),
    serviceCategories: publicServiceCategories,
    methodologyStages: publicMethodologyStages,
    contentCategories: publicContentCategories,
    articles: publicArticles,
    digitalProducts: publicDigitalProducts,
    corporateExperience: normalizeCorporateExperience(db.corporateExperience),
    stats: {
      publishedProjectsCount: portfolioStats.publishedProjectsCount,
      publishedLibraryCount: publicLibrary.length,
      publishedTeamCount: publishedTeam.length,
      activeServicesCount: visibleServices.length,
      publishedCoursesCount: visibleCourses.length,
      activeClientsCount: portfolioStats.activeClientsCount,
      sectorsServedCount: portfolioStats.sectorsServedCount,
      systemsAndWebsitesCount: portfolioStats.systemsAndWebsitesCount,
      brandIdentitiesCount: portfolioStats.brandIdentitiesCount,
      publishedMethodologyCount: publicMethodologyStages.length,
      publishedArticlesCount: publicArticles.length,
      publishedProductsCount: publicDigitalProducts.length,
    },
  };
}

export function getPublicBootstrapJson(db: PlatformDatabase): string {
  if (!cachedBootstrapJson) {
    cachedBootstrapJson = JSON.stringify(buildPublicBootstrap(db));
  }
  return cachedBootstrapJson;
}
