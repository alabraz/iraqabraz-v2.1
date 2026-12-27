import { z } from 'zod';
import type {
  ArticleRecord,
  BrandIdentityRecord,
  DigitalProductRecord,
  MethodologyStage,
  PortfolioAssetRecord,
  PortfolioClientRecord,
  PortfolioProject,
  ServiceItem,
  TeamMember,
} from '../types/platform.ts';

// ---------------------------------------------------------------------------
// SHARED ZOD VALIDATION SCHEMAS (Frontend + Backend Governance Layer)
// ---------------------------------------------------------------------------

export const safeUrlOrPathSchema = z
  .string()
  .trim()
  .refine(
    (val) => {
      if (!val) return true;
      if (val.startsWith('/') && !val.startsWith('//')) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'URL must start with https://, http://, or a safe relative path (/).' }
  );

export const slugSchema = z
  .string()
  .trim()
  .min(2)
  .max(90)
  .regex(/^[a-z0-9\u0600-\u06FF-]+$/, 'Slug may only contain letters, digits, Arabic letters, and hyphens.');

export const publicationStatusSchema = z.enum(['draft', 'published', 'archived']);

export const methodologyDeliverableSchema = z.object({
  id: z.string().min(1),
  titleAr: z.string().trim().min(1),
  titleEn: z.string().trim().optional().default(''),
  descriptionAr: z.string().trim().optional().default(''),
  descriptionEn: z.string().trim().optional().default(''),
});

export const methodologyLinkedDocSchema = z.object({
  id: z.string().min(1),
  titleAr: z.string().trim().min(1),
  titleEn: z.string().trim().optional().default(''),
  url: safeUrlOrPathSchema,
});

export const methodologyStageInputSchema = z.object({
  stageNumber: z.string().trim().min(1).max(12),
  slug: z.string().trim().optional(),
  titleAr: z.string().trim().min(2).max(140),
  titleEn: z.string().trim().max(140).optional().default(''),
  descriptionAr: z.string().trim().max(2000).optional().default(''),
  descriptionEn: z.string().trim().max(2000).optional().default(''),
  goalAr: z.string().trim().max(1000).optional().default(''),
  goalEn: z.string().trim().max(1000).optional().default(''),
  activitiesAr: z.array(z.string().trim().min(1)).optional().default([]),
  activitiesEn: z.array(z.string().trim().min(1)).optional().default([]),
  inputsAr: z.array(z.string().trim().min(1)).optional().default([]),
  inputsEn: z.array(z.string().trim().min(1)).optional().default([]),
  deliverables: z.array(methodologyDeliverableSchema).optional().default([]),
  linkedDocuments: z.array(methodologyLinkedDocSchema).optional().default([]),
  estimatedDurationAr: z.string().trim().max(120).optional().default(''),
  estimatedDurationEn: z.string().trim().max(120).optional().default(''),
  previousStageId: z.string().trim().optional().nullable(),
  nextStageId: z.string().trim().optional().nullable(),
  icon: z.string().trim().max(50).optional().default('Compass'),
  imageUrl: safeUrlOrPathSchema.optional().default(''),
  displayOrder: z.number().int().min(0).max(999).optional().default(0),
  status: publicationStatusSchema.optional().default('published'),
});

export const serviceFaqSchema = z.object({
  id: z.string().min(1),
  questionAr: z.string().trim().min(2),
  questionEn: z.string().trim().optional().default(''),
  answerAr: z.string().trim().min(2),
  answerEn: z.string().trim().optional().default(''),
});

