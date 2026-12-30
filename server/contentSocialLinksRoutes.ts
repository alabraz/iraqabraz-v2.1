import crypto from 'crypto';
import type { Express } from 'express';
import { z } from 'zod';
import { loadDatabase, saveDatabase, appendActivityLog } from './store.ts';
import { requireAuth, type AuthenticatedRequest } from './auth.ts';
import { syncContentSocialLinksToSupabase } from './supabase.ts';
import {
  CONTENT_SOCIAL_ENTITY_TYPES,
  contentSocialLinkBatchItemSchema,
  contentSocialLinkInputSchema,
  dedupeContentSocialLinks,
  validateAndNormalizeExternalUrl,
  type ContentSocialEntityType,
  type ContentSocialLinkRecord,
} from '../src/utils/contentSocialLinks.ts';

function isValidEntityType(value: string): value is ContentSocialEntityType {
  return (CONTENT_SOCIAL_ENTITY_TYPES as readonly string[]).includes(value);
}

const reorderSchema = z.object({
  entityType: z.enum(CONTENT_SOCIAL_ENTITY_TYPES),
  entityId: z.string().trim().min(1).max(160),
  orderedIds: z.array(z.string().trim().min(1).max(160)).max(200),
});

export function registerContentSocialLinksRoutes(app: Express): void {
  // Public read: active, protocol-safe links only
  app.get('/api/public/content-social-links', (req, res) => {
    const db = loadDatabase();
    const entityType = typeof req.query.entityType === 'string' ? req.query.entityType.trim() : '';
    const entityId = typeof req.query.entityId === 'string' ? req.query.entityId.trim() : '';

    let items = (db.contentSocialLinks || []).filter(
      (lnk) => lnk.isActive && validateAndNormalizeExternalUrl(lnk.url).valid
    );
    if (entityType) {
      if (!isValidEntityType(entityType)) {
        return res.status(400).json({ error: 'Invalid entityType.' });
      }
      items = items.filter((lnk) => lnk.entityType === entityType);
    }
    if (entityId) {
      items = items.filter((lnk) => lnk.entityId === entityId);
    }
    items.sort((a, b) => a.displayOrder - b.displayOrder);
    return res.json({ items });
  });

  // Admin read: all links including inactive
  app.get('/api/admin/content-social-links', requireAuth('content'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const entityType = typeof req.query.entityType === 'string' ? req.query.entityType.trim() : '';
    const entityId = typeof req.query.entityId === 'string' ? req.query.entityId.trim() : '';

    let items = [...(db.contentSocialLinks || [])];
    if (entityType && isValidEntityType(entityType)) {
      items = items.filter((lnk) => lnk.entityType === entityType);
    }
    if (entityId) {
      items = items.filter((lnk) => lnk.entityId === entityId);
    }
    items.sort((a, b) => a.displayOrder - b.displayOrder);
    return res.json({ items });
  });

  // Admin replace batch for a single entity (prevents duplicates, enforces safe URLs)
  app.put(
    '/api/admin/content-social-links/entity/:entityType/:entityId',
    requireAuth('content'),
    async (req: AuthenticatedRequest, res) => {
      const entityType = String(req.params.entityType || '').trim();
      const entityId = String(req.params.entityId || '').trim().slice(0, 160);
      if (!isValidEntityType(entityType) || !entityId) {
        return res.status(400).json({ error: 'معرف العنصر أو نوعه غير صالح.' });
      }

      const rawList = Array.isArray(req.body?.links) ? req.body.links : null;
      if (!rawList) {
        return res.status(400).json({ error: 'صيغة الروابط غير صالحة.' });
      }

      const parsedItems: Array<z.infer<typeof contentSocialLinkBatchItemSchema>> = [];
      for (const raw of rawList) {
        const parsed = contentSocialLinkBatchItemSchema.safeParse(raw);
        if (!parsed.success) {
          return res.status(400).json({
            error: 'أحد الروابط غير صالح أو يستخدم بروتوكولاً غير آمن.',
          });
        }
        parsedItems.push(parsed.data);
      }

      const deduped = dedupeContentSocialLinks(parsedItems) as typeof parsedItems;
      const now = new Date().toISOString();
      const db = loadDatabase();
      if (!Array.isArray(db.contentSocialLinks)) db.contentSocialLinks = [];

      const existingForEntity = new Map(
        db.contentSocialLinks
          .filter((l) => l.entityType === entityType && l.entityId === entityId)
          .map((l) => [l.id, l])
      );

      const replacements: ContentSocialLinkRecord[] = deduped.map((item, idx) => {
        const prev = item.id ? existingForEntity.get(item.id) : undefined;
        return {
          id: prev?.id || `csl-${Date.now()}-${idx}-${crypto.randomBytes(2).toString('hex')}`,
          entityType,
          entityId,
          platform: item.platform,
          url: item.url,
          label: item.label || '',
          linkKind: item.linkKind || 'social',
          displayOrder: idx,
          isActive: item.isActive !== false,
          createdAt: prev?.createdAt || now,
          updatedAt: now,
        };
      });

      db.contentSocialLinks = [
        ...db.contentSocialLinks.filter(
          (l) => !(l.entityType === entityType && l.entityId === entityId)
        ),
        ...replacements,
      ];

      const actor = req.adminSession?.username || req.adminSession?.email || 'admin';
      appendActivityLog(
        db,
        actor,
        req.adminSession?.role || 'super_admin',
        'CONTENT_SOCIAL_LINKS_UPDATED',
        entityType,
        `Updated ${replacements.length} social/external links for ${entityType}:${entityId}`,
        entityId,
        actor
      );
      saveDatabase(db);
      await syncContentSocialLinksToSupabase(entityType, entityId, replacements);
      return res.json({ items: replacements });
    }
  );

  // Admin create single link
  app.post('/api/admin/content-social-links', requireAuth('content'), async (req: AuthenticatedRequest, res) => {
    const parsed = contentSocialLinkInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'بيانات الرابط غير صالحة أو تستخدم بروتوكولاً غير آمن.' });
    }
    const input = parsed.data;
    const db = loadDatabase();
    if (!Array.isArray(db.contentSocialLinks)) db.contentSocialLinks = [];

    const duplicate = db.contentSocialLinks.find(
      (l) =>
        l.entityType === input.entityType &&
        l.entityId === input.entityId &&
        l.platform === input.platform &&
        l.url.trim().toLowerCase() === input.url.trim().toLowerCase()
    );
    if (duplicate) {
      return res.status(409).json({ error: 'هذا الرابط مضاف مسبقاً لنفس العنصر.' });
    }

    const siblings = db.contentSocialLinks.filter(
      (l) => l.entityType === input.entityType && l.entityId === input.entityId
    );
    const now = new Date().toISOString();
    const record: ContentSocialLinkRecord = {
      id: `csl-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      entityType: input.entityType,
      entityId: input.entityId,
      platform: input.platform,
      url: input.url,
      label: input.label || '',
      linkKind: input.linkKind || 'social',
      displayOrder: siblings.length,
      isActive: input.isActive !== false,
      createdAt: now,
      updatedAt: now,
    };
    db.contentSocialLinks.push(record);
    const actor = req.adminSession?.username || req.adminSession?.email || 'admin';
    appendActivityLog(
      db,
      actor,
      req.adminSession?.role || 'super_admin',
      'CONTENT_SOCIAL_LINK_CREATED',
      input.entityType,
      `Added ${input.platform} link to ${input.entityType}:${input.entityId}`,
      record.id,
      actor
    );
    saveDatabase(db);
    await syncContentSocialLinksToSupabase(
      input.entityType,
      input.entityId,
      db.contentSocialLinks.filter(
        (l) => l.entityType === input.entityType && l.entityId === input.entityId
      )
    );
    return res.status(201).json({ item: record });
  });

  // Admin update single link
  app.patch(
    '/api/admin/content-social-links/:id',
    requireAuth('content'),
    async (req: AuthenticatedRequest, res) => {
      const id = String(req.params.id || '').trim();
      const db = loadDatabase();
      if (!Array.isArray(db.contentSocialLinks)) db.contentSocialLinks = [];
      const idx = db.contentSocialLinks.findIndex((l) => l.id === id);
      if (idx < 0) return res.status(404).json({ error: 'الرابط غير موجود.' });

      const current = db.contentSocialLinks[idx];
      const merged = {
        entityType: current.entityType,
        entityId: current.entityId,
        platform: req.body?.platform ?? current.platform,
        url: req.body?.url ?? current.url,
        label: req.body?.label ?? current.label ?? '',
        linkKind: req.body?.linkKind ?? current.linkKind,
        displayOrder: req.body?.displayOrder ?? current.displayOrder,
        isActive: typeof req.body?.isActive === 'boolean' ? req.body.isActive : current.isActive,
      };
      const parsed = contentSocialLinkInputSchema.safeParse(merged);
      if (!parsed.success) {
        return res.status(400).json({ error: 'بيانات الرابط المحدثة غير صالحة أو غير آمنة.' });
      }
      const next: ContentSocialLinkRecord = {
        ...current,
        ...parsed.data,
        updatedAt: new Date().toISOString(),
      };
      db.contentSocialLinks[idx] = next;
      saveDatabase(db);
      await syncContentSocialLinksToSupabase(
        next.entityType,
        next.entityId,
        db.contentSocialLinks.filter(
          (l) => l.entityType === next.entityType && l.entityId === next.entityId
        )
      );
      return res.json({ item: next });
    }
  );

  // Admin delete single link
  app.delete(
    '/api/admin/content-social-links/:id',
    requireAuth('content'),
    async (req: AuthenticatedRequest, res) => {
      const id = String(req.params.id || '').trim();
      const db = loadDatabase();
      if (!Array.isArray(db.contentSocialLinks)) db.contentSocialLinks = [];
      const target = db.contentSocialLinks.find((l) => l.id === id);
      if (!target) return res.status(404).json({ error: 'الرابط غير موجود.' });

      db.contentSocialLinks = db.contentSocialLinks.filter((l) => l.id !== id);
      const siblings = db.contentSocialLinks
        .filter((l) => l.entityType === target.entityType && l.entityId === target.entityId)
        .sort((a, b) => a.displayOrder - b.displayOrder);
      siblings.forEach((lnk, i) => {
        lnk.displayOrder = i;
      });
      saveDatabase(db);
      await syncContentSocialLinksToSupabase(target.entityType, target.entityId, siblings);
      return res.json({ ok: true });
    }
  );

  // Admin reorder links inside an entity
  app.post(
    '/api/admin/content-social-links/reorder',
    requireAuth('content'),
    async (req: AuthenticatedRequest, res) => {
      const parsed = reorderSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: 'Invalid reorder payload.' });
      const { entityType, entityId, orderedIds } = parsed.data;
      const db = loadDatabase();
      if (!Array.isArray(db.contentSocialLinks)) db.contentSocialLinks = [];
      const orderMap = new Map(orderedIds.map((id, i) => [id, i]));
      const siblings = db.contentSocialLinks.filter(
        (l) => l.entityType === entityType && l.entityId === entityId
      );
      siblings.sort((a, b) => {
        const oa = orderMap.has(a.id) ? orderMap.get(a.id)! : 9999 + a.displayOrder;
        const ob = orderMap.has(b.id) ? orderMap.get(b.id)! : 9999 + b.displayOrder;
        return oa - ob;
      });
      const now = new Date().toISOString();
      siblings.forEach((lnk, i) => {
        lnk.displayOrder = i;
        lnk.updatedAt = now;
      });
      saveDatabase(db);
      await syncContentSocialLinksToSupabase(entityType, entityId, siblings);
      return res.json({ items: siblings });
    }
  );
}
