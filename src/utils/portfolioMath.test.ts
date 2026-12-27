import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProjectJsonLd,
  buildProjectWhatsAppUrl,
  computePortfolioStats,
  filterPortfolioProjects,
  filterPublicPortfolioAssets,
  mapPortfolioCategoryToServiceId,
  normalizeProjectStatus,
  sanitizeExternalHref,
  slugifyPortfolio,
} from './portfolioMath.ts';
import type {
  BrandIdentityRecord,
  PortfolioAssetRecord,
  PortfolioClientRecord,
  PortfolioProject,
} from '../types/platform.ts';

const baseProject = (overrides: Partial<PortfolioProject>): PortfolioProject => ({
  id: 'p1',
  slug: 'project-1',
  category: 'websites',
  entityType: 'company',
  titleAr: 'منصة تجريبية',
  titleEn: 'Sample Platform',
  summaryAr: 'ملخص',
  summaryEn: 'Summary',
  descriptionAr: 'وصف',
  descriptionEn: 'Description',
  problemAr: '',
  problemEn: '',
  solutionAr: '',
  solutionEn: '',
  clientPermitted: true,
  projectDate: '2026-01',
  status: 'completed',
  technologies: ['React', 'TypeScript'],
  contributorIds: [],
  coverImageUrl: '/cover.png',
  galleryUrls: [],
  relatedProjectIds: [],
  isVisible: true,
  isFeatured: false,
  order: 1,
  ...overrides,
});

const baseClient = (overrides: Partial<PortfolioClientRecord>): PortfolioClientRecord => ({
  id: 'c1',
  nameAr: 'شركة النخبة',
  nameEn: 'Elite Co',
  slug: 'elite-co',
  logoUrl: '/logo.png',
  businessActivityAr: 'تقنية',
  businessActivityEn: 'Technology',
  industry: 'Technology',
  descriptionAr: '',
  descriptionEn: '',
  relationshipType: 'strategic_partner',
  relationshipStatus: 'active',
  servicesDelivered: [],
  displayOrder: 1,
  isPublic: true,
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01',
  ...overrides,
});

test('computePortfolioStats computes real counts excluding archived and hidden records', () => {
  const projects: PortfolioProject[] = [
    baseProject({ id: 'p1', category: 'websites', businessActivityEn: 'Technology' }),
    baseProject({ id: 'p2', category: 'erp_systems', businessActivityEn: 'Logistics' }),
    baseProject({ id: 'p3', category: 'branding_identity', businessActivityEn: 'Retail' }),
    baseProject({ id: 'p4', category: 'websites', isVisible: false }),
    baseProject({ id: 'p5', category: 'erp_systems', isArchived: true }),
  ];
  const clients: PortfolioClientRecord[] = [
    baseClient({ id: 'c1', relationshipStatus: 'active', industry: 'Technology' }),
    baseClient({ id: 'c2', relationshipStatus: 'previous', industry: 'Finance' }),
    baseClient({ id: 'c3', relationshipStatus: 'active', isPublic: false }),
    baseClient({ id: 'c4', relationshipStatus: 'active', isArchived: true }),
  ];
  const brands: BrandIdentityRecord[] = [
    {
      id: 'b1',
      brandNameAr: 'هوية',
      brandNameEn: 'Brand',
      slug: 'brand',
      primaryLogoUrl: '/l.png',
      logoVariations: [],
      colorPalette: [],
      typography: [],
      usagePatternsAr: '',
      usagePatternsEn: '',
      mockupUrls: [],
      descriptionAr: '',
      descriptionEn: '',
      displayOrder: 1,
      isPublic: true,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    },
  ];

  const stats = computePortfolioStats(projects, clients, brands);
  assert.equal(stats.publishedProjectsCount, 3);
  assert.equal(stats.activeClientsCount, 1);
  assert.equal(stats.systemsAndWebsitesCount, 2);
  assert.equal(stats.brandIdentitiesCount, 1);
  assert.ok(stats.sectorsServedCount >= 4);
});