export const serviceRichInputSchema = z.object({
  titleAr: z.string().trim().min(2).max(160),
  titleEn: z.string().trim().max(160).optional().default(''),
  slug: z.string().trim().optional(),
  category: z.string().trim().min(2).max(80),
  strategicCategoryId: z.string().trim().optional(),
  shortDescAr: z.string().trim().max(600).optional().default(''),
  shortDescEn: z.string().trim().max(600).optional().default(''),
  descriptionAr: z.string().trim().max(5000).optional().default(''),
  descriptionEn: z.string().trim().max(5000).optional().default(''),
  businessProblemsAr: z.array(z.string().trim()).optional().default([]),
  businessProblemsEn: z.array(z.string().trim()).optional().default([]),
  proposedSolutionsAr: z.array(z.string().trim()).optional().default([]),
  proposedSolutionsEn: z.array(z.string().trim()).optional().default([]),
  benefitsAr: z.array(z.string().trim()).optional().default([]),
  benefitsEn: z.array(z.string().trim()).optional().default([]),
  deliverablesAr: z.array(z.string().trim()).optional().default([]),
  deliverablesEn: z.array(z.string().trim()).optional().default([]),
  processAr: z.array(z.string().trim()).optional().default([]),
  processEn: z.array(z.string().trim()).optional().default([]),
  targetAudienceAr: z.array(z.string().trim()).optional().default([]),
  targetAudienceEn: z.array(z.string().trim()).optional().default([]),
  requirementsAr: z.array(z.string().trim()).optional().default([]),
  requirementsEn: z.array(z.string().trim()).optional().default([]),
  technologies: z.array(z.string().trim()).optional().default([]),
  galleryUrls: z.array(safeUrlOrPathSchema).optional().default([]),
  relatedServiceIds: z.array(z.string().trim()).optional().default([]),
  relatedProjectIds: z.array(z.string().trim()).optional().default([]),
  implementationStageIds: z.array(z.string().trim()).optional().default([]),
  faqs: z.array(serviceFaqSchema).optional().default([]),
  estimatedDurationAr: z.string().trim().max(120).optional().default(''),
  estimatedDurationEn: z.string().trim().max(120).optional().default(''),
  coverImageUrl: safeUrlOrPathSchema.optional().default(''),
  seoTitleAr: z.string().trim().max(180).optional().default(''),
  seoTitleEn: z.string().trim().max(180).optional().default(''),
  seoDescriptionAr: z.string().trim().max(320).optional().default(''),
  seoDescriptionEn: z.string().trim().max(320).optional().default(''),
  ogImageUrl: safeUrlOrPathSchema.optional().default(''),
  publicationStatus: publicationStatusSchema.optional().default('published'),
  isVisible: z.boolean().optional().default(true),
  isFeatured: z.boolean().optional().default(false),
  order: z.number().int().min(0).max(999).optional().default(0),
});

export const articleInputSchema = z.object({
  titleAr: z.string().trim().min(3).max(180),
  titleEn: z.string().trim().max(180).optional().default(''),
  slug: z.string().trim().optional(),
  categorySlug: z.string().trim().min(1).max(80).optional().default('digital-transformation'),
  authorMemberId: z.string().trim().optional(),
  excerptAr: z.string().trim().max(500).optional().default(''),
  excerptEn: z.string().trim().max(500).optional().default(''),
  contentAr: z.string().trim().max(40000).optional().default(''),
  contentEn: z.string().trim().max(40000).optional().default(''),
  coverImageUrl: safeUrlOrPathSchema.optional().default(''),
  tags: z.array(z.string().trim().min(1)).optional().default([]),
  readingTimeMinutes: z.number().int().min(1).max(120).optional().default(4),
  status: publicationStatusSchema.optional().default('draft'),
  scheduledPublishAt: z.string().trim().optional().nullable(),
  seoTitleAr: z.string().trim().max(180).optional().default(''),
  seoTitleEn: z.string().trim().max(180).optional().default(''),
  seoDescriptionAr: z.string().trim().max(320).optional().default(''),
  seoDescriptionEn: z.string().trim().max(320).optional().default(''),
  ogImageUrl: safeUrlOrPathSchema.optional().default(''),
});

