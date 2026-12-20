import type { Express, Response } from 'express';
import crypto from 'crypto';
import type {
  BrandAssetVersion,
  BrandLogoSlot,
  DocumentCurrency,
  DocumentRecord,
  DocumentRevisionRecord,
  DocumentStatus,
  DocumentTemplateRecord,
  DocumentTypeId,
} from '../src/types/platform.ts';
import {
  DOCUMENT_TYPE_MAP,
  buildPdfFileName,
  computeFinancialTotals,
  createDefaultPageSettings,
  generateDocumentNumber,
} from '../src/utils/documentMath.ts';
import {
  appendActivityLog,
  createDefaultBrandSettings,
  createDefaultDocumentSettings,
  createDefaultDocumentTemplates,
  loadDatabase,
  saveDatabase,
  type PlatformDatabase,
} from './store.ts';
import { requireAuth, type AuthenticatedRequest } from './auth.ts';
import { saveValidatedBase64Upload } from './uploads.ts';
import { parseSafeImageDimensions } from './imageMeta.ts';
import { generateDocumentPdfBuffer } from './pdfGenerator.ts';

const ALLOWED_BRAND_SLOTS = new Set<BrandLogoSlot>(['primary', 'dark', 'light', 'favicon', 'pwa']);
const ALLOWED_LOGO_EXTS = new Set(['png', 'svg', 'webp']);
const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB strict ceiling

function safeActor(req: AuthenticatedRequest): string {
  return req.adminSession?.username || req.adminSession?.displayName || 'super_admin';
}

