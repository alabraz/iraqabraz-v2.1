import 'dotenv/config';
import express from 'express';
import compression from 'compression';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  loadDatabase,
  saveDatabase,
  appendActivityLog,
  appendNotification,
  getPublicBootstrapJson,
  createSiteRequestRecord,
  stripSiteRequestSecrets,
  createDefaultPaymentMethods,
  upsertCrmClientFromSubmission,
  appendClientNotification,
  parseUserAgentInfo,
  sanitizeApproxLocation,
  linkVisitorToCustomerOnSubmission,
  deriveConsentStatus,
  type StoredSiteRequestRecord,
} from './server/store.ts';
import {
  ADMIN_SESSION_IDLE_MS,
  createAdminSession,
  revokeAdminSessionToken,
  requireAuth,
  hasPermission,
  normalizeUsername,
  isValidUsername,
  isValidUuid,
  type AuthenticatedRequest,
  type StoredClientAccount,
} from './server/auth.ts';
import { createGeocodeRouter } from './server/geocodeRoutes.ts';
import { createTeamAuthRouter } from './server/teamAuthRoutes.ts';
import { createQrAuthRouter } from './server/qrAuthRoutes.ts';
import {
  ensureStorageDirectories,
  saveValidatedBase64Upload,
  resolveSafeStorageFile,
  deleteStoredFileByUrl,
  readStoredFileBuffer,
  getStorageStats,
  sanitizeSvgMarkup,
} from './server/uploads.ts';
import {
  checkSupabaseConnectivity,
  checkSupabaseNodeDiagnostics,
  syncClientToSupabaseCustomer,
  syncServiceRequestToSupabase,
  syncSiteRequestToSupabase,
  syncPaymentMethodToSupabase,
  syncConsentRecordToSupabase,
  syncVisitorLogAndProfileToSupabase,
  syncPushSubscriptionToSupabase,
  uploadFileToSupabaseStorage,
  fetchSupabaseVisitorsConsentAndPush,
  hasSupabaseAdminUsers,
  authenticateAdminByUsernameWithSupabase,
  sendAdminPasswordResetByUsername,
  updateAdminPasswordWithSupabaseToken,
  fetchAllSupabaseClients,
  fetchSingleSuperAdminSummary,
  updatePrimarySuperAdminInSupabase,
} from './server/supabase.ts';
import { runSupabaseMigration } from './server/migrateJsonToSupabase.ts';
import { registerBrandingAndDocumentRoutes } from './server/brandingDocumentsRoutes.ts';
import { registerPortfolioSystemRoutes } from './server/portfolioSystemRoutes.ts';
import { registerContentSocialLinksRoutes } from './server/contentSocialLinksRoutes.ts';
import {
  ABRAZ_WA_NUMBER,
  buildServiceRequestWhatsAppMessage,
  buildServiceRequestWhatsAppUrl,
  isValidIraqiPhone,
  normalizeIraqiPhone,
  type ServiceRequestIntent,
  type ServiceRequestSourceType,
} from './src/utils/serviceRequestRouting.ts';
import { registerArchitectureRoutes } from './server/architectureRoutes.ts';
import { normalizeCorporateExperience } from './src/utils/corporateExperience.ts';
import type {
  AdminRole,
  ClientAccountPublic,
  CookieConsentPreferences,
  CourseEnrollmentRecord,
  CourseItem,
  CrmSegment,
  DynamicFormConfig,
  DynamicFormId,
  FileAttachmentMeta,
  LibraryItem,
  PaymentMethodCode,
  PaymentMethodConfig,
  PaymentStatus,
  PrivacyDataRequest,
  PrivacyRequestStatus,
  PrivacyRequestType,
  PushNotificationPreferences,
  PushSubscriptionRecord,
  RbacRoleDefinition,
  RecruitmentApplication,
  ServiceRequestRecord,
  SiteRequestStatus,
  SiteRequestType,
  SocialPlatformDefinition,
  ContactMessageRecord,
  VisitorLogRecord,
  VisitorProfileSummary,
  VoiceMessageAttachment,
} from './src/types/platform.ts';

const PORT = Number(process.env.PORT) || 3000;

const authAttemptMap = new Map<string, { count: number; resetAt: number }>();

function checkAuthRateLimit(req: express.Request, scope: string, maxAttempts = 20, windowMs = 10 * 60 * 1000): boolean {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const key = `${scope}:${ip}`;
  const now = Date.now();
  const entry = authAttemptMap.get(key);
  if (!entry || entry.resetAt <= now) {
    authAttemptMap.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  entry.count += 1;
  if (authAttemptMap.size > 5000) {
    for (const [k, v] of authAttemptMap.entries()) {
      if (v.resetAt <= now) authAttemptMap.delete(k);
    }
  }
  return entry.count <= maxAttempts;
}

const loginLockoutMap = new Map<string, { failures: number; lockedUntil: number; firstAttemptAt: number }>();
const MAX_LOGIN_FAILURES = 5;
const LOGIN_LOCKOUT_MS = 15 * 60 * 1000;

function getLoginLockoutKey(req: express.Request, username: string): string {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  return `${ip}:${username || 'unknown'}`;
}

function checkLoginLockout(req: express.Request, username: string): number | null {
  const now = Date.now();
  const key = getLoginLockoutKey(req, username);
  const entry = loginLockoutMap.get(key);
  if (!entry) return null;
  if (entry.lockedUntil > now) {
    return Math.ceil((entry.lockedUntil - now) / 1000);
  }
  if (now - entry.firstAttemptAt > LOGIN_LOCKOUT_MS) {
    loginLockoutMap.delete(key);
  }
  return null;
}

function recordLoginFailure(req: express.Request, username: string): number | null {
  const now = Date.now();
  const key = getLoginLockoutKey(req, username);
  const prev = loginLockoutMap.get(key);
  if (!prev || now - prev.firstAttemptAt > LOGIN_LOCKOUT_MS) {
    loginLockoutMap.set(key, { failures: 1, lockedUntil: 0, firstAttemptAt: now });
    return null;
  }
  prev.failures += 1;
  if (prev.failures >= MAX_LOGIN_FAILURES) {
    prev.lockedUntil = now + LOGIN_LOCKOUT_MS;
    return Math.ceil(LOGIN_LOCKOUT_MS / 1000);
  }
  if (loginLockoutMap.size > 5000) {
    for (const [k, v] of loginLockoutMap.entries()) {
      if (v.lockedUntil <= now && now - v.firstAttemptAt > LOGIN_LOCKOUT_MS) {
        loginLockoutMap.delete(k);
      }
    }
  }
  return null;
}

function clearLoginLockout(req: express.Request, username: string): void {
  loginLockoutMap.delete(getLoginLockoutKey(req, username));
}

function sanitizeShortText(val: unknown, maxLen = 300): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 200;
}

function isValidDateIso(dateStr: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
}

function stripClientSecrets(client: StoredClientAccount): ClientAccountPublic {
  const { passwordHash: _ph, passwordSalt: _ps, ...safe } = client;
  return safe;
}

function adminActor(req: AuthenticatedRequest): string {
  return req.adminSession?.username || 'abraz';
}

