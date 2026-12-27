import type { Express } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import {
  appendActivityLog,
  loadDatabase,
  saveDatabase,
} from './store.ts';
import { requireAuth, type AuthenticatedRequest } from './auth.ts';
import {
  articleInputSchema,
  digitalProductInputSchema,
  methodologyStageInputSchema,
  runDataQualityAudit,
  safeUrlOrPathSchema,
  serviceRichInputSchema,
} from '../src/utils/dataGovernance.ts';
import {
  APPROVED_FOUNDER_IDS,
  createDefaultCorporateExperience,
  normalizeCorporateExperience,
  validateMethodologyTrackSeparation,
} from '../src/utils/corporateExperience.ts';
import { slugifyPortfolio } from '../src/utils/portfolioMath.ts';
import type {
  ArticleRecord,
  DataAuditLogRecord,
  DigitalProductRecord,
  MethodologyStage,
  ServiceItem,
} from '../src/types/platform.ts';

function ensureUniqueSlug(existing: string[], base: string, prefix: string): string {
  const seed = slugifyPortfolio(base, prefix);
  if (!existing.includes(seed)) return seed;
  let i = 2;
  while (existing.includes(`${seed}-${i}`)) i += 1;
  return `${seed}-${i}`;
}

function pushDataAudit(
  db: ReturnType<typeof loadDatabase>,
  entityType: string,
  entityId: string,
  action: string,
  actor: string,
  summary: string
) {
  const rec: DataAuditLogRecord = {
    id: `daudit-${crypto.randomBytes(6).toString('hex')}`,
    entityType,
    entityId,
    action,
    actor,
    summary,
    createdAt: new Date().toISOString(),
  };
  db.dataAuditLogs = [rec, ...(db.dataAuditLogs || [])].slice(0, 400);
}

function relinkMethodologyNeighbors(stages: MethodologyStage[]): void {
  const sorted = [...stages].sort((a, b) => a.displayOrder - b.displayOrder);
  sorted.forEach((st, idx) => {
    st.previousStageId = idx > 0 ? sorted[idx - 1].id : null;
    st.nextStageId = idx < sorted.length - 1 ? sorted[idx + 1].id : null;
  });
}