test('filterPortfolioProjects filters by category, activity, tech, lifecycle status, and excludes archived', () => {
  const clients = [baseClient({ id: 'c1', industry: 'Energy' })];
  const projects = [
    baseProject({
      id: 'p1',
      category: 'erp_systems',
      partnerClientId: 'c1',
      technologies: ['PostgreSQL', 'React'],
      projectLifecycleStatus: 'in_development',
    }),
    baseProject({
      id: 'p2',
      category: 'websites',
      technologies: ['Next.js'],
      projectLifecycleStatus: 'completed',
    }),
    baseProject({
      id: 'p3',
      category: 'erp_systems',
      isArchived: true,
      technologies: ['PostgreSQL'],
    }),
  ];

  assert.equal(filterPortfolioProjects(projects, clients, { category: 'erp_systems' }).length, 1);
  assert.equal(filterPortfolioProjects(projects, clients, { technology: 'postgresql' }).length, 1);
  assert.equal(filterPortfolioProjects(projects, clients, { activity: 'energy' }).length, 1);
  assert.equal(filterPortfolioProjects(projects, clients, { status: 'in_development' }).length, 1);
  assert.equal(filterPortfolioProjects(projects, clients, { query: 'elite' }).length, 1);
});

test('filterPublicPortfolioAssets strictly excludes internal assets', () => {
  const assets: PortfolioAssetRecord[] = [
    {
      id: 'a1',
      projectId: 'p1',
      fileName: 'public.pdf',
      fileUrl: '/public.pdf',
      fileType: 'pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: 1024,
      fileCategory: 'guideline',
      visibility: 'public',
      displayOrder: 1,
      createdAt: '2026-01-01',
    },
    {
      id: 'a2',
      projectId: 'p1',
      fileName: 'secret-source.ai',
      fileUrl: '/api/files/private/secret.ai',
      fileType: 'ai',
      mimeType: 'application/postscript',
      fileSizeBytes: 2048,
      fileCategory: 'source',
      visibility: 'internal',
      displayOrder: 2,
      createdAt: '2026-01-01',
    },
  ];

  const pub = filterPublicPortfolioAssets(assets, { projectId: 'p1' });
  assert.equal(pub.length, 1);
  assert.equal(pub[0].id, 'a1');
});

test('normalizeProjectStatus, slugifyPortfolio, sanitizeExternalHref, WhatsApp URL, and JSON-LD work safely', () => {
  assert.equal(normalizeProjectStatus({ status: 'ongoing' }), 'in_development');
  assert.equal(normalizeProjectStatus({ status: 'completed', projectLifecycleStatus: 'under_maintenance' }), 'under_maintenance');
  assert.equal(slugifyPortfolio('  ABRAZ Enterprise Portal! '), 'abraz-enterprise-portal');
  assert.equal(sanitizeExternalHref('https://iraqabraz.com'), 'https://iraqabraz.com');
  assert.equal(sanitizeExternalHref('javascript:alert(1)'), null);
  assert.equal(mapPortfolioCategoryToServiceId('erp_systems'), 'erp_systems');
  assert.equal(mapPortfolioCategoryToServiceId('branding_identity'), 'design_branding');

  const wa = buildProjectWhatsAppUrl('ABRAZ Portal', 'Websites', '9647809858673', 'ar');
  assert.ok(wa.startsWith('https://wa.me/9647809858673?text='));
  assert.ok(decodeURIComponent(wa).includes('ABRAZ Portal'));

  const jsonLd = buildProjectJsonLd(baseProject({ slug: 'demo' }), 'https://iraqabraz.com/', 'en');
  assert.equal(jsonLd['@type'], 'CreativeWork');
  assert.equal(jsonLd.url, 'https://iraqabraz.com/portfolio/demo');
});