function sanitizeVoiceMessagesInput(raw: unknown): VoiceMessageAttachment[] {
  if (!Array.isArray(raw)) return [];
  const out: VoiceMessageAttachment[] = [];
  for (const item of raw.slice(0, 5)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const url = sanitizeShortText(obj.url, 300);
    if (!url.startsWith('/api/files/private/') && !url.startsWith('/api/public/shared-media/')) continue;
    const shareUrl = sanitizeShortText(obj.shareUrl, 300);
    out.push({
      id: sanitizeShortText(obj.id, 80) || `vm-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      name: sanitizeShortText(obj.name, 160) || 'voice-message.webm',
      url,
      shareToken: sanitizeShortText(obj.shareToken, 100) || undefined,
      shareUrl: shareUrl.startsWith('/api/public/shared-media/') ? shareUrl : undefined,
      mimeType: sanitizeShortText(obj.mimeType, 100) || 'audio/webm',
      size: typeof obj.size === 'number' && Number.isFinite(obj.size) ? Math.max(0, obj.size) : 0,
      durationSeconds:
        typeof obj.durationSeconds === 'number' && Number.isFinite(obj.durationSeconds)
          ? Math.max(0, Math.round(obj.durationSeconds))
          : 0,
      createdAt: sanitizeShortText(obj.createdAt, 40) || new Date().toISOString(),
    });
  }
  return out;
}

function sanitizeAttachmentsInput(raw: unknown): FileAttachmentMeta[] {
  if (!Array.isArray(raw)) return [];
  const out: FileAttachmentMeta[] = [];
  for (const item of raw.slice(0, 10)) {
    if (typeof item === 'string') {
      const url = sanitizeShortText(item, 300);
      if (url.startsWith('/api/files/')) {
        out.push({ name: path.basename(url), url });
      }
      continue;
    }
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const url = sanitizeShortText(obj.url, 300);
    if (!url.startsWith('/api/files/')) continue;
    const shareUrl = sanitizeShortText(obj.shareUrl, 300);
    out.push({
      name: sanitizeShortText(obj.name, 180) || path.basename(url),
      url,
      size: typeof obj.size === 'number' && Number.isFinite(obj.size) ? obj.size : undefined,
      mimeType: sanitizeShortText(obj.mimeType, 120) || undefined,
      shareToken: sanitizeShortText(obj.shareToken, 100) || undefined,
      shareUrl: shareUrl.startsWith('/api/public/shared-media/') ? shareUrl : undefined,
    });
  }
  return out;
}

function sendFileWithRangeSupport(
  req: express.Request,
  res: express.Response,
  filePath: string,
  mimeHint?: string,
  asDownload = false,
  downloadName?: string
) {
  if (asDownload) {
    return res.download(filePath, downloadName || path.basename(filePath));
  }
  const stat = fs.statSync(filePath);
  const total = stat.size;
  if (mimeHint) {
    res.setHeader('Content-Type', mimeHint);
  }
  res.setHeader('Accept-Ranges', 'bytes');
  const range = req.headers.range;
  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    const start = match && match[1] ? Number(match[1]) : 0;
    const end = match && match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
    if (start >= total || start > end || start < 0) {
      res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
      return;
    }
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
    res.setHeader('Content-Length', String(end - start + 1));
    fs.createReadStream(filePath, { start, end }).pipe(res);
    return;
  }
  res.sendFile(filePath);
}

const VALID_SITE_REQUEST_STATUSES = new Set<SiteRequestStatus>([
  'new',
  'under_review',
  'in_progress',
  'awaiting_client',
  'completed',
  'rejected',
  'cancelled',
]);

const VALID_SITE_REQUEST_TYPES = new Set<SiteRequestType>([
  'service_request',
  'recruitment',
  'course_purchase',
  'paid_service',
  'quote_request',
  'contact_message',
  'partnership',
  'other',
]);

const VALID_PAYMENT_STATUSES = new Set<PaymentStatus>([
  'unpaid',
  'pending_verification',
  'paid',
  'rejected',
  'refunded',
]);

function syncLegacyStatusFromSiteRequest(
  db: ReturnType<typeof loadDatabase>,
  reqRecord: StoredSiteRequestRecord,
  newStatus: SiteRequestStatus
) {
  if (!reqRecord.linkedEntityType || !reqRecord.linkedEntityId) return;
  if (reqRecord.linkedEntityType === 'service_request') {
    const sr = db.serviceRequests.find((r) => r.id === reqRecord.linkedEntityId);
    if (sr) {
      sr.status =
        newStatus === 'under_review'
          ? 'in_review'
          : newStatus === 'in_progress' || newStatus === 'awaiting_client'
          ? 'in_progress'
          : newStatus === 'completed'
          ? 'completed'
          : newStatus === 'rejected' || newStatus === 'cancelled'
          ? 'archived'
          : 'new';
    }
  } else if (reqRecord.linkedEntityType === 'contact_message') {
    const msg = db.contactMessages.find((m) => m.id === reqRecord.linkedEntityId);
    if (msg) {
      msg.status = newStatus === 'completed' ? 'replied' : newStatus === 'new' ? 'unread' : 'read';
    }
  } else if (reqRecord.linkedEntityType === 'course_enrollment') {
    const enr = db.courseEnrollments.find((e) => e.id === reqRecord.linkedEntityId);
    if (enr) {
      if (newStatus === 'completed') enr.status = 'confirmed';
      else if (newStatus === 'cancelled' || newStatus === 'rejected') enr.status = 'cancelled';
    }
  }
}

function syncCourseEnrollmentPaymentStatus(
  db: ReturnType<typeof loadDatabase>,
  reqRecord: StoredSiteRequestRecord,
  paymentStatus: PaymentStatus
) {
  if (reqRecord.linkedEntityType !== 'course_enrollment' || !reqRecord.linkedEntityId) return;
  const enr = db.courseEnrollments.find((e) => e.id === reqRecord.linkedEntityId);
  if (!enr) return;
  if (paymentStatus === 'paid') enr.status = 'confirmed';
  else if (paymentStatus === 'rejected' || paymentStatus === 'refunded') enr.status = 'cancelled';
  else enr.status = 'pending_payment';
}

function isLocalOriginHost(candidate: string): boolean {
  const lower = candidate.toLowerCase();
  return (
    lower.includes('localhost') ||
    lower.includes('127.0.0.1') ||
    lower.includes('0.0.0.0') ||
    lower.includes('[::1]')
  );
}

function resolvePortalRedirectUrl(req: express.Request, targetPath = '/admin'): string {
  const isProd = process.env.NODE_ENV === 'production';
  const normalizedPath = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;

  const appUrl = process.env.APP_URL?.trim();
  if (appUrl && appUrl !== 'MY_APP_URL' && /^https?:\/\//.test(appUrl)) {
    if (!isProd || !isLocalOriginHost(appUrl)) {
      return `${appUrl.replace(/\/$/, '')}${normalizedPath}`;
    }
  }

  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  if (
    originHeader &&
    /^https?:\/\/[a-zA-Z0-9.-]+(:\d+)?$/.test(originHeader) &&
    (!isProd || !isLocalOriginHost(originHeader))
  ) {
    return `${originHeader}${normalizedPath}`;
  }

  const forwardedHostRaw = req.get('x-forwarded-host') || req.get('host') || '';
  const host = forwardedHostRaw.split(',')[0].trim();
  if (host && /^[a-zA-Z0-9.-]+(:\d+)?$/.test(host) && (!isProd || !isLocalOriginHost(host))) {
    const protoHeader = (req.get('x-forwarded-proto') || '').split(',')[0].trim();
    const proto = protoHeader === 'https' || req.secure ? 'https' : 'http';
    return `${proto}://${host}${normalizedPath}`;
  }

  return `https://iraqabraz.com${normalizedPath}`;
}

async function startServer() {
  ensureStorageDirectories();
  loadDatabase();

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(compression());
  app.use(express.json({ limit: '38mb' }));

  // Baseline security headers (preserving iframe preview compatibility)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Rate limiting for public submission routes (prevents spam without hurting real users)
  const publicSubmitBuckets = new Map<string, { count: number; resetAt: number }>();
  const publicSubmissionLimiter = (bucket: string, maxRequests: number, windowMs = 15 * 60 * 1000) => {
    return (req: express.Request, res: express.Response, next: express.NextFunction) => {
      const ip = (req.ip || req.socket.remoteAddress || 'unknown').replace(/[^a-zA-Z0-9.:_-]/g, '');
      const key = `${bucket}:${ip}`;
      const now = Date.now();
      const existing = publicSubmitBuckets.get(key);
      if (!existing || now > existing.resetAt) {
        publicSubmitBuckets.set(key, { count: 1, resetAt: now + windowMs });
        if (publicSubmitBuckets.size > 5000) {
          for (const [k, v] of publicSubmitBuckets.entries()) {
            if (now > v.resetAt) publicSubmitBuckets.delete(k);
          }
        }
        return next();
      }
      if (existing.count >= maxRequests) {
        return res.status(429).json({
          code: 'RATE_LIMITED',
          error: 'Too many requests. Please wait a moment and try again.',
        });
      }
      existing.count += 1;
      return next();
    };
  };

  async function runSafeExternalSync(label: string, tasks: Array<Promise<unknown>>): Promise<void> {
    try {
      const results = await Promise.allSettled(tasks);
      const rejected = results.filter((r) => r.status === 'rejected');
      if (rejected.length > 0) {
        console.warn(`[sync:${label}] ${rejected.length} background sync task(s) did not complete.`);
      }
    } catch {
      console.warn(`[sync:${label}] background sync skipped due to transient issue.`);
    }
  }

  function safeAsyncRoute(
    label: string,
    handler: (req: express.Request, res: express.Response, next: express.NextFunction) => Promise<unknown>
  ) {
    return (req: express.Request, res: express.Response, next: express.NextFunction) => {
      Promise.resolve(handler(req, res, next)).catch((err) => {
        console.error(`[route:${label}] Unexpected server error:`, err instanceof Error ? err.message : 'unknown');
        if (!res.headersSent) {
          res.status(500).json({
            code: 'TEMPORARY_FAILURE',
            error: 'تعذر إرسال طلبك حالياً. يرجى المحاولة مرة أخرى.',
          });
        }
      });
    };
  }

  app.use('/api/public/upload-submission', publicSubmissionLimiter('pub_upload', 40));
  app.use('/api/public/service-requests', publicSubmissionLimiter('pub_service_req', 25));
  app.use('/api/public/contact', publicSubmissionLimiter('pub_contact', 25));
  app.use('/api/public/recruitment', publicSubmissionLimiter('pub_recruitment', 15));
  app.use('/api/public/course-enrollments', publicSubmissionLimiter('pub_course_enr', 25));
  app.use('/api/public/requests', publicSubmissionLimiter('pub_unified_req', 30));
  app.use('/api/public/library-contributions', publicSubmissionLimiter('pub_lib_contrib', 15));
  app.use('/api/public/course-proposals', publicSubmissionLimiter('pub_course_prop', 15));

  // Dynamic SEO Sitemap
  app.get('/sitemap.xml', (req, res) => {
    const db = loadDatabase();
    const base =
      process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
        ? process.env.APP_URL.replace(/\/$/, '')
        : 'https://iraqabraz.com';

    const staticPaths = [
      '/',
      '/about',
      '/team',
      '/join',
      '/services',
      '/methodology',
      '/systems',
      '/portfolio',
      '/partners',
      '/brand-identities',
      '/insights',
      '/courses',
      '/library',
      '/pricing',
      '/request-service',
      '/contact',
      '/privacy',
      '/cookies',
    ];
    const serviceUrls = (db.services || [])
      .filter((s) => s.isVisible && (s.publicationStatus || 'published') === 'published' && s.slug)
      .map((s) => `/services/${s.slug}`);
    const articleUrls = (db.articles || [])
      .filter((a) => a.status === 'published' && a.slug)
      .map((a) => `/insights/${a.slug}`);
    const teamUrls = db.team
      .filter((m) => m.status === 'published')
      .map((m) => `/team/${m.slug}`);
    const portfolioUrls = db.portfolio
      .filter((p) => p.isVisible && !p.isArchived)
      .map((p) => `/portfolio/${p.slug}`);
    const partnerUrls = (db.portfolioClients || [])
      .filter((c) => c.isPublic && !c.isArchived)
      .map((c) => `/partners/${c.slug}`);
    const brandUrls = (db.brandIdentities || [])
      .filter((b) => b.isPublic && !b.isArchived)
      .map((b) => `/brand-identities/${b.slug}`);
    const libraryUrls = db.libraryItems
      .filter((i) => i.approvalStatus === 'approved' && i.accessLevel === 'public')
      .map((i) => `/library/${i.slug}`);

    const allUrls = [
      ...staticPaths,
      ...serviceUrls,
      ...articleUrls,
      ...teamUrls,
      ...portfolioUrls,
      ...partnerUrls,
      ...brandUrls,
      ...libraryUrls,
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${allUrls
      .map((u) => `  <url><loc>${base}${u}</loc></url>`)
      .join('\n')}\n</urlset>`;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.send(xml);
  });

  // ================= PUBLIC API =================
  app.get('/api/health/supabase', async (_req, res) => {
    const report = await checkSupabaseConnectivity();
    res.json(report);
  });

  app.get('/api/public/bootstrap', (_req, res) => {
    const db = loadDatabase();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    res.send(getPublicBootstrapJson(db));
  });

  app.post('/api/public/track-view', (req, res) => {
    if (req.body?.analyticsConsent !== true) {
      return res.json({ ok: true, skippedAnalytics: true });
    }
    const visitorId = sanitizeShortText(req.body?.visitorId, 120);
    const pageKey = sanitizeShortText(req.body?.pageKey, 120);
    const teamSlug = sanitizeShortText(req.body?.teamSlug, 120);
    const libraryId = sanitizeShortText(req.body?.libraryId, 120);
    const db = loadDatabase();
    if (visitorId) {
      const existingConsent = db.consentRecords.find((c) => c.visitorId === visitorId);
      if (existingConsent && (!existingConsent.analytics || existingConsent.consentStatus === 'withdrawn')) {
        return res.json({ ok: true, skippedAnalytics: true });
      }
    }

    if (pageKey) {
      db.analytics.totalSiteViews += 1;
      db.analytics.pageViews[pageKey] = (db.analytics.pageViews[pageKey] || 0) + 1;
    }
    if (teamSlug) {
      const member = db.team.find((m) => m.slug === teamSlug && m.status === 'published');
      if (member) member.viewsCount = (member.viewsCount || 0) + 1;
    }
    if (libraryId) {
      const item = db.libraryItems.find(
        (i) => i.id === libraryId && i.approvalStatus === 'approved' && i.accessLevel === 'public'
      );
      if (item) item.views = (item.views || 0) + 1;
    }
    saveDatabase(db);
    res.json({ ok: true });
  });

  // Cookie Consent Recording (4 Independent Categories + Status + Withdrawal + Geolocation Flag)
  app.post('/api/public/consent', async (req, res) => {
    const b = req.body || {};
    const visitorId = sanitizeShortText(b.visitorId, 120);
    if (!visitorId) {
      return res.status(400).json({ error: 'visitorId is required.' });
    }
    const db = loadDatabase();
    const now = new Date().toISOString();
    const existingIdx = db.consentRecords.findIndex((c) => c.visitorId === visitorId);
    const prevRecord = existingIdx >= 0 ? db.consentRecords[existingIdx] : undefined;

    const isWithdrawn = b.consentStatus === 'withdrawn';
    const analytics = isWithdrawn ? false : Boolean(b.analytics);
    const preferences = isWithdrawn ? false : Boolean(b.preferences);
    const notifications_marketing = isWithdrawn ? false : Boolean(b.notifications_marketing);
    const geolocationOptIn = isWithdrawn ? false : Boolean(b.geolocationOptIn);
    const consentStatus = deriveConsentStatus({
      consentStatus: b.consentStatus,
      analytics,
      preferences,
      notifications_marketing,
    });
    const consentedAt =
      prevRecord?.consentedAt && prevRecord.consentStatus !== 'withdrawn'
        ? prevRecord.consentedAt
        : now;

    const record: CookieConsentPreferences = {
      visitorId,
      necessary: true as const,
      analytics,
      preferences,
      notifications_marketing,
      geolocationOptIn,
      consentStatus,
      consentedAt,
      policyVersion: sanitizeShortText(b.policyVersion, 30) || '2026.12',
      email: prevRecord?.email,
      customerId: prevRecord?.customerId,
      updatedAt: now,
    };
    if (existingIdx >= 0) {
      db.consentRecords[existingIdx] = record;
    } else {
      db.consentRecords.unshift(record);
      if (db.consentRecords.length > 1000) db.consentRecords = db.consentRecords.slice(0, 1000);
    }

    if (!Array.isArray(db.consentHistory)) db.consentHistory = [];
    db.consentHistory.unshift({
      id: `ch-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      visitorId,
      previousStatus: prevRecord?.consentStatus || null,
      newStatus: consentStatus,
      categories: {
        necessary: true,
        analytics,
        preferences,
        notifications_marketing,
        geolocationOptIn,
      },
      policyVersion: record.policyVersion,
      timestamp: now,
    });
    if (db.consentHistory.length > 2000) {
      db.consentHistory = db.consentHistory.slice(0, 2000);
    }

    const visitorProfile = (db.visitorProfiles || []).find((v) => v.visitorId === visitorId);
    if (visitorProfile) {
      visitorProfile.consentStatus = consentStatus;
      visitorProfile.updatedAt = now;
      if (!geolocationOptIn) {
        visitorProfile.approxLocation = null;
      }
    }

    saveDatabase(db);
    await syncConsentRecordToSupabase(record);
    res.json(record);
  });

  // Public Data Subject Privacy Request Intake (Access / Correction / Deletion)
  app.post('/api/public/privacy-requests', (req, res) => {
    if (!checkAuthRateLimit(req, 'privacy_dsr', 12, 15 * 60 * 1000)) {
      return res.status(429).json({ error: 'Too many privacy requests. Please try again later.' });
    }
    const b = req.body || {};
    const requestTypeRaw = sanitizeShortText(b.requestType, 30) as PrivacyRequestType;
    if (requestTypeRaw !== 'access' && requestTypeRaw !== 'correction' && requestTypeRaw !== 'deletion') {
      return res.status(400).json({ error: 'Invalid privacy request type.' });
    }
    const fullName = sanitizeShortText(b.fullName, 140);
    const email = sanitizeShortText(b.email, 160).toLowerCase();
    const details = sanitizeShortText(b.details, 2500);
    const visitorId = sanitizeShortText(b.visitorId, 120) || undefined;
    if (!fullName || !isValidEmail(email) || !details) {
      return res.status(400).json({ error: 'Full name, valid email, and request details are required.' });
    }

    const db = loadDatabase();
    if (!Array.isArray(db.privacyRequests)) db.privacyRequests = [];
    const now = new Date().toISOString();
    const requestNumber = `DSR-${now.slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const record: PrivacyDataRequest = {
      id: `dsr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      requestNumber,
      requestType: requestTypeRaw,
      fullName,
      email,
      visitorId,
      details,
      status: 'pending',
      adminNotes: '',
      createdAt: now,
      updatedAt: now,
    };
    db.privacyRequests.unshift(record);
    appendNotification(db, {
      type: 'system',
      titleAr: `طلب خصوصية جديد (${requestNumber}): ${requestTypeRaw}`,
      titleEn: `New Privacy Request (${requestNumber}): ${requestTypeRaw}`,
      bodyAr: `${fullName} · ${email}`,
      bodyEn: `${fullName} · ${email}`,
      targetTab: 'cookie_privacy',
    });
    appendActivityLog(db, email, 'visitor', 'PRIVACY_REQUEST_SUBMITTED', 'privacy_request', `${requestNumber} (${requestTypeRaw})`, record.id, fullName);
    saveDatabase(db);
    res.status(201).json({
      id: record.id,
      requestNumber: record.requestNumber,
      requestType: record.requestType,
      status: record.status,
      createdAt: record.createdAt,
    });
  });

  // Strictly Analytics-Consent-Gated Visitor Log & Profile Aggregator
  app.post('/api/public/track-visit', async (req, res) => {
    const b = req.body || {};
    if (b.analyticsConsent !== true) {
      return res.json({ ok: true, skipped: true });
    }
    const visitorId = sanitizeShortText(b.visitorId, 120);
    const pagePath = sanitizeShortText(b.pagePath, 160) || '/';
    if (!visitorId) return res.status(400).json({ error: 'visitorId is required.' });

    const db = loadDatabase();
    const consentRec = db.consentRecords.find((c) => c.visitorId === visitorId);
    if (consentRec && (!consentRec.analytics || consentRec.consentStatus === 'withdrawn')) {
      return res.json({ ok: true, skipped: true });
    }

    const ua = parseUserAgentInfo(req.headers['user-agent'] || '');
    const now = new Date().toISOString();
    const trafficSource = sanitizeShortText(b.trafficSource, 120) || 'direct';
    const country = sanitizeShortText(b.country, 60) || undefined;
    const city = sanitizeShortText(b.city, 60) || undefined;

    const logRecord: VisitorLogRecord = {
      id: `v-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      visitorId,
      clientId: consentRec?.customerId,
      pagePath,
      trafficSource,
      deviceType: ua.deviceType,
      osName: ua.osName,
      browserName: ua.browserName,
      country,
      city,
      consentGranted: true,
      visitedAt: now,
    };

    db.visitorLogs.unshift(logRecord);
    if (db.visitorLogs.length > 2000) {
      db.visitorLogs = db.visitorLogs.slice(0, 2000);
    }

    if (!Array.isArray(db.visitorProfiles)) db.visitorProfiles = [];
    const existingProfileIdx = db.visitorProfiles.findIndex((v) => v.visitorId === visitorId);
    let profile: VisitorProfileSummary;
    if (existingProfileIdx >= 0) {
      const prev = db.visitorProfiles[existingProfileIdx];
      profile = {
        ...prev,
        customerId: prev.customerId || consentRec?.customerId,
        email: prev.email || consentRec?.email,
        lastVisitAt: now,
        visitCount: (prev.visitCount || 1) + 1,
        deviceType: ua.deviceType,
        osName: ua.osName,
        browserName: ua.browserName,
        country: country || prev.country,
        city: city || prev.city,
        trafficSource: prev.trafficSource === 'direct' && trafficSource !== 'direct' ? trafficSource : prev.trafficSource || trafficSource,
        consentStatus: consentRec?.consentStatus || prev.consentStatus || 'accepted_all',
        consentedAt: prev.consentedAt || consentRec?.consentedAt || prev.firstVisitAt,
        updatedAt: now,
      };
      db.visitorProfiles[existingProfileIdx] = profile;
    } else {
      profile = {
        visitorId,
        customerId: consentRec?.customerId,
        email: consentRec?.email,
        firstVisitAt: now,
        lastVisitAt: now,
        visitCount: 1,
        deviceType: ua.deviceType,
        osName: ua.osName,
        browserName: ua.browserName,
        country,
        city,
        trafficSource,
        approxLocation: null,
        consentStatus: consentRec?.consentStatus || 'accepted_all',
        consentedAt: consentRec?.consentedAt || now,
        updatedAt: now,
      };
      db.visitorProfiles.unshift(profile);
      if (db.visitorProfiles.length > 1000) db.visitorProfiles = db.visitorProfiles.slice(0, 1000);
    }

    saveDatabase(db);
    await syncVisitorLogAndProfileToSupabase(logRecord, profile);
    res.json({ ok: true });
  });

  // Opt-In Approximate Geolocation Update & Deletion
  app.post('/api/public/geolocation', async (req, res) => {
    const b = req.body || {};
    if (b.consentGranted !== true) {
      return res.status(400).json({ error: 'Explicit user geolocation consent is required.' });
    }
    const clean = sanitizeApproxLocation({ ...b, consentGranted: true });
    if (!clean) {
      return res.status(400).json({ error: 'Invalid location payload.' });
    }
    const db = loadDatabase();
    const now = new Date().toISOString();
    const visitorId = sanitizeShortText(b.visitorId, 120);
    const email = sanitizeShortText(b.email, 160).toLowerCase();
    const client = email && isValidEmail(email)
      ? db.clients.find((c) => c.email.toLowerCase() === email)
      : undefined;

    if (client) {
      client.approximateLocation = clean;
      if (clean.country && !client.country) client.country = clean.country;
      if (clean.city && !client.city) client.city = clean.city;
      client.updatedAt = now;
    }

    let updatedProfile: VisitorProfileSummary | undefined;
    if (visitorId) {
      if (!Array.isArray(db.visitorProfiles)) db.visitorProfiles = [];
      updatedProfile = db.visitorProfiles.find((v) => v.visitorId === visitorId);
      if (updatedProfile) {
        updatedProfile.approxLocation = clean;
        if (clean.country && !updatedProfile.country) updatedProfile.country = clean.country;
        if (clean.city && !updatedProfile.city) updatedProfile.city = clean.city;
        updatedProfile.updatedAt = now;
      }
      const consent = db.consentRecords.find((c) => c.visitorId === visitorId);
      if (consent) {
        consent.geolocationOptIn = true;
        consent.updatedAt = now;
      }
    }

    saveDatabase(db);
    if (client) await syncClientToSupabaseCustomer(stripClientSecrets(client));
    if (updatedProfile) await syncVisitorLogAndProfileToSupabase(null, updatedProfile);
    res.json({ ok: true, location: clean });
  });

  app.delete('/api/public/geolocation', async (req, res) => {
    const db = loadDatabase();
    const visitorId = sanitizeShortText(req.body?.visitorId || req.query?.visitorId, 120);
    if (!visitorId) {
      return res.status(400).json({ error: 'visitorId is required to clear stored location.' });
    }
    const now = new Date().toISOString();
    const profile = (db.visitorProfiles || []).find((v) => v.visitorId === visitorId);
    if (profile) {
      profile.approxLocation = null;
      profile.updatedAt = now;
    }
    const consent = db.consentRecords.find((c) => c.visitorId === visitorId);
    if (consent) {
      consent.geolocationOptIn = false;
      consent.updatedAt = now;
    }
    saveDatabase(db);
    if (profile) await syncVisitorLogAndProfileToSupabase(null, profile);
    if (consent) await syncConsentRecordToSupabase(consent);
    res.json({ ok: true });
  });

  // Visitor / Client Browser Push Notification Subscriptions (strictly independent from cookie acceptance)
  app.post('/api/public/push-subscriptions', async (req, res) => {
    const b = req.body || {};
    const subscriptionId = sanitizeShortText(b.subscriptionId, 120) || `push-${crypto.randomBytes(6).toString('hex')}`;
    const email = sanitizeShortText(b.email, 160).toLowerCase();
    const db = loadDatabase();
    const ua = parseUserAgentInfo(req.headers['user-agent'] || '');
    const now = new Date().toISOString();

    const client = email && isValidEmail(email)
      ? db.clients.find((c) => c.email.toLowerCase() === email)
      : undefined;

    const prefsRaw = (b.preferences || {}) as Partial<PushNotificationPreferences>;
    const preferences: PushNotificationPreferences = {
      orderStatus: prefsRaw.orderStatus !== false,
      bookingConfirmations: prefsRaw.bookingConfirmations !== false,
      serviceUpdates: prefsRaw.serviceUpdates !== false,
      orderCompletion: prefsRaw.orderCompletion !== false,
      offersAndUpdates: Boolean(prefsRaw.offersAndUpdates === true),
    };

    const existingIdx = db.pushSubscriptions.findIndex((s) => s.subscriptionId === subscriptionId);
    const record: PushSubscriptionRecord = {
      id: existingIdx >= 0 ? db.pushSubscriptions[existingIdx].id : `psub-${Date.now()}`,
      subscriptionId,
      visitorId: sanitizeShortText(b.visitorId, 120) || undefined,
      clientId: client?.id,
      email: client?.email || (email && isValidEmail(email) ? email : undefined),
      endpoint: sanitizeShortText(b.endpoint, 400) || undefined,
      deviceType: ua.deviceType,
      browserName: ua.browserName,
      osName: ua.osName,
      status: 'active' as const,
      preferences,
      subscribedAt: existingIdx >= 0 ? db.pushSubscriptions[existingIdx].subscribedAt : now,
      unsubscribedAt: undefined,
      updatedAt: now,
    };

    if (existingIdx >= 0) {
      db.pushSubscriptions[existingIdx] = record;
    } else {
      db.pushSubscriptions.unshift(record);
    }
    if (client) {
      client.pushSubscribed = true;
      client.updatedAt = now;
    }
    saveDatabase(db);
    await syncPushSubscriptionToSupabase(record);
    res.status(201).json(record);
  });

  app.patch('/api/public/push-subscriptions/:subscriptionId', async (req, res) => {
    const db = loadDatabase();
    const target = db.pushSubscriptions.find((s) => s.subscriptionId === req.params.subscriptionId);
    if (!target) return res.status(404).json({ error: 'Subscription not found.' });

    const b = req.body || {};
    const now = new Date().toISOString();
    if (b.preferences && typeof b.preferences === 'object') {
      target.preferences = {
        orderStatus: b.preferences.orderStatus !== false,
        bookingConfirmations: b.preferences.bookingConfirmations !== false,
        serviceUpdates: b.preferences.serviceUpdates !== false,
        orderCompletion: b.preferences.orderCompletion !== false,
        offersAndUpdates: Boolean(b.preferences.offersAndUpdates === true),
      };
    }
    if (b.status === 'active' || b.status === 'unsubscribed') {
      target.status = b.status;
      target.unsubscribedAt = b.status === 'unsubscribed' ? now : undefined;
    }
    if (typeof b.email === 'string' && isValidEmail(b.email.trim().toLowerCase())) {
      const em = b.email.trim().toLowerCase();
      target.email = em;
      const matched = db.clients.find((c) => c.email.toLowerCase() === em);
      if (matched) target.clientId = matched.id;
    }
    target.updatedAt = now;
    if (target.clientId) {
      const cli = db.clients.find((c) => c.id === target.clientId);
      if (cli) {
        cli.pushSubscribed = db.pushSubscriptions.some(
          (s) => (s.clientId === cli.id || s.email === cli.email) && s.status === 'active'
        );
      }
    }
    saveDatabase(db);
    await syncPushSubscriptionToSupabase(target);
    res.json(target);
  });

  app.delete('/api/public/push-subscriptions/:subscriptionId', async (req, res) => {
    const db = loadDatabase();
    const target = db.pushSubscriptions.find((s) => s.subscriptionId === req.params.subscriptionId);
    if (!target) return res.status(404).json({ error: 'Subscription not found.' });
    const now = new Date().toISOString();
    target.status = 'unsubscribed';
    target.unsubscribedAt = now;
    target.updatedAt = now;
    if (target.clientId) {
      const cli = db.clients.find((c) => c.id === target.clientId);
      if (cli) {
        cli.pushSubscribed = db.pushSubscriptions.some(
          (s) => (s.clientId === cli.id || s.email === cli.email) && s.status === 'active'
        );
      }
    }
    saveDatabase(db);
    await syncPushSubscriptionToSupabase(target);
    res.json({ ok: true, status: 'unsubscribed' });
  });

  // Public file serving (strictly checks public storage + increments downloads if ?download=1)
  app.get('/api/files/public/:filename', (req, res) => {
    const filePath = resolveSafeStorageFile(req.params.filename, false);
    if (!filePath) {
      return res.status(404).json({ error: 'File not found.' });
    }
    const db = loadDatabase();
    const matchedItem = db.libraryItems.find(
      (i) => i.fileUrl === `/api/files/public/${req.params.filename}`
    );
    if (
      matchedItem &&
      (matchedItem.approvalStatus !== 'approved' || matchedItem.accessLevel !== 'public')
    ) {
      return res.status(403).json({ error: 'This file is not publicly accessible.' });
    }
    if (matchedItem && req.query.download === '1') {
      if (!matchedItem.allowDownload) {
        return res.status(403).json({ error: 'Download is disabled for this publication.' });
      }
      matchedItem.downloads = (matchedItem.downloads || 0) + 1;
      saveDatabase(db);
    }
    if (req.query.download === '1') {
      res.download(filePath, matchedItem?.fileName || path.basename(filePath));
    } else {
      res.sendFile(filePath);
    }
  });

  // Tokenized shared media endpoint for voice notes & WhatsApp/Email file reference links (strictly excluding CVs)
  app.get('/api/public/shared-media/:token', (req, res) => {
    const token = sanitizeShortText(req.params.token, 100);
    if (!/^[a-f0-9]{24,64}$/i.test(token)) {
      return res.status(404).json({ error: 'Shared media not found.' });
    }
    const db = loadDatabase();
    const rec = (db.sharedMediaTokens || []).find((m) => m.token === token);
    if (!rec) {
      return res.status(404).json({ error: 'Shared media link expired or not found.' });
    }
    const isPrivate = rec.fileUrl.startsWith('/api/files/private/');
    const fname = rec.fileUrl.replace(isPrivate ? '/api/files/private/' : '/api/files/public/', '');
    const filePath = resolveSafeStorageFile(fname, isPrivate);
    if (!filePath) {
      return res.status(404).json({ error: 'Stored file missing.' });
    }
    sendFileWithRangeSupport(
      req,
      res,
      filePath,
      rec.mimeType,
      req.query.download === '1',
      rec.fileName
    );
  });

  // Public upload for recruitment CVs, payment receipts, contact/service files & voice notes
  app.post('/api/public/upload-submission', async (req, res) => {
    try {
      const fileName = sanitizeShortText(req.body?.fileName, 180);
      const mimeType = sanitizeShortText(req.body?.mimeType, 120);
      const base64Data = typeof req.body?.base64Data === 'string' ? req.body.base64Data : '';
      const purpose = sanitizeShortText(req.body?.purpose, 40);
      const wantShareToken = Boolean(req.body?.generateShareToken) && purpose !== 'resume' && purpose !== 'payment_receipt';
      if (!fileName || !mimeType || !base64Data) {
        return res.status(400).json({ error: 'Missing file payload.' });
      }
      const saved = saveValidatedBase64Upload({
        fileName,
        mimeType,
        base64Data,
        isPrivate: true, // NEVER expose unapproved or applicant files publicly by filename
      });
      const buf = readStoredFileBuffer(saved.fileUrl);
      let supabaseStorage: { uploaded: boolean; bucket?: string; path?: string } = { uploaded: false };
      if (buf) {
        const bucket =
          purpose === 'payment_receipt'
            ? 'payment-receipts'
            : purpose === 'resume'
            ? 'team-resumes'
            : 'customer-attachments';
        supabaseStorage = await uploadFileToSupabaseStorage({
          bucket,
          objectPath: saved.storedFileName,
          mimeType: saved.mimeType,
          buffer: buf,
        });
      }
      let shareToken: string | undefined;
      let shareUrl: string | undefined;
      if (wantShareToken) {
        const db = loadDatabase();
        if (!Array.isArray(db.sharedMediaTokens)) db.sharedMediaTokens = [];
        shareToken = crypto.randomBytes(20).toString('hex');
        shareUrl = `/api/public/shared-media/${shareToken}`;
        db.sharedMediaTokens.unshift({
          token: shareToken,
          fileUrl: saved.fileUrl,
          fileName,
          mimeType: saved.mimeType,
          size: saved.fileSizeBytes,
          createdAt: new Date().toISOString(),
        });
        if (db.sharedMediaTokens.length > 3000) {
          db.sharedMediaTokens = db.sharedMediaTokens.slice(0, 3000);
        }
        saveDatabase(db);
      }
      res.status(201).json({ ...saved, shareToken, shareUrl, supabaseStorage });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
    }
  });

  // Public Service Request Submission (supports optional email, Iraqi phone validation, idempotency, and historical snapshots)
  app.post('/api/public/service-requests', safeAsyncRoute('service-requests', async (req, res) => {
    const body = req.body || {};
    const customer = body.customer || {};
    const fullName = sanitizeShortText(customer.fullName, 120);
    const rawEmail = sanitizeShortText(customer.email, 160).toLowerCase();
    const rawPhone = sanitizeShortText(customer.phone, 50);
    const normalizedPhone = normalizeIraqiPhone(rawPhone);
    const businessActivity = sanitizeShortText(body.businessActivity || customer.businessActivity, 160);
    const serviceCategory = sanitizeShortText(body.serviceCategory, 80);
    const description = sanitizeShortText(
      body.description || body.dynamicDetails?.projectDescription || '',
      3000
    );
    const expectedBudget = sanitizeShortText(body.expectedBudget || body.dynamicDetails?.budgetRange || '', 120);
    const additionalNotes = sanitizeShortText(body.additionalNotes || '', 1500);
    const idempotencyKey = sanitizeShortText(body.idempotencyKey, 120) || undefined;

    if (!fullName || !serviceCategory) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        error: 'يرجى التأكد من إدخال الاسم الكامل واختيار الخدمة المطلوبة.',
      });
    }
    if (!rawPhone || !isValidIraqiPhone(rawPhone)) {
      return res.status(400).json({
        code: 'INVALID_PHONE',
        error: 'يرجى إدخال رقم هاتف عراقي صحيح (مثال: 07809858673).',
      });
    }
    if (rawEmail && !isValidEmail(rawEmail)) {
      return res.status(400).json({
        code: 'INVALID_EMAIL',
        error: 'صيغة البريد الإلكتروني غير صحيحة.',
      });
    }

    const db = loadDatabase();

    // Idempotency guard against duplicate submissions / double-clicks
    if (idempotencyKey) {
      const existingReq = db.serviceRequests.find((r) => r.idempotencyKey === idempotencyKey);
      if (existingReq) {
        const existingSiteReq = db.siteRequests.find((sr) => sr.linkedEntityId === existingReq.id);
        const existingNumber = existingReq.requestNumber || existingSiteReq?.requestNumber || existingReq.id;
        const relatedReference =
          existingReq.projectNameSnapshot ||
          existingReq.partnerNameSnapshot ||
          existingReq.sourceLabelSnapshot ||
          '';
        const waUrl = buildServiceRequestWhatsAppUrl(
          {
            requestNumber: existingNumber,
            customerName: existingReq.customer.fullName,
            companyName: existingReq.customer.companyName,
            phone: existingReq.customer.phone,
            email: existingReq.customer.email,
            businessActivity: existingReq.businessActivity,
            serviceName: existingReq.serviceNameSnapshot || existingReq.serviceCategory,
            relatedReference,
            description: String(existingReq.dynamicDetails?.projectDescription || ''),
            budget: existingReq.expectedBudget,
            additionalNotes: existingReq.additionalNotes,
          },
          db.company?.whatsappIntl || ABRAZ_WA_NUMBER
        );
        return res.status(200).json({
          id: existingReq.id,
          requestId: existingSiteReq?.id || existingReq.id,
          requestNumber: existingNumber,
          clientId: existingReq.clientId || null,
          serviceNameSnapshot: existingReq.serviceNameSnapshot || existingReq.serviceCategory,
          projectNameSnapshot: existingReq.projectNameSnapshot || null,
          partnerNameSnapshot: existingReq.partnerNameSnapshot || null,
          sourceLabelSnapshot: existingReq.sourceLabelSnapshot || null,
          whatsappUrl: waUrl,
          duplicatePrevented: true,
          createdAt: existingReq.createdAt,
        });
      }
    }

    const phone = normalizedPhone || rawPhone;
    const whatsapp = normalizeIraqiPhone(sanitizeShortText(customer.whatsapp, 50) || rawPhone) || phone;
    const email = rawEmail;

    // Resolve historical snapshots from real DB records so future deletions never erase context
    const serviceIdParam = sanitizeShortText(body.serviceId, 100) || undefined;
    const projectIdParam = sanitizeShortText(body.projectId, 100) || undefined;
    const partnerIdParam = sanitizeShortText(body.partnerId, 100) || undefined;
    const sourceType = (sanitizeShortText(body.sourceType, 40) || 'direct') as ServiceRequestSourceType;
    const sourceId = sanitizeShortText(body.sourceId, 120) || undefined;
    const requestIntent = (sanitizeShortText(body.requestIntent, 40) || 'service_inquiry') as ServiceRequestIntent;

    const matchedService = db.services.find(
      (s) => s.id === serviceIdParam || s.slug === serviceIdParam || s.category === serviceCategory
    );
    const matchedProject = projectIdParam
      ? db.portfolio.find((p) => p.id === projectIdParam || p.slug === projectIdParam)
      : undefined;
    const matchedPartner = partnerIdParam
      ? (db.portfolioClients || []).find((c) => c.id === partnerIdParam || c.slug === partnerIdParam)
      : undefined;

    const serviceNameSnapshot =
      sanitizeShortText(body.serviceNameSnapshot, 180) ||
      (matchedService ? matchedService.titleAr || matchedService.titleEn : serviceCategory);
    const projectNameSnapshot =
      (matchedProject ? matchedProject.titleAr || matchedProject.titleEn : undefined) ||
      sanitizeShortText(body.projectNameSnapshot, 180) ||
      undefined;
    const partnerNameSnapshot =
      (matchedPartner ? matchedPartner.nameAr || matchedPartner.nameEn : undefined) ||
      sanitizeShortText(body.partnerNameSnapshot, 180) ||
      undefined;
    const sourceLabelSnapshot =
      sanitizeShortText(body.sourceLabelSnapshot, 180) ||
      projectNameSnapshot ||
      partnerNameSnapshot ||
      undefined;

    const reqType: SiteRequestType =
      body.requestType === 'quote_request'
        ? 'quote_request'
        : body.requestType === 'paid_service'
        ? 'paid_service'
        : 'service_request';

    const crmEmail = email || `${phone}@phone.abraz.local`;
    let linkedClientId: string | undefined;
    let isNewCrm = false;
    let linkedClientObj: StoredClientAccount | null = null;

    if (email) {
      const upserted = upsertCrmClientFromSubmission(db, {
        email,
        fullName,
        companyName: sanitizeShortText(customer.companyName, 120),
        phone,
        country: sanitizeShortText(customer.country, 80) || 'Iraq',
        city: sanitizeShortText(customer.city, 80),
        address: sanitizeShortText(customer.address, 300),
        requestType: reqType,
        source: 'service_request',
        analyticsConsent: Boolean(body.analyticsConsent),
        trafficSource: sanitizeShortText(body.trafficSource, 120),
        userAgent: req.headers['user-agent'] || '',
        approxLocation: body.approxLocation,
      });
      linkedClientObj = upserted.client;
      linkedClientId = upserted.client.id;
      isNewCrm = upserted.isNew;
      if (typeof body.ageRange === 'string' && body.ageRange.trim()) {
        linkedClientObj.ageRange = sanitizeShortText(body.ageRange, 40);
      }
    }

    const linkedVisitor =
      linkedClientId && email
        ? linkVisitorToCustomerOnSubmission(db, {
            visitorId: body.visitorId,
            clientId: linkedClientId,
            email,
            country: sanitizeShortText(customer.country, 80),
            city: sanitizeShortText(customer.city, 80),
          })
        : { consentRecord: undefined, visitorProfile: undefined };

    const voiceMessages = sanitizeVoiceMessagesInput(body.voiceMessages);
    const structuredAttachments = sanitizeAttachmentsInput(body.attachments);
    const fallbackAttachments = Array.isArray(body.attachmentUrls)
      ? sanitizeAttachmentsInput(body.attachmentUrls)
      : [];
    const combinedAttachments = structuredAttachments.length > 0 ? structuredAttachments : fallbackAttachments;

    const recordId = `req-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const paymentAmount = typeof body.paymentAmount === 'number' && body.paymentAmount > 0 ? body.paymentAmount : null;
    const paymentCurrency = body.paymentCurrency === 'IQD' ? 'IQD' : 'USD';
    const uaInfo = parseUserAgentInfo(req.headers['user-agent'] || '');

    const dynamicDetailsObj: Record<string, string | string[] | boolean> =
      typeof body.dynamicDetails === 'object' && body.dynamicDetails ? { ...body.dynamicDetails } : {};
    if (description && !dynamicDetailsObj.projectDescription) {
      dynamicDetailsObj.projectDescription = description;
    }
    if (businessActivity) dynamicDetailsObj.businessActivity = businessActivity;
    if (expectedBudget) dynamicDetailsObj.budgetRange = expectedBudget;
    if (additionalNotes) dynamicDetailsObj.additionalNotes = additionalNotes;

    const siteReq = createSiteRequestRecord(db, {
      clientId: linkedClientId,
      requestType: reqType,
      requesterName: fullName,
      contactInfo: {
        email: email || undefined,
        phone,
        whatsapp,
        city: sanitizeShortText(customer.city, 80),
        country: sanitizeShortText(customer.country, 80) || 'Iraq',
        companyName: sanitizeShortText(customer.companyName, 120),
      },
      title: `${serviceNameSnapshot}${customer.companyName ? ` — ${sanitizeShortText(customer.companyName, 120)}` : ''}`,
      details: {
        serviceCategory,
        serviceId: serviceIdParam,
        serviceNameSnapshot,
        projectId: projectIdParam,
        projectNameSnapshot,
        partnerId: partnerIdParam,
        partnerNameSnapshot,
        sourceType,
        sourceId,
        sourceLabelSnapshot,
        requestIntent,
        businessActivity,
        expectedBudget,
        additionalNotes,
        dynamicDetails: dynamicDetailsObj,
      },
      attachments: combinedAttachments,
      paymentRequired: Boolean(body.paymentRequired || (paymentAmount && paymentAmount > 0)),
      paymentAmount,
      paymentCurrency,
      paymentMethod: typeof body.paymentMethod === 'string' ? sanitizeShortText(body.paymentMethod, 40) : undefined,
      linkedEntityType: 'service_request',
      linkedEntityId: recordId,
      actorUsername: email || crmEmail,
      approxLocation: sanitizeApproxLocation(body.approxLocation),
      deviceInfo: {
        ...uaInfo,
        trafficSource: body.analyticsConsent ? sanitizeShortText(body.trafficSource, 120) : undefined,
      },
    });

    const relatedReference = [projectNameSnapshot, partnerNameSnapshot]
      .filter(Boolean)
      .join(' / ') || sourceLabelSnapshot || '';

    const exactWhatsAppMessage = buildServiceRequestWhatsAppMessage({
      requestNumber: siteReq.requestNumber,
      customerName: fullName,
      companyName: sanitizeShortText(customer.companyName, 120),
      phone,
      email,
      businessActivity,
      serviceName: serviceNameSnapshot,
      relatedReference,
      description,
      budget: expectedBudget,
      additionalNotes,
    });
    const whatsappUrl = buildServiceRequestWhatsAppUrl(
      {
        requestNumber: siteReq.requestNumber,
        customerName: fullName,
        companyName: sanitizeShortText(customer.companyName, 120),
        phone,
        email,
        businessActivity,
        serviceName: serviceNameSnapshot,
        relatedReference,
        description,
        budget: expectedBudget,
        additionalNotes,
      },
      db.company?.whatsappIntl || ABRAZ_WA_NUMBER
    );

    siteReq.details = {
      ...siteReq.details,
      generatedMessage: exactWhatsAppMessage,
    };
    siteReq.voiceMessages = voiceMessages;
    siteReq.schemaVersion = db.dynamicForms?.service_request?.schemaVersion;
    siteReq.formSchemaSnapshot = db.dynamicForms?.service_request?.fields;

    const record: ServiceRequestRecord = {
      id: recordId,
      requestNumber: siteReq.requestNumber,
      clientId: linkedClientId,
      customer: {
        fullName,
        companyName: sanitizeShortText(customer.companyName, 120),
        phone,
        whatsapp,
        email: email || undefined,
        country: sanitizeShortText(customer.country, 80) || 'Iraq',
        city: sanitizeShortText(customer.city, 80),
        address: sanitizeShortText(customer.address, 300) || linkedClientObj?.address || undefined,
        gender: linkedClientObj?.gender,
        dateOfBirth: linkedClientObj?.dateOfBirth,
        preferredContact:
          customer.preferredContact === 'email' || customer.preferredContact === 'phone'
            ? customer.preferredContact
            : 'whatsapp',
        businessActivity: businessActivity || undefined,
        websiteUrl: sanitizeShortText(customer.websiteUrl, 240) || undefined,
        instagramUrl: sanitizeShortText(customer.instagramUrl, 240) || undefined,
        xUrl: sanitizeShortText(customer.xUrl, 240) || undefined,
        facebookUrl: sanitizeShortText(customer.facebookUrl, 240) || undefined,
        whatsappChannelUrl: sanitizeShortText(customer.whatsappChannelUrl, 240) || undefined,
        tiktokUrl: sanitizeShortText(customer.tiktokUrl, 240) || undefined,
        linkedinUrl: sanitizeShortText(customer.linkedinUrl, 240) || undefined,
      },
      serviceCategory,
      serviceId: serviceIdParam,
      serviceNameSnapshot,
      projectId: projectIdParam,
      projectNameSnapshot,
      partnerId: partnerIdParam,
      partnerNameSnapshot,
      sourceType,
      sourceId,
      sourceLabelSnapshot,
      requestIntent,
      businessActivity: businessActivity || undefined,
      expectedBudget: expectedBudget || undefined,
      additionalNotes: additionalNotes || undefined,
      idempotencyKey,
      dynamicDetails: dynamicDetailsObj,
      attachmentUrls: combinedAttachments.map((a) => a.url),
      voiceMessages,
      submittedVia:
        body.submittedVia === 'whatsapp' || body.submittedVia === 'email'
          ? body.submittedVia
          : 'whatsapp',
      generatedMessage: exactWhatsAppMessage,
      status: 'new',
      internalNotes: '',
      createdAt: new Date().toISOString(),
    };

    db.serviceRequests.unshift(record);
    if (body.analyticsConsent === true) {
      db.analytics.serviceRequestCountByCategory[serviceCategory] =
        (db.analytics.serviceRequestCountByCategory[serviceCategory] || 0) + 1;
    }

    if (linkedClientObj && email) {
      appendClientNotification(db, {
        clientId: linkedClientObj.id,
        clientEmail: email,
        requestId: siteReq.id,
        requestNumber: siteReq.requestNumber,
        kind: 'booking_confirmation',
        titleAr: `تم استلام طلبك بنجاح (${siteReq.requestNumber})`,
        titleEn: `Request Received (${siteReq.requestNumber})`,
        messageAr: `نشكرك لتواصلك مع الأبرز. طلبك الخاص بـ ${serviceNameSnapshot} قيد المراجعة الآن.`,
        messageEn: `Thank you for contacting ABRAZ. Your ${serviceNameSnapshot} request is now queued for review.`,
      });
    }

    if (isNewCrm && email) {
      appendNotification(db, {
        type: 'crm_client',
        titleAr: `عميل CRM جديد تلقائياً: ${fullName}`,
        titleEn: `Auto-Registered CRM Client: ${fullName}`,
        bodyAr: `${email} · ${phone}`,
        bodyEn: `${email} · ${phone}`,
        targetTab: 'clients',
      });
    }

    appendNotification(db, {
      type: 'service_request',
      titleAr: `طلب جديد (${siteReq.requestNumber}): ${serviceNameSnapshot}`,
      titleEn: `New Request (${siteReq.requestNumber}): ${serviceNameSnapshot}`,
      bodyAr: `من ${fullName} (${record.customer.companyName || phone})`,
      bodyEn: `Submitted by ${fullName} (${record.customer.companyName || phone})`,
      targetTab: 'unified_requests',
    });
    appendActivityLog(
      db,
      email || phone,
      'system',
      'SERVICE_REQUEST_CREATED',
      'site_request',
      `${siteReq.requestNumber} · ${fullName} · ${serviceNameSnapshot}${relatedReference ? ` · Ref: ${relatedReference}` : ''}`,
      siteReq.id,
      email || phone
    );
    saveDatabase(db);
    await runSafeExternalSync('service-requests', [
      linkedClientObj ? syncClientToSupabaseCustomer(stripClientSecrets(linkedClientObj)) : Promise.resolve(false),
      syncServiceRequestToSupabase(record, linkedClientObj ? stripClientSecrets(linkedClientObj) : undefined),
      syncSiteRequestToSupabase(stripSiteRequestSecrets(siteReq)),
      linkedVisitor.consentRecord ? syncConsentRecordToSupabase(linkedVisitor.consentRecord) : Promise.resolve(false),
      linkedVisitor.visitorProfile ? syncVisitorLogAndProfileToSupabase(null, linkedVisitor.visitorProfile) : Promise.resolve(false),
    ]);

    res.status(201).json({
      id: record.id,
      requestId: siteReq.id,
      requestNumber: siteReq.requestNumber,
      clientId: linkedClientId || null,
      proofUploadToken: siteReq.proofUploadToken,
      paymentRequired: siteReq.paymentRequired,
      paymentAmount: siteReq.paymentAmount,
      paymentCurrency: siteReq.paymentCurrency,
      serviceNameSnapshot,
      projectNameSnapshot: projectNameSnapshot || null,
      partnerNameSnapshot: partnerNameSnapshot || null,
      sourceLabelSnapshot: sourceLabelSnapshot || null,
      whatsappMessage: exactWhatsAppMessage,
      whatsappUrl,
      createdAt: record.createdAt,
    });
  }));

  // Public Contact Form (captures contact_message, partnership, or quote_request into unified siteRequests)
  app.post('/api/public/contact', safeAsyncRoute('contact', async (req, res) => {
    const fullName = sanitizeShortText(req.body?.fullName, 120);
    const email = sanitizeShortText(req.body?.email, 160);
    const phone = sanitizeShortText(req.body?.phone, 50);
    const subject = sanitizeShortText(req.body?.subject, 200);
    const message = sanitizeShortText(req.body?.message, 3000);
    const companyName = sanitizeShortText(req.body?.companyName, 140);
    const reqTypeRaw = sanitizeShortText(req.body?.requestType, 40);
    const reqType: SiteRequestType =
      reqTypeRaw === 'partnership'
        ? 'partnership'
        : reqTypeRaw === 'quote_request'
        ? 'quote_request'
        : 'contact_message';

    if (!fullName || !isValidEmail(email) || !subject || !message) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        error: 'يرجى التأكد من إكمال جميع الحقول المطلوبة.',
      });
    }

    const db = loadDatabase();
    const emailLower = email.toLowerCase();
    const { client: crmClient } = upsertCrmClientFromSubmission(db, {
      email: emailLower,
      fullName,
      companyName: companyName || undefined,
      phone,
      country: sanitizeShortText(req.body?.country, 80) || 'Iraq',
      city: sanitizeShortText(req.body?.city, 80) || undefined,
      requestType: reqType,
      source: 'website_crm',
      analyticsConsent: Boolean(req.body?.analyticsConsent),
      trafficSource: sanitizeShortText(req.body?.trafficSource, 120),
      userAgent: req.headers['user-agent'] || '',
      approxLocation: req.body?.approxLocation,
    });

    const contactAttachments = sanitizeAttachmentsInput(req.body?.attachments);
    const contactVoices = sanitizeVoiceMessagesInput(req.body?.voiceMessages);
    const dynamicFields =
      req.body?.dynamicDetails && typeof req.body.dynamicDetails === 'object'
        ? req.body.dynamicDetails
        : undefined;

    const record: ContactMessageRecord = {
      id: `msg-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      fullName,
      email: emailLower,
      phone,
      subject,
      message,
      attachments: contactAttachments,
      voiceMessages: contactVoices,
      status: 'unread',
      createdAt: new Date().toISOString(),
    };

    db.contactMessages.unshift(record);
    const uaInfo = parseUserAgentInfo(req.headers['user-agent'] || '');
    const siteReq = createSiteRequestRecord(db, {
      clientId: crmClient.id,
      requestType: reqType,
      requesterName: fullName,
      contactInfo: { email: emailLower, phone, companyName: companyName || undefined },
      title: subject,
      details: {
        message,
        companyName: companyName || undefined,
        ...(dynamicFields ? { dynamicDetails: dynamicFields } : {}),
      },
      attachments: contactAttachments,
      linkedEntityType: 'contact_message',
      linkedEntityId: record.id,
      actorUsername: emailLower,
      approxLocation: sanitizeApproxLocation(req.body?.approxLocation),
      deviceInfo: {
        ...uaInfo,
        trafficSource: req.body?.analyticsConsent ? sanitizeShortText(req.body?.trafficSource, 120) : undefined,
      },
    });
    siteReq.voiceMessages = contactVoices;
    siteReq.schemaVersion = db.dynamicForms?.contact?.schemaVersion;
    siteReq.formSchemaSnapshot = db.dynamicForms?.contact?.fields;

    appendNotification(db, {
      type: reqType === 'partnership' ? 'partnership' : 'contact_message',
      titleAr: `${reqType === 'partnership' ? 'طلب شراكة جديد' : 'رسالة تواصل جديدة'} (${siteReq.requestNumber})`,
      titleEn: `${reqType === 'partnership' ? 'New Partnership Inquiry' : 'New Contact Message'} (${siteReq.requestNumber})`,
      bodyAr: `${fullName}: ${subject}`,
      bodyEn: `${fullName}: ${subject}`,
      targetTab: 'unified_requests',
    });
    appendActivityLog(db, emailLower, 'visitor', 'CONTACT_REQUEST_CREATED', 'site_request', `${siteReq.requestNumber} · ${fullName}: ${subject}`, siteReq.id, emailLower);
    const linkedVisitor = linkVisitorToCustomerOnSubmission(db, {
      visitorId: req.body?.visitorId,
      clientId: crmClient.id,
      email: emailLower,
      country: sanitizeShortText(req.body?.country, 80) || 'Iraq',
      city: sanitizeShortText(req.body?.city, 80) || undefined,
    });
    saveDatabase(db);
    await runSafeExternalSync('contact', [
      syncClientToSupabaseCustomer(stripClientSecrets(crmClient)),
      syncSiteRequestToSupabase(stripSiteRequestSecrets(siteReq)),
      linkedVisitor.consentRecord ? syncConsentRecordToSupabase(linkedVisitor.consentRecord) : Promise.resolve(false),
      linkedVisitor.visitorProfile ? syncVisitorLogAndProfileToSupabase(null, linkedVisitor.visitorProfile) : Promise.resolve(false),
    ]);
    res.status(201).json({
      id: record.id,
      requestId: siteReq.id,
      requestNumber: siteReq.requestNumber,
      clientId: crmClient.id,
      createdAt: record.createdAt,
    });
  }));

  // Public Recruitment Submission
  app.post('/api/public/recruitment', safeAsyncRoute('recruitment', async (req, res) => {
    const b = req.body || {};
    const fullNameEn = sanitizeShortText(b.fullNameEn, 120);
    const fullNameAr = sanitizeShortText(b.fullNameAr, 120);
    const email = sanitizeShortText(b.email, 160);
    const phone = sanitizeShortText(b.phone, 50);

    if ((!fullNameEn && !fullNameAr) || !isValidEmail(email) || !phone) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        error: 'يرجى التأكد من إكمال جميع الحقول المطلوبة.',
      });
    }

    const db = loadDatabase();
    const appRecord: RecruitmentApplication = {
      id: `rec-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      fullNameAr: fullNameAr || fullNameEn,
      fullNameEn: fullNameEn || fullNameAr,
      email,
      phone,
      whatsapp: sanitizeShortText(b.whatsapp, 50) || phone,
      country: sanitizeShortText(b.country, 80),
      city: sanitizeShortText(b.city, 80),
      dateOfBirth: sanitizeShortText(b.dateOfBirth, 30) || undefined,
      gender: sanitizeShortText(b.gender, 30) || undefined,
      maritalStatus: sanitizeShortText(b.maritalStatus, 40) || undefined,
      currentJobTitle: sanitizeShortText(b.currentJobTitle, 140),
      mainSpecialization: sanitizeShortText(b.mainSpecialization, 140),
      additionalSpecializations: Array.isArray(b.additionalSpecializations)
        ? b.additionalSpecializations.slice(0, 15).map((s: unknown) => sanitizeShortText(s, 80))
        : [],
      professionalLevel: sanitizeShortText(b.professionalLevel, 80),
      yearsOfExperience: Number(b.yearsOfExperience) || 0,
      educationSummary: sanitizeShortText(b.educationSummary, 500),
      previousWorkSummary: sanitizeShortText(b.previousWorkSummary, 2000) || undefined,
      skills: Array.isArray(b.skills)
        ? b.skills.slice(0, 30).map((s: unknown) => sanitizeShortText(s, 80))
        : [],
      certificationsSummary: sanitizeShortText(b.certificationsSummary, 500),
      bio: sanitizeShortText(b.bio, 1500),
      careerGoals: sanitizeShortText(b.careerGoals, 1000),
      specializationsSelected: Array.isArray(b.specializationsSelected)
        ? b.specializationsSelected.slice(0, 30).map((s: unknown) => sanitizeShortText(s, 80))
        : [],
      workTypes: Array.isArray(b.workTypes)
        ? b.workTypes.slice(0, 10).map((s: unknown) => sanitizeShortText(s, 60))
        : [],
      workLocationPreference:
        b.workLocationPreference === 'remote' || b.workLocationPreference === 'onsite'
          ? b.workLocationPreference
          : 'hybrid',
      availability: sanitizeShortText(b.availability, 120),
      expectedCompensation: sanitizeShortText(b.expectedCompensation, 120) || undefined,
      links: {
        linkedin: sanitizeShortText(b.links?.linkedin, 240) || undefined,
        x: sanitizeShortText(b.links?.x, 240) || undefined,
        instagram: sanitizeShortText(b.links?.instagram, 240) || undefined,
        github: sanitizeShortText(b.links?.github, 240) || undefined,
        behance: sanitizeShortText(b.links?.behance, 240) || undefined,
        portfolio: sanitizeShortText(b.links?.portfolio, 240) || undefined,
        website: sanitizeShortText(b.links?.website, 240) || undefined,
        other: sanitizeShortText(b.links?.other, 240) || undefined,
      },
      answers: {
        whyJoin: sanitizeShortText(b.answers?.whyJoin, 1500),
        valueContribution: sanitizeShortText(b.answers?.valueContribution, 1500),
        desiredProjects: sanitizeShortText(b.answers?.desiredProjects, 1500),
        differentiator: sanitizeShortText(b.answers?.differentiator, 1500),
        professionalGoals: sanitizeShortText(b.answers?.professionalGoals, 1500),
        proudestAchievement: sanitizeShortText(b.answers?.proudestAchievement, 1500) || undefined,
        problemSolvingExample: sanitizeShortText(b.answers?.problemSolvingExample, 1500) || undefined,
        teamworkStyle: sanitizeShortText(b.answers?.teamworkStyle, 1000) || undefined,
        toolsAndSoftware: sanitizeShortText(b.answers?.toolsAndSoftware, 500) || undefined,
        languagesProficiency: sanitizeShortText(b.answers?.languagesProficiency, 240) || undefined,
        weeklyHoursAvailable: sanitizeShortText(b.answers?.weeklyHoursAvailable, 120) || undefined,
        referralSource: sanitizeShortText(b.answers?.referralSource, 160) || undefined,
      },
      attachments: {
        cvUrl: sanitizeShortText(b.attachments?.cvUrl, 250) || undefined,
        cvFileName: sanitizeShortText(b.attachments?.cvFileName, 180) || undefined,
        portfolioUrl: sanitizeShortText(b.attachments?.portfolioUrl, 250) || undefined,
        certificatesUrls: Array.isArray(b.attachments?.certificatesUrls)
          ? b.attachments.certificatesUrls.slice(0, 10)
          : [],
        workSampleUrls: Array.isArray(b.attachments?.workSampleUrls)
          ? b.attachments.workSampleUrls.slice(0, 10)
          : [],
      },
      voiceMessages: sanitizeVoiceMessagesInput(b.voiceMessages),
      status: 'new',
      internalNotes: [],
      createdAt: new Date().toISOString(),
    };

    const recVoices = appRecord.voiceMessages || [];
    const recCerts: string[] = appRecord.attachments.certificatesUrls;
    const recSamples: string[] = appRecord.attachments.workSampleUrls;

    db.recruitmentApplications.unshift(appRecord);
    const attachments: FileAttachmentMeta[] = [];
    if (appRecord.attachments.cvUrl) {
      attachments.push({ name: appRecord.attachments.cvFileName || 'CV / Resume', url: appRecord.attachments.cvUrl });
    }
    if (appRecord.attachments.portfolioUrl) {
      attachments.push({ name: 'Portfolio', url: appRecord.attachments.portfolioUrl });
    }
    recCerts.forEach((u, i) => {
      if (typeof u === 'string' && u.startsWith('/api/files/')) {
        attachments.push({ name: `Certificate ${i + 1}`, url: u });
      }
    });
    recSamples.forEach((u, i) => {
      if (typeof u === 'string' && u.startsWith('/api/files/')) {
        attachments.push({ name: `Work Sample ${i + 1}`, url: u });
      }
    });

    const { client: crmClient } = upsertCrmClientFromSubmission(db, {
      email: email.toLowerCase(),
      fullName: appRecord.fullNameAr || appRecord.fullNameEn,
      phone,
      country: appRecord.country,
      city: appRecord.city,
      requestType: 'recruitment',
      source: 'website_crm',
      analyticsConsent: Boolean(b.analyticsConsent),
      trafficSource: sanitizeShortText(b.trafficSource, 120),
      userAgent: req.headers['user-agent'] || '',
      approxLocation: b.approxLocation,
    });

    const siteReq = createSiteRequestRecord(db, {
      clientId: crmClient.id,
      requestType: 'recruitment',
      requesterName: appRecord.fullNameAr || appRecord.fullNameEn,
      contactInfo: {
        email: appRecord.email.toLowerCase(),
        phone: appRecord.phone,
        whatsapp: appRecord.whatsapp,
        city: appRecord.city,
        country: appRecord.country,
      },
      title: `${appRecord.mainSpecialization || 'Team Application'} — ${appRecord.fullNameEn}`,
      details: {
        currentJobTitle: appRecord.currentJobTitle,
        mainSpecialization: appRecord.mainSpecialization,
        yearsOfExperience: appRecord.yearsOfExperience,
        workLocationPreference: appRecord.workLocationPreference,
        availability: appRecord.availability,
        ...(b.dynamicDetails && typeof b.dynamicDetails === 'object' ? { dynamicDetails: b.dynamicDetails } : {}),
      },
      attachments,
      linkedEntityType: 'recruitment',
      linkedEntityId: appRecord.id,
      actorUsername: email,
    });
    siteReq.voiceMessages = recVoices;
    siteReq.schemaVersion = db.dynamicForms?.join_us?.schemaVersion;
    siteReq.formSchemaSnapshot = db.dynamicForms?.join_us?.fields;

    appendNotification(db, {
      type: 'recruitment',
      titleAr: `طلب انضمام جديد (${siteReq.requestNumber})`,
      titleEn: `New Team Application (${siteReq.requestNumber})`,
      bodyAr: `${appRecord.fullNameAr} — ${appRecord.mainSpecialization}`,
      bodyEn: `${appRecord.fullNameEn} — ${appRecord.mainSpecialization}`,
      targetTab: 'unified_requests',
    });
    appendActivityLog(db, email, 'visitor', 'RECRUITMENT_SUBMITTED', 'site_request', `${siteReq.requestNumber} · ${appRecord.fullNameEn}`, siteReq.id, email);
    const linkedVisitor = linkVisitorToCustomerOnSubmission(db, {
      visitorId: b.visitorId,
      clientId: crmClient.id,
      email: email.toLowerCase(),
      country: appRecord.country,
      city: appRecord.city,
    });
    saveDatabase(db);
    await runSafeExternalSync('recruitment', [
      syncClientToSupabaseCustomer(stripClientSecrets(crmClient)),
      syncSiteRequestToSupabase(stripSiteRequestSecrets(siteReq)),
      linkedVisitor.consentRecord ? syncConsentRecordToSupabase(linkedVisitor.consentRecord) : Promise.resolve(false),
      linkedVisitor.visitorProfile ? syncVisitorLogAndProfileToSupabase(null, linkedVisitor.visitorProfile) : Promise.resolve(false),
    ]);
    res.status(201).json({
      id: appRecord.id,
      requestId: siteReq.id,
      requestNumber: siteReq.requestNumber,
      clientId: crmClient.id,
      createdAt: appRecord.createdAt,
    });
  }));

  // Public / Collaborator Library Contribution Submission (strictly pending_review!)
  app.post('/api/public/library-contributions', (req, res) => {
    const b = req.body || {};
    const titleAr = sanitizeShortText(b.titleAr, 200);
    const titleEn = sanitizeShortText(b.titleEn, 200);
    const authorName = sanitizeShortText(b.authorName, 120);
    const fileUrl = sanitizeShortText(b.fileUrl, 260);
    const fileName = sanitizeShortText(b.fileName, 180);

    if ((!titleAr && !titleEn) || !authorName || !fileUrl || !fileName) {
      return res.status(400).json({ error: 'Title, contributor name, and uploaded file are required.' });
    }
    if (!b.confidentialityConfirmed || !b.copyrightConfirmed) {
      return res.status(400).json({ error: 'Confidentiality and copyright confirmations are required.' });
    }

    const db = loadDatabase();
    const ext = (fileName.split('.').pop()?.toLowerCase() || 'pdf') as LibraryItem['fileType'];
    const slugBase = (titleEn || titleAr).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'submission';

    const newItem: LibraryItem = {
      id: `lib-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      slug: `${slugBase}-${Date.now().toString(36)}`,
      titleAr: titleAr || titleEn,
      titleEn: titleEn || titleAr,
      shortDescAr: sanitizeShortText(b.descriptionAr || b.descriptionEn, 300),
      shortDescEn: sanitizeShortText(b.descriptionEn || b.descriptionAr, 300),
      detailedDescAr: sanitizeShortText(b.descriptionAr || b.descriptionEn, 2000),
      detailedDescEn: sanitizeShortText(b.descriptionEn || b.descriptionAr, 2000),
      coverUrl: sanitizeShortText(b.coverUrl, 260) || '/assets/library-hub.jpg',
      thumbnailUrl: sanitizeShortText(b.coverUrl, 260) || '/assets/library-hub.jpg',
      fileUrl,
      fileName,
      fileType: ext,
      mimeType: sanitizeShortText(b.mimeType, 120) || 'application/octet-stream',
      fileSizeBytes: Number(b.fileSizeBytes) || 0,
      categoryId: sanitizeShortText(b.categoryId, 80) || 'cat-other',
      tags: Array.isArray(b.tags) ? b.tags.slice(0, 12).map((t: unknown) => sanitizeShortText(t, 40)) : [],
      authorNameAr: authorName,
      authorNameEn: authorName,
      contributorMemberId: sanitizeShortText(b.contributorMemberId, 80) || undefined,
      publicationDate: new Date().toISOString().slice(0, 10),
      updatedAt: new Date().toISOString().slice(0, 10),
      version: '1.0',
      // Force private & pending review until an Administrator approves and publishes
      accessLevel: b.requestedAccess === 'public' ? 'public' : 'private',
      approvalStatus: 'pending_review',
      allowDownload: Boolean(b.allowDownload),
      allowPreview: true,
      isFeatured: false,
      views: 0,
      downloads: 0,
      relatedProjectIds: [],
      relatedMemberIds: b.contributorMemberId ? [sanitizeShortText(b.contributorMemberId, 80)] : [],
      relatedPublicationIds: [],
      contentType: b.contentType || 'other',
      submittedByExternal: true,
    };

    db.libraryItems.unshift(newItem);
    const libSiteReq = createSiteRequestRecord(db, {
      requestType: 'other',
      requesterName: authorName,
      contactInfo: {},
      title: `Library Contribution: ${newItem.titleEn}`,
      details: { libraryItemId: newItem.id, contentType: newItem.contentType },
      attachments: [{ name: fileName, url: fileUrl }],
      linkedEntityType: 'library_item',
      linkedEntityId: newItem.id,
      actorUsername: authorName,
    });
    appendNotification(db, {
      type: 'library_submission',
      titleAr: `مساهمة مكتبة بانتظار المراجعة (${libSiteReq.requestNumber})`,
      titleEn: `Library Contribution Pending Review (${libSiteReq.requestNumber})`,
      bodyAr: `${authorName}: ${newItem.titleAr}`,
      bodyEn: `${authorName}: ${newItem.titleEn}`,
      targetTab: 'library',
    });
    saveDatabase(db);
    res.status(201).json({ id: newItem.id, requestNumber: libSiteReq.requestNumber, status: 'pending_review' });
  });

  // Public Course Purchase / Registration Intake
  app.post('/api/public/course-enrollments', safeAsyncRoute('course-enrollments', async (req, res) => {
    const b = req.body || {};
    const courseId = sanitizeShortText(b.courseId, 80);
    const buyerName = sanitizeShortText(b.buyerName, 120);
    const email = sanitizeShortText(b.email, 160);
    const phone = sanitizeShortText(b.phone, 50);

    if (!courseId || !buyerName || !isValidEmail(email) || !phone) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        error: 'يرجى التأكد من إكمال جميع الحقول المطلوبة.',
      });
    }

    const db = loadDatabase();
    const course = db.courses.find((c) => c.id === courseId && c.approvalStatus === 'approved' && c.isVisible);
    if (!course) {
      return res.status(404).json({ code: 'NOT_FOUND', error: 'Selected course not found.' });
    }

    const currency = b.currency === 'IQD' ? 'IQD' : 'USD';
    const quoted = currency === 'IQD' ? course.priceIQD ?? null : course.priceUSD ?? null;

    const record: CourseEnrollmentRecord = {
      id: `enr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      courseId: course.id,
      courseTitle: `${course.titleAr} | ${course.titleEn}`,
      buyerName,
      email,
      phone,
      whatsapp: sanitizeShortText(b.whatsapp, 50) || phone,
      city: sanitizeShortText(b.city, 80) || 'Baghdad',
      organization: sanitizeShortText(b.organization, 120) || undefined,
      paymentMethod:
        b.paymentMethod === 'superqi' ||
        b.paymentMethod === 'qicard' ||
        b.paymentMethod === 'bank_transfer' ||
        b.paymentMethod === 'cash_baghdad' ||
        b.paymentMethod === 'corporate_invoice'
          ? b.paymentMethod
          : 'zaincash',
      currency,
      amountQuoted: quoted,
      notes: sanitizeShortText(b.notes, 1000) || undefined,
      status: 'pending_payment',
      createdAt: new Date().toISOString(),
    };

    db.courseEnrollments.unshift(record);
    const emailLower = email.trim().toLowerCase();
    const { client: crmClient } = upsertCrmClientFromSubmission(db, {
      email: emailLower,
      fullName: buyerName,
      companyName: record.organization,
      phone,
      country: sanitizeShortText(b.country, 80) || 'Iraq',
      city: record.city,
      requestType: 'course_purchase',
      source: 'website_crm',
      analyticsConsent: Boolean(b.analyticsConsent),
      trafficSource: sanitizeShortText(b.trafficSource, 120),
      userAgent: req.headers['user-agent'] || '',
      approxLocation: b.approxLocation,
    });

    const uaInfo = parseUserAgentInfo(req.headers['user-agent'] || '');
    const siteReq = createSiteRequestRecord(db, {
      clientId: crmClient.id,
      requestType: 'course_purchase',
      requesterName: buyerName,
      contactInfo: {
        email: emailLower,
        phone,
        whatsapp: record.whatsapp,
        city: record.city,
        companyName: record.organization,
      },
      title: `Course Purchase: ${course.titleAr}`,
      details: {
        courseId: course.id,
        courseTitleAr: course.titleAr,
        courseTitleEn: course.titleEn,
        notes: record.notes,
      },
      paymentRequired: true,
      paymentAmount: quoted,
      paymentCurrency: currency,
      paymentMethod: record.paymentMethod,
      paymentStatus: 'unpaid',
      linkedEntityType: 'course_enrollment',
      linkedEntityId: record.id,
      actorUsername: emailLower,
      approxLocation: sanitizeApproxLocation(b.approxLocation),
      deviceInfo: {
        ...uaInfo,
        trafficSource: b.analyticsConsent ? sanitizeShortText(b.trafficSource, 120) : undefined,
      },
    });

    appendClientNotification(db, {
      clientId: crmClient.id,
      clientEmail: emailLower,
      requestId: siteReq.id,
      requestNumber: siteReq.requestNumber,
      kind: 'booking_confirmation',
      titleAr: `تأكيد طلب دورة تدريبية (${siteReq.requestNumber})`,
      titleEn: `Course Order Confirmed (${siteReq.requestNumber})`,
      messageAr: `تم تسجيل طلبك للدورة "${course.titleAr}". يمكنك رفع إثبات التحويل لتفعيل التسجيل فوراً.`,
      messageEn: `Your enrollment order for "${course.titleEn}" has been logged.`,
    });

    appendNotification(db, {
      type: 'course_enrollment',
      titleAr: `طلب شراء / تسجيل دورة (${siteReq.requestNumber})`,
      titleEn: `New Course Purchase (${siteReq.requestNumber})`,
      bodyAr: `${buyerName} — ${course.titleAr}`,
      bodyEn: `${buyerName} — ${course.titleEn}`,
      targetTab: 'unified_requests',
    });
    appendActivityLog(db, emailLower, 'visitor', 'COURSE_ENROLLMENT_CREATED', 'site_request', `${siteReq.requestNumber} · ${buyerName} -> ${course.titleEn}`, siteReq.id, emailLower);
    const linkedVisitor = linkVisitorToCustomerOnSubmission(db, {
      visitorId: b.visitorId,
      clientId: crmClient.id,
      email: emailLower,
      country: sanitizeShortText(b.country, 80) || 'Iraq',
      city: record.city,
    });
    saveDatabase(db);
    await runSafeExternalSync('course-enrollments', [
      syncClientToSupabaseCustomer(stripClientSecrets(crmClient)),
      syncSiteRequestToSupabase(stripSiteRequestSecrets(siteReq)),
      linkedVisitor.consentRecord ? syncConsentRecordToSupabase(linkedVisitor.consentRecord) : Promise.resolve(false),
      linkedVisitor.visitorProfile ? syncVisitorLogAndProfileToSupabase(null, linkedVisitor.visitorProfile) : Promise.resolve(false),
    ]);

    res.status(201).json({
      id: record.id,
      requestId: siteReq.id,
      requestNumber: siteReq.requestNumber,
      clientId: crmClient.id,
      proofUploadToken: siteReq.proofUploadToken,
      paymentAmount: quoted,
      paymentCurrency: currency,
      paymentRequired: true,
      createdAt: record.createdAt,
    });
  }));

  // Public Unified Request Intake (Quote Requests, Paid Services, Partnerships, General)
  app.post('/api/public/requests', safeAsyncRoute('requests', async (req, res) => {
    const b = req.body || {};
    const requestTypeRaw = sanitizeShortText(b.requestType, 40) as SiteRequestType;
    const requestType: SiteRequestType = VALID_SITE_REQUEST_TYPES.has(requestTypeRaw)
      ? requestTypeRaw
      : 'quote_request';
    const requesterName = sanitizeShortText(b.requesterName || b.fullName, 120);
    const email = sanitizeShortText(b.email, 160).toLowerCase();
    const phone = sanitizeShortText(b.phone, 50);
    const title = sanitizeShortText(b.title || b.subject || b.packageName, 200);

    if (!requesterName || !email || !isValidEmail(email) || !title) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        error: 'يرجى التأكد من إكمال جميع الحقول المطلوبة.',
      });
    }

    const db = loadDatabase();
    const { client: crmClient, isNew: isNewCrm } = upsertCrmClientFromSubmission(db, {
      email,
      fullName: requesterName,
      companyName: sanitizeShortText(b.companyName, 140) || undefined,
      phone,
      country: sanitizeShortText(b.country, 80) || 'Iraq',
      city: sanitizeShortText(b.city, 80) || undefined,
      requestType,
      source: 'website_crm',
      analyticsConsent: Boolean(b.analyticsConsent),
      trafficSource: sanitizeShortText(b.trafficSource, 120),
      userAgent: req.headers['user-agent'] || '',
      approxLocation: b.approxLocation,
    });

    const paymentAmount = typeof b.paymentAmount === 'number' && b.paymentAmount > 0 ? b.paymentAmount : null;
    const paymentCurrency = b.paymentCurrency === 'IQD' ? 'IQD' : 'USD';
    const paymentRequired = Boolean(b.paymentRequired || (paymentAmount && paymentAmount > 0));
    const uaInfo = parseUserAgentInfo(req.headers['user-agent'] || '');

    const siteReq = createSiteRequestRecord(db, {
      clientId: crmClient.id,
      requestType,
      requesterName,
      contactInfo: {
        email,
        phone: phone || undefined,
        whatsapp: sanitizeShortText(b.whatsapp, 50) || phone || undefined,
        city: sanitizeShortText(b.city, 80) || undefined,
        country: sanitizeShortText(b.country, 80) || undefined,
        companyName: sanitizeShortText(b.companyName, 140) || undefined,
      },
      title,
      details: typeof b.details === 'object' && b.details ? b.details : { notes: sanitizeShortText(b.notes, 2500) },
      attachments: Array.isArray(b.attachments) ? b.attachments.slice(0, 5) : [],
      paymentRequired,
      paymentAmount,
      paymentCurrency,
      paymentMethod: typeof b.paymentMethod === 'string' ? sanitizeShortText(b.paymentMethod, 40) : undefined,
      paymentStatus: 'unpaid',
      actorUsername: email,
      approxLocation: sanitizeApproxLocation(b.approxLocation),
      deviceInfo: {
        ...uaInfo,
        trafficSource: b.analyticsConsent ? sanitizeShortText(b.trafficSource, 120) : undefined,
      },
    });

    appendClientNotification(db, {
      clientId: crmClient.id,
      clientEmail: email,
      requestId: siteReq.id,
      requestNumber: siteReq.requestNumber,
      kind: 'booking_confirmation',
      titleAr: `تم تسجيل طلبك (${siteReq.requestNumber})`,
      titleEn: `Order Registered (${siteReq.requestNumber})`,
      messageAr: `استلمنا طلبك "${title}" بنجاح.`,
      messageEn: `We received your request "${title}" successfully.`,
    });

    if (isNewCrm) {
      appendNotification(db, {
        type: 'crm_client',
        titleAr: `عميل CRM جديد: ${requesterName}`,
        titleEn: `New CRM Client: ${requesterName}`,
        bodyAr: `${email}`,
        bodyEn: `${email}`,
        targetTab: 'clients',
      });
    }

    appendNotification(db, {
      type: requestType === 'partnership' ? 'partnership' : 'service_request',
      titleAr: `طلب جديد (${siteReq.requestNumber}): ${title}`,
      titleEn: `New Request (${siteReq.requestNumber}): ${title}`,
      bodyAr: `${requesterName} · ${email}`,
      bodyEn: `${requesterName} · ${email}`,
      targetTab: 'unified_requests',
    });
    appendActivityLog(db, email, 'visitor', 'SITE_REQUEST_CREATED', 'site_request', `${siteReq.requestNumber} · ${requestType} · ${title}`, siteReq.id, email);
    const linkedVisitor = linkVisitorToCustomerOnSubmission(db, {
      visitorId: b.visitorId,
      clientId: crmClient.id,
      email,
      country: sanitizeShortText(b.country, 80) || 'Iraq',
      city: sanitizeShortText(b.city, 80) || undefined,
    });
    saveDatabase(db);
    await runSafeExternalSync('requests', [
      syncClientToSupabaseCustomer(stripClientSecrets(crmClient)),
      syncSiteRequestToSupabase(stripSiteRequestSecrets(siteReq)),
      linkedVisitor.consentRecord ? syncConsentRecordToSupabase(linkedVisitor.consentRecord) : Promise.resolve(false),
      linkedVisitor.visitorProfile ? syncVisitorLogAndProfileToSupabase(null, linkedVisitor.visitorProfile) : Promise.resolve(false),
    ]);

    res.status(201).json({
      id: siteReq.id,
      requestNumber: siteReq.requestNumber,
      clientId: crmClient.id,
      proofUploadToken: siteReq.proofUploadToken,
      paymentRequired: siteReq.paymentRequired,
      paymentAmount: siteReq.paymentAmount,
      paymentCurrency: siteReq.paymentCurrency,
      createdAt: siteReq.createdAt,
    });
  }));

  // Public Enabled QR Payment Methods (ZainCash / SuperQi)
  app.get('/api/public/payment-methods', (_req, res) => {
    const db = loadDatabase();
    const enabled = (db.paymentMethods || [])
      .filter((pm) => pm.isEnabled)
      .sort((a, b) => a.displayOrder - b.displayOrder);
    res.json(enabled);
  });

  // Public Order Transfer Receipt Attachment (strictly verified via order-scoped proofUploadToken!)
  app.patch('/api/public/requests/:requestNumber/payment-proof', async (req, res) => {
    if (!checkAuthRateLimit(req, 'payment_proof', 25)) {
      return res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
    }
    const requestNumber = sanitizeShortText(req.params.requestNumber, 60);
    const token = typeof req.body?.proofUploadToken === 'string' ? req.body.proofUploadToken.trim() : '';
    const paymentMethodRaw = sanitizeShortText(req.body?.paymentMethod, 30).toLowerCase();
    const receiptUrl = sanitizeShortText(req.body?.receiptUrl, 260);
    const receiptFileName = sanitizeShortText(req.body?.receiptFileName, 180);
    const senderReference = sanitizeShortText(req.body?.senderReference, 160);

    if (!requestNumber || !token || !receiptUrl.startsWith('/api/files/private/')) {
      return res.status(400).json({ error: 'Valid order number, verification token, and uploaded receipt are required.' });
    }
    if (paymentMethodRaw !== 'zaincash' && paymentMethodRaw !== 'superqi') {
      return res.status(400).json({ error: 'Select either ZainCash or SuperQi payment method.' });
    }

    const db = loadDatabase();
    const target = db.siteRequests.find((r) => r.requestNumber === requestNumber);
    if (!target || !target.proofUploadToken) {
      return res.status(404).json({ error: 'Order record not found.' });
    }

    const expectedBuf = Buffer.from(target.proofUploadToken);
    const actualBuf = Buffer.from(token);
    if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
      return res.status(403).json({ error: 'Invalid order payment verification token.' });
    }

    const now = new Date().toISOString();
    target.paymentRequired = true;
    target.paymentMethod = paymentMethodRaw;
    target.paymentReceiptUrl = receiptUrl;
    target.paymentReceiptFileName = receiptFileName || 'transfer-receipt';
    target.paymentSenderReference = senderReference || undefined;
    target.paymentStatus = 'pending_verification';
    target.updatedAt = now;
    target.history = target.history || [];
    target.history.unshift({
      id: `hist-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      actorUsername: target.contactInfo?.email || target.requesterName || 'client',
      actorRole: 'client',
      action: 'PAYMENT_RECEIPT_UPLOADED',
      note: `Uploaded ${paymentMethodRaw.toUpperCase()} transfer receipt (${receiptFileName || 'receipt'}) — awaiting manual admin confirmation.`,
      timestamp: now,
    });

    appendNotification(db, {
      type: 'payment_receipt',
      titleAr: `إشعار تحويل جديد (${target.requestNumber})`,
      titleEn: `New Payment Receipt (${target.requestNumber})`,
      bodyAr: `${target.requesterName} رفع إثبات دفع عبر ${paymentMethodRaw === 'zaincash' ? 'زين كاش' : 'سوبر كي'} — بانتظار التحقق اليدوي.`,
      bodyEn: `${target.requesterName} uploaded ${paymentMethodRaw} receipt — pending manual review.`,
      targetTab: 'unified_requests',
    });
    if (target.contactInfo?.email) {
      appendClientNotification(db, {
        clientId: target.clientId,
        clientEmail: target.contactInfo.email.toLowerCase(),
        requestId: target.id,
        requestNumber: target.requestNumber,
        kind: 'payment_update',
        titleAr: `تم استلام إثبات التحويل (${target.requestNumber})`,
        titleEn: `Payment Proof Received (${target.requestNumber})`,
        messageAr: `تم استلام إشعار الدفع وهو قيد التحقق اليدوي من الإدارة.`,
        messageEn: `Your transfer receipt was uploaded and is awaiting manual verification.`,
      });
    }
    appendActivityLog(
      db,
      target.contactInfo?.email || target.requesterName,
      'client',
      'PAYMENT_RECEIPT_UPLOADED',
      'site_request',
      `${target.requestNumber} · Uploaded ${paymentMethodRaw} receipt (pending_verification)`,
      target.id,
      target.requesterName
    );
    saveDatabase(db);
    await syncSiteRequestToSupabase(stripSiteRequestSecrets(target));

    res.json({
      ok: true,
      requestNumber: target.requestNumber,
      paymentMethod: target.paymentMethod,
      paymentStatus: target.paymentStatus,
    });
  });

  // Public / Instructor Course Proposal Submission (enters pending_review for Admin approval)
  app.post('/api/public/course-proposals', (req, res) => {
    const b = req.body || {};
    const titleAr = sanitizeShortText(b.titleAr, 180);
    const titleEn = sanitizeShortText(b.titleEn, 180);
    const instructorName = sanitizeShortText(b.instructorName, 120);

    if ((!titleAr && !titleEn) || !instructorName) {
      return res.status(400).json({ error: 'Course title and instructor name are required.' });
    }

    const db = loadDatabase();
    const slugBase = (titleEn || titleAr).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'course';
    const newCourse: CourseItem = {
      id: `crs-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      slug: `${slugBase}-${Date.now().toString(36)}`,
      category: b.category || 'other',
      titleAr: titleAr || titleEn,
      titleEn: titleEn || titleAr,
      shortDescAr: sanitizeShortText(b.shortDescAr || b.shortDescEn, 300),
      shortDescEn: sanitizeShortText(b.shortDescEn || b.shortDescAr, 300),
      descriptionAr: sanitizeShortText(b.descriptionAr || b.shortDescAr, 2000),
      descriptionEn: sanitizeShortText(b.descriptionEn || b.shortDescEn, 2000),
      instructorMemberId: sanitizeShortText(b.instructorMemberId, 80) || undefined,
      instructorNameAr: instructorName,
      instructorNameEn: instructorName,
      levelAr: sanitizeShortText(b.levelAr, 80) || 'تطبيقي',
      levelEn: sanitizeShortText(b.levelEn, 80) || 'Applied',
      durationAr: sanitizeShortText(b.durationAr, 80) || 'حسب الخطة',
      durationEn: sanitizeShortText(b.durationEn, 80) || 'Flexible schedule',
      format: b.format || 'live_online',
      curriculumAr: Array.isArray(b.curriculumAr) ? b.curriculumAr.slice(0, 15).map((x: unknown) => sanitizeShortText(x, 180)) : [],
      curriculumEn: Array.isArray(b.curriculumEn) ? b.curriculumEn.slice(0, 15).map((x: unknown) => sanitizeShortText(x, 180)) : [],
      outcomesAr: [],
      outcomesEn: [],
      priceUSD: b.priceUSD ? Number(b.priceUSD) : null,
      priceIQD: b.priceIQD ? Number(b.priceIQD) : null,
      showPrice: Boolean(b.priceUSD || b.priceIQD),
      allowDirectPurchase: true,
      coverImageUrl: '/assets/systems-erp.jpg',
      certificateIncluded: true,
      approvalStatus: 'pending_review',
      isVisible: false,
      isFeatured: false,
      submittedByExternal: true,
      order: db.courses.length + 1,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    db.courses.unshift(newCourse);
    const propReq = createSiteRequestRecord(db, {
      requestType: 'other',
      requesterName: instructorName,
      contactInfo: {},
      title: `Course Proposal: ${newCourse.titleEn}`,
      details: { courseId: newCourse.id },
      linkedEntityType: 'course_proposal',
      linkedEntityId: newCourse.id,
      actorUsername: instructorName,
    });
    appendNotification(db, {
      type: 'course_proposal',
      titleAr: `مقترح دورة تدريبية بانتظار المراجعة (${propReq.requestNumber})`,
      titleEn: `New Course Proposal Pending Admin Review (${propReq.requestNumber})`,
      bodyAr: `${instructorName}: ${newCourse.titleAr}`,
      bodyEn: `${instructorName}: ${newCourse.titleEn}`,
      targetTab: 'courses',
    });
    saveDatabase(db);
    res.status(201).json({ id: newCourse.id, requestNumber: propReq.requestNumber, status: 'pending_review' });
  });

  // ================= CLIENT PORTAL LOGINS & SELF-SIGNUP DISABLED PER SECURITY POLICY =================
  app.all('/api/client-auth/*', (_req, res) => {
    res.status(410).json({ error: 'Public client account signup and login are disabled.' });
  });
  app.all('/api/client-portal/*', (_req, res) => {
    res.status(410).json({ error: 'Client portal sessions are disabled.' });
  });
  app.all('/api/client-portal', (_req, res) => {
    res.status(410).json({ error: 'Client portal sessions are disabled.' });
  });

  // ================= SMART ADDRESS GEOCODING PROXY, TEAM ACCOUNTS & QR GOOGLE AUTH =================
  app.use(createGeocodeRouter());
  app.use(createTeamAuthRouter());
  app.use(createQrAuthRouter());

  // Legacy team-portal paths disabled; use /api/team/auth/* and /api/team/me instead.
  app.all('/api/team-auth/*', (_req, res) => {
    res.status(410).json({ error: 'Legacy team auth endpoint removed. Use /api/team/auth/*.' });
  });
  app.all('/api/team-portal/*', (_req, res) => {
    res.status(410).json({ error: 'Legacy team portal endpoint removed. Use /api/team/me.' });
  });
  app.all('/api/team-portal', (_req, res) => {
    res.status(410).json({ error: 'Legacy team portal endpoint removed. Use /api/team/me.' });
  });

  // ================= AUTH API (SUPABASE AUTH SINGLE SUPER_ADMIN) =================
  app.get('/api/auth/status', async (_req, res) => {
    const hasSuperAdmin = await hasSupabaseAdminUsers();
    res.json({
      authProvider: 'supabase',
      singleAdminOnly: true,
      hasSuperAdmin,
      isClaimed: true,
      canClaimFirstRun: false,
      hasEnvMasterPasscode: false,
      sessionIdleMinutes: Math.round(ADMIN_SESSION_IDLE_MS / 60000),
    });
  });

  // Public admin creation/claim is permanently disabled in all environments.
  app.all('/api/auth/claim-admin', (_req, res) => {
    return res.status(410).json({
      error: 'Public administrator creation is disabled. Only the sole Supabase SUPER_ADMIN account is authorized.',
    });
  });

  app.post('/api/auth/login', async (req, res) => {
    if (!checkAuthRateLimit(req, 'admin_login', 20)) {
      return res.status(429).json({ error: 'Too many login attempts. Please wait before trying again.' });
    }

    const username = normalizeUsername(req.body?.username ?? '');
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const retryAfterSec = checkLoginLockout(req, username || 'invalid');
    if (retryAfterSec !== null) {
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: 'Too many failed login attempts. Account sign-in is temporarily locked.',
        retryAfterSeconds: retryAfterSec,
      });
    }

    if (!isValidUsername(username) || !password) {
      const lockedSec = recordLoginFailure(req, username || 'invalid');
      if (lockedSec !== null) {
        res.setHeader('Retry-After', String(lockedSec));
        return res.status(429).json({
          error: 'Too many failed login attempts. Account sign-in is temporarily locked.',
          retryAfterSeconds: lockedSec,
        });
      }
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const supaAdmin = await authenticateAdminByUsernameWithSupabase({
      username,
      password,
    });

    if (!supaAdmin.authenticated || supaAdmin.role !== 'super_admin' || !supaAdmin.supabaseUserId) {
      if (supaAdmin.statusCode === 503) {
        return res.status(503).json({
          error: supaAdmin.error || 'Supabase authentication is not configured on the server.',
        });
      }
      const lockedSec = recordLoginFailure(req, username);
      if (lockedSec !== null) {
        res.setHeader('Retry-After', String(lockedSec));
        return res.status(429).json({
          error: 'Too many failed login attempts. Account sign-in is temporarily locked.',
          retryAfterSeconds: lockedSec,
        });
      }
      return res.status(supaAdmin.statusCode || 401).json({
        error: supaAdmin.error || 'Invalid username or password.',
      });
    }

    clearLoginLockout(req, username);
    const resolvedUsername = supaAdmin.username || username;
    const displayName = supaAdmin.displayName || 'ABRAZ Super Administrator';

    const session = await createAdminSession({
      supabaseUserId: supaAdmin.supabaseUserId,
      username: resolvedUsername,
      displayName,
      ipAddress: req.ip,
      userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '',
    });

    const db = loadDatabase();
    appendActivityLog(
      db,
      resolvedUsername,
      'super_admin',
      'ADMIN_LOGIN',
      'auth',
      `Authenticated sole SUPER_ADMIN (${resolvedUsername}) via Supabase Auth.`,
      supaAdmin.supabaseUserId,
      resolvedUsername
    );
    saveDatabase(db);

    return res.json({
      token: session.token,
      expiresAt: session.expiresAt,
      user: {
        id: supaAdmin.supabaseUserId,
        username: resolvedUsername,
        displayName,
        role: 'super_admin',
      },
    });
  });

  app.post('/api/auth/logout', async (req, res) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (token) {
      const revoked = await revokeAdminSessionToken(token);
      if (revoked.supabaseUserId) {
        const db = loadDatabase();
        appendActivityLog(
          db,
          'super_admin',
          'super_admin',
          'ADMIN_LOGOUT',
          'auth',
          'Administrator signed out and revoked session.',
          revoked.supabaseUserId,
          'abraz'
        );
        saveDatabase(db);
      }
    }
    res.json({ ok: true });
  });

  app.post('/api/auth/forgot-password', async (req, res) => {
    if (!checkAuthRateLimit(req, 'admin_forgot', 5, 15 * 60 * 1000)) {
      return res.status(429).json({ error: 'Too many password reset requests. Please try again later.' });
    }
    const username = normalizeUsername(req.body?.username ?? req.body?.identifier ?? '');
    if (!isValidUsername(username)) {
      return res.status(400).json({ error: 'Enter your valid administrator username.' });
    }

    const redirectTo = `${resolvePortalRedirectUrl(req, '/admin')}?recovery=1`;
    const result = await sendAdminPasswordResetByUsername({ username, redirectTo });
    if (!result.configured) {
      return res.status(503).json({ error: 'Supabase password recovery is not configured on the server.' });
    }
    res.json({ ok: true, sent: true });
  });

  app.post('/api/auth/update-password', async (req, res) => {
    if (!checkAuthRateLimit(req, 'admin_update_pwd', 10)) {
      return res.status(429).json({ error: 'Too many password update attempts. Please try again later.' });
    }
    const accessToken = typeof req.body?.accessToken === 'string' ? req.body.accessToken.trim() : '';
    const tokenHash = typeof req.body?.tokenHash === 'string' ? req.body.tokenHash.trim() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if ((!accessToken && !tokenHash) || newPassword.length < 8) {
      return res.status(400).json({ error: 'Recovery token and a password of at least 8 characters are required.' });
    }

    const result = await updateAdminPasswordWithSupabaseToken({
      accessToken: accessToken || undefined,
      tokenHash: tokenHash || undefined,
      newPassword,
    });
    if (!result.ok || !result.supabaseUserId || result.role !== 'super_admin') {
      return res.status(403).json({ error: result.error || 'Could not reset administrator password.' });
    }

    const resolvedUsername = result.username || 'abraz';
    const displayName = result.displayName || 'ABRAZ Super Administrator';
    const session = await createAdminSession({
      supabaseUserId: result.supabaseUserId,
      username: resolvedUsername,
      displayName,
      ipAddress: req.ip,
      userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '',
    });

    const db = loadDatabase();
    appendActivityLog(
      db,
      resolvedUsername,
      'super_admin',
      'ADMIN_PASSWORD_RESET',
      'auth',
      `Sole SUPER_ADMIN (${resolvedUsername}) reset password via Supabase recovery.`,
      result.supabaseUserId,
      resolvedUsername
    );
    saveDatabase(db);

    res.json({
      ok: true,
      token: session.token,
      expiresAt: session.expiresAt,
      user: {
        id: result.supabaseUserId,
        username: resolvedUsername,
        displayName,
        role: 'super_admin',
      },
    });
  });

  app.get('/api/auth/me', requireAuth(), (req: AuthenticatedRequest, res) => {
    const s = req.adminSession!;
    res.json({
      expiresAt: new Date(s.exp).toISOString(),
      user: {
        id: s.supabaseUserId,
        userId: s.userId,
        username: s.username,
        displayName: s.displayName,
        role: s.role,
      },
    });
  });

  // ================= PROTECTED ADMIN API =================
  app.get('/api/admin/overview', requireAuth(), async (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.adminSession!;
    const role = session.role;
    const can = (scope: string) => hasPermission(role, scope);

    let mergedClients = can('requests') ? db.clients.map(stripClientSecrets) : [];
    let mergedVisitorProfiles: VisitorProfileSummary[] = can('requests') ? (db.visitorProfiles || []) : [];
    let mergedConsentRecords: CookieConsentPreferences[] = can('requests') ? (db.consentRecords || []) : [];
    let mergedVisitorLogs: VisitorLogRecord[] = can('requests') ? (db.visitorLogs || []) : [];
    let mergedPushSubscriptions: PushSubscriptionRecord[] = can('requests') ? (db.pushSubscriptions || []) : [];

    if (can('requests')) {
      const [supaClients, supaTelemetry] = await Promise.all([
        fetchAllSupabaseClients(),
        fetchSupabaseVisitorsConsentAndPush(),
      ]);

      if (supaClients.length > 0) {
        const byEmail = new Map<string, ClientAccountPublic>();
        for (const c of mergedClients) byEmail.set(c.email.toLowerCase(), c);
        for (const sc of supaClients) {
          if (!byEmail.has(sc.email.toLowerCase())) byEmail.set(sc.email.toLowerCase(), sc);
        }
        mergedClients = Array.from(byEmail.values());
      }

      if (supaTelemetry.visitorProfiles.length > 0) {
        const vpMap = new Map<string, VisitorProfileSummary>();
        for (const vp of mergedVisitorProfiles) vpMap.set(vp.visitorId, vp);
        for (const svp of supaTelemetry.visitorProfiles) {
          if (!vpMap.has(svp.visitorId)) vpMap.set(svp.visitorId, svp);
        }
        mergedVisitorProfiles = Array.from(vpMap.values());
      }

      if (supaTelemetry.consentRecords.length > 0) {
        const crMap = new Map<string, CookieConsentPreferences>();
        for (const cr of mergedConsentRecords) crMap.set(cr.visitorId, cr);
        for (const scr of supaTelemetry.consentRecords) {
          if (!crMap.has(scr.visitorId)) crMap.set(scr.visitorId, scr);
        }
        mergedConsentRecords = Array.from(crMap.values());
      }

      if (supaTelemetry.visitorLogs.length > 0) {
        const logKeys = new Set(mergedVisitorLogs.map((l) => `${l.visitorId}:${l.visitedAt}:${l.pagePath}`));
        for (const sl of supaTelemetry.visitorLogs) {
          const k = `${sl.visitorId}:${sl.visitedAt}:${sl.pagePath}`;
          if (!logKeys.has(k)) {
            mergedVisitorLogs.push(sl);
            logKeys.add(k);
          }
        }
      }

      if (supaTelemetry.pushSubscriptions.length > 0) {
        const pushMap = new Map<string, PushSubscriptionRecord>();
        for (const ps of mergedPushSubscriptions) pushMap.set(ps.subscriptionId, ps);
        for (const sps of supaTelemetry.pushSubscriptions) {
          if (!pushMap.has(sps.subscriptionId)) pushMap.set(sps.subscriptionId, sps);
        }
        mergedPushSubscriptions = Array.from(pushMap.values());
      }
    }

    res.json({
      role,
      company: db.company,
      homepage: db.homepage,
      services: db.services,
      systems: db.systems,
      portfolio: db.portfolio,
      pricingPackages: db.pricingPackages,
      pricingSettings: db.pricingSettings,
      team: db.team,
      teamWorks: db.teamWorks || [],
      courses: db.courses,
      courseEnrollments: db.courseEnrollments,
      libraryCategories: db.libraryCategories,
      libraryItems: db.libraryItems,
      recruitmentApplications: db.recruitmentApplications,
      serviceRequests: db.serviceRequests,
      siteRequests: db.siteRequests.map(stripSiteRequestSecrets),
      paymentMethods: db.paymentMethods,
      clients: mergedClients,
      visitorProfiles: mergedVisitorProfiles.slice(0, 500),
      visitorLogs: mergedVisitorLogs.slice(0, 500),
      pushSubscriptions: mergedPushSubscriptions,
      consentRecords: mergedConsentRecords.slice(0, 500),
      consentHistory: (db.consentHistory || []).slice(0, 500),
      privacyRequests: db.privacyRequests || [],
      socialPlatforms: db.socialPlatforms || [],
      contentSocialLinks: db.contentSocialLinks || [],
      dynamicForms: db.dynamicForms || {},
      documentTemplate: db.documentTemplate,
      brandSettings: db.brandSettings,
      documents: db.documents || [],
      documentTemplates: db.documentTemplates || [],
      documentRevisions: (db.documentRevisions || []).slice(0, 200),
      documentSettings: db.documentSettings,
      rbacRoles: db.rbacRoles || [],
      cookieBannerConfig: db.cookieBannerConfig,
      contactMessages: db.contactMessages,
      testimonials: db.testimonials,
      portfolioClients: db.portfolioClients || [],
      brandIdentities: db.brandIdentities || [],
      portfolioAssets: db.portfolioAssets || [],
      serviceCategories: db.serviceCategories || [],
      methodologyStages: db.methodologyStages || [],
      contentCategories: db.contentCategories || [],
      articles: db.articles || [],
      digitalProducts: db.digitalProducts || [],
      dataAuditLogs: (db.dataAuditLogs || []).slice(0, 200),
      corporateExperience: normalizeCorporateExperience(db.corporateExperience),
      adminUsers: await fetchSingleSuperAdminSummary(),
      activityLogs: db.activityLogs,
      notifications: db.notifications,
      analytics: db.analytics,
      storageStats: getStorageStats(),
    });
  });

  // Register Branding & Identity + Document Management / PDF Export routes
  registerBrandingAndDocumentRoutes(app);

  // Register Portfolio, Projects, Partners & Brand Identity Library CMS routes
  registerPortfolioSystemRoutes(app);

  // Register Business Data Architecture, Methodology, Rich Services, Insights & Governance routes
  registerArchitectureRoutes(app);

  // Register Centralized Content Social & External Links routes
  registerContentSocialLinksRoutes(app);

  // Protected private file download/view (with HTTP Range audio/video support)
  app.get('/api/files/private/:filename', requireAuth(), (req: AuthenticatedRequest, res) => {
    const filePath = resolveSafeStorageFile(req.params.filename, true);
    if (!filePath) return res.status(404).json({ error: 'Private file not found.' });
    sendFileWithRangeSupport(req, res, filePath, undefined, req.query.download === '1');
  });

  // Admin file upload (public or private storage + Supabase bucket mirror when configured)
  app.post('/api/admin/upload', requireAuth(), async (req: AuthenticatedRequest, res) => {
    try {
      const fileName = sanitizeShortText(req.body?.fileName, 180);
      const mimeType = sanitizeShortText(req.body?.mimeType, 120);
      const base64Data = typeof req.body?.base64Data === 'string' ? req.body.base64Data : '';
      const isPrivate = Boolean(req.body?.isPrivate);
      const bucketHint = sanitizeShortText(req.body?.bucket, 40);

      const saved = saveValidatedBase64Upload({ fileName, mimeType, base64Data, isPrivate });
      const buf = readStoredFileBuffer(saved.fileUrl);
      let supabaseStorage: { uploaded: boolean; bucket?: string; path?: string } = { uploaded: false };
      if (buf) {
        const targetBucket =
          bucketHint === 'payment-qrs'
            ? 'payment-qrs'
            : bucketHint === 'team-avatars'
            ? 'team-avatars'
            : bucketHint === 'project-assets'
            ? 'project-assets'
            : bucketHint === 'team-resumes'
            ? 'team-resumes'
            : isPrivate
            ? 'company-documents'
            : 'project-assets';
        supabaseStorage = await uploadFileToSupabaseStorage({
          bucket: targetBucket,
          objectPath: saved.storedFileName,
          mimeType: saved.mimeType,
          buffer: buf,
        });
      }

      const db = loadDatabase();
      appendActivityLog(
        db,
        req.adminSession!.email,
        req.adminSession!.role,
        'FILE_UPLOADED',
        'storage',
        `Uploaded ${fileName} (${isPrivate ? 'private' : 'public'})`
      );
      saveDatabase(db);
      res.status(201).json({ ...saved, supabaseStorage });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Upload rejected.' });
    }
  });

  app.put('/api/admin/company', requireAuth('content'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    db.company = req.body;
    appendActivityLog(db, req.adminSession!.email, req.adminSession!.role, 'COMPANY_UPDATED', 'company', 'Updated corporate identity, contact & SEO settings.');
    saveDatabase(db);
    res.json(db.company);
  });

  app.put('/api/admin/homepage', requireAuth('content'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    db.homepage = req.body;
    appendActivityLog(db, req.adminSession!.email, req.adminSession!.role, 'HOMEPAGE_UPDATED', 'homepage', 'Updated homepage sections & copy.');
    saveDatabase(db);
    res.json(db.homepage);
  });

  app.put('/api/admin/services', requireAuth('services'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    if (!Array.isArray(req.body)) return res.status(400).json({ error: 'Expected array of services.' });
    db.services = req.body;
    appendActivityLog(db, req.adminSession!.email, req.adminSession!.role, 'SERVICES_UPDATED', 'services', `Saved ${db.services.length} services.`);
    saveDatabase(db);
    res.json(db.services);
  });

  app.put('/api/admin/systems', requireAuth('systems'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    if (!Array.isArray(req.body)) return res.status(400).json({ error: 'Expected array of systems.' });
    db.systems = req.body;
    appendActivityLog(db, req.adminSession!.email, req.adminSession!.role, 'SYSTEMS_UPDATED', 'systems', `Saved ${db.systems.length} systems.`);
    saveDatabase(db);
    res.json(db.systems);
  });

  app.put('/api/admin/portfolio', requireAuth('portfolio'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    if (!Array.isArray(req.body)) return res.status(400).json({ error: 'Expected array of portfolio projects.' });
    db.portfolio = req.body;
    appendActivityLog(db, req.adminSession!.email, req.adminSession!.role, 'PORTFOLIO_UPDATED', 'portfolio', `Saved ${db.portfolio.length} portfolio projects.`);
    saveDatabase(db);
    res.json(db.portfolio);
  });

  app.put('/api/admin/pricing', requireAuth('pricing'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    if (req.body.pricingPackages) db.pricingPackages = req.body.pricingPackages;
    if (req.body.pricingSettings) db.pricingSettings = req.body.pricingSettings;
    appendActivityLog(db, req.adminSession!.email, req.adminSession!.role, 'PRICING_UPDATED', 'pricing', 'Updated pricing packages & currency controls.');
    saveDatabase(db);
    res.json({ pricingPackages: db.pricingPackages, pricingSettings: db.pricingSettings });
  });

  app.put('/api/admin/team', requireAuth('team'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    if (!Array.isArray(req.body)) return res.status(400).json({ error: 'Expected array of team members.' });
    db.team = req.body;
    appendActivityLog(db, req.adminSession!.email, req.adminSession!.role, 'TEAM_UPDATED', 'team', `Saved ${db.team.length} team profiles.`);
    saveDatabase(db);
    res.json(db.team);
  });

  app.put('/api/admin/team-works', requireAuth('team'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    if (!Array.isArray(req.body)) return res.status(400).json({ error: 'Expected array of team works.' });
    db.teamWorks = req.body;
    appendActivityLog(db, req.adminSession!.email, req.adminSession!.role, 'TEAM_WORKS_UPDATED', 'team_works', `Saved ${db.teamWorks.length} team work/achievement records.`, undefined, adminActor(req));
    saveDatabase(db);
    res.json(db.teamWorks);
  });

  // Team member portal accounts permanently disabled
  app.all('/api/admin/team-accounts*', (_req, res) => {
    res.status(410).json({ error: 'Team member login accounts are permanently disabled.' });
  });

  // Centralized Requests Management API (All Forms & Orders)
  app.get('/api/admin/requests', requireAuth('requests'), (_req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    res.json(db.siteRequests.map(stripSiteRequestSecrets));
  });

  app.patch('/api/admin/requests/:id', requireAuth('requests'), async (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = db.siteRequests.findIndex((r) => r.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Request not found.' });

    const current = db.siteRequests[idx];
    const b = req.body || {};
    const now = new Date().toISOString();
    const prevStatus = current.status;
    const nextStatus =
      typeof b.status === 'string' && VALID_SITE_REQUEST_STATUSES.has(b.status as SiteRequestStatus)
        ? (b.status as SiteRequestStatus)
        : current.status;

    current.status = nextStatus;
    if (typeof b.adminNotes === 'string') {
      current.adminNotes = b.adminNotes.slice(0, 2500);
    }
    if (typeof b.isArchived === 'boolean') {
      current.isArchived = b.isArchived;
    }
    if (Object.prototype.hasOwnProperty.call(b, 'assignedMemberId')) {
      const mid = typeof b.assignedMemberId === 'string' ? b.assignedMemberId.trim() : '';
      const matched = mid ? db.team.find((t) => t.id === mid) : undefined;
      current.assignedMemberId = matched ? matched.id : undefined;
      current.assignedMemberName = matched ? matched.nameAr || matched.nameEn : undefined;
    }
    current.updatedAt = now;
    current.history = current.history || [];
    current.history.unshift({
      id: `hist-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      actorUsername: adminActor(req),
      actorRole: req.adminSession!.role,
      action: prevStatus !== nextStatus ? 'STATUS_CHANGED' : 'REQUEST_UPDATED',
      fromStatus: prevStatus,
      toStatus: nextStatus,
      note:
        typeof b.note === 'string' && b.note.trim()
          ? b.note.slice(0, 400)
          : `Status ${prevStatus} -> ${nextStatus}${current.assignedMemberName ? ` · Assigned: ${current.assignedMemberName}` : ''}`,
      timestamp: now,
    });

    syncLegacyStatusFromSiteRequest(db, current, nextStatus);
    if (prevStatus !== nextStatus && current.contactInfo?.email) {
      appendClientNotification(db, {
        clientId: current.clientId,
        clientEmail: current.contactInfo.email.toLowerCase(),
        requestId: current.id,
        requestNumber: current.requestNumber,
        kind: nextStatus === 'completed' ? 'order_completion' : 'order_status',
        titleAr: `تحديث حالة الطلب (${current.requestNumber})`,
        titleEn: `Request Status Updated (${current.requestNumber})`,
        messageAr: `أصبحت حالة طلبك "${current.title}" الآن: ${nextStatus}`,
        messageEn: `Your request "${current.title}" status is now: ${nextStatus}`,
      });
    }
    appendActivityLog(
      db,
      req.adminSession!.email,
      req.adminSession!.role,
      'SITE_REQUEST_UPDATED',
      'site_request',
      `${current.requestNumber} (${prevStatus} -> ${nextStatus})`,
      current.id,
      adminActor(req)
    );
    saveDatabase(db);
    await syncSiteRequestToSupabase(stripSiteRequestSecrets(current));
    res.json(stripSiteRequestSecrets(current));
  });

  app.delete('/api/admin/requests/:id', requireAuth('requests'), (req: AuthenticatedRequest, res) => {
    if (req.adminSession!.role !== 'super_admin' && req.adminSession!.role !== 'requests_manager') {
      return res.status(403).json({ error: 'Only administrators or requests managers can delete requests.' });
    }
    const db = loadDatabase();
    const target = db.siteRequests.find((r) => r.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'Request not found.' });

    for (const att of target.attachments || []) {
      deleteStoredFileByUrl(att.url);
    }
    if (target.paymentReceiptUrl) {
      deleteStoredFileByUrl(target.paymentReceiptUrl);
    }

    db.siteRequests = db.siteRequests.filter((r) => r.id !== req.params.id);
    appendActivityLog(
      db,
      req.adminSession!.email,
      req.adminSession!.role,
      'SITE_REQUEST_DELETED',
      'site_request',
      `Deleted request ${target.requestNumber} (${target.requesterName})`,
      target.id,
      adminActor(req)
    );
    saveDatabase(db);
    res.json({ ok: true });
  });

  // Admin QR Payment Settings (ZainCash & SuperQi) + Manual Payment Verification
  app.put('/api/admin/payment-methods', requireAuth('payments'), async (req: AuthenticatedRequest, res) => {
    const incoming = Array.isArray(req.body) ? (req.body as Partial<PaymentMethodConfig>[]) : null;
    if (!incoming) return res.status(400).json({ error: 'Expected array of payment methods.' });

    const db = loadDatabase();
    const currentByCode = new Map((db.paymentMethods || createDefaultPaymentMethods()).map((pm) => [pm.code, pm]));
    const now = new Date().toISOString();
    const updatedList: PaymentMethodConfig[] = [];

    for (const code of ['zaincash', 'superqi'] as PaymentMethodCode[]) {
      const existing = currentByCode.get(code) || createDefaultPaymentMethods().find((p) => p.code === code)!;
      const patch = incoming.find((item) => item.code === code) || {};
      const nextQr = typeof patch.qrImageUrl === 'string' ? patch.qrImageUrl.trim().slice(0, 300) : existing.qrImageUrl;
      if (existing.qrImageUrl && existing.qrImageUrl !== nextQr && existing.qrImageUrl.startsWith('/api/files/')) {
        deleteStoredFileByUrl(existing.qrImageUrl);
      }
      const savedItem: PaymentMethodConfig = {
        id: existing.id,
        code,
        titleAr: sanitizeShortText(patch.titleAr, 120) || existing.titleAr,
        titleEn: sanitizeShortText(patch.titleEn, 120) || existing.titleEn,
        isEnabled: typeof patch.isEnabled === 'boolean' ? patch.isEnabled : existing.isEnabled,
        qrImageUrl: nextQr || '',
        accountHolderName: sanitizeShortText(patch.accountHolderName, 160),
        walletNumber: sanitizeShortText(patch.walletNumber, 80),
        instructionsAr: sanitizeShortText(patch.instructionsAr, 600),
        instructionsEn: sanitizeShortText(patch.instructionsEn, 600),
        displayOrder: Number(patch.displayOrder) || existing.displayOrder || (code === 'zaincash' ? 1 : 2),
        updatedAt: now,
      };
      updatedList.push(savedItem);
    }

    db.paymentMethods = updatedList.sort((a, b) => a.displayOrder - b.displayOrder);
    appendActivityLog(
      db,
      req.adminSession!.email,
      req.adminSession!.role,
      'PAYMENT_SETTINGS_UPDATED',
      'payment_method',
      `Updated QR payment settings (${db.paymentMethods.map((p) => `${p.code}:${p.isEnabled ? 'ON' : 'OFF'}`).join(', ')})`,
      undefined,
      adminActor(req)
    );
    saveDatabase(db);
    await Promise.all(db.paymentMethods.map((pm) => syncPaymentMethodToSupabase(pm)));
    res.json(db.paymentMethods);
  });

  app.patch('/api/admin/requests/:id/payment', requireAuth('payments'), async (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const target = db.siteRequests.find((r) => r.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'Order/request not found.' });

    const nextPaymentStatus = sanitizeShortText(req.body?.paymentStatus, 40) as PaymentStatus;
    if (!VALID_PAYMENT_STATUSES.has(nextPaymentStatus)) {
      return res.status(400).json({ error: 'Invalid payment status.' });
    }
    const paymentNotes = typeof req.body?.paymentNotes === 'string' ? req.body.paymentNotes.slice(0, 1200) : target.paymentNotes || '';
    const prevPay = target.paymentStatus;
    const now = new Date().toISOString();

    target.paymentStatus = nextPaymentStatus;
    target.paymentNotes = paymentNotes;
    target.paymentReviewedBy = adminActor(req);
    target.paymentReviewedAt = now;
    target.updatedAt = now;
    target.history = target.history || [];
    target.history.unshift({
      id: `hist-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      actorUsername: adminActor(req),
      actorRole: req.adminSession!.role,
      action: 'PAYMENT_STATUS_UPDATED',
      note: `Payment verification: ${prevPay} -> ${nextPaymentStatus}${paymentNotes ? ` · ${paymentNotes}` : ''}`,
      timestamp: now,
    });

    syncCourseEnrollmentPaymentStatus(db, target, nextPaymentStatus);
    if (prevPay !== nextPaymentStatus && target.contactInfo?.email) {
      appendClientNotification(db, {
        clientId: target.clientId,
        clientEmail: target.contactInfo.email.toLowerCase(),
        requestId: target.id,
        requestNumber: target.requestNumber,
        kind: 'payment_update',
        titleAr: `تحديث حالة الدفع (${target.requestNumber})`,
        titleEn: `Payment Status Updated (${target.requestNumber})`,
        messageAr: `حالة الدفع لطلبك أصبحت: ${nextPaymentStatus}`,
        messageEn: `Payment status for your order is now: ${nextPaymentStatus}`,
      });
    }
    appendActivityLog(
      db,
      req.adminSession!.email,
      req.adminSession!.role,
      nextPaymentStatus === 'paid' ? 'PAYMENT_CONFIRMED' : 'PAYMENT_STATUS_UPDATED',
      'site_request',
      `${target.requestNumber} payment ${prevPay} -> ${nextPaymentStatus}`,
      target.id,
      adminActor(req)
    );
    saveDatabase(db);
    await syncSiteRequestToSupabase(stripSiteRequestSecrets(target));
    res.json(stripSiteRequestSecrets(target));
  });

  // Admin Courses & Course Enrollments CRUD
  app.put('/api/admin/courses', requireAuth('content'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    if (!Array.isArray(req.body)) return res.status(400).json({ error: 'Expected array of courses.' });
    db.courses = req.body;
    appendActivityLog(db, req.adminSession!.email, req.adminSession!.role, 'COURSES_UPDATED', 'courses', `Saved ${db.courses.length} courses.`);
    saveDatabase(db);
    res.json(db.courses);
  });

  app.patch('/api/admin/course-enrollments/:id', requireAuth('requests'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = db.courseEnrollments.findIndex((e) => e.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Enrollment record not found.' });
    db.courseEnrollments[idx] = { ...db.courseEnrollments[idx], ...req.body };
    saveDatabase(db);
    res.json(db.courseEnrollments[idx]);
  });

  app.delete('/api/admin/course-enrollments/:id', requireAuth('requests'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    db.courseEnrollments = db.courseEnrollments.filter((e) => e.id !== req.params.id);
    saveDatabase(db);
    res.json({ ok: true });
  });

  app.put('/api/admin/library', requireAuth('library'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    if (!Array.isArray(req.body)) return res.status(400).json({ error: 'Expected array of library items.' });
    // If an item was approved & set to public while its file is still in /api/files/private/, promote it safely to /api/files/public/
    const updatedItems = (req.body as LibraryItem[]).map((item) => {
      if (
        item.approvalStatus === 'approved' &&
        item.accessLevel === 'public' &&
        item.fileUrl.startsWith('/api/files/private/')
      ) {
        const fname = item.fileUrl.replace('/api/files/private/', '');
        const privPath = resolveSafeStorageFile(fname, true);
        if (privPath) {
          const pubPath = path.resolve(path.dirname(path.dirname(privPath)), 'public', path.basename(privPath));
          fs.copyFileSync(privPath, pubPath);
          fs.unlinkSync(privPath);
          return { ...item, fileUrl: `/api/files/public/${path.basename(privPath)}` };
        }
      }
      return item;
    });
    db.libraryItems = updatedItems;
    appendActivityLog(db, req.adminSession!.email, req.adminSession!.role, 'LIBRARY_UPDATED', 'library', `Saved ${db.libraryItems.length} library items.`);
    saveDatabase(db);
    res.json(db.libraryItems);
  });

  app.delete('/api/admin/library/:id', requireAuth('library'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const target = db.libraryItems.find((i) => i.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'Item not found.' });
    deleteStoredFileByUrl(target.fileUrl);
    db.libraryItems = db.libraryItems.filter((i) => i.id !== req.params.id);
    appendActivityLog(db, req.adminSession!.email, req.adminSession!.role, 'LIBRARY_DELETED', 'library', `Deleted ${target.titleEn}`, target.id);
    saveDatabase(db);
    res.json({ ok: true });
  });

  app.put('/api/admin/library-categories', requireAuth('library'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    if (!Array.isArray(req.body)) return res.status(400).json({ error: 'Expected array of categories.' });
    db.libraryCategories = req.body;
    appendActivityLog(db, req.adminSession!.email, req.adminSession!.role, 'LIBRARY_CATEGORIES_UPDATED', 'library_category', `Updated ${db.libraryCategories.length} categories.`);
    saveDatabase(db);
    res.json(db.libraryCategories);
  });

  app.patch('/api/admin/recruitment/:id', requireAuth('recruitment'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = db.recruitmentApplications.findIndex((a) => a.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Applicant not found.' });
    db.recruitmentApplications[idx] = { ...db.recruitmentApplications[idx], ...req.body };
    appendActivityLog(
      db,
      req.adminSession!.email,
      req.adminSession!.role,
      'RECRUITMENT_UPDATED',
      'recruitment',
      `Updated applicant ${db.recruitmentApplications[idx].fullNameEn} -> ${db.recruitmentApplications[idx].status}`,
      req.params.id
    );
    saveDatabase(db);
    res.json(db.recruitmentApplications[idx]);
  });

  app.delete('/api/admin/recruitment/:id', requireAuth('recruitment'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const target = db.recruitmentApplications.find((a) => a.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'Not found.' });
    deleteStoredFileByUrl(target.attachments?.cvUrl);
    deleteStoredFileByUrl(target.attachments?.portfolioUrl);
    db.recruitmentApplications = db.recruitmentApplications.filter((a) => a.id !== req.params.id);
    appendActivityLog(db, req.adminSession!.email, req.adminSession!.role, 'RECRUITMENT_DELETED', 'recruitment', `Removed applicant ${target.fullNameEn}`, target.id);
    saveDatabase(db);
    res.json({ ok: true });
  });

  app.patch('/api/admin/service-requests/:id', requireAuth('requests'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = db.serviceRequests.findIndex((r) => r.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Request not found.' });
    db.serviceRequests[idx] = { ...db.serviceRequests[idx], ...req.body };
    appendActivityLog(
      db,
      req.adminSession!.email,
      req.adminSession!.role,
      'SERVICE_REQUEST_UPDATED',
      'service_request',
      `Updated request ${req.params.id} -> ${db.serviceRequests[idx].status}`,
      req.params.id
    );
    saveDatabase(db);
    res.json(db.serviceRequests[idx]);
  });

  app.patch('/api/admin/clients/:id', requireAuth('requests'), async (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = db.clients.findIndex((c) => c.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Client not found.' });
    const current = db.clients[idx];
    const b = req.body || {};
    const validSegments = new Set<CrmSegment>(['lead', 'active', 'vip', 'repeat', 'archived']);
    db.clients[idx] = {
      ...current,
      fullName: typeof b.fullName === 'string' && b.fullName.trim() ? sanitizeShortText(b.fullName, 120) : current.fullName,
      companyName: typeof b.companyName === 'string' ? sanitizeShortText(b.companyName, 140) : current.companyName,
      phone: typeof b.phone === 'string' ? sanitizeShortText(b.phone, 50) : current.phone,
      country: typeof b.country === 'string' ? sanitizeShortText(b.country, 80) : current.country,
      city: typeof b.city === 'string' ? sanitizeShortText(b.city, 80) : current.city,
      address: typeof b.address === 'string' ? sanitizeShortText(b.address, 300) : current.address,
      segment: typeof b.segment === 'string' && validSegments.has(b.segment as CrmSegment) ? (b.segment as CrmSegment) : current.segment,
      tags: Array.isArray(b.tags) ? b.tags.slice(0, 20).map((t: unknown) => sanitizeShortText(t, 40)).filter(Boolean) : current.tags,
      isActive: typeof b.isActive === 'boolean' ? b.isActive : current.isActive,
      adminNotes: typeof b.adminNotes === 'string' ? b.adminNotes.slice(0, 2000) : current.adminNotes,
      emailVerified: typeof b.emailVerified === 'boolean' ? b.emailVerified : current.emailVerified,
      verifiedAt:
        typeof b.emailVerified === 'boolean' && b.emailVerified && !current.verifiedAt
          ? new Date().toISOString()
          : current.verifiedAt,
      updatedAt: new Date().toISOString(),
    };
    appendActivityLog(
      db,
      req.adminSession!.email,
      req.adminSession!.role,
      'CLIENT_UPDATED',
      'client',
      `Updated CRM client ${current.email}`,
      current.id,
      adminActor(req)
    );
    saveDatabase(db);
    const safeClient = stripClientSecrets(db.clients[idx]);
    await syncClientToSupabaseCustomer(safeClient);
    res.json(safeClient);
  });

  app.delete('/api/admin/clients/:id/location', requireAuth('requests'), async (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const target = db.clients.find((c) => c.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'Client not found.' });
    target.approximateLocation = null;
    target.updatedAt = new Date().toISOString();
    appendActivityLog(
      db,
      req.adminSession!.email,
      req.adminSession!.role,
      'CLIENT_LOCATION_DELETED',
      'client',
      `Cleared stored location for ${target.email}`,
      target.id,
      adminActor(req)
    );
    saveDatabase(db);
    const safeClient = stripClientSecrets(target);
    await syncClientToSupabaseCustomer(safeClient);
    res.json(safeClient);
  });

  app.delete('/api/admin/clients/:id', requireAuth('requests'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const target = db.clients.find((c) => c.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'Client not found.' });
    db.clients = db.clients.filter((c) => c.id !== req.params.id);
    appendActivityLog(
      db,
      req.adminSession!.email,
      req.adminSession!.role,
      'CLIENT_DELETED',
      'client',
      `Removed client ${target.email}`,
      target.id,
      adminActor(req)
    );
    saveDatabase(db);
    res.json({ ok: true });
  });

  app.patch('/api/admin/contact/:id', requireAuth('contact'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = db.contactMessages.findIndex((m) => m.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Message not found.' });
    db.contactMessages[idx] = { ...db.contactMessages[idx], ...req.body };
    saveDatabase(db);
    res.json(db.contactMessages[idx]);
  });

  app.delete('/api/admin/contact/:id', requireAuth('contact'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    db.contactMessages = db.contactMessages.filter((m) => m.id !== req.params.id);
    saveDatabase(db);
    res.json({ ok: true });
  });

  app.put('/api/admin/testimonials', requireAuth('content'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    if (!Array.isArray(req.body)) return res.status(400).json({ error: 'Expected array.' });
    db.testimonials = req.body;
    saveDatabase(db);
    res.json(db.testimonials);
  });

  // Single-Admin Policy: Creating additional admin or sub-admin accounts is disabled.
  app.post('/api/admin/users', requireAuth('*'), (_req: AuthenticatedRequest, res) => {
    return res.status(403).json({
      error: 'Multi-admin creation is disabled. Only the primary Super Admin account is authorized.',
    });
  });

  app.patch('/api/admin/users/:id', requireAuth('*'), async (req: AuthenticatedRequest, res) => {
    if (req.adminSession!.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only the sole SUPER_ADMIN may update credentials.' });
    }
    if (!isValidUuid(req.params.id) || req.params.id !== req.adminSession!.supabaseUserId) {
      return res.status(403).json({ error: 'You may only update the active authenticated SUPER_ADMIN account.' });
    }

    const nextUsername =
      typeof req.body?.username === 'string' && req.body.username.trim()
        ? normalizeUsername(req.body.username)
        : undefined;
    if (nextUsername !== undefined && !isValidUsername(nextUsername)) {
      return res.status(400).json({ error: 'Invalid username format.' });
    }

    const nextDisplayName =
      typeof req.body?.displayName === 'string' && req.body.displayName.trim()
        ? sanitizeShortText(req.body.displayName, 120)
        : undefined;

    const newPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    if (newPassword && newPassword.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }

    const result = await updatePrimarySuperAdminInSupabase({
      userId: req.adminSession!.supabaseUserId,
      username: nextUsername,
      displayName: nextDisplayName,
      newPassword: newPassword || undefined,
    });
    if (!result.ok || !result.user) {
      return res.status(400).json({ error: result.error || 'Could not update SUPER_ADMIN profile.' });
    }

    const db = loadDatabase();
    appendActivityLog(
      db,
      result.user.username,
      'super_admin',
      'ADMIN_USER_UPDATED',
      'admin_user',
      `Updated sole SUPER_ADMIN "${result.user.username}" in Supabase Auth.`,
      result.user.id,
      result.user.username
    );
    saveDatabase(db);
    res.json(result.user);
  });

  app.delete('/api/admin/users/:id', requireAuth('*'), (_req: AuthenticatedRequest, res) => {
    return res.status(403).json({ error: 'Cannot delete the sole primary Super Admin account.' });
  });

  app.post('/api/admin/notifications/mark-read', requireAuth(), (_req, res) => {
    const db = loadDatabase();
    db.notifications.forEach((n) => {
      n.isRead = true;
    });
    saveDatabase(db);
    res.json({ ok: true });
  });

  // V3 Social Platforms Registry CMS
  app.put('/api/admin/social-platforms', requireAuth('content'), (req: AuthenticatedRequest, res) => {
    if (!Array.isArray(req.body)) return res.status(400).json({ error: 'Expected array of social platforms.' });
    const db = loadDatabase();
    const cleaned: SocialPlatformDefinition[] = [];
    for (let i = 0; i < req.body.length; i++) {
      const item = req.body[i];
      if (!item || typeof item !== 'object') continue;
      const key = sanitizeShortText(item.key || item.nameEn, 40).toLowerCase().replace(/[^a-z0-9_-]/g, '');
      if (!key) continue;
      let customSvg = typeof item.customSvg === 'string' ? item.customSvg.trim() : undefined;
      if (customSvg) {
        const safeSvg = sanitizeSvgMarkup(customSvg);
        if (!safeSvg) {
          return res.status(400).json({ error: `Unsafe SVG markup in platform "${key}".` });
        }
        customSvg = safeSvg;
      }
      cleaned.push({
        id: sanitizeShortText(item.id, 60) || `sp-${key}`,
        key,
        nameAr: sanitizeShortText(item.nameAr, 80) || key,
        nameEn: sanitizeShortText(item.nameEn, 80) || key,
        iconKind: item.iconKind === 'custom_svg' || item.iconKind === 'lucide' ? item.iconKind : 'builtin',
        iconValue: sanitizeShortText(item.iconValue, 60) || 'Globe',
        customSvg,
        baseUrlPrefix: sanitizeShortText(item.baseUrlPrefix, 120) || undefined,
        placeholder: sanitizeShortText(item.placeholder, 160) || undefined,
        defaultLinkType: item.defaultLinkType || 'social',
        isBuiltIn: Boolean(item.isBuiltIn),
        isActive: item.isActive !== false,
        order: typeof item.order === 'number' ? item.order : i + 1,
      });
    }
    db.socialPlatforms = cleaned;
    appendActivityLog(db, req.adminSession!.email, req.adminSession!.role, 'SOCIAL_PLATFORMS_UPDATED', 'social_platforms', `Saved ${cleaned.length} platform definitions.`, undefined, adminActor(req));
    saveDatabase(db);
    res.json(db.socialPlatforms);
  });

  // V3 Dynamic Form Fields CMS
  app.put('/api/admin/dynamic-forms', requireAuth('content'), (req: AuthenticatedRequest, res) => {
    const body = req.body;
    if (!body || typeof body !== 'object') return res.status(400).json({ error: 'Invalid dynamic forms payload.' });
    const db = loadDatabase();
    const now = new Date().toISOString();
    const validIds: DynamicFormId[] = ['service_request', 'contact', 'join_us'];
    for (const fid of validIds) {
      if (body[fid] && typeof body[fid] === 'object') {
        const incoming = body[fid] as DynamicFormConfig;
        const prevVer = db.dynamicForms?.[fid]?.schemaVersion || 1;
        db.dynamicForms[fid] = {
          ...incoming,
          formId: fid,
          schemaVersion: prevVer + 1,
          fields: Array.isArray(incoming.fields) ? incoming.fields : [],
          updatedAt: now,
        };
      }
    }
    appendActivityLog(db, req.adminSession!.email, req.adminSession!.role, 'DYNAMIC_FORMS_UPDATED', 'dynamic_forms', 'Updated dynamic intake form schemas.', undefined, adminActor(req));
    saveDatabase(db);
    res.json(db.dynamicForms);
  });

  // V3 Document Print & Export Template CMS
  app.put('/api/admin/print-template', requireAuth('content'), (req: AuthenticatedRequest, res) => {
    if (!req.body || typeof req.body !== 'object') return res.status(400).json({ error: 'Invalid template payload.' });
    const db = loadDatabase();
    db.documentTemplate = {
      ...db.documentTemplate,
      ...req.body,
      pageSize: 'A4',
      updatedAt: new Date().toISOString(),
    };
    appendActivityLog(db, req.adminSession!.email, req.adminSession!.role, 'PRINT_TEMPLATE_UPDATED', 'print_template', 'Updated official A4 print/PDF report template.', undefined, adminActor(req));
    saveDatabase(db);
    res.json(db.documentTemplate);
  });

  // V3 Governance RBAC Role Definitions (Safeguards sole super_admin perimeter)
  app.put('/api/admin/rbac-roles', requireAuth('*'), (req: AuthenticatedRequest, res) => {
    if (!Array.isArray(req.body)) return res.status(400).json({ error: 'Expected array of RBAC roles.' });
    const db = loadDatabase();
    const nextRoles = (req.body as RbacRoleDefinition[]).map((r) =>
      r.code === 'super_admin' ? { ...r, permissions: ['*'], isSystem: true } : r
    );
    db.rbacRoles = nextRoles;
    appendActivityLog(db, req.adminSession!.email, req.adminSession!.role, 'RBAC_ROLES_UPDATED', 'rbac', `Updated ${nextRoles.length} governance role definitions.`, undefined, adminActor(req));
    saveDatabase(db);
    res.json(db.rbacRoles);
  });

  // V4 Cookie Consent Banner & Policy CMS
  app.put('/api/admin/cookie-banner', requireAuth('content'), (req: AuthenticatedRequest, res) => {
    if (!req.body || typeof req.body !== 'object') return res.status(400).json({ error: 'Invalid cookie banner payload.' });
    const db = loadDatabase();
    const b = req.body;
    db.cookieBannerConfig = {
      ...db.cookieBannerConfig,
      ...b,
      policyVersion: sanitizeShortText(b.policyVersion, 30) || db.cookieBannerConfig.policyVersion,
      expirationDays: Math.max(30, Math.min(365, Number(b.expirationDays) || 180)),
      updatedAt: new Date().toISOString(),
    };
    appendActivityLog(db, req.adminSession!.email, req.adminSession!.role, 'COOKIE_BANNER_UPDATED', 'cookie_banner', `Updated cookie policy CMS (v${db.cookieBannerConfig.policyVersion}).`, undefined, adminActor(req));
    saveDatabase(db);
    res.json(db.cookieBannerConfig);
  });

  // V4 Privacy Data Subject Request Fulfillment
  app.patch('/api/admin/privacy-requests/:id', requireAuth('requests'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const target = (db.privacyRequests || []).find((r) => r.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'Privacy request not found.' });
    const statusRaw = sanitizeShortText(req.body?.status, 30) as PrivacyRequestStatus;
    if (statusRaw === 'pending' || statusRaw === 'in_review' || statusRaw === 'fulfilled' || statusRaw === 'rejected') {
      target.status = statusRaw;
      if (statusRaw === 'fulfilled' || statusRaw === 'rejected') {
        target.resolvedAt = new Date().toISOString();
      }
    }
    if (typeof req.body?.adminNotes === 'string') {
      target.adminNotes = req.body.adminNotes.slice(0, 2000);
    }
    target.updatedAt = new Date().toISOString();
    // When fulfilling a deletion request, clear optional stored visitor telemetry matching visitorId or email
    if (target.requestType === 'deletion' && target.status === 'fulfilled' && req.body?.executeDeletion === true) {
      if (target.visitorId) {
        db.visitorLogs = (db.visitorLogs || []).filter((l) => l.visitorId !== target.visitorId);
        db.visitorProfiles = (db.visitorProfiles || []).filter((v) => v.visitorId !== target.visitorId);
      }
      const em = target.email.toLowerCase();
      db.clients.forEach((c) => {
        if (c.email.toLowerCase() === em) {
          c.approximateLocation = null;
        }
      });
    }
    appendActivityLog(db, req.adminSession!.email, req.adminSession!.role, 'PRIVACY_REQUEST_UPDATED', 'privacy_request', `${target.requestNumber} -> ${target.status}`, target.id, adminActor(req));
    saveDatabase(db);
    res.json(target);
  });

  // Node.js Supabase Connection Diagnostics & Safe Migration Endpoints (Super Admin Only)
  app.get('/api/admin/supabase/status', requireAuth('*'), async (req: AuthenticatedRequest, res) => {
    if (req.adminSession!.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only super_admin can inspect Supabase connection settings.' });
    }
    try {
      const [diagnostics, migrationDryRun] = await Promise.all([
        checkSupabaseNodeDiagnostics(),
        runSupabaseMigration({ apply: false }),
      ]);
      res.json({ diagnostics, migrationDryRun });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Diagnostics failed.' });
    }
  });

  app.post('/api/admin/supabase/migrate', requireAuth('*'), async (req: AuthenticatedRequest, res) => {
    if (req.adminSession!.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only super_admin can execute Supabase data migration.' });
    }
    try {
      const diagnostics = await checkSupabaseNodeDiagnostics();
      if (!diagnostics.hasSecretKey) {
        return res.status(400).json({
          error:
            'SUPABASE_SECRET_KEY is not configured in server environment. Add it in Settings -> Secrets first.',
        });
      }
      if (!diagnostics.schemaReady) {
        return res.status(400).json({
          error:
            'Supabase schema tables are not created yet. Run supabase/migrations/001..005 in Supabase SQL Editor first.',
        });
      }
      const summary = await runSupabaseMigration({ apply: true });
      const db = loadDatabase();
      appendActivityLog(
        db,
        req.adminSession!.email,
        req.adminSession!.role,
        'SUPABASE_MIGRATION_APPLIED',
        'system',
        `Synchronized ${summary.existingRecordsFound.services} services, ${summary.existingRecordsFound.teamProfiles} team, ${summary.existingRecordsFound.libraryItems} library items to Supabase.`
      );
      saveDatabase(db);
      const updatedDiagnostics = await checkSupabaseNodeDiagnostics();
      res.json({ summary, diagnostics: updatedDiagnostics });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Supabase migration failed.' });
    }
  });

  // Centralized API Error Handler (prevents leaking stack traces, SQL, or parser errors to clients)
  app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (res.headersSent) {
      return next(err);
    }
    const maybeErr = err as { status?: number; statusCode?: number; type?: string; message?: string };
    const status = maybeErr?.status || maybeErr?.statusCode || 500;
    if (req.path.startsWith('/api/')) {
      console.error(`[api-error] ${req.method} ${req.path} -> ${status}:`, maybeErr?.message || 'unknown');
      if (maybeErr?.type === 'entity.parse.failed') {
        return res.status(400).json({
          code: 'VALIDATION_ERROR',
          error: 'يرجى التأكد من إكمال جميع الحقول المطلوبة.',
        });
      }
      if (maybeErr?.type === 'entity.too.large') {
        return res.status(413).json({
          code: 'PAYLOAD_TOO_LARGE',
          error: 'حجم البيانات أو الملفات المرفقة أكبر من الحد المسموح به.',
        });
      }
      return res.status(status >= 400 && status < 600 ? status : 500).json({
        code: 'TEMPORARY_FAILURE',
        error: 'تعذر إرسال طلبك حالياً. يرجى المحاولة مرة أخرى.',
      });
    }
    return next(err);
  });

  // ================= VITE / STATIC SERVING =================
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtmlPath = path.join(distDir, 'index.html');
    if (!fs.existsSync(indexHtmlPath)) {
      console.warn(
        `Warning: Production build not found at ${indexHtmlPath}. Run "npm run build" before starting in production.`
      );
    }
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders(res, filePath) {
          const normalized = filePath.replace(/\\/g, '/');
          if (/\/(sw\.js|registerSW\.js|manifest\.webmanifest|offline\.html|index\.html)$/i.test(normalized)) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
          } else if (
            /\/assets\/[^/]+-[a-zA-Z0-9_-]{6,}\.(js|css|woff2?)$/i.test(normalized) ||
            /-v\d+\.(png|webp|svg|jpg|jpeg)$/i.test(normalized)
          ) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (/\.(jpg|jpeg|png|webp|svg|ico)$/i.test(normalized)) {
            res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
          } else {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      if (!fs.existsSync(indexHtmlPath)) {
        return res
          .status(503)
          .send('Frontend build output (dist/index.html) is missing. Run "npm run build" first.');
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtmlPath);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ABRAZ+ Digital Platform listening on http://localhost:${PORT}`);
  });
}

startServer();