export function registerArchitectureRoutes(app: Express): void {
  // ==================== PUBLIC READ APIs ====================

  app.get('/api/public/methodology', (_req, res) => {
    const db = loadDatabase();
    const stages = (db.methodologyStages || [])
      .filter((m) => m.status === 'published')
      .sort((a, b) => a.displayOrder - b.displayOrder);
    res.json({ stages });
  });

  app.get('/api/public/services-rich', (_req, res) => {
    const db = loadDatabase();
    const categories = (db.serviceCategories || [])
      .filter((c) => c.isActive)
      .sort((a, b) => a.displayOrder - b.displayOrder);
    const services = (db.services || [])
      .filter((s) => s.isVisible && (s.publicationStatus || 'published') === 'published')
      .sort((a, b) => a.order - b.order);
    res.json({ categories, services });
  });

  app.get('/api/public/services/:slug', (req, res) => {
    const db = loadDatabase();
    const slug = decodeURIComponent(req.params.slug || '');
    const service = (db.services || []).find(
      (s) =>
        (s.slug === slug || s.id === slug) &&
        s.isVisible &&
        (s.publicationStatus || 'published') === 'published'
    );
    if (!service) return res.status(404).json({ error: 'Service not found.' });

    const relatedProjects = (db.portfolio || [])
      .filter((p) => p.isVisible && !p.isArchived && (service.relatedProjectIds || []).includes(p.id))
      .sort((a, b) => a.order - b.order);

    const relatedServices = (db.services || [])
      .filter(
        (other) =>
          other.id !== service.id &&
          other.isVisible &&
          (other.publicationStatus || 'published') === 'published' &&
          (service.relatedServiceIds || []).includes(other.id)
      );

    const stages = (db.methodologyStages || [])
      .filter(
        (st) =>
          st.status === 'published' &&
          ((service.implementationStageIds || []).length === 0 ||
            (service.implementationStageIds || []).includes(st.id))
      )
      .sort((a, b) => a.displayOrder - b.displayOrder);

    const category =
      (db.serviceCategories || []).find((c) => c.id === service.strategicCategoryId) || null;

    res.json({
      service,
      category,
      relatedProjects,
      relatedServices,
      stages,
      implementationStages: stages,
    });
  });

  app.get('/api/public/insights', (_req, res) => {
    const db = loadDatabase();
    const nowIso = new Date().toISOString();
    const categories = (db.contentCategories || [])
      .filter((c) => c.isActive)
      .sort((a, b) => a.displayOrder - b.displayOrder);
    const articles = (db.articles || [])
      .filter((a) => a.status === 'published' && (!a.scheduledPublishAt || a.scheduledPublishAt <= nowIso))
      .sort((a, b) => (b.publishedAt || b.createdAt).localeCompare(a.publishedAt || a.createdAt));
    const digitalProducts = (db.digitalProducts || [])
      .filter((dp) => dp.status === 'published')
      .sort((a, b) => a.displayOrder - b.displayOrder);
    res.json({ categories, articles, digitalProducts });
  });

  app.get('/api/public/insights/:slug', (req, res) => {
    const db = loadDatabase();
    const slug = decodeURIComponent(req.params.slug || '');
    const nowIso = new Date().toISOString();
    const article = (db.articles || []).find(
      (a) =>
        (a.slug === slug || a.id === slug) &&
        a.status === 'published' &&
        (!a.scheduledPublishAt || a.scheduledPublishAt <= nowIso)
    );
    if (!article) return res.status(404).json({ error: 'Article not found.' });
    const related = (db.articles || [])
      .filter(
        (a) =>
          a.id !== article.id &&
          a.status === 'published' &&
          (!a.scheduledPublishAt || a.scheduledPublishAt <= nowIso)
      )
      .slice(0, 3);
    res.json({ article, related });
  });

  // ==================== ADMIN: METHODOLOGY CMS ====================

  app.get('/api/admin/methodology', requireAuth('content'), (_req, res) => {
    const db = loadDatabase();
    res.json({
      stages: [...(db.methodologyStages || [])].sort((a, b) => a.displayOrder - b.displayOrder),
    });
  });

  app.post('/api/admin/methodology', requireAuth('content'), (req: AuthenticatedRequest, res) => {
    const parsed = methodologyStageInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid methodology stage data.' });
    }
    const db = loadDatabase();
    const data = parsed.data;
    const id = `stg-${crypto.randomBytes(5).toString('hex')}`;
    const existingSlugs = (db.methodologyStages || []).map((s) => s.slug);
    const slug = ensureUniqueSlug(existingSlugs, data.slug || data.titleEn || data.titleAr, 'stage');
    const now = new Date().toISOString();

    const record: MethodologyStage = {
      id,
      stageNumber: data.stageNumber,
      slug,
      titleAr: data.titleAr,
      titleEn: data.titleEn || data.titleAr,
      descriptionAr: data.descriptionAr,
      descriptionEn: data.descriptionEn,
      goalAr: data.goalAr,
      goalEn: data.goalEn,
      activitiesAr: data.activitiesAr,
      activitiesEn: data.activitiesEn,
      inputsAr: data.inputsAr,
      inputsEn: data.inputsEn,
      deliverables: data.deliverables,
      linkedDocuments: data.linkedDocuments,
      estimatedDurationAr: data.estimatedDurationAr,
      estimatedDurationEn: data.estimatedDurationEn,
      icon: data.icon || 'Compass',
      imageUrl: data.imageUrl || undefined,
      displayOrder: data.displayOrder || (db.methodologyStages || []).length + 1,
      status: data.status,
      previousStageId: null,
      nextStageId: null,
      updatedAt: now,
    };

    db.methodologyStages = [...(db.methodologyStages || []), record];
    relinkMethodologyNeighbors(db.methodologyStages);
    const actor = req.adminSession?.username || 'admin';
    const actorRole = req.adminSession?.role || 'super_admin';
    pushDataAudit(db, 'methodology', id, 'created', actor, `Created stage ${record.stageNumber} – ${record.titleAr}`);
    appendActivityLog(db, actor, actorRole, 'METHODOLOGY_CREATED', 'methodology', `Created methodology stage ${record.titleEn}`, id, actor);
    saveDatabase(db);
    res.status(201).json({ stage: record, stages: db.methodologyStages });
  });

  app.patch('/api/admin/methodology/:id', requireAuth('content'), (req: AuthenticatedRequest, res) => {
    const parsed = methodologyStageInputSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid methodology update payload.' });
    }
    const db = loadDatabase();
    const target = (db.methodologyStages || []).find((s) => s.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'Stage not found.' });

    const data = parsed.data;
    Object.assign(target, {
      ...(data.stageNumber !== undefined ? { stageNumber: data.stageNumber } : {}),
      ...(data.titleAr !== undefined ? { titleAr: data.titleAr } : {}),
      ...(data.titleEn !== undefined ? { titleEn: data.titleEn } : {}),
      ...(data.descriptionAr !== undefined ? { descriptionAr: data.descriptionAr } : {}),
      ...(data.descriptionEn !== undefined ? { descriptionEn: data.descriptionEn } : {}),
      ...(data.goalAr !== undefined ? { goalAr: data.goalAr } : {}),
      ...(data.goalEn !== undefined ? { goalEn: data.goalEn } : {}),
      ...(data.activitiesAr !== undefined ? { activitiesAr: data.activitiesAr } : {}),
      ...(data.activitiesEn !== undefined ? { activitiesEn: data.activitiesEn } : {}),
      ...(data.inputsAr !== undefined ? { inputsAr: data.inputsAr } : {}),
      ...(data.inputsEn !== undefined ? { inputsEn: data.inputsEn } : {}),
      ...(data.deliverables !== undefined ? { deliverables: data.deliverables } : {}),
      ...(data.linkedDocuments !== undefined ? { linkedDocuments: data.linkedDocuments } : {}),
      ...(data.estimatedDurationAr !== undefined ? { estimatedDurationAr: data.estimatedDurationAr } : {}),
      ...(data.estimatedDurationEn !== undefined ? { estimatedDurationEn: data.estimatedDurationEn } : {}),
      ...(data.icon !== undefined ? { icon: data.icon } : {}),
      ...(data.imageUrl !== undefined ? { imageUrl: data.imageUrl || undefined } : {}),
      ...(data.displayOrder !== undefined ? { displayOrder: data.displayOrder } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      updatedAt: new Date().toISOString(),
    });

    relinkMethodologyNeighbors(db.methodologyStages);
    const actor = req.adminSession?.username || 'admin';
    const actorRole = req.adminSession?.role || 'super_admin';
    pushDataAudit(db, 'methodology', target.id, 'updated', actor, `Updated stage ${target.stageNumber} – ${target.titleAr}`);
    appendActivityLog(db, actor, actorRole, 'METHODOLOGY_UPDATED', 'methodology', `Updated methodology stage ${target.titleEn}`, target.id, actor);
    saveDatabase(db);
    res.json({ stage: target, stages: db.methodologyStages });
  });

  app.delete('/api/admin/methodology/:id', requireAuth('content'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const target = (db.methodologyStages || []).find((s) => s.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'Stage not found.' });

    // Clean references in services safely instead of leaving broken IDs
    for (const s of db.services || []) {
      if (Array.isArray(s.implementationStageIds)) {
        s.implementationStageIds = s.implementationStageIds.filter((sid) => sid !== target.id);
      }
    }
    db.methodologyStages = (db.methodologyStages || []).filter((s) => s.id !== target.id);
    relinkMethodologyNeighbors(db.methodologyStages);
    pushDataAudit(db, 'methodology', target.id, 'deleted', req.adminSession?.username || 'admin', `Deleted stage ${target.stageNumber} – ${target.titleAr}`);
    saveDatabase(db);
    res.json({ ok: true, stages: db.methodologyStages });
  });

  // ==================== ADMIN: RICH SERVICES ENHANCEMENT ====================

  app.patch('/api/admin/services-rich/:id', requireAuth('services'), (req: AuthenticatedRequest, res) => {
    const parsed = serviceRichInputSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid service data.' });
    }
    const db = loadDatabase();
    const srv = (db.services || []).find((s) => s.id === req.params.id);
    if (!srv) return res.status(404).json({ error: 'Service not found.' });

    const data = parsed.data;
    Object.assign(srv, {
      ...data,
      updatedAt: new Date().toISOString(),
    } as Partial<ServiceItem>);

    if (data.publicationStatus) {
      srv.isVisible = data.publicationStatus === 'published';
    }
    pushDataAudit(db, 'service', srv.id, 'updated', req.adminSession?.username || 'admin', `Updated rich service metadata: ${srv.titleAr}`);
    saveDatabase(db);
    res.json({ service: srv });
  });

  // ==================== ADMIN: ARTICLES / INSIGHTS & DIGITAL PRODUCTS ====================

  app.get('/api/admin/insights', requireAuth('content'), (_req, res) => {
    const db = loadDatabase();
    res.json({
      categories: db.contentCategories || [],
      articles: db.articles || [],
      digitalProducts: db.digitalProducts || [],
    });
  });

  app.post('/api/admin/articles', requireAuth('content'), (req: AuthenticatedRequest, res) => {
    const parsed = articleInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid article payload.' });
    }
    const db = loadDatabase();
    const d = parsed.data;
    const id = `art-${crypto.randomBytes(5).toString('hex')}`;
    const slug = ensureUniqueSlug((db.articles || []).map((a) => a.slug), d.slug || d.titleEn || d.titleAr, 'article');
    const now = new Date().toISOString();
    const actor = req.adminSession?.username || 'admin';

    const record: ArticleRecord = {
      id,
      slug,
      categorySlug: d.categorySlug,
      authorMemberId: d.authorMemberId || undefined,
      titleAr: d.titleAr,
      titleEn: d.titleEn || d.titleAr,
      excerptAr: d.excerptAr,
      excerptEn: d.excerptEn,
      contentAr: d.contentAr,
      contentEn: d.contentEn,
      coverImageUrl: d.coverImageUrl || undefined,
      tags: d.tags,
      readingTimeMinutes: d.readingTimeMinutes,
      status: d.status,
      scheduledPublishAt: d.scheduledPublishAt || null,
      publishedAt: d.status === 'published' ? now : null,
      seoTitleAr: d.seoTitleAr,
      seoTitleEn: d.seoTitleEn,
      seoDescriptionAr: d.seoDescriptionAr,
      seoDescriptionEn: d.seoDescriptionEn,
      ogImageUrl: d.ogImageUrl || undefined,
      revisions: [{ id: `rev-${Date.now().toString(36)}`, actor, summary: 'Created article', savedAt: now }],
      createdAt: now,
      updatedAt: now,
    };

    db.articles = [record, ...(db.articles || [])];
    pushDataAudit(db, 'article', id, 'created', actor, `Created article: ${record.titleAr}`);
    saveDatabase(db);
    res.status(201).json({ article: record });
  });

  app.patch('/api/admin/articles/:id', requireAuth('content'), (req: AuthenticatedRequest, res) => {
    const parsed = articleInputSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid article update.' });
    }
    const db = loadDatabase();
    const art = (db.articles || []).find((a) => a.id === req.params.id);
    if (!art) return res.status(404).json({ error: 'Article not found.' });

    const now = new Date().toISOString();
    const actor = req.adminSession?.username || 'admin';
    const d = parsed.data;
    Object.assign(art, {
      ...d,
      updatedAt: now,
      publishedAt:
        d.status === 'published' ? art.publishedAt || now : art.publishedAt,
    });
    art.revisions = [
      { id: `rev-${Date.now().toString(36)}`, actor, summary: 'Updated article', savedAt: now },
      ...(art.revisions || []),
    ].slice(0, 20);
    pushDataAudit(db, 'article', art.id, 'updated', actor, `Updated article: ${art.titleAr}`);
    saveDatabase(db);
    res.json({ article: art });
  });

  app.delete('/api/admin/articles/:id', requireAuth('content'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const exists = (db.articles || []).find((a) => a.id === req.params.id);
    if (!exists) return res.status(404).json({ error: 'Article not found.' });
    db.articles = (db.articles || []).filter((a) => a.id !== req.params.id);
    pushDataAudit(db, 'article', exists.id, 'deleted', req.adminSession?.username || 'admin', `Deleted article: ${exists.titleAr}`);
    saveDatabase(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/digital-products', requireAuth('content'), (req: AuthenticatedRequest, res) => {
    const parsed = digitalProductInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product payload.' });
    }
    const db = loadDatabase();
    const d = parsed.data;
    const id = `dprod-${crypto.randomBytes(5).toString('hex')}`;
    const slug = ensureUniqueSlug((db.digitalProducts || []).map((p) => p.slug), d.slug || d.titleEn || d.titleAr, 'product');
    const now = new Date().toISOString();
    const record: DigitalProductRecord = {
      id,
      slug,
      category: d.category,
      titleAr: d.titleAr,
      titleEn: d.titleEn || d.titleAr,
      shortDescAr: d.shortDescAr,
      shortDescEn: d.shortDescEn,
      descriptionAr: d.descriptionAr,
      descriptionEn: d.descriptionEn,
      featuresAr: d.featuresAr,
      featuresEn: d.featuresEn,
      format: d.format,
      priceUSD: d.priceUSD ?? null,
      priceIQD: d.priceIQD ?? null,
      coverImageUrl: d.coverImageUrl || undefined,
      downloadUrl: d.downloadUrl || undefined,
      isPublicDownload: d.isPublicDownload,
      status: d.status,
      displayOrder: d.displayOrder || (db.digitalProducts || []).length + 1,
      createdAt: now,
      updatedAt: now,
    };
    db.digitalProducts = [...(db.digitalProducts || []), record];
    pushDataAudit(db, 'product', id, 'created', req.adminSession?.username || 'admin', `Created product: ${record.titleAr}`);
    saveDatabase(db);
    res.status(201).json({ product: record });
  });

  app.delete('/api/admin/digital-products/:id', requireAuth('content'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const exists = (db.digitalProducts || []).find((p) => p.id === req.params.id);
    if (!exists) return res.status(404).json({ error: 'Product not found.' });
    db.digitalProducts = (db.digitalProducts || []).filter((p) => p.id !== req.params.id);
    pushDataAudit(db, 'product', exists.id, 'deleted', req.adminSession?.username || 'admin', `Deleted product: ${exists.titleAr}`);
    saveDatabase(db);
    res.json({ ok: true });
  });

  // ==================== ADMIN: DATA QUALITY & GOVERNANCE ====================

  app.get('/api/admin/data-quality', requireAuth('analytics'), (_req, res) => {
    const db = loadDatabase();
    const report = runDataQualityAudit({
      services: db.services || [],
      methodologyStages: db.methodologyStages || [],
      projects: db.portfolio || [],
      clients: db.portfolioClients || [],
      brandIdentities: db.brandIdentities || [],
      assets: db.portfolioAssets || [],
      articles: db.articles || [],
      digitalProducts: db.digitalProducts || [],
      team: db.team || [],
    });
    res.json({
      report,
      auditLogs: (db.dataAuditLogs || []).slice(0, 120),
    });
  });

  // ==================== CORPORATE EXPERIENCE (4 Services · 4 Journey · 6 Methodology · 2 Founders · CTA) ====================

  const corporateExperienceSchema = z.object({
    servicesHeadlineAr: z.string().trim().min(2).max(160),
    servicesHeadlineEn: z.string().trim().min(2).max(160),
    servicesSubtitleAr: z.string().trim().max(400),
    servicesSubtitleEn: z.string().trim().max(400),
    services: z
      .array(
        z.object({
          id: z.string().min(1),
          number: z.string().trim().min(1).max(4),
          slug: z.string().trim().min(1).max(100),
          intakeCategory: z.enum(['administrative', 'financial', 'digital', 'consulting', 'erp_systems']),
          titleAr: z.string().trim().min(2).max(160),
          titleEn: z.string().trim().min(2).max(160),
          subtitleAr: z.string().trim().max(220),
          subtitleEn: z.string().trim().max(220),
          summaryAr: z.string().trim().min(5).max(800),
          summaryEn: z.string().trim().min(5).max(800),
          problemsSolvedAr: z.array(z.string().trim().min(1)).max(8),
          problemsSolvedEn: z.array(z.string().trim().min(1)).max(8),
          deliverablesAr: z.array(z.string().trim().min(1)).max(8),
          deliverablesEn: z.array(z.string().trim().min(1)).max(8),
          executionMethodAr: z.string().trim().max(500),
          executionMethodEn: z.string().trim().max(500),
          relatedServiceSlugs: z.array(z.string().trim()).max(4),
          icon: z.enum(['building', 'shield-check', 'database', 'file-spreadsheet']),
          featured: z.boolean(),
          displayOrder: z.number().int().min(1).max(4),
        })
      )
      .length(4),
    journeyHeadlineAr: z.string().trim().min(2).max(160),
    journeyHeadlineEn: z.string().trim().min(2).max(160),
    journeySubtitleAr: z.string().trim().max(400),
    journeySubtitleEn: z.string().trim().max(400),
    journeyStages: z
      .array(
        z.object({
          id: z.string().min(1),
          number: z.string().trim().min(1).max(4),
          titleAr: z.string().trim().min(2).max(120),
          titleEn: z.string().trim().min(2).max(120),
          summaryAr: z.string().trim().min(5).max(600),
          summaryEn: z.string().trim().min(5).max(600),
          focusAr: z.string().trim().max(200),
          focusEn: z.string().trim().max(200),
          outputsAr: z.array(z.string().trim().min(1)).max(6),
          outputsEn: z.array(z.string().trim().min(1)).max(6),
          side: z.enum(['right', 'left']),
          displayOrder: z.number().int().min(1).max(4),
        })
      )
      .length(4),
    methodologyHeadlineAr: z.string().trim().min(4).max(200),
    methodologyHeadlineEn: z.string().trim().min(4).max(200),
    methodologyHeadlineHighlightAr: z.string().trim().max(120),
    methodologyHeadlineHighlightEn: z.string().trim().max(120),
    methodologySubtitleAr: z.string().trim().max(300),
    methodologySubtitleEn: z.string().trim().max(300),
    methodologyStages: z
      .array(
        z.object({
          id: z.string().min(1),
          number: z.string().trim().min(1).max(4),
          key: z.enum(['analysis', 'planning', 'design', 'execution', 'review', 'improvement']),
          track: z.enum(['understand', 'design', 'execute', 'review', 'improve']),
          labelAr: z.string().trim().min(1).max(60),
          labelEn: z.string().trim().min(1).max(60),
          titleAr: z.string().trim().min(2).max(160),
          titleEn: z.string().trim().min(2).max(160),
          descriptionAr: z.string().trim().min(5).max(700),
          descriptionEn: z.string().trim().min(5).max(700),
          keyActionAr: z.string().trim().max(320),
          keyActionEn: z.string().trim().max(320),
          outputAr: z.string().trim().max(260),
          outputEn: z.string().trim().max(260),
          layerDepth: z.number().int().min(0).max(5),
          displayOrder: z.number().int().min(1).max(6),
        })
      )
      .length(6),
    foundingTeamHeadlineAr: z.string().trim().min(2).max(160),
    foundingTeamHeadlineEn: z.string().trim().min(2).max(160),
    foundingTeamSubtitleAr: z.string().trim().max(400),
    foundingTeamSubtitleEn: z.string().trim().max(400),
    foundingTeamOverrides: z
      .array(
        z.object({
          memberId: z.enum(APPROVED_FOUNDER_IDS),
          roleLabelAr: z.string().trim().min(2).max(120),
          roleLabelEn: z.string().trim().min(2).max(120),
          focusAreasAr: z.array(z.string().trim().min(1)).max(8),
          focusAreasEn: z.array(z.string().trim().min(1)).max(8),
          bioAr: z.string().trim().min(5).max(600),
          bioEn: z.string().trim().min(5).max(600),
          officialPhotoUrl: safeUrlOrPathSchema.optional(),
        })
      )
      .length(2),
    finalCta: z.object({
      headlineAr: z.string().trim().min(4).max(220),
      headlineEn: z.string().trim().min(4).max(220),
      subtitleAr: z.string().trim().max(340),
      subtitleEn: z.string().trim().max(340),
      primaryButtonAr: z.string().trim().min(2).max(80),
      primaryButtonEn: z.string().trim().min(2).max(80),
      secondaryButtonAr: z.string().trim().min(2).max(80),
      secondaryButtonEn: z.string().trim().min(2).max(80),
    }),
  });

  app.get('/api/public/corporate-experience', (_req, res) => {
    const db = loadDatabase();
    res.json({
      corporateExperience: normalizeCorporateExperience(db.corporateExperience),
    });
  });

  app.get('/api/admin/corporate-experience', requireAuth('content'), (_req, res) => {
    const db = loadDatabase();
    res.json({
      corporateExperience: normalizeCorporateExperience(db.corporateExperience),
    });
  });

  app.put('/api/admin/corporate-experience', requireAuth('content'), (req: AuthenticatedRequest, res) => {
    const parsed = corporateExperienceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid corporate experience configuration.',
      });
    }
    if (!validateMethodologyTrackSeparation(parsed.data.methodologyStages)) {
      return res.status(400).json({
        error: 'Execution, Review, and Improvement stages must remain on separate tracks.',
      });
    }

    const db = loadDatabase();
    const merged = normalizeCorporateExperience({
      ...parsed.data,
      updatedAt: new Date().toISOString(),
    });
    db.corporateExperience = merged;

    const actor = req.adminSession?.username || 'admin';
    const actorRole = req.adminSession?.role || 'super_admin';
    pushDataAudit(
      db,
      'corporate_experience',
      'homepage',
      'updated',
      actor,
      'Updated corporate experience (4 services, 4 journey stages, 6 methodology stages, 2-person founding team, final CTA).'
    );
    appendActivityLog(
      db,
      actor,
      actorRole,
      'CORPORATE_EXPERIENCE_UPDATED',
      'corporate_experience',
      'Updated ABRAZ homepage corporate experience configuration.',
      'homepage',
      actor
    );
    saveDatabase(db);
    res.json({ corporateExperience: merged });
  });

  app.post('/api/admin/corporate-experience/reset', requireAuth('content'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    db.corporateExperience = createDefaultCorporateExperience();
    const actor = req.adminSession?.username || 'admin';
    pushDataAudit(db, 'corporate_experience', 'homepage', 'reset', actor, 'Reset corporate experience to defaults.');
    saveDatabase(db);
    res.json({ corporateExperience: db.corporateExperience });
  });
}
