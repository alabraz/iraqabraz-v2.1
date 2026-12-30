import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CONTENT_SOCIAL_PLATFORM_LIST,
  validateAndNormalizeExternalUrl,
  normalizeSocialPlatform,
  getPublicEntitySocialLinks,
  dedupeContentSocialLinks,
  reorderItems,
  type ContentSocialLinkRecord,
} from './contentSocialLinks.ts';

describe('contentSocialLinks', () => {
  it('supports all 14 required platforms', () => {
    const keys = CONTENT_SOCIAL_PLATFORM_LIST.map((p) => p.key);
    assert.equal(keys.length, 14);
    for (const expected of [
      'instagram',
      'behance',
      'whatsapp',
      'facebook',
      'linkedin',
      'x',
      'youtube',
      'tiktok',
      'website',
      'telegram',
      'pinterest',
      'dribbble',
      'github',
      'other',
    ]) {
      assert.ok(keys.includes(expected as (typeof keys)[number]), `Missing platform ${expected}`);
    }
  });

  it('rejects dangerous URL schemes and accepts valid HTTPS/HTTP/bare domains', () => {
    assert.equal(validateAndNormalizeExternalUrl('javascript:alert(1)').valid, false);
    assert.equal(validateAndNormalizeExternalUrl('data:text/html,<script>').valid, false);
    assert.equal(validateAndNormalizeExternalUrl('vbscript:msgbox(1)').valid, false);
    assert.equal(validateAndNormalizeExternalUrl('file:///etc/passwd').valid, false);
    assert.equal(validateAndNormalizeExternalUrl('blob:https://example.com/1').valid, false);
    assert.equal(validateAndNormalizeExternalUrl('not a url').valid, false);
    assert.equal(validateAndNormalizeExternalUrl('').valid, false);

    const bare = validateAndNormalizeExternalUrl('instagram.com/abraz.iq');
    assert.equal(bare.valid, true);
    assert.equal(bare.url, 'https://instagram.com/abraz.iq');

    const full = validateAndNormalizeExternalUrl('https://www.behance.net/gallery/12345');
    assert.equal(full.valid, true);
    assert.equal(full.url, 'https://www.behance.net/gallery/12345');
  });

  it('normalizes platform aliases', () => {
    assert.equal(normalizeSocialPlatform('twitter'), 'x');
    assert.equal(normalizeSocialPlatform('IG'), 'instagram');
    assert.equal(normalizeSocialPlatform('fb'), 'facebook');
    assert.equal(normalizeSocialPlatform('whatsapp_channel'), 'whatsapp');
    assert.equal(normalizeSocialPlatform('site'), 'website');
    assert.equal(normalizeSocialPlatform('custom_net'), 'other');
  });

  it('filters public entity links to active, valid, and ordered records only', () => {
    const now = new Date().toISOString();
    const links: ContentSocialLinkRecord[] = [
      {
        id: '1',
        entityType: 'project',
        entityId: 'p1',
        platform: 'instagram',
        url: 'https://instagram.com/p/abc',
        linkKind: 'post',
        displayOrder: 2,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '2',
        entityType: 'project',
        entityId: 'p1',
        platform: 'behance',
        url: 'https://behance.net/gallery/1',
        linkKind: 'project_showcase',
        displayOrder: 1,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '3',
        entityType: 'project',
        entityId: 'p1',
        platform: 'facebook',
        url: 'https://facebook.com/p/1',
        linkKind: 'social',
        displayOrder: 0,
        isActive: false,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '4',
        entityType: 'project',
        entityId: 'p1',
        platform: 'other',
        url: 'javascript:alert(1)',
        linkKind: 'other',
        displayOrder: 0,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '5',
        entityType: 'partner',
        entityId: 'p1',
        platform: 'website',
        url: 'https://partner.iq',
        linkKind: 'website',
        displayOrder: 0,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ];

    const result = getPublicEntitySocialLinks(links, 'project', 'p1');
    assert.deepEqual(result.map((r) => r.id), ['2', '1']);
  });

  it('deduplicates links and reorders safely', () => {
    const deduped = dedupeContentSocialLinks([
      { platform: 'instagram', url: 'https://instagram.com/a' },
      { platform: 'instagram', url: 'HTTPS://INSTAGRAM.COM/A' },
      { platform: 'behance', url: 'https://behance.net/b' },
    ]);
    assert.equal(deduped.length, 2);

    assert.deepEqual(reorderItems(['a', 'b', 'c'], 2, 0), ['c', 'a', 'b']);
    assert.deepEqual(reorderItems(['a', 'b'], -1, 1), ['a', 'b']);
  });
});