export const digitalProductInputSchema = z.object({
  titleAr: z.string().trim().min(2).max(160),
  titleEn: z.string().trim().max(160).optional().default(''),
  slug: z.string().trim().optional(),
  category: z.string().trim().min(1).max(60).optional().default('template'),
  shortDescAr: z.string().trim().max(500).optional().default(''),
  shortDescEn: z.string().trim().max(500).optional().default(''),
  descriptionAr: z.string().trim().max(5000).optional().default(''),
  descriptionEn: z.string().trim().max(5000).optional().default(''),
  featuresAr: z.array(z.string().trim()).optional().default([]),
  featuresEn: z.array(z.string().trim()).optional().default([]),
  format: z.string().trim().max(40).optional().default('PDF'),
  priceUSD: z.number().min(0).nullable().optional(),
  priceIQD: z.number().min(0).nullable().optional(),
  coverImageUrl: safeUrlOrPathSchema.optional().default(''),
  downloadUrl: safeUrlOrPathSchema.optional().default(''),
  isPublicDownload: z.boolean().optional().default(false),
  status: publicationStatusSchema.optional().default('draft'),
  displayOrder: z.number().int().min(0).max(999).optional().default(0),
});

// ---------------------------------------------------------------------------
// PURE DATA QUALITY & GOVERNANCE AUDIT ENGINE
// ---------------------------------------------------------------------------

export type DataQualityIssueKind =
  | 'incomplete'
  | 'duplicate'
  | 'invalid_url'
  | 'broken_reference'
  | 'missing_media'
  | 'unlinked'
  | 'unpublished';

export type DataQualitySeverity = 'critical' | 'high' | 'medium' | 'low';

export interface DataQualityIssue {
  id: string;
  entityType:
    | 'service'
    | 'methodology'
    | 'project'
    | 'client'
    | 'brand'
    | 'asset'
    | 'article'
    | 'product'
    | 'team';
  entityId: string;
  entityLabel: string;
  kind: DataQualityIssueKind;
  severity: DataQualitySeverity;
  messageAr: string;
  messageEn: string;
  suggestedActionAr: string;
  suggestedActionEn: string;
  updatedAt?: string;
}

export interface DataQualityAuditReport {
  generatedAt: string;
  totalRecords: number;
  completeRecords: number;
  incompleteRecords: number;
  duplicateCount: number;
  invalidUrlCount: number;
  brokenReferenceCount: number;
  missingMediaCount: number;
  unlinkedCount: number;
  unpublishedCount: number;
  completenessScore: number;
  issues: DataQualityIssue[];
}

export interface DataQualityAuditInput {
  services: readonly ServiceItem[];
  methodologyStages: readonly MethodologyStage[];
  projects: readonly PortfolioProject[];
  clients: readonly PortfolioClientRecord[];
  brandIdentities: readonly BrandIdentityRecord[];
  assets: readonly PortfolioAssetRecord[];
  articles: readonly ArticleRecord[];
  digitalProducts: readonly DigitalProductRecord[];
  team: readonly TeamMember[];
}

