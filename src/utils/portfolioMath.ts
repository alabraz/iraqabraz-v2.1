import type {
  BrandIdentityRecord,
  PortfolioAssetRecord,
  PortfolioClientRecord,
  PortfolioProject,
} from '../types/platform.ts';

export interface PortfolioRealStats {
  publishedProjectsCount: number;
  activeClientsCount: number;
  sectorsServedCount: number;
  systemsAndWebsitesCount: number;
  brandIdentitiesCount: number;
}

const SYSTEM_AND_WEBSITE_CATEGORIES = new Set([
  'websites',
  'web_applications',
  'applications',
  'erp_systems',
  'crm_systems',
  'business_systems',
  'financial_admin_systems',
  'business_automation',
  'automation',
  'digital_transformation',
]);

export function computePortfolioStats(
  projects: readonly PortfolioProject[],
  clients: readonly PortfolioClientRecord[],
  brandIdentities: readonly BrandIdentityRecord[] = []
): PortfolioRealStats {
  const publishedProjects = projects.filter((p) => p.isVisible && !p.isArchived);
  const publicClients = clients.filter((c) => c.isPublic && !c.isArchived);
  const activeClients = publicClients.filter((c) => c.relationshipStatus === 'active');

  const sectors = new Set<string>();
  for (const p of publishedProjects) {
    const activity = (p.businessActivityEn || p.businessActivityAr || '').trim().toLowerCase();
    if (activity) sectors.add(activity);
    else if (p.category) sectors.add(p.category.toLowerCase());
  }
  for (const c of publicClients) {
    const sector = (c.industry || c.businessActivityEn || c.businessActivityAr || '').trim().toLowerCase();
    if (sector) sectors.add(sector);
  }

  const systemsAndWebsitesCount = publishedProjects.filter((p) =>
    SYSTEM_AND_WEBSITE_CATEGORIES.has(p.category)
  ).length;

  const publishedBrandsCount = brandIdentities.filter((b) => b.isPublic && !b.isArchived).length;

  return {
    publishedProjectsCount: publishedProjects.length,
    activeClientsCount: activeClients.length,
    sectorsServedCount: sectors.size,
    systemsAndWebsitesCount,
    brandIdentitiesCount: publishedBrandsCount,
  };
}

export interface PortfolioFilterOptions {
  category?: string;
  activity?: string;
  technology?: string;
  status?: string;
  entityType?: string;
  query?: string;
}

export function normalizeProjectStatus(
  project: Pick<PortfolioProject, 'status' | 'projectLifecycleStatus'>
): 'completed' | 'in_development' | 'under_maintenance' {
  const raw = project.projectLifecycleStatus || project.status;
  if (raw === 'in_development' || raw === 'ongoing') return 'in_development';
  if (raw === 'under_maintenance') return 'under_maintenance';
  return 'completed';
}

