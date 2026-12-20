import React from 'react';
import {
  Briefcase,
  Facebook,
  Github,
  Globe,
  Instagram,
  Link2,
  Linkedin,
  Mail,
  MessageCircle,
  Palette,
  Phone,
  Send,
  Share2,
  Youtube,
} from 'lucide-react';
import type { SocialPlatformDefinition } from '../types/platform';

export const SOCIAL_PLATFORM_OPTIONS = [
  { id: 'linkedin', ar: 'لينكدإن (LinkedIn)', en: 'LinkedIn' },
  { id: 'facebook', ar: 'فيسبوك (Facebook)', en: 'Facebook' },
  { id: 'instagram', ar: 'إنستغرام (Instagram)', en: 'Instagram' },
  { id: 'x', ar: 'منصة إكس (X / Twitter)', en: 'X (Twitter)' },
  { id: 'youtube', ar: 'يوتيوب (YouTube)', en: 'YouTube' },
  { id: 'tiktok', ar: 'تيك توك (TikTok)', en: 'TikTok' },
  { id: 'telegram', ar: 'تيليجرام (Telegram)', en: 'Telegram' },
  { id: 'whatsapp', ar: 'واتساب (WhatsApp)', en: 'WhatsApp' },
  { id: 'github', ar: 'جيت هاب (GitHub)', en: 'GitHub' },
  { id: 'behance', ar: 'بيهانس (Behance)', en: 'Behance' },
  { id: 'website', ar: 'موقع إلكتروني', en: 'Website' },
  { id: 'email', ar: 'بريد إلكتروني (Email)', en: 'Email' },
  { id: 'phone', ar: 'هاتف (Phone)', en: 'Phone' },
  { id: 'other', ar: 'رابط آخر', en: 'Other Link' },
] as const;

interface SafeSvgShape {
  tag: 'path' | 'circle' | 'rect' | 'line' | 'polygon' | 'polyline';
  attrs: Record<string, string>;
}

function parseSafeSvg(rawSvg?: string): { viewBox: string; shapes: SafeSvgShape[] } | null {
  if (!rawSvg || typeof rawSvg !== 'string' || typeof DOMParser === 'undefined') return null;
  const trimmed = rawSvg.trim();
  if (!trimmed.toLowerCase().includes('<svg')) return null;

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(trimmed, 'image/svg+xml');
    const svg = doc.querySelector('svg');
    if (!svg) return null;

    const viewBox = svg.getAttribute('viewBox') || '0 0 24 24';
    const shapes: SafeSvgShape[] = [];
    const allowedTags = new Set(['path', 'circle', 'rect', 'line', 'polygon', 'polyline']);
    const allowedAttrs = new Set([
      'd',
      'cx',
      'cy',
      'r',
      'x',
      'y',
      'x1',
      'y1',
      'x2',
      'y2',
      'width',
      'height',
      'rx',
      'ry',
      'points',
      'fill',
      'stroke',
      'stroke-width',
      'stroke-linecap',
      'stroke-linejoin',
    ]);

    svg.querySelectorAll('*').forEach((el) => {
      const tag = el.tagName.toLowerCase();
      if (!allowedTags.has(tag)) return;
      const attrs: Record<string, string> = {};
      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        if (allowedAttrs.has(name) && !attr.value.toLowerCase().includes('javascript:')) {
          const reactKey = name.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
          attrs[reactKey] = attr.value;
        }
      }
      shapes.push({ tag: tag as SafeSvgShape['tag'], attrs });
    });

    if (shapes.length === 0) return null;
    return { viewBox, shapes };
  } catch {
    return null;
  }
}

export const SocialPlatformIcon: React.FC<{
  platform: string;
  className?: string;
  customSvg?: string;
  platforms?: SocialPlatformDefinition[];
}> = ({ platform, className = 'w-4 h-4', customSvg, platforms }) => {
  const key = (platform || '').toLowerCase();
  const registryMatch = platforms?.find(
    (p) => p.key.toLowerCase() === key || p.id.toLowerCase() === key
  );

  const svgSource = customSvg || registryMatch?.customSvg;
  if (svgSource) {
    const parsed = parseSafeSvg(svgSource);
    if (parsed) {
      return (
        <svg viewBox={parsed.viewBox} fill="currentColor" className={className} aria-hidden="true">
          {parsed.shapes.map((shape, idx) => {
            if (shape.tag === 'path') return <path key={idx} {...shape.attrs} />;
            if (shape.tag === 'circle') return <circle key={idx} {...shape.attrs} />;
            if (shape.tag === 'rect') return <rect key={idx} {...shape.attrs} />;
            if (shape.tag === 'line') return <line key={idx} {...shape.attrs} />;
            if (shape.tag === 'polygon') return <polygon key={idx} {...shape.attrs} />;
            return <polyline key={idx} {...shape.attrs} />;
          })}
        </svg>
      );
    }
  }

  const iconKey = (registryMatch?.iconValue || key).toLowerCase();
  if (iconKey.includes('linkedin')) return <Linkedin className={className} />;
  if (iconKey.includes('facebook') || iconKey === 'fb') return <Facebook className={className} />;
  if (iconKey.includes('instagram') || iconKey === 'ig') return <Instagram className={className} />;
  if (iconKey.includes('youtube') || iconKey === 'yt') return <Youtube className={className} />;
  if (iconKey.includes('github')) return <Github className={className} />;
  if (iconKey.includes('telegram')) return <Send className={className} />;
  if (iconKey.includes('whatsapp')) return <MessageCircle className={className} />;
  if (iconKey.includes('email') || iconKey === 'mail') return <Mail className={className} />;
  if (iconKey.includes('phone') || iconKey === 'tel') return <Phone className={className} />;
  if (iconKey.includes('behance') || iconKey.includes('palette')) return <Palette className={className} />;
  if (iconKey.includes('briefcase')) return <Briefcase className={className} />;
  if (iconKey.includes('share')) return <Share2 className={className} />;

  if (iconKey === 'x' || iconKey.includes('twitter')) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    );
  }
  if (iconKey.includes('tiktok')) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
      </svg>
    );
  }
  if (iconKey.includes('website') || iconKey.includes('web') || iconKey.includes('globe')) {
    return <Globe className={className} />;
  }
  return <Link2 className={className} />;
};
