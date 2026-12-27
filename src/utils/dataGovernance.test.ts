import test from 'node:test';
import assert from 'node:assert/strict';
import {
  articleInputSchema,
  methodologyStageInputSchema,
  runDataQualityAudit,
  safeUrlOrPathSchema,
  slugSchema,
} from './dataGovernance.ts';
import type { MethodologyStage, PortfolioProject, ServiceItem } from '../types/platform.ts';

test('safeUrlOrPathSchema allows safe relative paths and http(s) URLs, rejects javascript:', () => {
  assert.equal(safeUrlOrPathSchema.safeParse('/services/erp').success, true);
  assert.equal(safeUrlOrPathSchema.safeParse('https://iraqabraz.com').success, true);
  assert.equal(safeUrlOrPathSchema.safeParse('').success, true);
  assert.equal(safeUrlOrPathSchema.safeParse('javascript:alert(1)').success, false);
  assert.equal(safeUrlOrPathSchema.safeParse('//evil.com').success, false);
});

test('slugSchema accepts valid slugs and rejects spaces or symbols', () => {
  assert.equal(slugSchema.safeParse('digital-transformation').success, true);
  assert.equal(slugSchema.safeParse('invalid slug!').success, false);
  assert.equal(slugSchema.safeParse('a').success, false);
});

test('methodologyStageInputSchema validates required Arabic title and defaults status', () => {
  const valid = methodologyStageInputSchema.safeParse({
    stageNumber: '01',
    titleAr: 'الاكتشاف',
  });
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.status, 'published');
  }

  const invalid = methodologyStageInputSchema.safeParse({
    stageNumber: '01',
    titleAr: 'ا',
  });
  assert.equal(invalid.success, false);
});

test('articleInputSchema rejects negative readingTime and unsafe cover URL', () => {
  const bad = articleInputSchema.safeParse({
    titleAr: 'مقال اختباري',
    readingTimeMinutes: 0,
    coverImageUrl: 'javascript:void(0)',
  });
  assert.equal(bad.success, false);
});

test('runDataQualityAudit detects duplicate slugs, broken srv-dev reference, missing media, and invalid URL', () => {
  const services: ServiceItem[] = [
    {
      id: 'srv-1',
      slug: 'dup-slug',
      category: 'financial',
      titleAr: 'خدمة مالية',
      titleEn: 'Finance',
      shortDescAr: 'وصف',
      shortDescEn: 'desc',
      descriptionAr: 'وصف تفصيلي',
      descriptionEn: 'Full desc',
      icon: 'chart',
      benefitsAr: [],
      benefitsEn: [],
      deliverablesAr: ['تقرير'],
      deliverablesEn: ['Report'],
      processAr: [],
      processEn: [],
      estimatedDurationAr: 'أسبوع',
      estimatedDurationEn: '1 week',
      pricingModel: 'custom_quote',
      customQuoteAvailable: true,
      relatedServiceIds: ['srv-dev'], // broken reference
      ctaLabelAr: 'اطلب',
      ctaLabelEn: 'Request',
      isVisible: true,
      isFeatured: false,
      order: 1,
    },
    {
      id: 'srv-2',
      slug: 'dup-slug',
      category: 'digital',
      titleAr: 'خدمة رقمية',
      titleEn: '',
      shortDescAr: '',
      shortDescEn: '',
      descriptionAr: '',
      descriptionEn: '',
      icon: 'code',
      benefitsAr: [],
      benefitsEn: [],
      deliverablesAr: [],
      deliverablesEn: [],
      processAr: [],
      processEn: [],
      estimatedDurationAr: '',
      estimatedDurationEn: '',
      pricingModel: 'custom_quote',
      customQuoteAvailable: true,
      relatedServiceIds: [],
      ctaLabelAr: 'اطلب',
      ctaLabelEn: 'Request',
      isVisible: false,
      isFeatured: false,
      order: 2,
    },
  ];

  const projects: PortfolioProject[] = [
    {
      id: 'prj-1',
      slug: 'sample-proj',
      titleAr: 'مشروع',
      titleEn: 'Project',
      category: 'websites',
      summaryAr: 'ملخص',
      summaryEn: 'Summary',
      descriptionAr: 'وصف',
      descriptionEn: 'Desc',
      problemAr: '',
      problemEn: '',
      solutionAr: '',
      solutionEn: '',
      clientPermitted: false,
      status: 'completed',
      technologies: [],
      contributorIds: [],
      relatedProjectIds: [],
      coverImageUrl: '',
      galleryUrls: [],
      liveUrl: 'javascript:alert(1)',
      projectDate: '2026',
      isFeatured: false,
      isVisible: true,
      order: 1,
    },
  ];

  const stages: MethodologyStage[] = [
    {
      id: 'st-1',
      stageNumber: '01',
      slug: 'discover',
      titleAr: 'الاكتشاف',
      titleEn: 'Discovery',
      descriptionAr: 'وصف',
      descriptionEn: 'Desc',
      goalAr: 'هدف',
      goalEn: 'Goal',
      activitiesAr: ['مقابلة'],
      activitiesEn: ['Interview'],
      inputsAr: ['بيانات'],
      inputsEn: ['Data'],
      deliverables: [{ id: 'd1', titleAr: 'تقرير', titleEn: 'Report', descriptionAr: '', descriptionEn: '' }],
      linkedDocuments: [],
      icon: 'compass',
      displayOrder: 1,
      status: 'published',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ];

  const report = runDataQualityAudit({
    services,
    methodologyStages: stages,
    projects,
    clients: [],
    brandIdentities: [],
    assets: [],
    articles: [],
    digitalProducts: [],
    team: [],
  });

  assert.equal(report.totalRecords, 4);
  assert.equal(report.duplicateCount, 1);
  assert.equal(report.brokenReferenceCount, 1);
  assert.equal(report.invalidUrlCount, 1);
  assert.equal(report.missingMediaCount, 1);
  assert.equal(report.unlinkedCount, 1);
  assert.equal(report.unpublishedCount, 1);
  assert.ok(report.completenessScore < 100 && report.completenessScore >= 0);
});