function isSafeUrl(url?: string | null): boolean {
  if (!url || !url.trim()) return true;
  const trimmed = url.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function runDataQualityAudit(input: DataQualityAuditInput): DataQualityAuditReport {
  const issues: DataQualityIssue[] = [];
  const serviceIds = new Set(input.services.map((s) => s.id));
  const projectIds = new Set(input.projects.map((p) => p.id));
  const clientIds = new Set(input.clients.map((c) => c.id));
  const brandIds = new Set(input.brandIdentities.map((b) => b.id));
  const stageIds = new Set(input.methodologyStages.map((m) => m.id));
  const incompleteEntityKeys = new Set<string>();

  const pushIssue = (issue: Omit<DataQualityIssue, 'id'>) => {
    issues.push({
      ...issue,
      id: `${issue.entityType}:${issue.entityId}:${issue.kind}:${issues.length}`,
    });
    if (issue.kind === 'incomplete' || issue.kind === 'missing_media') {
      incompleteEntityKeys.add(`${issue.entityType}:${issue.entityId}`);
    }
  };

  // Duplicate slug checks helper
  const checkDuplicateSlugs = (
    entityType: DataQualityIssue['entityType'],
    items: ReadonlyArray<{ id: string; slug: string; label: string }>
  ) => {
    const seen = new Map<string, string>();
    for (const item of items) {
      const slug = (item.slug || '').trim().toLowerCase();
      if (!slug) {
        pushIssue({
          entityType,
          entityId: item.id,
          entityLabel: item.label,
          kind: 'incomplete',
          severity: 'high',
          messageAr: 'الرابط المختصر (Slug) مفقود.',
          messageEn: 'Missing unique slug.',
          suggestedActionAr: 'أضف Slug فريداً لتحسين SEO.',
          suggestedActionEn: 'Assign a unique SEO slug.',
        });
        continue;
      }
      if (seen.has(slug)) {
        pushIssue({
          entityType,
          entityId: item.id,
          entityLabel: item.label,
          kind: 'duplicate',
          severity: 'critical',
          messageAr: `الرابط المختصر "${slug}" مكرر مع سجل آخر.`,
          messageEn: `Duplicate slug "${slug}" detected.`,
          suggestedActionAr: 'عدّل الـ Slug لضمان تفرد الرابط.',
          suggestedActionEn: 'Rename slug to guarantee uniqueness.',
        });
      } else {
        seen.set(slug, item.id);
      }
    }
  };

  // 1. Services checks
  checkDuplicateSlugs(
    'service',
    input.services.map((s) => ({ id: s.id, slug: s.slug, label: s.titleAr || s.titleEn }))
  );
  for (const s of input.services) {
    const label = s.titleAr || s.titleEn || s.id;
    if (!s.titleEn?.trim() || !s.descriptionAr?.trim() || !(s.deliverablesAr || []).length) {
      pushIssue({
        entityType: 'service',
        entityId: s.id,
        entityLabel: label,
        kind: 'incomplete',
        severity: 'medium',
        messageAr: 'بيانات الخدمة ناقصة (الوصف أو المخرجات أو العنوان الإنجليزي).',
        messageEn: 'Service record missing description, deliverables, or English title.',
        suggestedActionAr: 'استكمل حقول الخدمة من تبويب الخدمات.',
        suggestedActionEn: 'Complete fields in Services CMS.',
      });
    }
    if ((s.publicationStatus && s.publicationStatus !== 'published') || !s.isVisible) {
      pushIssue({
        entityType: 'service',
        entityId: s.id,
        entityLabel: label,
        kind: 'unpublished',
        severity: 'low',
        messageAr: 'الخدمة غير منشورة للعامة حالياً.',
        messageEn: 'Service is currently unpublished / draft.',
        suggestedActionAr: 'راجع البيانات ثم انشرها عند الجاهزية.',
        suggestedActionEn: 'Review and publish when ready.',
      });
    }
    for (const relId of s.relatedServiceIds || []) {
      if (!serviceIds.has(relId)) {
        pushIssue({
          entityType: 'service',
          entityId: s.id,
          entityLabel: label,
          kind: 'broken_reference',
          severity: 'high',
          messageAr: `مرجع خدمة مرتبطة غير موجود: "${relId}".`,
          messageEn: `Broken relatedServiceId reference: "${relId}".`,
          suggestedActionAr: 'استبدل المعرف غير الصحيح بخدمة قائمة أو احذفه.',
          suggestedActionEn: 'Update or remove the missing service reference.',
        });
      }
    }
    for (const prjId of s.relatedProjectIds || []) {
      if (!projectIds.has(prjId)) {
        pushIssue({
          entityType: 'service',
          entityId: s.id,
          entityLabel: label,
          kind: 'broken_reference',
          severity: 'medium',
          messageAr: `مرجع مشروع مرتبط غير موجود: "${prjId}".`,
          messageEn: `Broken relatedProjectId reference: "${prjId}".`,
          suggestedActionAr: 'اربط الخدمة بمشروع فعلي من السجل.',
          suggestedActionEn: 'Link to an existing project record.',
        });
      }
    }
  }

  // 2. Methodology checks
  checkDuplicateSlugs(
    'methodology',
    input.methodologyStages.map((m) => ({ id: m.id, slug: m.slug, label: m.titleAr || m.titleEn }))
  );
  for (const m of input.methodologyStages) {
    const label = `${m.stageNumber} – ${m.titleAr || m.titleEn}`;
    if (!m.goalAr?.trim() || !(m.deliverables || []).length) {
      pushIssue({
        entityType: 'methodology',
        entityId: m.id,
        entityLabel: label,
        kind: 'incomplete',
        severity: 'medium',
        messageAr: 'المرحلة تفتقر إلى الهدف أو المخرجات.',
        messageEn: 'Stage missing goal or deliverables.',
        suggestedActionAr: 'أضف الهدف والمخرجات من محرر المنهجية.',
        suggestedActionEn: 'Complete goal and deliverables in Methodology CMS.',
        updatedAt: m.updatedAt,
      });
    }
    if (m.previousStageId && !stageIds.has(m.previousStageId)) {
      pushIssue({
        entityType: 'methodology',
        entityId: m.id,
        entityLabel: label,
        kind: 'broken_reference',
        severity: 'high',
        messageAr: 'المرحلة السابقة المرتبطة غير موجودة.',
        messageEn: 'Linked previous stage ID does not exist.',
        suggestedActionAr: 'أعد ربط تسلسل المراحل.',
        suggestedActionEn: 'Re-link stage sequence.',
        updatedAt: m.updatedAt,
      });
    }
    if (m.nextStageId && !stageIds.has(m.nextStageId)) {
      pushIssue({
        entityType: 'methodology',
        entityId: m.id,
        entityLabel: label,
        kind: 'broken_reference',
        severity: 'high',
        messageAr: 'المرحلة اللاحقة المرتبطة غير موجودة.',
        messageEn: 'Linked next stage ID does not exist.',
        suggestedActionAr: 'أعد ربط تسلسل المراحل.',
        suggestedActionEn: 'Re-link stage sequence.',
        updatedAt: m.updatedAt,
      });
    }
    if (m.status !== 'published') {
      pushIssue({
        entityType: 'methodology',
        entityId: m.id,
        entityLabel: label,
        kind: 'unpublished',
        severity: 'low',
        messageAr: 'المرحلة غير منشورة للعامة.',
        messageEn: 'Stage is draft or archived.',
        suggestedActionAr: 'انشر المرحلة لإظهارها في الخط الزمني.',
        suggestedActionEn: 'Publish stage to display in timeline.',
        updatedAt: m.updatedAt,
      });
    }
  }

  // 3. Projects checks
  checkDuplicateSlugs(
    'project',
    input.projects.map((p) => ({ id: p.id, slug: p.slug, label: p.titleAr || p.titleEn }))
  );
  for (const p of input.projects) {
    const label = p.titleAr || p.titleEn || p.id;
    if (!p.coverImageUrl?.trim()) {
      pushIssue({
        entityType: 'project',
        entityId: p.id,
        entityLabel: label,
        kind: 'missing_media',
        severity: 'medium',
        messageAr: 'صورة الغلاف الرئيسية للمشروع مفقودة.',
        messageEn: 'Project cover image is missing.',
        suggestedActionAr: 'ارفع صورة غلاف عالية الجودة للمشروع.',
        suggestedActionEn: 'Upload a cover image in Projects CMS.',
      });
    }
    if (!isSafeUrl(p.liveUrl) || !isSafeUrl(p.previewUrl) || !isSafeUrl(p.externalUrl)) {
      pushIssue({
        entityType: 'project',
        entityId: p.id,
        entityLabel: label,
        kind: 'invalid_url',
        severity: 'critical',
        messageAr: 'رابط المشروع غير صالح أو يستخدم بروتوكولاً غير آمن.',
        messageEn: 'Project URL is invalid or uses an unsafe protocol.',
        suggestedActionAr: 'استخدم رابطاً يبدأ بـ https:// أو http://.',
        suggestedActionEn: 'Use a valid https:// or http:// URL.',
      });
    }
    if (p.partnerClientId && !clientIds.has(p.partnerClientId)) {
      pushIssue({
        entityType: 'project',
        entityId: p.id,
        entityLabel: label,
        kind: 'broken_reference',
        severity: 'high',
        messageAr: 'المشروع مرتبط بمعرف عميل غير موجود.',
        messageEn: 'Project references a missing client ID.',
        suggestedActionAr: 'اربط المشروع بسجل عميل فعلي أو أزل الربط.',
        suggestedActionEn: 'Relink to an existing client record.',
      });
    } else if (!p.partnerClientId) {
      pushIssue({
        entityType: 'project',
        entityId: p.id,
        entityLabel: label,
        kind: 'unlinked',
        severity: 'low',
        messageAr: 'المشروع غير مرتبط بسجل عميل / شريك.',
        messageEn: 'Project is not linked to a partner/client record.',
        suggestedActionAr: 'اربطه بسجل الشريك لتكامل الخط الزمني.',
        suggestedActionEn: 'Link to a partner to populate timeline.',
      });
    }
    if (p.brandIdentityId && !brandIds.has(p.brandIdentityId)) {
      pushIssue({
        entityType: 'project',
        entityId: p.id,
        entityLabel: label,
        kind: 'broken_reference',
        severity: 'medium',
        messageAr: 'المشروع مرتبط بمعرف هوية بصرية غير موجود.',
        messageEn: 'Project references a missing brand identity ID.',
        suggestedActionAr: 'حدّث رابط الهوية البصرية.',
        suggestedActionEn: 'Update brand identity link.',
      });
    }
    if (!p.isVisible || p.isArchived) {
      pushIssue({
        entityType: 'project',
        entityId: p.id,
        entityLabel: label,
        kind: 'unpublished',
        severity: 'low',
        messageAr: p.isArchived ? 'المشروع مؤرشف.' : 'المشروع مخفي / مسودة.',
        messageEn: p.isArchived ? 'Project is archived.' : 'Project is hidden / draft.',
        suggestedActionAr: 'راجع حالة النشر.',
        suggestedActionEn: 'Review publication state.',
      });
    }
  }

  // 4. Clients checks
  checkDuplicateSlugs(
    'client',
    input.clients.map((c) => ({ id: c.id, slug: c.slug, label: c.nameAr || c.nameEn }))
  );
  for (const c of input.clients) {
    const label = c.nameAr || c.nameEn || c.id;
    if (!c.logoUrl?.trim()) {
      pushIssue({
        entityType: 'client',
        entityId: c.id,
        entityLabel: label,
        kind: 'missing_media',
        severity: 'medium',
        messageAr: 'شعار الشركة / الشريك مفقود.',
        messageEn: 'Client logo is missing.',
        suggestedActionAr: 'ارفع شعاراً أصلياً بدقة عالية.',
        suggestedActionEn: 'Upload original color logo.',
        updatedAt: c.updatedAt,
      });
    }
    if (!isSafeUrl(c.websiteUrl)) {
      pushIssue({
        entityType: 'client',
        entityId: c.id,
        entityLabel: label,
        kind: 'invalid_url',
        severity: 'high',
        messageAr: 'رابط موقع العميل غير صالح.',
        messageEn: 'Client website URL is invalid.',
        suggestedActionAr: 'صحّح رابط الموقع الإلكتروني.',
        suggestedActionEn: 'Fix client website URL.',
        updatedAt: c.updatedAt,
      });
    }
  }

  // 5. Brand Identities checks
  checkDuplicateSlugs(
    'brand',
    input.brandIdentities.map((b) => ({ id: b.id, slug: b.slug, label: b.brandNameAr || b.brandNameEn }))
  );
  for (const b of input.brandIdentities) {
    const label = b.brandNameAr || b.brandNameEn || b.id;
    if (!b.primaryLogoUrl?.trim() || !(b.colorPalette || []).length) {
      pushIssue({
        entityType: 'brand',
        entityId: b.id,
        entityLabel: label,
        kind: 'incomplete',
        severity: 'medium',
        messageAr: 'الهوية البصرية تفتقر للشعار الرئيسي أو لوحة الألوان.',
        messageEn: 'Brand identity missing primary logo or color palette.',
        suggestedActionAr: 'استكمل عناصر الهوية البصرية.',
        suggestedActionEn: 'Add logo and color tokens.',
        updatedAt: b.updatedAt,
      });
    }
  }

  // 6. Articles checks
  checkDuplicateSlugs(
    'article',
    input.articles.map((a) => ({ id: a.id, slug: a.slug, label: a.titleAr || a.titleEn }))
  );
  for (const a of input.articles) {
    const label = a.titleAr || a.titleEn || a.id;
    if (!a.excerptAr?.trim() || !a.contentAr?.trim()) {
      pushIssue({
        entityType: 'article',
        entityId: a.id,
        entityLabel: label,
        kind: 'incomplete',
        severity: 'medium',
        messageAr: 'المقال يفتقر للملخص أو المحتوى.',
        messageEn: 'Article missing excerpt or body content.',
        suggestedActionAr: 'أكمل تحرير المقال قبل نشره.',
        suggestedActionEn: 'Complete article copy before publishing.',
        updatedAt: a.updatedAt,
      });
    }
    if (a.status !== 'published') {
      pushIssue({
        entityType: 'article',
        entityId: a.id,
        entityLabel: label,
        kind: 'unpublished',
        severity: 'low',
        messageAr: 'المقال مسودة أو مؤرشف.',
        messageEn: 'Article is draft or archived.',
        suggestedActionAr: 'انشره لإظهاره في قسم الرؤى والمقالات.',
        suggestedActionEn: 'Publish to display in Insights.',
        updatedAt: a.updatedAt,
      });
    }
  }

  // 7. Digital Products checks
  checkDuplicateSlugs(
    'product',
    input.digitalProducts.map((dp) => ({ id: dp.id, slug: dp.slug, label: dp.titleAr || dp.titleEn }))
  );
  for (const dp of input.digitalProducts) {
    if (!isSafeUrl(dp.downloadUrl)) {
      pushIssue({
        entityType: 'product',
        entityId: dp.id,
        entityLabel: dp.titleAr || dp.titleEn,
        kind: 'invalid_url',
        severity: 'high',
        messageAr: 'رابط تحميل المنتج الرقمي غير صالح.',
        messageEn: 'Digital product download URL is invalid.',
        suggestedActionAr: 'حدّث رابط التحميل.',
        suggestedActionEn: 'Update download URL.',
        updatedAt: dp.updatedAt,
      });
    }
  }

  const totalRecords =
    input.services.length +
    input.methodologyStages.length +
    input.projects.length +
    input.clients.length +
    input.brandIdentities.length +
    input.assets.length +
    input.articles.length +
    input.digitalProducts.length +
    input.team.length;

  const incompleteRecords = incompleteEntityKeys.size;
  const completeRecords = Math.max(0, totalRecords - incompleteRecords);
  const completenessScore = totalRecords > 0 ? Math.round((completeRecords / totalRecords) * 100) : 100;

  return {
    generatedAt: new Date().toISOString(),
    totalRecords,
    completeRecords,
    incompleteRecords,
    duplicateCount: issues.filter((i) => i.kind === 'duplicate').length,
    invalidUrlCount: issues.filter((i) => i.kind === 'invalid_url').length,
    brokenReferenceCount: issues.filter((i) => i.kind === 'broken_reference').length,
    missingMediaCount: issues.filter((i) => i.kind === 'missing_media').length,
    unlinkedCount: issues.filter((i) => i.kind === 'unlinked').length,
    unpublishedCount: issues.filter((i) => i.kind === 'unpublished').length,
    completenessScore,
    issues,
  };
}
