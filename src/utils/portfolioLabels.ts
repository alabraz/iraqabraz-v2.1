import type {
  ClientRelationshipStatus,
  ClientRelationshipType,
  PortfolioAssetCategory,
  PortfolioEntityType,
  ProjectLifecycleStatus,
} from '../types/platform';

export const PORTFOLIO_CATEGORY_LABELS: Record<string, { ar: string; en: string }> = {
  all: { ar: 'الكل', en: 'All' },
  websites: { ar: 'المواقع الإلكترونية', en: 'Websites' },
  web_applications: { ar: 'تطبيقات الويب', en: 'Web Applications' },
  erp_systems: { ar: 'أنظمة ERP', en: 'ERP Systems' },
  crm_systems: { ar: 'أنظمة CRM', en: 'CRM Systems' },
  business_automation: { ar: 'أتمتة الأعمال', en: 'Business Automation' },
  digital_transformation: { ar: 'التحول الرقمي', en: 'Digital Transformation' },
  branding_identity: { ar: 'الهويات البصرية', en: 'Brand Identity' },
  financial_admin_systems: { ar: 'الأنظمة المالية والإدارية', en: 'Financial & Admin Systems' },
  other_digital_solutions: { ar: 'حلول رقمية أخرى', en: 'Other Digital Solutions' },
  // Legacy compatibility keys
  applications: { ar: 'التطبيقات', en: 'Applications' },
  business_systems: { ar: 'أنظمة الأعمال', en: 'Business Systems' },
  financial_projects: { ar: 'المشاريع المالية', en: 'Financial Projects' },
  administrative_solutions: { ar: 'الحلول الإدارية', en: 'Administrative Solutions' },
  consulting: { ar: 'الاستشارات', en: 'Consulting' },
  design: { ar: 'التصميم', en: 'Design' },
  automation: { ar: 'الأتمتة', en: 'Automation' },
  data_analysis: { ar: 'تحليل البيانات', en: 'Data Analysis' },
  other: { ar: 'أخرى', en: 'Other' },
};

export const PRIMARY_PORTFOLIO_CATEGORIES = [
  'websites',
  'web_applications',
  'erp_systems',
  'crm_systems',
  'business_automation',
  'digital_transformation',
  'branding_identity',
  'financial_admin_systems',
  'other_digital_solutions',
] as const;

export const PROJECT_LIFECYCLE_LABELS: Record<
  ProjectLifecycleStatus,
  { ar: string; en: string; badgeClass: string; dotClass: string }
> = {
  completed: {
    ar: 'مكتمل',
    en: 'Completed',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  in_development: {
    ar: 'قيد التطوير',
    en: 'In Development',
    badgeClass: 'bg-blue-50 text-[#0F4C81] border-blue-200',
    dotClass: 'bg-[#2563EB]',
  },
  under_maintenance: {
    ar: 'قيد الصيانة والتطوير',
    en: 'Under Maintenance',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500',
  },
};

export const ENTITY_TYPE_LABELS: Record<PortfolioEntityType | 'all', { ar: string; en: string }> = {
  all: { ar: 'جميع الجهات', en: 'All Entities' },
  individual: { ar: 'فرد', en: 'Individual' },
  company: { ar: 'شركة', en: 'Company' },
  organization: { ar: 'منظمة', en: 'Organization' },
  office: { ar: 'مكتب', en: 'Office' },
  team: { ar: 'فريق', en: 'Team' },
  institution: { ar: 'مؤسسة', en: 'Institution' },
  government: { ar: 'جهة حكومية', en: 'Government' },
  other: { ar: 'أخرى', en: 'Other' },
};

export const RELATIONSHIP_TYPE_LABELS: Record<ClientRelationshipType, { ar: string; en: string }> = {
  permanent_client: { ar: 'عميل دائم', en: 'Permanent Client' },
  business_partner: { ar: 'شريك عمل', en: 'Business Partner' },
  strategic_partner: { ar: 'شريك استراتيجي', en: 'Strategic Partner' },
  service_client: { ar: 'عميل خدمة', en: 'Service Client' },
  previous_client: { ar: 'عميل سابق', en: 'Previous Client' },
};

export const RELATIONSHIP_STATUS_LABELS: Record<
  ClientRelationshipStatus,
  { ar: string; en: string; badgeClass: string; dotClass: string }
> = {
  active: {
    ar: 'مستمر',
    en: 'Active',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  paused: {
    ar: 'متوقف مؤقتاً',
    en: 'Paused',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  previous: {
    ar: 'سابق',
    en: 'Previous',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    dotClass: 'bg-slate-400',
  },
};

export const ASSET_CATEGORY_LABELS: Record<PortfolioAssetCategory, { ar: string; en: string }> = {
  logo: { ar: 'شعار', en: 'Logo' },
  guideline: { ar: 'دليل هوية', en: 'Guideline' },
  mockup: { ar: 'نموذج عرض', en: 'Mockup' },
  screenshot: { ar: 'لقطة واجهة', en: 'Screenshot' },
  source: { ar: 'ملف مصدري', en: 'Source File' },
  archive: { ar: 'أرشيف مضغوط', en: 'Archive (ZIP)' },
  document: { ar: 'وثيقة', en: 'Document' },
};

export function getCategoryLabel(category: string, lang: 'ar' | 'en'): string {
  const entry = PORTFOLIO_CATEGORY_LABELS[category];
  if (!entry) return category.replace(/_/g, ' ');
  return lang === 'ar' ? entry.ar : entry.en;
}