function appendRevision(
  db: PlatformDatabase,
  entry: Omit<DocumentRevisionRecord, 'id' | 'timestamp'>
) {
  if (!Array.isArray(db.documentRevisions)) db.documentRevisions = [];
  db.documentRevisions.unshift({
    id: `rev_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
    timestamp: new Date().toISOString(),
    ...entry,
  });
  if (db.documentRevisions.length > 1000) {
    db.documentRevisions = db.documentRevisions.slice(0, 1000);
  }
}

function sanitizeDocumentPayload(
  raw: Record<string, unknown>,
  db: PlatformDatabase,
  existing?: DocumentRecord
): DocumentRecord {
  const docType = (
    typeof raw.documentType === 'string' && raw.documentType in DOCUMENT_TYPE_MAP
      ? raw.documentType
      : existing?.documentType || 'official_letter'
  ) as DocumentTypeId;

  const validStatuses = new Set<DocumentStatus>(['draft', 'review', 'approved', 'issued', 'archived']);
  const status = (
    typeof raw.status === 'string' && validStatuses.has(raw.status as DocumentStatus)
      ? raw.status
      : existing?.status || 'draft'
  ) as DocumentStatus;

  const defaultPs = createDefaultPageSettings(db.documentSettings?.defaultPageSettings || {});
  const rawPs = (raw.pageSettings || {}) as Partial<DocumentRecord['pageSettings']>;
  const pageSettings = {
    ...defaultPs,
    ...existing?.pageSettings,
    ...rawPs,
    pageSize: 'A4' as const,
    orientation: rawPs.orientation === 'landscape' ? 'landscape' as const : (existing?.pageSettings?.orientation && rawPs.orientation === undefined ? existing.pageSettings.orientation : 'portrait' as const),
    direction: rawPs.direction === 'ltr' ? 'ltr' as const : (existing?.pageSettings?.direction && rawPs.direction === undefined ? existing.pageSettings.direction : 'rtl' as const),
    marginTopMm: Math.max(8, Math.min(40, Number(rawPs.marginTopMm ?? existing?.pageSettings?.marginTopMm ?? defaultPs.marginTopMm))),
    marginRightMm: Math.max(8, Math.min(40, Number(rawPs.marginRightMm ?? existing?.pageSettings?.marginRightMm ?? defaultPs.marginRightMm))),
    marginBottomMm: Math.max(12, Math.min(40, Number(rawPs.marginBottomMm ?? existing?.pageSettings?.marginBottomMm ?? defaultPs.marginBottomMm))),
    marginLeftMm: Math.max(8, Math.min(40, Number(rawPs.marginLeftMm ?? existing?.pageSettings?.marginLeftMm ?? defaultPs.marginLeftMm))),
    fontSizePt: Math.max(8, Math.min(16, Number(rawPs.fontSizePt ?? existing?.pageSettings?.fontSizePt ?? defaultPs.fontSizePt))),
  };

  const rawFin = (raw.financial || {}) as Partial<DocumentRecord['financial']>;
  const validCurrencies = new Set<DocumentCurrency>(['IQD', 'USD', 'EUR']);
  const currency = (
    rawFin.currency && validCurrencies.has(rawFin.currency)
      ? rawFin.currency
      : existing?.financial?.currency || db.documentSettings?.defaultCurrency || 'IQD'
  ) as DocumentCurrency;

  const financial: DocumentRecord['financial'] = {
    enabled: Boolean(rawFin.enabled ?? existing?.financial?.enabled ?? DOCUMENT_TYPE_MAP[docType].financialDefault),
    currency,
    itemLabel: String(rawFin.itemLabel ?? existing?.financial?.itemLabel ?? 'البند'),
    detailLabel: String(rawFin.detailLabel ?? existing?.financial?.detailLabel ?? 'التفاصيل'),
    qtyLabel: String(rawFin.qtyLabel ?? existing?.financial?.qtyLabel ?? 'الكمية'),
    unitPriceLabel: String(rawFin.unitPriceLabel ?? existing?.financial?.unitPriceLabel ?? 'سعر الوحدة'),
    totalLabel: String(rawFin.totalLabel ?? existing?.financial?.totalLabel ?? 'الإجمالي'),
    extraColumns: Array.isArray(rawFin.extraColumns)
      ? rawFin.extraColumns.slice(0, 6).map((c, idx) => ({
          id: String(c?.id || `col_${idx + 1}`),
          label: String(c?.label || `Column ${idx + 1}`).slice(0, 60),
        }))
      : existing?.financial?.extraColumns || [],
    rows: Array.isArray(rawFin.rows)
      ? rawFin.rows.slice(0, 200).map((r, idx) => ({
          id: String(r?.id || `row_${idx + 1}`),
          item: String(r?.item || '').slice(0, 200),
          details: String(r?.details || '').slice(0, 500),
          quantity: Math.max(0, Number(r?.quantity) || 0),
          unitPrice: Math.max(0, Number(r?.unitPrice) || 0),
          extras: r?.extras && typeof r.extras === 'object' ? r.extras : {},
        }))
      : existing?.financial?.rows || [],
    discountType:
      rawFin.discountType === 'percent' || rawFin.discountType === 'fixed'
        ? rawFin.discountType
        : existing?.financial?.discountType || 'none',
    discountValue: Math.max(0, Number(rawFin.discountValue ?? existing?.financial?.discountValue ?? 0)),
    taxEnabled: Boolean(rawFin.taxEnabled ?? existing?.financial?.taxEnabled ?? false),
    taxRatePercent: Math.max(0, Math.min(100, Number(rawFin.taxRatePercent ?? existing?.financial?.taxRatePercent ?? 0))),
    notes: String(rawFin.notes ?? existing?.financial?.notes ?? ''),
  };

  // Force recomputation check to ensure finite numeric integrity
  computeFinancialTotals(financial);

  const now = new Date().toISOString();
  const documentNumber =
    typeof raw.documentNumber === 'string' && raw.documentNumber.trim()
      ? raw.documentNumber.trim().slice(0, 64)
      : existing?.documentNumber ||
        generateDocumentNumber(
          docType,
          (db.documents || []).map((d) => d.documentNumber)
        );

  return {
    id: existing?.id || `doc_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
    documentNumber,
    documentType: docType,
    templateId: typeof raw.templateId === 'string' ? raw.templateId : existing?.templateId,
    status,
    issueDate:
      typeof raw.issueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.issueDate)
        ? raw.issueDate
        : existing?.issueDate || now.slice(0, 10),
    issuerName: String(raw.issuerName ?? existing?.issuerName ?? db.documentSettings?.defaultIssuerName ?? 'الأبرز | ABRAZ').slice(0, 200),
    issuerDetails: String(raw.issuerDetails ?? existing?.issuerDetails ?? db.documentSettings?.defaultIssuerDetails ?? '').slice(0, 400),
    recipientName: String(raw.recipientName ?? existing?.recipientName ?? '').slice(0, 200),
    recipientDetails: String(raw.recipientDetails ?? existing?.recipientDetails ?? '').slice(0, 400),
    subject: String(raw.subject ?? existing?.subject ?? '').slice(0, 300),
    title: String(raw.title ?? existing?.title ?? DOCUMENT_TYPE_MAP[docType].defaultTitleAr).slice(0, 250),
    introText: String(raw.introText ?? existing?.introText ?? '').slice(0, 4000),
    paragraphs: Array.isArray(raw.paragraphs)
      ? raw.paragraphs.slice(0, 50).map((p, idx) => ({
          id: String(p?.id || `p_${idx + 1}`),
          heading: String(p?.heading || '').slice(0, 200),
          body: String(p?.body || '').slice(0, 6000),
        }))
      : existing?.paragraphs || [],
    lists: Array.isArray(raw.lists)
      ? raw.lists.slice(0, 20).map((l, idx) => ({
          id: String(l?.id || `l_${idx + 1}`),
          title: String(l?.title || '').slice(0, 200),
          style: l?.style === 'numbered' ? 'numbered' as const : 'bullet' as const,
          items: Array.isArray(l?.items) ? l.items.slice(0, 100).map((s: unknown) => String(s || '').slice(0, 400)) : [],
        }))
      : existing?.lists || [],
    customTables: Array.isArray(raw.customTables)
      ? raw.customTables.slice(0, 15).map((t, ti) => ({
          id: String(t?.id || `tbl_${ti + 1}`),
          title: String(t?.title || '').slice(0, 200),
          columns: Array.isArray(t?.columns)
            ? t.columns.slice(0, 10).map((c: Record<string, unknown>, ci: number) => ({
                id: String(c?.id || `c_${ci + 1}`),
                label: String(c?.label || `Column ${ci + 1}`).slice(0, 80),
                type: c?.type === 'number' || c?.type === 'currency' ? c.type : 'text',
              }))
            : [],
          rows: Array.isArray(t?.rows)
            ? t.rows.slice(0, 200).map((r: Record<string, unknown>, ri: number) => ({
                id: String(r?.id || `tr_${ri + 1}`),
                cells: r?.cells && typeof r.cells === 'object' ? (r.cells as Record<string, string | number>) : {},
              }))
            : [],
        }))
      : existing?.customTables || [],
    financial,
    notesTerms: String(raw.notesTerms ?? existing?.notesTerms ?? '').slice(0, 3000),
    signatoryName: String(raw.signatoryName ?? existing?.signatoryName ?? '').slice(0, 160),
    signatoryRole: String(raw.signatoryRole ?? existing?.signatoryRole ?? '').slice(0, 160),
    signatureImageUrl:
      typeof raw.signatureImageUrl === 'string' &&
      (raw.signatureImageUrl === '' || raw.signatureImageUrl.startsWith('/api/files/') || raw.signatureImageUrl.startsWith('/assets/'))
        ? raw.signatureImageUrl
        : existing?.signatureImageUrl,
    attachments: Array.isArray(raw.attachments)
      ? raw.attachments.slice(0, 20).map((a, idx) => ({
          id: String(a?.id || `att_${idx + 1}`),
          fileName: String(a?.fileName || 'attachment').slice(0, 180),
          fileUrl: String(a?.fileUrl || '').slice(0, 400),
          mimeType: String(a?.mimeType || 'application/octet-stream').slice(0, 100),
          sizeBytes: Math.max(0, Number(a?.sizeBytes) || 0),
          includeInPdf: Boolean(a?.includeInPdf),
          uploadedAt: String(a?.uploadedAt || now),
        }))
      : existing?.attachments || [],
    pageSettings,
    createdBy: existing?.createdBy || 'super_admin',
    createdAt: existing?.createdAt || now,
    updatedBy: 'super_admin',
    updatedAt: now,
    approvedBy: existing?.approvedBy,
    approvedAt: existing?.approvedAt,
  };
}

