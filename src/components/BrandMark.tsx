import React from 'react';
import { usePlatform } from '../context/PlatformContext';

interface BrandMarkProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  tone?: 'auto' | 'light' | 'dark';
  framed?: boolean;
  showWordmark?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandMarkProps['size']>, string> = {
  xs: 'h-5 w-5',
  sm: 'h-6 w-6',
  md: 'h-7 w-7',
  lg: 'h-9 w-9',
  xl: 'h-12 w-12',
};

const FRAME_PADDING: Record<NonNullable<BrandMarkProps['size']>, string> = {
  xs: 'p-1 rounded-lg',
  sm: 'p-1.5 rounded-xl',
  md: 'p-1.5 rounded-xl',
  lg: 'p-2 rounded-2xl',
  xl: 'p-2.5 rounded-2xl',
};

export const BrandMark: React.FC<BrandMarkProps> = ({
  size = 'md',
  tone = 'light',
  framed = false,
  showWordmark = false,
  className = '',
}) => {
  const { lang, data } = usePlatform();
  const company = data?.company;

  // Platform is strictly Light Mode; use dark mark variant only when explicitly placed on dark navy cards.
  const isDarkSurface = tone === 'dark';
  const brand = data?.brandSettings;
  const logoSrc = isDarkSurface
    ? brand?.darkLogoUrl || company?.logoDarkUrl || brand?.primaryLogoUrl || '/assets/brand/abraz-mark-dark-v2.png'
    : brand?.lightLogoUrl || company?.logoLightUrl || brand?.primaryLogoUrl || '/assets/brand/abraz-mark-light-v2.png';

  const brandNameEn = (company?.nameEn || 'ABRAZ').replace(/\+/g, '').trim() || 'ABRAZ';
  const brandNameAr = (company?.nameAr || 'الأبرز').replace(/\+/g, '').trim() || 'الأبرز';

  const imgEl = (
    <img
      src={logoSrc}
      alt={lang === 'ar' ? 'شعار الأبرز' : 'ABRAZ Official Emblem'}
      className={`${SIZE_CLASSES[size]} object-contain select-none shrink-0`}
      referrerPolicy="no-referrer"
    />
  );

  const badgeEl = framed ? (
    <span
      className={`inline-flex items-center justify-center shrink-0 border transition-all ${
 FRAME_PADDING[size]
 } ${
 tone === 'dark'
 ? 'bg-white/12 border-white/25 shadow-sm backdrop-blur-xs'
 : 'bg-white border-slate-200/90 shadow-[0_1px_2px_rgba(15,41,74,0.06)]'
 }`}
    >
      {imgEl}
    </span>
  ) : (
    imgEl
  );

  if (!showWordmark) {
    return <span className={`inline-flex items-center shrink-0 ${className}`}>{badgeEl}</span>;
  }

  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      {badgeEl}
      <span
        className={`font-display font-bold tracking-tight whitespace-nowrap ${
 tone === 'dark' ? 'text-white' : 'text-[#0F294A]'
 }`}
      >
        {lang === 'ar' ? brandNameAr : brandNameEn}
      </span>
    </span>
  );
};
