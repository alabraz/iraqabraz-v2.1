import React from 'react';
import { Globe, Link2 } from 'lucide-react';
import {
  CONTENT_SOCIAL_PLATFORM_MAP,
  getPublicEntitySocialLinks,
  validateAndNormalizeExternalUrl,
  type ContentSocialEntityType,
  type ContentSocialLinkRecord,
  type ContentSocialPlatform,
} from '../utils/contentSocialLinks';

export const PlatformIconSvg: React.FC<{ platform: ContentSocialPlatform; className?: string }> = ({
  platform,
  className = 'w-4 h-4',
}) => {
  switch (platform) {
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'behance':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M9.5 11.1c.9-.4 1.4-1.2 1.4-2.2 0-1.9-1.4-2.9-3.7-2.9H2v12h5.5c2.6 0 4.1-1.2 4.1-3.4 0-1.6-.7-2.8-2.1-3.5ZM4.6 8.1h2.2c1 0 1.6.4 1.6 1.2s-.6 1.2-1.6 1.2H4.6V8.1Zm2.5 7.8H4.6v-3h2.6c1.2 0 1.8.5 1.8 1.5s-.7 1.5-1.9 1.5ZM19.2 7.2h-4.6v1.4h4.6V7.2Zm-2.3 2.3c-2.6 0-4.3 1.9-4.3 4.4 0 2.6 1.7 4.3 4.4 4.3 2 0 3.5-1 4-2.6h-2.3c-.3.5-.9.9-1.7.9-1.1 0-1.8-.6-1.9-1.8h6.1c.1-3.2-1.5-5.2-4.3-5.2Zm-1.8 3.5c.2-1.1.9-1.8 1.9-1.8 1 0 1.7.7 1.8 1.8h-3.7Z" />
        </svg>
      );
    case 'whatsapp':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          <path d="M9.6 8.8c.2-.3.5-.3.8-.2l1 .5c.3.2.4.5.2.8l-.4.7c-.1.2 0 .5.2.7.5.6 1.1 1.1 1.8 1.5.2.1.5.1.7-.1l.6-.5c.3-.2.6-.2.9 0l.9.6c.3.2.4.6.2.9-.4.7-1.1 1.2-1.9 1.2-1.1 0-2.6-.7-3.9-2-1.3-1.3-2-2.7-2-3.9 0-.5.2-1 .7-1.2z" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M6.94 8.5v11.5H3.5V8.5h3.44zM5.22 3.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM20.5 13.38V20h-3.44v-6.12c0-1.54-.55-2.6-1.93-2.6-1.05 0-1.68.71-1.96 1.4-.1.25-.13.59-.13.94V20H9.6s.05-10.5 0-11.5h3.44v1.63c.46-.7 1.27-1.71 3.1-1.71 2.26 0 4.36 1.48 4.36 4.96z" />
        </svg>
      );
    case 'x':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
        </svg>
      );
    case 'telegram':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M21.9 4.6 18.8 19c-.2 1-.8 1.2-1.7.8l-4.6-3.4-2.2 2.1c-.2.2-.5.4-.9.4l.3-4.7 8.6-7.8c.4-.3-.1-.5-.6-.2L6.1 12.9 1.6 11.5c-1-.3-1-1 .2-1.4L20.5 3c.8-.3 1.6.2 1.4 1.6Z" />
        </svg>
      );
    case 'pinterest':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 2a10 10 0 0 0-3.6 19.3c-.1-.8-.2-2 .1-2.9l1.3-5.6s-.3-.7-.3-1.7c0-1.6.9-2.8 2.1-2.8 1 0 1.4.7 1.4 1.6 0 1-.6 2.4-1 3.7-.3 1.1.6 2 1.7 2 2 0 3.6-2.2 3.6-5.3 0-2.8-2-4.7-4.8-4.7-3.3 0-5.2 2.4-5.2 5 0 1 .4 2 .8 2.6.1.1.1.2.1.3l-.3 1.3c0 .2-.2.2-.4.1-1.5-.7-2.4-2.8-2.4-4.6 0-3.7 2.7-7.1 7.8-7.1 4.1 0 7.3 2.9 7.3 6.8 0 4.1-2.6 7.3-6.1 7.3-1.2 0-2.3-.6-2.7-1.4l-.7 2.8c-.3 1-1 2.3-1.5 3.1A10 10 0 1 0 12 2Z" />
        </svg>
      );
    case 'dribbble':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M8.56 2.75c4.37 6.03 6.02 9.42 8.03 17.72m2.54-15.38c-3.72 4.35-8.94 5.66-16.88 5.85m19.5 1.9c-3.5-.93-6.63-.82-8.94 0-2.58.92-5.01 2.86-7.44 6.32" />
        </svg>
      );
    case 'github':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.89 1.52 2.34 1.08 2.91.83.09-.65.35-1.08.63-1.33-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.56 9.56 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" />
        </svg>
      );
    case 'website':
      return <Globe className={className} aria-hidden="true" />;
    default:
      return <Link2 className={className} aria-hidden="true" />;
  }
};

export interface ContentSocialIconsProps {
  links: ContentSocialLinkRecord[] | undefined;
  entityType: ContentSocialEntityType;
  entityId: string | undefined;
  lang: 'ar' | 'en';
  size?: 'sm' | 'md';
  showSectionHeading?: boolean;
  headingAr?: string;
  headingEn?: string;
  className?: string;
}

/**
 * Displays ONLY active, valid social/external links as clean icons with tooltips and aria-labels.
 * Never renders raw URL strings to visitors. Returns null cleanly when empty.
 */
export const ContentSocialIcons: React.FC<ContentSocialIconsProps> = ({
  links,
  entityType,
  entityId,
  lang,
  size = 'md',
  showSectionHeading = false,
  headingAr = 'الروابط والمنصات',
  headingEn = 'Links & Channels',
  className = '',
}) => {
  const validLinks = getPublicEntitySocialLinks(links, entityType, entityId);
  if (validLinks.length === 0) return null;

  const btnSize = size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-10 h-10 rounded-xl';
  const iconSize = size === 'sm' ? 'w-3.5 h-3.5' : 'w-[18px] h-[18px]';

  return (
    <div className={className}>
      {showSectionHeading && (
        <div className="text-xs font-semibold text-slate-500 mb-2.5">
          {lang === 'ar' ? headingAr : headingEn}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2" role="list" aria-label={lang === 'ar' ? headingAr : headingEn}>
        {validLinks.map((lnk) => {
          const check = validateAndNormalizeExternalUrl(lnk.url);
          if (!check.valid) return null;
          const meta = CONTENT_SOCIAL_PLATFORM_MAP[lnk.platform] || CONTENT_SOCIAL_PLATFORM_MAP.other;
          const tooltip = lnk.label?.trim()
            ? `${lnk.label.trim()} (${lang === 'ar' ? meta.labelAr : meta.labelEn})`
            : lang === 'ar'
            ? meta.labelAr
            : meta.labelEn;

          return (
            <a
              key={lnk.id}
              role="listitem"
              href={check.url}
              target="_blank"
              rel="noopener noreferrer"
              title={tooltip}
              aria-label={tooltip}
              onClick={(e) => e.stopPropagation()}
              className={`${btnSize} inline-flex items-center justify-center border border-slate-200 bg-white text-slate-600 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xs focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/25 ${meta.hoverBgClass}`}
            >
              <PlatformIconSvg platform={lnk.platform} className={iconSize} />
            </a>
          );
        })}
      </div>
    </div>
  );
};