export function filterPortfolioProjects(
  projects: readonly PortfolioProject[],
  clients: readonly PortfolioClientRecord[],
  opts: PortfolioFilterOptions
): PortfolioProject[] {
  const clientMap = new Map(clients.map((c) => [c.id, c]));
  const q = (opts.query || '').trim().toLowerCase();

  return projects.filter((p) => {
    if (!p.isVisible || p.isArchived) return false;
    if (opts.category && opts.category !== 'all' && p.category !== opts.category) return false;
    if (opts.entityType && opts.entityType !== 'all' && (p.entityType || 'company') !== opts.entityType) {
      return false;
    }
    if (opts.status && opts.status !== 'all') {
      if (normalizeProjectStatus(p) !== opts.status) return false;
    }
    if (opts.activity && opts.activity !== 'all') {
      const linked = p.partnerClientId ? clientMap.get(p.partnerClientId) : undefined;
      const actCandidates = [
        p.businessActivityAr,
        p.businessActivityEn,
        linked?.industry,
        linked?.businessActivityAr,
        linked?.businessActivityEn,
      ]
        .filter(Boolean)
        .map((s) => String(s).trim().toLowerCase());
      if (!actCandidates.includes(opts.activity.trim().toLowerCase())) return false;
    }
    if (opts.technology && opts.technology !== 'all') {
      const techNeedle = opts.technology.trim().toLowerCase();
      if (!(p.technologies || []).some((t) => t.trim().toLowerCase() === techNeedle)) return false;
    }
    if (q) {
      const linked = p.partnerClientId ? clientMap.get(p.partnerClientId) : undefined;
      const haystack = [
        p.titleAr,
        p.titleEn,
        p.summaryAr,
        p.summaryEn,
        p.businessActivityAr,
        p.businessActivityEn,
        p.clientPermitted && p.showClientName !== false ? p.clientName : '',
        linked && linked.isPublic ? linked.nameAr : '',
        linked && linked.isPublic ? linked.nameEn : '',
        ...(p.technologies || []),
        ...(p.servicesProvided || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function filterPublicPortfolioAssets(
  assets: readonly PortfolioAssetRecord[],
  scope: { projectId?: string; clientId?: string; brandIdentityId?: string }
): PortfolioAssetRecord[] {
  return assets
    .filter((a) => {
      if (a.visibility !== 'public') return false;
      if (scope.projectId && a.projectId === scope.projectId) return true;
      if (scope.brandIdentityId && a.brandIdentityId === scope.brandIdentityId) return true;
      if (scope.clientId && a.clientId === scope.clientId) return true;
      return false;
    })
    .sort((a, b) => a.displayOrder - b.displayOrder);
}

export function slugifyPortfolio(input: string, fallbackPrefix = 'item'): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/['"`]/g, '')
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  if (cleaned) return cleaned;
  return `${fallbackPrefix}-${Date.now().toString(36)}`;
}

export function sanitizeExternalHref(url?: string): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

export function buildProjectWhatsAppUrl(
  projectTitle: string,
  categoryLabel: string,
  whatsappIntl = '9647809858673',
  lang: 'ar' | 'en' = 'ar'
): string {
  const digits = whatsappIntl.replace(/\D/g, '') || '9647809858673';
  const text =
    lang === 'ar'
      ? `مرحباً الأبرز، أود طلب خدمة مشابهة للمشروع: "${projectTitle}" (التصنيف: ${categoryLabel}).`
      : `Hello ABRAZ, I would like to request a service similar to the project: "${projectTitle}" (Category: ${categoryLabel}).`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function mapPortfolioCategoryToServiceId(category: string): string {
  switch (category) {
    case 'websites':
    case 'web_applications':
    case 'applications':
      return 'websites';
    case 'erp_systems':
    case 'crm_systems':
    case 'business_systems':
      return 'erp_systems';
    case 'financial_projects':
    case 'financial_admin_systems':
      return 'financial';
    case 'administrative_solutions':
      return 'administrative';
    case 'branding_identity':
    case 'design':
      return 'design_branding';
    case 'business_automation':
    case 'automation':
    case 'digital_transformation':
    case 'data_analysis':
      return 'digital';
    case 'consulting':
      return 'consulting';
    default:
      return 'other';
  }
}

export function buildProjectJsonLd(
  project: PortfolioProject,
  baseUrl: string,
  lang: 'ar' | 'en'
): Record<string, unknown> {
  const origin = baseUrl.replace(/\/$/, '');
  const title = lang === 'ar' ? project.titleAr : project.titleEn;
  const description = lang === 'ar' ? project.summaryAr : project.summaryEn;
  const image = project.ogImageUrl || project.coverImageUrl || '/assets/brand/og-abraz-v2.png';
  const absImage = image.startsWith('http') ? image : `${origin}${image.startsWith('/') ? '' : '/'}${image}`;

  return {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: title,
    description,
    url: `${origin}/portfolio/${encodeURIComponent(project.slug)}`,
    image: absImage,
    datePublished: project.projectDate || undefined,
    creator: {
      '@type': 'Organization',
      name: 'ABRAZ | الأبرز',
      url: origin,
    },
    keywords: (project.technologies || []).join(', '),
  };
}

export function buildPartnerJsonLd(
  client: PortfolioClientRecord,
  baseUrl: string,
  lang: 'ar' | 'en'
): Record<string, unknown> {
  const origin = baseUrl.replace(/\/$/, '');
  const logo = client.logoUrl || '/assets/brand/abraz-mark-light-v2.png';
  const absLogo = logo.startsWith('http') ? logo : `${origin}${logo.startsWith('/') ? '' : '/'}${logo}`;

  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: lang === 'ar' ? client.nameAr : client.nameEn || client.nameAr,
    description: lang === 'ar' ? client.descriptionAr : client.descriptionEn || client.descriptionAr,
    url: sanitizeExternalHref(client.websiteUrl) || `${origin}/partners/${encodeURIComponent(client.slug)}`,
    logo: absLogo,
    industry: client.industry || undefined,
  };
}
