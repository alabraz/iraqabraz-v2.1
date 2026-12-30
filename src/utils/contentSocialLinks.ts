import { z } from 'zod';

export const CONTENT_SOCIAL_ENTITY_TYPES = [
  'article',
  'post',
  'partner',
  'project',
  'service',
  'team_member',
  'reel',
] as const;

export type ContentSocialEntityType = (typeof CONTENT_SOCIAL_ENTITY_TYPES)[number];

export const CONTENT_SOCIAL_PLATFORMS = [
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
] as const;

export type ContentSocialPlatform = (typeof CONTENT_SOCIAL_PLATFORMS)[number];

export const CONTENT_SOCIAL_LINK_KINDS = [
  'social',
  'post',
  'project_showcase',
  'website',
  'video',
  'channel',
  'article',
  'case_study',
  'other',
] as const;

export type ContentSocialLinkKind = (typeof CONTENT_SOCIAL_LINK_KINDS)[number];

export interface ContentSocialLinkRecord {
  id: string;
  entityType: ContentSocialEntityType;
  entityId: string;
  platform: ContentSocialPlatform;
  url: string;
  label?: string;
  linkKind: ContentSocialLinkKind;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ContentSocialPlatformMeta {
  key: ContentSocialPlatform;
  labelAr: string;
  labelEn: string;
  placeholder: string;
  brandColor: string;
  hoverBgClass: string;
}

export const CONTENT_SOCIAL_PLATFORM_LIST: ContentSocialPlatformMeta[] = [
  {
    key: 'instagram',
    labelAr: 'إنستغرام',
    labelEn: 'Instagram',
    placeholder: 'https://instagram.com/p/...',
    brandColor: '#E1306C',
    hoverBgClass: 'hover:border-[#E1306C]/45 hover:text-[#E1306C] hover:bg-[#E1306C]/[0.06]',
  },
  {
    key: 'behance',
    labelAr: 'بيهانس',
    labelEn: 'Behance',
    placeholder: 'https://behance.net/gallery/...',
    brandColor: '#1769FF',
    hoverBgClass: 'hover:border-[#1769FF]/45 hover:text-[#1769FF] hover:bg-[#1769FF]/[0.06]',
  },
  {
    key: 'whatsapp',
    labelAr: 'قناة واتساب',
    labelEn: 'WhatsApp Channel',
    placeholder: 'https://whatsapp.com/channel/...',
    brandColor: '#16A34A',
    hoverBgClass: 'hover:border-[#16A34A]/45 hover:text-[#16A34A] hover:bg-[#16A34A]/[0.06]',
  },
  {
    key: 'facebook',
    labelAr: 'فيسبوك',
    labelEn: 'Facebook',
    placeholder: 'https://facebook.com/...',
    brandColor: '#1877F2',
    hoverBgClass: 'hover:border-[#1877F2]/45 hover:text-[#1877F2] hover:bg-[#1877F2]/[0.06]',
  },
  {
    key: 'linkedin',
    labelAr: 'لينكدإن',
    labelEn: 'LinkedIn',
    placeholder: 'https://linkedin.com/posts/...',
    brandColor: '#0A66C2',
    hoverBgClass: 'hover:border-[#0A66C2]/45 hover:text-[#0A66C2] hover:bg-[#0A66C2]/[0.06]',
  },
  {
    key: 'x',
    labelAr: 'إكس (X)',
    labelEn: 'X',
    placeholder: 'https://x.com/...',
    brandColor: '#0B192C',
    hoverBgClass: 'hover:border-[#0B192C]/45 hover:text-[#0B192C] hover:bg-[#0B192C]/[0.06]',
  },
  {
    key: 'youtube',
    labelAr: 'يوتيوب',
    labelEn: 'YouTube',
    placeholder: 'https://youtube.com/watch?v=...',
    brandColor: '#FF0000',
    hoverBgClass: 'hover:border-[#FF0000]/40 hover:text-[#DC2626] hover:bg-[#FF0000]/[0.06]',
  },
  {
    key: 'tiktok',
    labelAr: 'تيك توك',
    labelEn: 'TikTok',
    placeholder: 'https://tiktok.com/@...',
    brandColor: '#0B192C',
    hoverBgClass: 'hover:border-[#0B192C]/45 hover:text-[#0B192C] hover:bg-[#0B192C]/[0.06]',
  },
  {
    key: 'website',
    labelAr: 'الموقع الإلكتروني',
    labelEn: 'Website',
    placeholder: 'https://example.com',
    brandColor: '#1D4ED8',
    hoverBgClass: 'hover:border-[#1D4ED8]/45 hover:text-[#1D4ED8] hover:bg-[#1D4ED8]/[0.06]',
  },
  {
    key: 'telegram',
    labelAr: 'تيليجرام',
    labelEn: 'Telegram',
    placeholder: 'https://t.me/...',
    brandColor: '#229ED9',
    hoverBgClass: 'hover:border-[#229ED9]/45 hover:text-[#0284C7] hover:bg-[#229ED9]/[0.06]',
  },
  {
    key: 'pinterest',
    labelAr: 'بينتيريست',
    labelEn: 'Pinterest',
    placeholder: 'https://pinterest.com/...',
    brandColor: '#E60023',
    hoverBgClass: 'hover:border-[#E60023]/40 hover:text-[#E60023] hover:bg-[#E60023]/[0.06]',
  },
  {
    key: 'dribbble',
    labelAr: 'دريبل',
    labelEn: 'Dribbble',
    placeholder: 'https://dribbble.com/...',
    brandColor: '#EA4C89',
    hoverBgClass: 'hover:border-[#EA4C89]/45 hover:text-[#EA4C89] hover:bg-[#EA4C89]/[0.06]',
  },
  {
    key: 'github',
    labelAr: 'جيت هاب',
    labelEn: 'GitHub',
    placeholder: 'https://github.com/...',
    brandColor: '#0B192C',
    hoverBgClass: 'hover:border-[#0B192C]/45 hover:text-[#0B192C] hover:bg-[#0B192C]/[0.06]',
  },
  {
    key: 'other',
    labelAr: 'رابط خارجي',
    labelEn: 'External Link',
    placeholder: 'https://...',
    brandColor: '#1E3A5F',
    hoverBgClass: 'hover:border-[#1D4ED8]/40 hover:text-[#1D4ED8] hover:bg-[#1D4ED8]/[0.06]',
  },
];

export const CONTENT_SOCIAL_PLATFORM_MAP: Record<ContentSocialPlatform, ContentSocialPlatformMeta> =
  CONTENT_SOCIAL_PLATFORM_LIST.reduce((acc, item) => {
    acc[item.key] = item;
    return acc;
  }, {} as Record<ContentSocialPlatform, ContentSocialPlatformMeta>);

export const CONTENT_SOCIAL_LINK_KIND_OPTIONS: Array<{
  value: ContentSocialLinkKind;
  ar: string;
  en: string;
}> = [
  { value: 'social', ar: 'حساب اجتماعي', en: 'Social Account' },
  { value: 'post', ar: 'منشور مرتبط', en: 'Related Post' },
  { value: 'project_showcase', ar: 'معرض أعمال / مشروع', en: 'Project Showcase' },
  { value: 'website', ar: 'موقع إلكتروني', en: 'Website' },
  { value: 'video', ar: 'فيديو توضيحي', en: 'Video' },
  { value: 'channel', ar: 'قناة رسمية', en: 'Official Channel' },
  { value: 'article', ar: 'مقال / مصدر خارجي', en: 'External Article' },
  { value: 'case_study', ar: 'دراسة حالة', en: 'Case Study' },
  { value: 'other', ar: 'رابط إضافي', en: 'Other' },
];

export const CONTENT_SOCIAL_ENTITY_LABELS: Record<
  ContentSocialEntityType,
  { ar: string; en: string }
> = {
  article: { ar: 'المقالات', en: 'Articles' },
  post: { ar: 'المنشورات', en: 'Posts' },
  partner: { ar: 'الشركاء والعملاء', en: 'Partners & Clients' },
  project: { ar: 'المشاريع والأعمال', en: 'Projects' },
  service: { ar: 'الخدمات', en: 'Services' },
  team_member: { ar: 'أعضاء الفريق', en: 'Team Members' },
  reel: { ar: 'عروض Reels', en: 'Reels' },
};

const DANGEROUS_SCHEME_REGEX = /^(javascript|data|vbscript|file|blob):/i;

/**
 * Validates and normalizes an external URL.
 * Rejects javascript:, data:, vbscript:, file:, blob: and malformed strings.
 * Defaults bare domain inputs (e.g. "instagram.com/abraz") to https://.
 */
export function validateAndNormalizeExternalUrl(raw: string): {
  valid: boolean;
  url: string;
  errorAr?: string;
  errorEn?: string;
} {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return {
      valid: false,
      url: '',
      errorAr: 'يرجى إدخال الرابط.',
      errorEn: 'Please enter a URL.',
    };
  }
  if (DANGEROUS_SCHEME_REGEX.test(trimmed)) {
    return {
      valid: false,
      url: '',
      errorAr: 'الرابط غير آمن ولا يُسمح بهذا البروتوكول.',
      errorEn: 'Unsafe URL protocol is not allowed.',
    };
  }

  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(candidate)) {
    if (candidate.includes(':') && !/^[^/]+:\d+/.test(candidate)) {
      return {
        valid: false,
        url: '',
        errorAr: 'يرجى استخدام رابط يبدأ بـ https:// أو http://.',
        errorEn: 'URL must use https:// or http://.',
      };
    }
    candidate = `https://${candidate.replace(/^\/+/, '')}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        valid: false,
        url: '',
        errorAr: 'يُسمح فقط بروابط HTTPS أو HTTP.',
        errorEn: 'Only HTTPS or HTTP URLs are allowed.',
      };
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return {
        valid: false,
        url: '',
        errorAr: 'صيغة الرابط غير صحيحة.',
        errorEn: 'Invalid URL hostname.',
      };
    }
    return { valid: true, url: parsed.toString() };
  } catch {
    return {
      valid: false,
      url: '',
      errorAr: 'صيغة الرابط غير صحيحة.',
      errorEn: 'Invalid URL format.',
    };
  }
}

export function normalizeSocialPlatform(raw?: string): ContentSocialPlatform {
  const key = (raw || '').trim().toLowerCase();
  if (key === 'ig') return 'instagram';
  if (key === 'fb') return 'facebook';
  if (key === 'twitter') return 'x';
  if (key === 'yt') return 'youtube';
  if (key === 'wa' || key === 'whatsapp_channel') return 'whatsapp';
  if (key === 'web' || key === 'site' || key === 'portfolio') return 'website';
  if (CONTENT_SOCIAL_PLATFORMS.includes(key as ContentSocialPlatform)) {
    return key as ContentSocialPlatform;
  }
  return 'other';
}

export function getPublicEntitySocialLinks(
  links: ContentSocialLinkRecord[] | undefined,
  entityType: ContentSocialEntityType,
  entityId: string | undefined
): ContentSocialLinkRecord[] {
  if (!links || !entityId) return [];
  return links
    .filter(
      (lnk) =>
        lnk.isActive &&
        lnk.entityType === entityType &&
        lnk.entityId === entityId &&
        validateAndNormalizeExternalUrl(lnk.url).valid
    )
    .sort((a, b) => a.displayOrder - b.displayOrder);
}

export function dedupeContentSocialLinks<
  T extends { platform: ContentSocialPlatform; url: string }
>(links: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of links) {
    const key = `${item.platform}::${item.url.trim().toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

export function reorderItems<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= list.length || toIndex >= list.length) {
    return list;
  }
  const copy = [...list];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

export const safeExternalSocialUrlSchema = z
  .string()
  .trim()
  .min(4, 'URL is required')
  .max(500, 'URL is too long')
  .transform((val, ctx) => {
    const res = validateAndNormalizeExternalUrl(val);
    if (!res.valid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: res.errorEn || 'Invalid external URL',
      });
      return z.NEVER;
    }
    return res.url;
  });

export const contentSocialLinkInputSchema = z.object({
  id: z.string().trim().max(120).optional(),
  entityType: z.enum(CONTENT_SOCIAL_ENTITY_TYPES),
  entityId: z.string().trim().min(1).max(160),
  platform: z.enum(CONTENT_SOCIAL_PLATFORMS),
  url: safeExternalSocialUrlSchema,
  label: z.string().trim().max(120).optional().default(''),
  linkKind: z.enum(CONTENT_SOCIAL_LINK_KINDS).optional().default('social'),
  displayOrder: z.number().int().min(0).max(1000).optional().default(0),
  isActive: z.boolean().optional().default(true),
});

export const contentSocialLinkBatchItemSchema = z.object({
  id: z.string().trim().max(120).optional(),
  platform: z.enum(CONTENT_SOCIAL_PLATFORMS),
  url: safeExternalSocialUrlSchema,
  label: z.string().trim().max(120).optional().default(''),
  linkKind: z.enum(CONTENT_SOCIAL_LINK_KINDS).optional().default('social'),
  displayOrder: z.number().int().min(0).max(1000).optional(),
  isActive: z.boolean().optional().default(true),
});
