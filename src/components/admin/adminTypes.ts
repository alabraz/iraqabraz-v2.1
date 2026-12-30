import type {
  ActivityLogItem,
  AdminRole,
  AdminUserPublic,
  AnalyticsSummary,
  BrandIdentityRecord,
  BrandSettings,
  ClientAccountPublic,
  CompanyInfo,
  ConsentHistoryItem,
  ContactMessageRecord,
  DocumentRecord,
  DocumentRevisionRecord,
  DocumentSettings,
  DocumentTemplateRecord,
  CookieBannerConfig,
  CookieConsentPreferences,
  CourseEnrollmentRecord,
  CourseItem,
  DocumentPrintTemplateConfig,
  DynamicFormConfig,
  DynamicFormId,
  HomepageContent,
  LibraryCategory,
  LibraryItem,
  NotificationItem,
  PaymentMethodConfig,
  PortfolioAssetRecord,
  PortfolioClientRecord,
  PortfolioProject,
  PricingPackage,
  PricingSettings,
  PrivacyDataRequest,
  PushSubscriptionRecord,
  RbacRoleDefinition,
  RecruitmentApplication,
  ServiceItem,
  ServiceRequestRecord,
  SiteRequestRecord,
  SocialPlatformDefinition,
  SystemProduct,
  TeamMember,
  TeamWorkItem,
  TestimonialItem,
  VisitorLogRecord,
  VisitorProfileSummary,
  StrategicServiceCategory,
  MethodologyStage,
  ContentCategoryRecord,
  ArticleRecord,
  DigitalProductRecord,
  DataAuditLogRecord,
  ContentSocialLinkRecord,
} from '../../types/platform';
import type { CorporateExperienceConfig } from '../../types/corporateExperience';

export type AdminTabId =
  | 'overview'
  | 'unified_requests'
  | 'payments'
  | 'clients'
  | 'requests'
  | 'recruitment'
  | 'team'
  | 'courses'
  | 'library'
  | 'services'
  | 'methodology'
  | 'systems'
  | 'portfolio'
  | 'insights'
  | 'data_quality'
  | 'pricing'
  | 'cms'
  | 'social_media'
  | 'forms_templates'
  | 'documents'
  | 'branding'
  | 'contact'
  | 'visitor_intelligence'
  | 'cookie_privacy'
  | 'rbac_roles'
  | 'security'
  | 'supabase';

export const ROLE_SCOPES: Record<AdminRole, string[]> = {
  super_admin: ['*'],
  editor: ['content', 'courses', 'services', 'systems', 'portfolio', 'pricing', 'contact', 'analytics'],
  team_manager: ['team', 'analytics'],
  library_manager: ['library', 'analytics'],
  recruitment_manager: ['recruitment', 'team:read', 'analytics'],
  requests_manager: ['requests', 'payments', 'courses', 'contact', 'pricing:read', 'analytics'],
};

export function canRoleAccess(role: AdminRole, scope: string): boolean {
  const scopes = ROLE_SCOPES[role] || [];
  return scopes.includes('*') || scopes.includes(scope);
}

export type AdminPrintTarget =
  | { kind: 'tab'; tab: AdminTabId }
  | { kind: 'all' }
  | { kind: 'unified_request'; request: SiteRequestRecord }
  | { kind: 'filtered_unified_requests'; requests: SiteRequestRecord[]; filterLabel: string }
  | { kind: 'applicant'; applicant: RecruitmentApplication }
  | { kind: 'filtered_recruitment'; apps: RecruitmentApplication[]; filterLabel: string }
  | { kind: 'service_request'; request: ServiceRequestRecord }
  | { kind: 'filtered_requests'; requests: ServiceRequestRecord[]; filterLabel: string }
  | { kind: 'filtered_clients'; clients: ClientAccountPublic[]; filterLabel: string };

export interface AdminOverviewPayload {
  role: AdminRole;
  company: CompanyInfo;
  homepage: HomepageContent;
  services: ServiceItem[];
  systems: SystemProduct[];
  portfolio: PortfolioProject[];
  portfolioClients?: PortfolioClientRecord[];
  brandIdentities?: BrandIdentityRecord[];
  portfolioAssets?: PortfolioAssetRecord[];
  serviceCategories?: StrategicServiceCategory[];
  methodologyStages?: MethodologyStage[];
  contentCategories?: ContentCategoryRecord[];
  articles?: ArticleRecord[];
  digitalProducts?: DigitalProductRecord[];
  dataAuditLogs?: DataAuditLogRecord[];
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
  siteRequests: SiteRequestRecord[];
  paymentMethods: PaymentMethodConfig[];
  clients: ClientAccountPublic[];
  visitorLogs: VisitorLogRecord[];
  visitorProfiles: VisitorProfileSummary[];
  pushSubscriptions: PushSubscriptionRecord[];
  consentRecords: CookieConsentPreferences[];
  consentHistory?: ConsentHistoryItem[];
  privacyRequests?: PrivacyDataRequest[];
  socialPlatforms?: SocialPlatformDefinition[];
  contentSocialLinks?: ContentSocialLinkRecord[];
  dynamicForms?: Partial<Record<DynamicFormId, DynamicFormConfig>>;
  documentTemplate?: DocumentPrintTemplateConfig;
  brandSettings?: BrandSettings;
  documents?: DocumentRecord[];
  documentTemplates?: DocumentTemplateRecord[];
  documentRevisions?: DocumentRevisionRecord[];
  documentSettings?: DocumentSettings;
  rbacRoles?: RbacRoleDefinition[];
  cookieBannerConfig?: CookieBannerConfig;
  contactMessages: ContactMessageRecord[];
  testimonials: TestimonialItem[];
  adminUsers: AdminUserPublic[];
  activityLogs: ActivityLogItem[];
  notifications: NotificationItem[];
  analytics: AnalyticsSummary;
  storageStats: {
    publicCount: number;
    privateCount: number;
    totalBytes: number;
  };
}

export async function adminFetch<T>(
  url: string,
  token: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload?.error || `Request failed (${res.status})`);
  }
  return payload as T;
}

export async function fetchProtectedBlobUrl(fileUrl: string, token: string): Promise<string> {
  if (!fileUrl.startsWith('/api/files/private/')) {
    return fileUrl;
  }
  const res = await fetch(fileUrl, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error('Could not access protected file.');
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export async function downloadProtectedFile(fileUrl: string, token: string, fileName?: string) {
  const targetUrl = fileUrl.includes('?') ? `${fileUrl}&download=1` : `${fileUrl}?download=1`;
  const res = await fetch(targetUrl, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error('Could not access protected file.');
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileName || fileUrl.split('/').pop() || 'file';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}