function sendPdfResponse(res: Response, buffer: Buffer, fileName: string) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${fileName.replace(/"/g, '')}"`);
  res.setHeader('Content-Length', String(buffer.length));
  res.setHeader('Cache-Control', 'no-store');
  res.send(buffer);
}

export function registerBrandingAndDocumentRoutes(app: Express) {
  // ---------------- DYNAMIC PUBLIC MANIFEST ----------------
  // Always reflects active BrandSettings PWA icon without rebuilding the frontend.
  app.get('/api/manifest.webmanifest', (_req, res) => {
    const db = loadDatabase();
    const brand = db.brandSettings || createDefaultBrandSettings();
    const iconSrc = brand.pwaIconUrl || '/pwa-512x512-v2.png';
    const ver = brand.version || 2;
    const isCustom = iconSrc.startsWith('/api/files/');
    const mimeType = iconSrc.toLowerCase().endsWith('.svg')
      ? 'image/svg+xml'
      : iconSrc.toLowerCase().endsWith('.webp')
      ? 'image/webp'
      : 'image/png';

    const manifest = {
      id: '/',
      name: 'ABRAZ',
      short_name: 'الأبرز',
      description:
        'نحوّل الأفكار إلى حلول، والأعمال إلى فرص نمو. منصة الأبرز للحلول الإدارية والمالية والرقمية والتقنية.',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      orientation: 'portrait-primary',
      background_color: '#070B14',
      theme_color: '#070B14',
      lang: 'ar',
      dir: 'rtl',
      icons: isCustom
        ? [
            { src: `${iconSrc}?v=${ver}`, sizes: '192x192', type: mimeType, purpose: 'any' },
            { src: `${iconSrc}?v=${ver}`, sizes: '512x512', type: mimeType, purpose: 'any' },
            { src: `${iconSrc}?v=${ver}`, sizes: '512x512', type: mimeType, purpose: 'maskable' },
          ]
        : [
            { src: `/pwa-192x192-v2.png?v=${ver}`, sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: `/pwa-512x512-v2.png?v=${ver}`, sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: `/pwa-maskable-512x512-v2.png?v=${ver}`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
    };

    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.json(manifest);
  });

  // ---------------- BRANDING & IDENTITY ROUTES ----------------
  app.get('/api/admin/branding', requireAuth('brand:manage'), (_req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    res.json({
      brandSettings: db.brandSettings || createDefaultBrandSettings(),
    });
  });

  app.post('/api/admin/branding/upload', requireAuth('brand:manage'), (req: AuthenticatedRequest, res) => {
    try {
      const { fileName, mimeType, base64Data, slot } = req.body as {
        fileName?: string;
        mimeType?: string;
        base64Data?: string;
        slot?: BrandLogoSlot;
      };

      if (!fileName || !mimeType || !base64Data) {
        return res.status(400).json({ error: 'File name, type, and content are required.' });
      }
      if (!slot || !ALLOWED_BRAND_SLOTS.has(slot)) {
        return res.status(400).json({ error: 'Invalid logo slot specified.' });
      }

      const ext = fileName.split('.').pop()?.toLowerCase() || '';
      if (!ALLOWED_LOGO_EXTS.has(ext)) {
        return res.status(400).json({
          error: 'Only PNG, SVG, and WebP logo files are permitted.',
        });
      }

      const stripped = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
      const rawBuffer = Buffer.from(stripped, 'base64');
      if (rawBuffer.length === 0 || rawBuffer.length > MAX_LOGO_BYTES) {
        return res.status(400).json({
          error: 'Logo file size must be between 1 byte and 2 MB.',
        });
      }

      // Inspect dimensions & aspect ratio safely before persisting
      const dims = parseSafeImageDimensions(ext, rawBuffer);
      if (dims.width && dims.height) {
        if (dims.width < 32 || dims.height < 32 || dims.width > 4096 || dims.height > 4096) {
          return res.status(400).json({
            error: 'Logo dimensions must be between 32x32 and 4096x4096 pixels.',
          });
        }
        if (dims.aspectRatio && (dims.aspectRatio < 0.25 || dims.aspectRatio > 6)) {
          return res.status(400).json({
            error: 'Image aspect ratio is too extreme for a logo asset.',
          });
        }
      }

      // Save via central hardened upload validator (magic bytes + SVG XSS sanitizer + path confinement)
      const saved = saveValidatedBase64Upload({
        fileName,
        mimeType,
        base64Data,
        isPrivate: false,
      });

      const staged: BrandAssetVersion = {
        id: `brand_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
        slot,
        url: saved.fileUrl,
        fileName,
        mimeType: saved.mimeType,
        sizeBytes: saved.fileSizeBytes,
        width: dims.width,
        height: dims.height,
        aspectRatio: dims.aspectRatio,
        uploadedAt: new Date().toISOString(),
        uploadedBy: safeActor(req),
      };

      // Note: Does NOT replace the live logo until admin explicitly approves via PUT /api/admin/branding!
      return res.status(201).json({ staged });
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Logo upload failed validation.',
      });
    }
  });

  app.put('/api/admin/branding', requireAuth('brand:manage'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const body = (req.body || {}) as {
      slot?: BrandLogoSlot;
      asset?: BrandAssetVersion;
      note?: string;
    };

    if (!body.slot || !ALLOWED_BRAND_SLOTS.has(body.slot) || !body.asset?.url) {
      return res.status(400).json({ error: 'Valid logo slot and staged asset URL are required.' });
    }

    const url = String(body.asset.url).trim();
    if (!url.startsWith('/api/files/public/') && !url.startsWith('/assets/') && !url.startsWith('/favicon')) {
      return res.status(400).json({ error: 'Untrusted logo asset URL.' });
    }

    if (!db.brandSettings) db.brandSettings = createDefaultBrandSettings();
    const bs = db.brandSettings;
    const actor = safeActor(req);

    // Record previous active URL in history before replacing so admin can always rollback
    const prevUrl =
      body.slot === 'primary'
        ? bs.primaryLogoUrl
        : body.slot === 'dark'
        ? bs.darkLogoUrl
        : body.slot === 'light'
        ? bs.lightLogoUrl
        : body.slot === 'favicon'
        ? bs.faviconUrl
        : bs.pwaIconUrl;

    if (prevUrl && prevUrl !== url) {
      bs.history.unshift({
        id: `hist_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        slot: body.slot,
        url: prevUrl,
        fileName: prevUrl.split('/').pop() || 'previous-logo',
        mimeType: prevUrl.toLowerCase().endsWith('.svg') ? 'image/svg+xml' : 'image/png',
        sizeBytes: 0,
        uploadedAt: bs.updatedAt || new Date().toISOString(),
        uploadedBy: bs.updatedBy || 'system',
        note: 'Previous active version',
      });
    }

    bs.version = (bs.version || 2) + 1;
    bs.updatedAt = new Date().toISOString();
    bs.updatedBy = actor;

    if (body.slot === 'primary') {
      bs.primaryLogoUrl = url;
      if (!bs.darkLogoUrl || bs.darkLogoUrl.includes('abraz-mark-dark-v2')) {
        bs.darkLogoUrl = url;
      }
      if (!bs.lightLogoUrl || bs.lightLogoUrl.includes('abraz-mark-light-v2')) {
        bs.lightLogoUrl = url;
      }
      db.company.logoDarkUrl = url;
      db.company.logoLightUrl = url;
    } else if (body.slot === 'dark') {
      bs.darkLogoUrl = url;
      db.company.logoDarkUrl = url;
    } else if (body.slot === 'light') {
      bs.lightLogoUrl = url;
      db.company.logoLightUrl = url;
    } else if (body.slot === 'favicon') {
      bs.faviconUrl = url;
    } else if (body.slot === 'pwa') {
      bs.pwaIconUrl = url;
    }

    bs.history.unshift({
      ...body.asset,
      id: body.asset.id || `brand_${Date.now()}`,
      slot: body.slot,
      url,
      uploadedAt: new Date().toISOString(),
      uploadedBy: actor,
      note: body.note?.slice(0, 200) || `Approved for ${body.slot}`,
    });
    if (bs.history.length > 30) bs.history = bs.history.slice(0, 30);

    appendActivityLog(
      db,
      req.adminSession?.email || actor,
      'super_admin',
      'BRAND_LOGO_UPDATED',
      'brand_settings',
      `Updated ${body.slot} logo to v${bs.version} (${url})`,
      body.slot,
      actor
    );
    saveDatabase(db);

    res.json({ brandSettings: bs, company: db.company });
  });

  app.post('/api/admin/branding/restore', requireAuth('brand:manage'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const { historyId } = (req.body || {}) as { historyId?: string };
    if (!db.brandSettings) db.brandSettings = createDefaultBrandSettings();
    const bs = db.brandSettings;
    const item = bs.history.find((h) => h.id === historyId);
    if (!item) {
      return res.status(404).json({ error: 'Selected logo history version was not found.' });
    }

    const actor = safeActor(req);
    bs.version = (bs.version || 2) + 1;
    bs.updatedAt = new Date().toISOString();
    bs.updatedBy = actor;

    if (item.slot === 'primary') {
      bs.primaryLogoUrl = item.url;
      db.company.logoDarkUrl = item.url;
      db.company.logoLightUrl = item.url;
    } else if (item.slot === 'dark') {
      bs.darkLogoUrl = item.url;
      db.company.logoDarkUrl = item.url;
    } else if (item.slot === 'light') {
      bs.lightLogoUrl = item.url;
      db.company.logoLightUrl = item.url;
    } else if (item.slot === 'favicon') {
      bs.faviconUrl = item.url;
    } else if (item.slot === 'pwa') {
      bs.pwaIconUrl = item.url;
    }

    appendActivityLog(
      db,
      req.adminSession?.email || actor,
      'super_admin',
      'BRAND_LOGO_RESTORED',
      'brand_settings',
      `Restored ${item.slot} logo (${item.fileName}) as v${bs.version}`,
      item.id,
      actor
    );
    saveDatabase(db);

    res.json({ brandSettings: bs, company: db.company });
  });

  // ---------------- DOCUMENT MANAGEMENT ROUTES ----------------
  app.get('/api/admin/documents', requireAuth('documents:read'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const q = String(req.query.q || '').trim().toLowerCase();
    const typeFilter = String(req.query.type || '').trim();
    const statusFilter = String(req.query.status || '').trim();

    let list = [...(db.documents || [])];
    if (q) {
      list = list.filter((d) =>
        `${d.documentNumber} ${d.title} ${d.subject} ${d.recipientName} ${d.documentType}`
          .toLowerCase()
          .includes(q)
      );
    }
    if (typeFilter) list = list.filter((d) => d.documentType === typeFilter);
    if (statusFilter) list = list.filter((d) => d.status === statusFilter);
    list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    res.json({
      documents: list,
      templates: db.documentTemplates || createDefaultDocumentTemplates(),
      revisions: (db.documentRevisions || []).slice(0, 300),
      settings: db.documentSettings || createDefaultDocumentSettings(),
    });
  });

  app.post('/api/admin/documents', requireAuth('documents:create'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const actor = safeActor(req);
    const doc = sanitizeDocumentPayload((req.body || {}) as Record<string, unknown>, db);
    doc.createdBy = actor;
    doc.updatedBy = actor;

    if (!Array.isArray(db.documents)) db.documents = [];
    db.documents.unshift(doc);

    appendRevision(db, {
      documentId: doc.id,
      documentNumber: doc.documentNumber,
      action: 'created',
      summary: `Created ${doc.documentType} (${doc.title || doc.subject || doc.documentNumber})`,
      newStatus: doc.status,
      actor,
    });
    appendActivityLog(
      db,
      req.adminSession?.email || actor,
      'super_admin',
      'DOCUMENT_CREATED',
      'documents',
      `Created document ${doc.documentNumber} (${doc.documentType})`,
      doc.id,
      actor
    );
    saveDatabase(db);

    res.status(201).json({ document: doc });
  });

  app.put('/api/admin/documents/:id', requireAuth('documents:edit'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = (db.documents || []).findIndex((d) => d.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Document not found.' });

    const existing = db.documents[idx];
    const actor = safeActor(req);
    const updated = sanitizeDocumentPayload((req.body || {}) as Record<string, unknown>, db, existing);
    updated.updatedBy = actor;

    const wasApprovedOrIssued = existing.status === 'approved' || existing.status === 'issued';
    if (updated.status === 'approved' && !existing.approvedAt) {
      updated.approvedBy = actor;
      updated.approvedAt = new Date().toISOString();
    }

    db.documents[idx] = updated;

    appendRevision(db, {
      documentId: updated.id,
      documentNumber: updated.documentNumber,
      action: wasApprovedOrIssued ? 'approved_edit' : existing.status !== updated.status ? 'status_changed' : 'updated',
      summary: wasApprovedOrIssued
        ? `Modified previously ${existing.status} document — audit recorded`
        : `Updated document (${updated.title || updated.documentNumber})`,
      previousStatus: existing.status,
      newStatus: updated.status,
      actor,
    });
    appendActivityLog(
      db,
      req.adminSession?.email || actor,
      'super_admin',
      wasApprovedOrIssued ? 'APPROVED_DOCUMENT_EDITED' : 'DOCUMENT_UPDATED',
      'documents',
      `Updated ${updated.documentNumber} (${existing.status} -> ${updated.status})`,
      updated.id,
      actor
    );
    saveDatabase(db);

    res.json({ document: updated });
  });

  app.post('/api/admin/documents/:id/approve', requireAuth('documents:approve'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const doc = (db.documents || []).find((d) => d.id === req.params.id);
    if (!doc) return res.status(404).json({ error: 'Document not found.' });

    const actor = safeActor(req);
    const prev = doc.status;
    doc.status = 'approved';
    doc.approvedBy = actor;
    doc.approvedAt = new Date().toISOString();
    doc.updatedBy = actor;
    doc.updatedAt = doc.approvedAt;

    appendRevision(db, {
      documentId: doc.id,
      documentNumber: doc.documentNumber,
      action: 'approved',
      summary: `Document officially approved by ${actor}`,
      previousStatus: prev,
      newStatus: 'approved',
      actor,
    });
    appendActivityLog(
      db,
      req.adminSession?.email || actor,
      'super_admin',
      'DOCUMENT_APPROVED',
      'documents',
      `Approved document ${doc.documentNumber}`,
      doc.id,
      actor
    );
    saveDatabase(db);

    res.json({ document: doc });
  });

  app.post('/api/admin/documents/:id/duplicate', requireAuth('documents:create'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const source = (db.documents || []).find((d) => d.id === req.params.id);
    if (!source) return res.status(404).json({ error: 'Document not found.' });

    const actor = safeActor(req);
    const now = new Date().toISOString();
    const copy: DocumentRecord = {
      ...JSON.parse(JSON.stringify(source)),
      id: `doc_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      documentNumber: generateDocumentNumber(
        source.documentType,
        (db.documents || []).map((d) => d.documentNumber)
      ),
      status: 'draft',
      issueDate: now.slice(0, 10),
      createdBy: actor,
      createdAt: now,
      updatedBy: actor,
      updatedAt: now,
      approvedBy: undefined,
      approvedAt: undefined,
    };

    db.documents.unshift(copy);
    appendRevision(db, {
      documentId: copy.id,
      documentNumber: copy.documentNumber,
      action: 'duplicated',
      summary: `Duplicated from ${source.documentNumber}`,
      newStatus: 'draft',
      actor,
    });
    saveDatabase(db);

    res.status(201).json({ document: copy });
  });

  app.delete('/api/admin/documents/:id', requireAuth('documents:delete'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = (db.documents || []).findIndex((d) => d.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Document not found.' });

    const actor = safeActor(req);
    const [removed] = db.documents.splice(idx, 1);

    appendRevision(db, {
      documentId: removed.id,
      documentNumber: removed.documentNumber,
      action: 'deleted',
      summary: `Deleted document ${removed.documentNumber} (${removed.title})`,
      previousStatus: removed.status,
      actor,
    });
    appendActivityLog(
      db,
      req.adminSession?.email || actor,
      'super_admin',
      'DOCUMENT_DELETED',
      'documents',
      `Deleted document ${removed.documentNumber}`,
      removed.id,
      actor
    );
    saveDatabase(db);

    res.json({ deletedId: removed.id });
  });

  app.get('/api/admin/documents/:id/revisions', requireAuth('documents:read'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const revs = (db.documentRevisions || []).filter((r) => r.documentId === req.params.id);
    res.json({ revisions: revs });
  });

  // Live Real Arabic PDF export (from unsaved draft or saved document)
  app.post('/api/admin/documents/preview-pdf', requireAuth('documents:read'), async (req: AuthenticatedRequest, res) => {
    try {
      const db = loadDatabase();
      const doc = sanitizeDocumentPayload((req.body || {}) as Record<string, unknown>, db);
      const buffer = await generateDocumentPdfBuffer(doc, db.brandSettings, db.company?.logoLightUrl);
      const fileName = buildPdfFileName(doc);
      sendPdfResponse(res, buffer, fileName);
    } catch (err) {
      console.error('[pdf-preview-error]', err);
      res.status(500).json({ error: 'Could not generate PDF document right now.' });
    }
  });

  app.post('/api/admin/documents/:id/pdf', requireAuth('documents:read'), async (req: AuthenticatedRequest, res) => {
    try {
      const db = loadDatabase();
      const doc = (db.documents || []).find((d) => d.id === req.params.id);
      if (!doc) return res.status(404).json({ error: 'Document not found.' });
      const buffer = await generateDocumentPdfBuffer(doc, db.brandSettings, db.company?.logoLightUrl);
      const fileName = buildPdfFileName(doc);

      appendRevision(db, {
        documentId: doc.id,
        documentNumber: doc.documentNumber,
        action: 'pdf_exported',
        summary: `Exported PDF (${fileName})`,
        newStatus: doc.status,
        actor: safeActor(req),
      });
      saveDatabase(db);

      sendPdfResponse(res, buffer, fileName);
    } catch (err) {
      console.error('[pdf-export-error]', err);
      res.status(500).json({ error: 'Could not generate PDF document right now.' });
    }
  });

  // ---------------- DOCUMENT TEMPLATES ----------------
  app.get('/api/admin/document-templates', requireAuth('documents:read'), (_req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    res.json({ templates: db.documentTemplates || createDefaultDocumentTemplates() });
  });

  app.post('/api/admin/document-templates', requireAuth('documents:create'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const raw = (req.body || {}) as Partial<DocumentTemplateRecord>;
    const now = new Date().toISOString();
    const docType =
      raw.documentType && raw.documentType in DOCUMENT_TYPE_MAP ? raw.documentType : 'official_letter';

    const template: DocumentTemplateRecord = {
      id: `tpl_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      nameAr: String(raw.nameAr || 'قالب جديد').slice(0, 160),
      nameEn: String(raw.nameEn || 'New Template').slice(0, 160),
      documentType: docType,
      descriptionAr: String(raw.descriptionAr || '').slice(0, 400),
      descriptionEn: String(raw.descriptionEn || '').slice(0, 400),
      isDefault: Boolean(raw.isDefault),
      pageSettings: createDefaultPageSettings(raw.pageSettings || {}),
      issuerName: String(raw.issuerName || db.documentSettings?.defaultIssuerName || 'الأبرز | ABRAZ').slice(0, 200),
      issuerDetails: String(raw.issuerDetails || db.documentSettings?.defaultIssuerDetails || '').slice(0, 400),
      defaultIntroText: String(raw.defaultIntroText || '').slice(0, 2000),
      defaultNotesTerms: String(raw.defaultNotesTerms || '').slice(0, 2000),
      defaultSignatoryName: String(raw.defaultSignatoryName || '').slice(0, 160),
      defaultSignatoryRole: String(raw.defaultSignatoryRole || '').slice(0, 160),
      enableFinancialByDefault: Boolean(raw.enableFinancialByDefault),
      defaultCurrency:
        raw.defaultCurrency === 'USD' || raw.defaultCurrency === 'EUR' ? raw.defaultCurrency : 'IQD',
      createdAt: now,
      updatedAt: now,
    };

    if (!Array.isArray(db.documentTemplates)) db.documentTemplates = createDefaultDocumentTemplates();
    db.documentTemplates.unshift(template);
    saveDatabase(db);

    res.status(201).json({ template });
  });

  app.put('/api/admin/document-templates/:id', requireAuth('documents:edit'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = (db.documentTemplates || []).findIndex((t) => t.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Template not found.' });
    const existing = db.documentTemplates[idx];
    const raw = (req.body || {}) as Partial<DocumentTemplateRecord>;
    const updated: DocumentTemplateRecord = {
      ...existing,
      ...raw,
      id: existing.id,
      pageSettings: createDefaultPageSettings({ ...existing.pageSettings, ...(raw.pageSettings || {}) }),
      updatedAt: new Date().toISOString(),
    };
    db.documentTemplates[idx] = updated;
    saveDatabase(db);
    res.json({ template: updated });
  });

  app.delete('/api/admin/document-templates/:id', requireAuth('documents:delete'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = (db.documentTemplates || []).findIndex((t) => t.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Template not found.' });
    const [removed] = db.documentTemplates.splice(idx, 1);
    saveDatabase(db);
    res.json({ deletedId: removed.id });
  });

  // ---------------- DOCUMENT SETTINGS ----------------
  app.put('/api/admin/document-settings', requireAuth('documents:edit'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const raw = (req.body || {}) as Partial<PlatformDatabase['documentSettings']>;
    const current = db.documentSettings || createDefaultDocumentSettings();
    db.documentSettings = {
      ...current,
      ...raw,
      defaultPageSettings: createDefaultPageSettings({
        ...current.defaultPageSettings,
        ...(raw.defaultPageSettings || {}),
      }),
    };
    saveDatabase(db);
    res.json({ settings: db.documentSettings });
  });
}
