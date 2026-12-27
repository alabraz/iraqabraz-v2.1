import type { Express } from 'express';
import crypto from 'crypto';
import {
  appendActivityLog,
  loadDatabase,
  saveDatabase,
} from './store.ts';
import { requireAuth, type AuthenticatedRequest } from './auth.ts';
import {
  deleteStoredFileByUrl,
  readStoredFileBuffer,
  saveValidatedBase64Upload,
} from './uploads.ts';
import { uploadFileToSupabaseStorage } from './supabase.ts';
import {
  computePortfolioStats,
  slugifyPortfolio,
} from '../src/utils/portfolioMath.ts';
import type {
  BrandIdentityRecord,
  ClientRelationshipStatus,
  ClientRelationshipType,
  PortfolioAssetCategory,
  PortfolioAssetRecord,
  PortfolioClientRecord,
  PortfolioProject,
} from '../src/types/platform.ts';

function cleanStr(val: unknown, max = 300): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, max);
}

function cleanStrArray(val: unknown, maxItems = 30, maxLen = 120): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((v) => cleanStr(v, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function cleanUrl(val: unknown): string {
  const s = cleanStr(val, 500);
  if (!s) return '';
  if (s.startsWith('/') || /^https?:\/\//i.test(s)) return s;
  return '';
}

function ensureUniqueSlug(existing: string[], base: string, prefix: string): string {
  const seed = slugifyPortfolio(base, prefix);
  if (!existing.includes(seed)) return seed;
  let i = 2;
  while (existing.includes(`${seed}-${i}`)) i += 1;
  return `${seed}-${i}`;
}

export function registerPortfolioSystemRoutes(app: Express): void {
  // ==================== PUBLIC READ APIs ====================

  app.get('/api/public/portfolio-overview', (_req, res) => {
    const db = loadDatabase();
    const projects = (db.portfolio || [])
      .filter((p) => p.isVisible && !p.isArchived)
      .sort((a, b) => a.order - b.order)
      .map((p) => ({
        ...p,
        clientName: p.clientPermitted && p.showClientName !== false ? p.clientName : undefined,
        clientLogoUrl: p.clientPermitted && p.showClientLogo !== false ? p.clientLogoUrl : undefined,
      }));
    const clients = (db.portfolioClients || [])
      .filter((c) => c.isPublic && !c.isArchived)
      .sort((a, b) => a.displayOrder - b.displayOrder);
    const brandIdentities = (db.brandIdentities || [])
      .filter((b) => b.isPublic && !b.isArchived)
      .sort((a, b) => a.displayOrder - b.displayOrder);
    const assets = (db.portfolioAssets || [])
      .filter((a) => a.visibility === 'public')
      .sort((a, b) => a.displayOrder - b.displayOrder);

    res.json({
      projects,
      clients,
      brandIdentities,
      assets,
      stats: computePortfolioStats(projects, clients, brandIdentities),
    });
  });

  app.get('/api/public/portfolio/:slug', (req, res) => {
    const db = loadDatabase();
    const slug = decodeURIComponent(req.params.slug || '');
    const project = (db.portfolio || []).find(
      (p) => (p.slug === slug || p.id === slug) && p.isVisible && !p.isArchived
    );
    if (!project) return res.status(404).json({ error: 'Project not found.' });

    const client = project.partnerClientId
      ? (db.portfolioClients || []).find(
          (c) => c.id === project.partnerClientId && c.isPublic && !c.isArchived
        ) || null
      : null;

    const brandIdentity = project.brandIdentityId
      ? (db.brandIdentities || []).find(
          (b) => b.id === project.brandIdentityId && b.isPublic && !b.isArchived
        ) || null
      : (db.brandIdentities || []).find(
          (b) => b.projectId === project.id && b.isPublic && !b.isArchived
        ) || null;

    const assets = (db.portfolioAssets || [])
      .filter((a) => a.visibility === 'public' && a.projectId === project.id)
      .sort((a, b) => a.displayOrder - b.displayOrder);

    const relatedProjects = (db.portfolio || [])
      .filter(
        (other) =>
          other.id !== project.id &&
          other.isVisible &&
          !other.isArchived &&
          ((project.partnerClientId && other.partnerClientId === project.partnerClientId) ||
            (project.relatedProjectIds || []).includes(other.id))
      )
      .sort((a, b) => a.order - b.order)
      .slice(0, 6);

    res.json({
      project: {
        ...project,
        clientName: project.clientPermitted && project.showClientName !== false ? project.clientName : undefined,
        clientLogoUrl: project.clientPermitted && project.showClientLogo !== false ? project.clientLogoUrl : undefined,
      },
      client,
      brandIdentity,
      assets,
      relatedProjects,
    });
  });

  app.get('/api/public/partners', (_req, res) => {
    const db = loadDatabase();
    const clients = (db.portfolioClients || [])
      .filter((c) => c.isPublic && !c.isArchived)
      .sort((a, b) => a.displayOrder - b.displayOrder);
    res.json({ partners: clients });
  });

  app.get('/api/public/partners/:slug', (req, res) => {
    const db = loadDatabase();
    const slug = decodeURIComponent(req.params.slug || '');
    const client = (db.portfolioClients || []).find(
      (c) => (c.slug === slug || c.id === slug) && c.isPublic && !c.isArchived
    );
    if (!client) return res.status(404).json({ error: 'Partner not found.' });

    const projects = (db.portfolio || [])
      .filter((p) => p.partnerClientId === client.id && p.isVisible && !p.isArchived)
      .sort((a, b) => (b.projectDate || '').localeCompare(a.projectDate || ''));

    const brandIdentities = (db.brandIdentities || [])
      .filter((b) => b.clientId === client.id && b.isPublic && !b.isArchived)
      .sort((a, b) => a.displayOrder - b.displayOrder);

    const assets = (db.portfolioAssets || [])
      .filter((a) => a.visibility === 'public' && a.clientId === client.id)
      .sort((a, b) => a.displayOrder - b.displayOrder);

    res.json({ partner: client, projects, brandIdentities, assets });
  });

  app.get('/api/public/brand-identities', (_req, res) => {
    const db = loadDatabase();
    const brands = (db.brandIdentities || [])
      .filter((b) => b.isPublic && !b.isArchived)
      .sort((a, b) => a.displayOrder - b.displayOrder);
    res.json({ brandIdentities: brands });
  });

  app.get('/api/public/brand-identities/:slug', (req, res) => {
    const db = loadDatabase();
    const slug = decodeURIComponent(req.params.slug || '');
    const brand = (db.brandIdentities || []).find(
      (b) => (b.slug === slug || b.id === slug) && b.isPublic && !b.isArchived
    );
    if (!brand) return res.status(404).json({ error: 'Brand identity not found.' });

    const client = brand.clientId
      ? (db.portfolioClients || []).find((c) => c.id === brand.clientId && c.isPublic && !c.isArchived) || null
      : null;

    const project = brand.projectId
      ? (db.portfolio || []).find((p) => p.id === brand.projectId && p.isVisible && !p.isArchived) || null
      : null;

    // Strictly return visibility === 'public' assets only; internal source files NEVER leak!
    const assets = (db.portfolioAssets || [])
      .filter((a) => a.visibility === 'public' && a.brandIdentityId === brand.id)
      .sort((a, b) => a.displayOrder - b.displayOrder);

    res.json({ brandIdentity: brand, client, project, assets });
  });

  // ==================== ADMIN-ONLY MANAGEMENT APIs ====================
  // Strictly guarded by requireAuth('portfolio') — blocks unauthenticated & TEAM_MEMBER automatically.

  app.get('/api/admin/portfolio/full', requireAuth('portfolio'), (_req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    res.json({
      projects: db.portfolio || [],
      clients: db.portfolioClients || [],
      brandIdentities: db.brandIdentities || [],
      assets: db.portfolioAssets || [],
      stats: computePortfolioStats(
        db.portfolio || [],
        db.portfolioClients || [],
        db.brandIdentities || []
      ),
    });
  });

  // --- Admin Portfolio File Upload (routes public vs internal to separate buckets!) ---
  app.post('/api/admin/portfolio/upload', requireAuth('portfolio'), async (req: AuthenticatedRequest, res) => {
    try {
      const fileName = cleanStr(req.body?.fileName, 180);
      const mimeType = cleanStr(req.body?.mimeType, 120);
      const base64Data = typeof req.body?.base64Data === 'string' ? req.body.base64Data : '';
      const visibility: 'public' | 'internal' = req.body?.visibility === 'public' ? 'public' : 'internal';
      const isPrivate = visibility === 'internal';
      const fileCategoryRaw = cleanStr(req.body?.fileCategory, 40) as PortfolioAssetCategory;
      const validCats: PortfolioAssetCategory[] = [
        'logo',
        'guideline',
        'mockup',
        'screenshot',
        'source',
        'archive',
        'document',
      ];
      const fileCategory: PortfolioAssetCategory = validCats.includes(fileCategoryRaw)
        ? fileCategoryRaw
        : 'document';

      const saved = saveValidatedBase64Upload({
        fileName,
        mimeType: mimeType || 'application/octet-stream',
        base64Data,
        isPrivate,
      });

      const buf = readStoredFileBuffer(saved.fileUrl);
      let supabaseStorage: { uploaded: boolean; bucket?: string; path?: string } = { uploaded: false };
      if (buf) {
        supabaseStorage = await uploadFileToSupabaseStorage({
          bucket: isPrivate ? 'portfolio-internal' : 'portfolio-public',
          objectPath: saved.storedFileName,
          mimeType: saved.mimeType,
          buffer: buf,
        });
      }

      const db = loadDatabase();
      if (!Array.isArray(db.portfolioAssets)) db.portfolioAssets = [];

      const record: PortfolioAssetRecord = {
        id: `ast-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        clientId: cleanStr(req.body?.clientId, 100) || undefined,
        projectId: cleanStr(req.body?.projectId, 100) || undefined,
        brandIdentityId: cleanStr(req.body?.brandIdentityId, 100) || undefined,
        fileName: fileName || saved.storedFileName,
        fileUrl: saved.fileUrl,
        fileType: saved.fileType,
        mimeType: saved.mimeType,
        fileSizeBytes: saved.fileSizeBytes,
        fileCategory,
        visibility,
        displayOrder: db.portfolioAssets.length,
        createdAt: new Date().toISOString(),
      };

      db.portfolioAssets.unshift(record);
      appendActivityLog(
        db,
        req.adminSession!.email,
        req.adminSession!.role,
        'PORTFOLIO_ASSET_UPLOADED',
        'portfolio_assets',
        `Uploaded ${record.fileName} (${visibility})`,
        record.id
      );
      saveDatabase(db);
      res.status(201).json({ asset: record, fileUrl: record.fileUrl, supabaseStorage });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Asset upload rejected.' });
    }
  });

  app.patch('/api/admin/portfolio/assets/:id', requireAuth('portfolio'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const asset = (db.portfolioAssets || []).find((a) => a.id === req.params.id);
    if (!asset) return res.status(404).json({ error: 'Asset not found.' });

    if (typeof req.body?.fileName === 'string' && req.body.fileName.trim()) {
      asset.fileName = cleanStr(req.body.fileName, 180);
    }
    if (req.body?.clientId !== undefined) asset.clientId = cleanStr(req.body.clientId, 100) || undefined;
    if (req.body?.projectId !== undefined) asset.projectId = cleanStr(req.body.projectId, 100) || undefined;
    if (req.body?.brandIdentityId !== undefined) {
      asset.brandIdentityId = cleanStr(req.body.brandIdentityId, 100) || undefined;
    }
    if (typeof req.body?.fileCategory === 'string') {
      asset.fileCategory = req.body.fileCategory as PortfolioAssetCategory;
    }
    if (typeof req.body?.displayOrder === 'number') {
      asset.displayOrder = req.body.displayOrder;
    }
    // Note: Changing visibility between private & public is blocked in-place so internal files cannot be accidentally exposed via URL.
    if (req.body?.visibility && req.body.visibility !== asset.visibility) {
      return res.status(400).json({
        error:
          'To move a file between internal private storage and public storage, please delete and re-upload it with the desired visibility.',
      });
    }

    saveDatabase(db);
    res.json({ asset });
  });

  app.delete('/api/admin/portfolio/assets/:id', requireAuth('portfolio'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = (db.portfolioAssets || []).findIndex((a) => a.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Asset not found.' });
    const [removed] = db.portfolioAssets.splice(idx, 1);
    deleteStoredFileByUrl(removed.fileUrl);
    appendActivityLog(
      db,
      req.adminSession!.email,
      req.adminSession!.role,
      'PORTFOLIO_ASSET_DELETED',
      'portfolio_assets',
      `Deleted ${removed.fileName}`,
      removed.id
    );
    saveDatabase(db);
    res.json({ ok: true });
  });

  // --- Admin Portfolio Projects CRUD ---
  app.post('/api/admin/portfolio/projects', requireAuth('portfolio'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const body = req.body || {};
    const titleAr = cleanStr(body.titleAr, 220);
    const titleEn = cleanStr(body.titleEn, 220) || titleAr;
    if (!titleAr) return res.status(400).json({ error: 'Project title is required.' });

    const slug = ensureUniqueSlug(
      db.portfolio.map((p) => p.slug),
      cleanStr(body.slug, 100) || titleEn || titleAr,
      'project'
    );

    const project: PortfolioProject = {
      id: `prj-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      slug,
      category: (cleanStr(body.category, 60) || 'websites') as PortfolioProject['category'],
      entityType: (cleanStr(body.entityType, 40) || 'company') as PortfolioProject['entityType'],
      partnerClientId: cleanStr(body.partnerClientId, 100) || undefined,
      brandIdentityId: cleanStr(body.brandIdentityId, 100) || undefined,
      titleAr,
      titleEn,
      summaryAr: cleanStr(body.summaryAr, 600),
      summaryEn: cleanStr(body.summaryEn, 600),
      descriptionAr: cleanStr(body.descriptionAr, 5000),
      descriptionEn: cleanStr(body.descriptionEn, 5000),
      problemAr: cleanStr(body.problemAr, 2500),
      problemEn: cleanStr(body.problemEn, 2500),
      solutionAr: cleanStr(body.solutionAr, 2500),
      solutionEn: cleanStr(body.solutionEn, 2500),
      resultsAr: cleanStr(body.resultsAr, 2000),
      resultsEn: cleanStr(body.resultsEn, 2000),
      businessActivityAr: cleanStr(body.businessActivityAr, 200),
      businessActivityEn: cleanStr(body.businessActivityEn, 200),
      clientName: cleanStr(body.clientName, 160),
      clientLogoUrl: cleanUrl(body.clientLogoUrl),
      showClientName: body.showClientName !== false,
      showClientLogo: body.showClientLogo !== false,
      clientPermitted: Boolean(body.clientPermitted),
      projectDate: cleanStr(body.projectDate, 30) || new Date().toISOString().slice(0, 7),
      status: body.projectLifecycleStatus === 'in_development' ? 'ongoing' : 'completed',
      projectLifecycleStatus: (body.projectLifecycleStatus || 'completed') as PortfolioProject['projectLifecycleStatus'],
      servicesProvided: cleanStrArray(body.servicesProvided, 25, 120),
      technologies: cleanStrArray(body.technologies, 30, 80),
      workStages: Array.isArray(body.workStages) ? body.workStages.slice(0, 12) : [],
      contributorIds: cleanStrArray(body.contributorIds, 20, 100),
      contributorRoles: Array.isArray(body.contributorRoles) ? body.contributorRoles.slice(0, 20) : [],
      coverImageUrl: cleanUrl(body.coverImageUrl) || '/assets/portfolio-platform.jpg',
      galleryUrls: Array.isArray(body.galleryUrls) ? body.galleryUrls.map(cleanUrl).filter(Boolean).slice(0, 24) : [],
      pdfs: Array.isArray(body.pdfs) ? body.pdfs.slice(0, 15) : [],
      externalUrl: cleanUrl(body.liveUrl || body.externalUrl) || undefined,
      liveUrl: cleanUrl(body.liveUrl || body.externalUrl) || undefined,
      previewUrl: cleanUrl(body.previewUrl) || undefined,
      entityLinks: Array.isArray(body.entityLinks) ? body.entityLinks.slice(0, 10) : [],
      relatedProjectIds: cleanStrArray(body.relatedProjectIds, 12, 100),
      isVisible: Boolean(body.isVisible),
      isFeatured: Boolean(body.isFeatured),
      isArchived: Boolean(body.isArchived),
      order: typeof body.order === 'number' ? body.order : db.portfolio.length + 1,
      seoTitleAr: cleanStr(body.seoTitleAr, 160),
      seoTitleEn: cleanStr(body.seoTitleEn, 160),
      seoDescriptionAr: cleanStr(body.seoDescriptionAr, 320),
      seoDescriptionEn: cleanStr(body.seoDescriptionEn, 320),
      ogImageUrl: cleanUrl(body.ogImageUrl),
    };

    db.portfolio.push(project);
    appendActivityLog(
      db,
      req.adminSession!.email,
      req.adminSession!.role,
      'PORTFOLIO_PROJECT_CREATED',
      'portfolio',
      `Created project: ${project.titleAr}`,
      project.id
    );
    saveDatabase(db);
    res.status(201).json({ project });
  });

  app.patch('/api/admin/portfolio/projects/:id', requireAuth('portfolio'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = db.portfolio.findIndex((p) => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Project not found.' });
    const prev = db.portfolio[idx];
    const body = req.body || {};

    const nextSlug = body.slug
      ? ensureUniqueSlug(
          db.portfolio.filter((p) => p.id !== prev.id).map((p) => p.slug),
          cleanStr(body.slug, 100),
          'project'
        )
      : prev.slug;

    const updated: PortfolioProject = {
      ...prev,
      ...body,
      id: prev.id,
      slug: nextSlug,
      externalUrl: body.liveUrl !== undefined ? cleanUrl(body.liveUrl) || undefined : prev.externalUrl,
      liveUrl: body.liveUrl !== undefined ? cleanUrl(body.liveUrl) || undefined : prev.liveUrl,
      previewUrl: body.previewUrl !== undefined ? cleanUrl(body.previewUrl) || undefined : prev.previewUrl,
      coverImageUrl: body.coverImageUrl !== undefined ? cleanUrl(body.coverImageUrl) || prev.coverImageUrl : prev.coverImageUrl,
      clientLogoUrl: body.clientLogoUrl !== undefined ? cleanUrl(body.clientLogoUrl) : prev.clientLogoUrl,
      ogImageUrl: body.ogImageUrl !== undefined ? cleanUrl(body.ogImageUrl) : prev.ogImageUrl,
      status:
        (body.projectLifecycleStatus || prev.projectLifecycleStatus) === 'in_development'
          ? 'ongoing'
          : 'completed',
    };

    db.portfolio[idx] = updated;
    appendActivityLog(
      db,
      req.adminSession!.email,
      req.adminSession!.role,
      'PORTFOLIO_PROJECT_UPDATED',
      'portfolio',
      `Updated project: ${updated.titleAr}`,
      updated.id
    );
    saveDatabase(db);
    res.json({ project: updated });
  });

  app.delete('/api/admin/portfolio/projects/:id', requireAuth('portfolio'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = db.portfolio.findIndex((p) => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Project not found.' });
    const [removed] = db.portfolio.splice(idx, 1);
    appendActivityLog(
      db,
      req.adminSession!.email,
      req.adminSession!.role,
      'PORTFOLIO_PROJECT_DELETED',
      'portfolio',
      `Deleted project: ${removed.titleAr}`,
      removed.id
    );
    saveDatabase(db);
    res.json({ ok: true });
  });

  // --- Admin Portfolio Clients / Partners CRUD ---
  app.post('/api/admin/portfolio/clients', requireAuth('portfolio'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    if (!Array.isArray(db.portfolioClients)) db.portfolioClients = [];
    const body = req.body || {};
    const nameAr = cleanStr(body.nameAr, 200);
    const nameEn = cleanStr(body.nameEn, 200) || nameAr;
    if (!nameAr) return res.status(400).json({ error: 'Client name is required.' });

    const now = new Date().toISOString();
    const client: PortfolioClientRecord = {
      id: `cli-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      nameAr,
      nameEn,
      slug: ensureUniqueSlug(
        db.portfolioClients.map((c) => c.slug),
        cleanStr(body.slug, 100) || nameEn || nameAr,
        'partner'
      ),
      logoUrl: cleanUrl(body.logoUrl),
      businessActivityAr: cleanStr(body.businessActivityAr, 200),
      businessActivityEn: cleanStr(body.businessActivityEn, 200),
      industry: cleanStr(body.industry, 120),
      descriptionAr: cleanStr(body.descriptionAr, 2500),
      descriptionEn: cleanStr(body.descriptionEn, 2500),
      websiteUrl: cleanUrl(body.websiteUrl) || undefined,
      relationshipType: (body.relationshipType || 'service_client') as ClientRelationshipType,
      relationshipStatus: (body.relationshipStatus || 'active') as ClientRelationshipStatus,
      cooperationStartDate: cleanStr(body.cooperationStartDate, 20) || undefined,
      servicesDelivered: cleanStrArray(body.servicesDelivered, 25, 120),
      displayOrder: typeof body.displayOrder === 'number' ? body.displayOrder : db.portfolioClients.length + 1,
      isPublic: body.isPublic !== false,
      isArchived: Boolean(body.isArchived),
      createdAt: now,
      updatedAt: now,
    };

    db.portfolioClients.push(client);
    appendActivityLog(
      db,
      req.adminSession!.email,
      req.adminSession!.role,
      'PORTFOLIO_CLIENT_CREATED',
      'portfolio_clients',
      `Created partner/client: ${client.nameAr}`,
      client.id
    );
    saveDatabase(db);
    res.status(201).json({ client });
  });

  app.patch('/api/admin/portfolio/clients/:id', requireAuth('portfolio'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = (db.portfolioClients || []).findIndex((c) => c.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Client not found.' });
    const prev = db.portfolioClients[idx];
    const body = req.body || {};

    const nextSlug = body.slug
      ? ensureUniqueSlug(
          db.portfolioClients.filter((c) => c.id !== prev.id).map((c) => c.slug),
          cleanStr(body.slug, 100),
          'partner'
        )
      : prev.slug;

    const updated: PortfolioClientRecord = {
      ...prev,
      ...body,
      id: prev.id,
      slug: nextSlug,
      logoUrl: body.logoUrl !== undefined ? cleanUrl(body.logoUrl) : prev.logoUrl,
      websiteUrl: body.websiteUrl !== undefined ? cleanUrl(body.websiteUrl) || undefined : prev.websiteUrl,
      servicesDelivered: body.servicesDelivered !== undefined ? cleanStrArray(body.servicesDelivered, 25, 120) : prev.servicesDelivered,
      updatedAt: new Date().toISOString(),
    };
    db.portfolioClients[idx] = updated;
    appendActivityLog(
      db,
      req.adminSession!.email,
      req.adminSession!.role,
      'PORTFOLIO_CLIENT_UPDATED',
      'portfolio_clients',
      `Updated partner/client: ${updated.nameAr}`,
      updated.id
    );
    saveDatabase(db);
    res.json({ client: updated });
  });

  app.delete('/api/admin/portfolio/clients/:id', requireAuth('portfolio'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = (db.portfolioClients || []).findIndex((c) => c.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Client not found.' });
    const [removed] = db.portfolioClients.splice(idx, 1);
    for (const p of db.portfolio) {
      if (p.partnerClientId === removed.id) p.partnerClientId = undefined;
    }
    appendActivityLog(
      db,
      req.adminSession!.email,
      req.adminSession!.role,
      'PORTFOLIO_CLIENT_DELETED',
      'portfolio_clients',
      `Deleted partner/client: ${removed.nameAr}`,
      removed.id
    );
    saveDatabase(db);
    res.json({ ok: true });
  });

  // --- Admin Brand Identities CRUD ---
  app.post('/api/admin/portfolio/brands', requireAuth('portfolio'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    if (!Array.isArray(db.brandIdentities)) db.brandIdentities = [];
    const body = req.body || {};
    const brandNameAr = cleanStr(body.brandNameAr, 200);
    const brandNameEn = cleanStr(body.brandNameEn, 200) || brandNameAr;
    if (!brandNameAr) return res.status(400).json({ error: 'Brand name is required.' });

    const now = new Date().toISOString();
    const brand: BrandIdentityRecord = {
      id: `brand-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      clientId: cleanStr(body.clientId, 100) || undefined,
      projectId: cleanStr(body.projectId, 100) || undefined,
      brandNameAr,
      brandNameEn,
      slug: ensureUniqueSlug(
        db.brandIdentities.map((b) => b.slug),
        cleanStr(body.slug, 100) || brandNameEn || brandNameAr,
        'brand'
      ),
      primaryLogoUrl: cleanUrl(body.primaryLogoUrl),
      logoVariations: Array.isArray(body.logoVariations) ? body.logoVariations.slice(0, 20) : [],
      colorPalette: Array.isArray(body.colorPalette) ? body.colorPalette.slice(0, 20) : [],
      typography: Array.isArray(body.typography) ? body.typography.slice(0, 12) : [],
      usagePatternsAr: cleanStr(body.usagePatternsAr, 2000),
      usagePatternsEn: cleanStr(body.usagePatternsEn, 2000),
      guidelinesPdfUrl: cleanUrl(body.guidelinesPdfUrl) || undefined,
      mockupUrls: Array.isArray(body.mockupUrls) ? body.mockupUrls.map(cleanUrl).filter(Boolean).slice(0, 20) : [],
      designDate: cleanStr(body.designDate, 20) || undefined,
      descriptionAr: cleanStr(body.descriptionAr, 2500),
      descriptionEn: cleanStr(body.descriptionEn, 2500),
      displayOrder: typeof body.displayOrder === 'number' ? body.displayOrder : db.brandIdentities.length + 1,
      isPublic: body.isPublic !== false,
      isArchived: Boolean(body.isArchived),
      createdAt: now,
      updatedAt: now,
    };

    db.brandIdentities.push(brand);
    if (brand.projectId) {
      const p = db.portfolio.find((x) => x.id === brand.projectId);
      if (p) p.brandIdentityId = brand.id;
    }
    appendActivityLog(
      db,
      req.adminSession!.email,
      req.adminSession!.role,
      'BRAND_IDENTITY_CREATED',
      'brand_identities',
      `Created brand identity: ${brand.brandNameAr}`,
      brand.id
    );
    saveDatabase(db);
    res.status(201).json({ brandIdentity: brand });
  });

  app.patch('/api/admin/portfolio/brands/:id', requireAuth('portfolio'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = (db.brandIdentities || []).findIndex((b) => b.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Brand identity not found.' });
    const prev = db.brandIdentities[idx];
    const body = req.body || {};

    const nextSlug = body.slug
      ? ensureUniqueSlug(
          db.brandIdentities.filter((b) => b.id !== prev.id).map((b) => b.slug),
          cleanStr(body.slug, 100),
          'brand'
        )
      : prev.slug;

    const updated: BrandIdentityRecord = {
      ...prev,
      ...body,
      id: prev.id,
      slug: nextSlug,
      primaryLogoUrl: body.primaryLogoUrl !== undefined ? cleanUrl(body.primaryLogoUrl) : prev.primaryLogoUrl,
      guidelinesPdfUrl: body.guidelinesPdfUrl !== undefined ? cleanUrl(body.guidelinesPdfUrl) || undefined : prev.guidelinesPdfUrl,
      mockupUrls: body.mockupUrls !== undefined ? (Array.isArray(body.mockupUrls) ? body.mockupUrls.map(cleanUrl).filter(Boolean) : []) : prev.mockupUrls,
      updatedAt: new Date().toISOString(),
    };
    db.brandIdentities[idx] = updated;
    appendActivityLog(
      db,
      req.adminSession!.email,
      req.adminSession!.role,
      'BRAND_IDENTITY_UPDATED',
      'brand_identities',
      `Updated brand identity: ${updated.brandNameAr}`,
      updated.id
    );
    saveDatabase(db);
    res.json({ brandIdentity: updated });
  });

  app.delete('/api/admin/portfolio/brands/:id', requireAuth('portfolio'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = (db.brandIdentities || []).findIndex((b) => b.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Brand identity not found.' });
    const [removed] = db.brandIdentities.splice(idx, 1);
    for (const p of db.portfolio) {
      if (p.brandIdentityId === removed.id) p.brandIdentityId = undefined;
    }
    appendActivityLog(
      db,
      req.adminSession!.email,
      req.adminSession!.role,
      'BRAND_IDENTITY_DELETED',
      'brand_identities',
      `Deleted brand identity: ${removed.brandNameAr}`,
      removed.id
    );
    saveDatabase(db);
    res.json({ ok: true });
  });
}
