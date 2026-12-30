import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  Copy,
  Download,
  FileText,
  FolderKanban,
  Palette,
  Type,
  X,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { MediaImage } from '../components/MediaImage';
import { RevealSection } from '../components/MotionPrimitives';
import { applyPageSeo } from '../utils/seo';
import { filterPublicPortfolioAssets } from '../utils/portfolioMath';
import { formatBytes } from '../utils/fileUpload';
import { createServiceRequestUrl } from '../utils/serviceRequestRouting';

export const BrandIdentityShowcasePage: React.FC<{ slug: string }> = ({ slug }) => {
  const { lang, data, navigate, showToast } = usePlatform();
  const ar = lang === 'ar';
  const BackArrow = ar ? ArrowRight : ArrowLeft;
  const ForwardArrow = ar ? ArrowLeft : ArrowRight;

  const [previewBg, setPreviewBg] = useState<'light' | 'navy'>('light');
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const decodedSlug = useMemo(() => {
    try {
      return decodeURIComponent(slug);
    } catch {
      return slug;
    }
  }, [slug]);

  const brand = useMemo(
    () =>
      (data?.brandIdentities || []).find(
        (b) => (b.slug === slug || b.slug === decodedSlug || b.id === slug) && b.isPublic && !b.isArchived
      ),
    [data?.brandIdentities, slug, decodedSlug]
  );

  const linkedClient = useMemo(() => {
    if (!brand?.clientId || !data) return null;
    return (data.portfolioClients || []).find(
      (c) => c.id === brand.clientId && c.isPublic && !c.isArchived
    ) || null;
  }, [brand, data]);

  const linkedProject = useMemo(() => {
    if (!brand?.projectId || !data) return null;
    return data.portfolio.find(
      (p) => p.id === brand.projectId && p.isVisible && !p.isArchived
    ) || null;
  }, [brand, data]);

  // Strictly public assets only — internal assets never appear here
  const publicAssets = useMemo(() => {
    if (!brand || !data) return [];
    return filterPublicPortfolioAssets(data.portfolioAssets || [], { brandIdentityId: brand.id });
  }, [brand, data]);

  useEffect(() => {
    if (!brand) return;
    const name = ar ? brand.brandNameAr : brand.brandNameEn;
    const desc = ar ? brand.descriptionAr : brand.descriptionEn;
    applyPageSeo({
      title: `${name} | ${ar ? 'دليل الهوية البصرية — الأبرز' : 'Brand Identity — ABRAZ'}`,
      description: desc.slice(0, 160),
      image: brand.primaryLogoUrl,
      type: 'article',
    });
  }, [brand, ar]);

  const handleCopyHex = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
      setCopiedHex(hex);
      showToast(ar ? `تم نسخ اللون ${hex}` : `Copied ${hex}`, 'success');
      setTimeout(() => setCopiedHex((prev) => (prev === hex ? null : prev)), 1800);
    } catch {
      showToast(hex, 'info');
    }
  };

  if (!data) return null;

  if (!brand) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-24 text-center space-y-4">
        <Palette className="w-10 h-10 text-slate-300 mx-auto" />
        <h1 className="text-2xl font-bold text-[#0F294A]">
          {ar ? 'دليل الهوية غير موجود' : 'Brand Identity Not Found'}
        </h1>
        <button
          type="button"
          onClick={() => navigate('/brand-identities')}
          className="px-5 py-2.5 rounded-xl bg-[#0F294A] text-white text-sm font-semibold"
        >
          {ar ? 'العودة إلى مكتبة الهويات' : 'Back to Brand Library'}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <button
        type="button"
        onClick={() => navigate('/brand-identities')}
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-[#0F294A]"
      >
        <BackArrow className="w-4 h-4" />
        <span>{ar ? 'مكتبة الهويات البصرية' : 'Brand Identity Library'}</span>
      </button>

      {/* Hero Showcase */}
      <RevealSection immediate className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 p-6 sm:p-10 space-y-5 flex flex-col justify-center">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0F4C81]/10 text-[#0F4C81]">
                <Palette className="w-3.5 h-3.5" />
                <span>{ar ? 'دليل هوية بصرية منشور' : 'Published Brand Book'}</span>
              </span>
              {brand.designDate && (
                <span className="inline-flex items-center gap-1 text-slate-500 tabular-nums">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{brand.designDate}</span>
                </span>
              )}
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F294A]">
              {ar ? brand.brandNameAr : brand.brandNameEn}
            </h1>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {ar ? brand.descriptionAr : brand.descriptionEn}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {brand.guidelinesPdfUrl && (
                <a
                  href={brand.guidelinesPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F294A] text-white text-xs font-semibold hover:bg-[#0F4C81] transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>{ar ? 'تحميل دليل الهوية PDF' : 'Download Brand Guidelines PDF'}</span>
                </a>
              )}
              {linkedClient && (
                <button
                  type="button"
                  onClick={() => navigate(`/partners/${linkedClient.slug}`)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
                >
                  <Building2 className="w-4 h-4 text-[#0F4C81]" />
                  <span>{ar ? linkedClient.nameAr : linkedClient.nameEn}</span>
                </button>
              )}
              {linkedProject && (
                <button
                  type="button"
                  onClick={() => navigate(`/portfolio/${linkedProject.slug}`)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
                >
                  <FolderKanban className="w-4 h-4 text-[#0F4C81]" />
                  <span>{ar ? 'عرض المشروع المرتبط' : 'View Linked Project'}</span>
                  <ForwardArrow className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  navigate(
                    createServiceRequestUrl({
                      sourceType: 'brand_identity',
                      sourceId: brand.id,
                      projectId: linkedProject?.id,
                      projectName: ar ? brand.brandNameAr : brand.brandNameEn,
                      partnerId: linkedClient?.id,
                      partnerName: linkedClient ? (ar ? linkedClient.nameAr : linkedClient.nameEn) : undefined,
                      serviceCategory: 'design_branding',
                      intent: 'similar_branding',
                      label: ar ? brand.brandNameAr : brand.brandNameEn,
                    })
                  )
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#0F4C81]/30 bg-[#F4F8FC] text-xs font-semibold text-[#0F4C81] hover:bg-[#0F4C81] hover:text-white transition-colors"
              >
                <Palette className="w-4 h-4" />
                <span>{ar ? 'أريد هوية بصرية مشابهة' : 'Request Similar Brand Identity'}</span>
              </button>
            </div>
          </div>

          {/* Interactive Primary Logo Surface Toggle */}
          <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-s border-slate-200 flex flex-col">
            <div
              className={`flex-1 min-h-[260px] flex items-center justify-center p-10 transition-colors ${
                previewBg === 'navy' ? 'bg-[#0F294A]' : 'bg-[#F6F8FC]'
              }`}
            >
              <img
                src={brand.primaryLogoUrl}
                alt={ar ? brand.brandNameAr : brand.brandNameEn}
                className="max-h-36 max-w-full object-contain"
              />
            </div>
            <div className="px-4 py-3 bg-white border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">
                {ar ? 'خلفية المعاينة' : 'Preview surface'}
              </span>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setPreviewBg('light')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                    previewBg === 'light' ? 'bg-white text-[#0F294A] shadow-xs' : 'text-slate-500'
                  }`}
                >
                  {ar ? 'فاتحة' : 'Light'}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewBg('navy')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                    previewBg === 'navy' ? 'bg-[#0F294A] text-white shadow-xs' : 'text-slate-500'
                  }`}
                >
                  {ar ? 'كحلية' : 'Navy'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </RevealSection>

      {/* Logo Variations */}
      {brand.logoVariations.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-[#0F294A]">
            {ar ? 'نسخ واستخدامات الشعار' : 'Logo Variations'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {brand.logoVariations.map((v) => {
              const isDarkTile = v.tone === 'dark';
              return (
                <div
                  key={v.id}
                  className="rounded-2xl border border-slate-200 bg-white overflow-hidden"
                >
                  <div
                    className={`h-40 flex items-center justify-center p-6 ${
                      isDarkTile ? 'bg-[#0F294A]' : v.tone === 'mono' ? 'bg-slate-100' : 'bg-[#FAFBFD]'
                    }`}
                  >
                    <img
                      src={v.url}
                      alt={ar ? v.labelAr : v.labelEn}
                      className="max-h-24 max-w-full object-contain"
                    />
                  </div>
                  <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-bold text-[#0F294A]">{ar ? v.labelAr : v.labelEn}</div>
                      {v.format && <div className="text-[11px] text-slate-400 uppercase">{v.format}</div>}
                    </div>
                    <a
                      href={v.url}
                      download
                      className="p-2 rounded-lg border border-slate-200 text-[#0F4C81] hover:bg-slate-50"
                      title={ar ? 'تحميل النسخة' : 'Download variation'}
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Interactive Color Palette */}
      {brand.colorPalette.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-[#0F294A]">
              {ar ? 'لوحة الألوان الرسمية' : 'Official Color Palette'}
            </h2>
            <span className="text-xs text-slate-500">
              {ar ? 'اضغط على أي لون لنسخ رمز HEX' : 'Click any swatch to copy its HEX token'}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {brand.colorPalette.map((token) => {
              const isCopied = copiedHex === token.hex;
              return (
                <button
                  key={token.id}
                  type="button"
                  onClick={() => handleCopyHex(token.hex)}
                  className="text-start rounded-2xl border border-slate-200 bg-white overflow-hidden hover:border-[#0F4C81]/50 transition-all group"
                >
                  <div className="h-24 w-full relative" style={{ backgroundColor: token.hex }}>
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/90 text-[#0F294A] text-[10px] font-bold absolute top-2.5 end-2.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      {isCopied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      {isCopied ? (ar ? 'تم النسخ' : 'Copied') : ar ? 'نسخ' : 'Copy'}
                    </span>
                  </div>
                  <div className="p-3.5 space-y-1">
                    <div className="text-xs font-bold text-[#0F294A]">{token.name}</div>
                    <div className="text-xs font-mono text-slate-600 uppercase">{token.hex}</div>
                    <div className="text-[11px] text-slate-400">
                      {token.usage || token.role}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Typography Specimens */}
      {brand.typography.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-[#0F294A] flex items-center gap-2">
            <Type className="w-5 h-5 text-[#0F4C81]" />
            <span>{ar ? 'نظام الخطوط والطباعة' : 'Typography System'}</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {brand.typography.map((tp) => (
              <div key={tp.id} className="p-6 rounded-2xl border border-slate-200 bg-white space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#0F4C81]">{tp.role}</span>
                  <span className="text-slate-500 font-mono">{tp.weights}</span>
                </div>
                <div className="text-3xl font-bold text-[#0F294A]" style={{ fontFamily: tp.family }}>
                  {tp.sampleText || (ar ? 'أبجد هوز — ABRAZ 123' : 'Aa Bb Cc — ABRAZ 123')}
                </div>
                <div className="text-xs text-slate-500 font-mono">{tp.family}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Usage Patterns */}
      {(brand.usagePatternsAr || brand.usagePatternsEn) && (
        <section className="p-6 sm:p-8 rounded-2xl border border-slate-200 bg-white space-y-3">
          <h2 className="text-lg font-bold text-[#0F294A]">
            {ar ? 'قواعد وأنماط الاستخدام' : 'Usage Patterns & Guidelines'}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
            {ar ? brand.usagePatternsAr : brand.usagePatternsEn}
          </p>
        </section>
      )}

      {/* Mockups Gallery */}
      {brand.mockupUrls && brand.mockupUrls.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-[#0F294A]">
            {ar ? 'النماذج والتطبيقات البصرية (Mockups)' : 'Visual Mockups & Applications'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {brand.mockupUrls.map((url, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setLightboxUrl(url)}
                className="aspect-[4/3] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 group"
              >
                <MediaImage
                  src={url}
                  alt={`${brand.brandNameEn} Mockup ${idx + 1}`}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Inline PDF Guidelines Preview */}
      {brand.guidelinesPdfUrl && (
        <section className="p-6 rounded-2xl border border-slate-200 bg-white space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-[#0F294A] flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#0F4C81]" />
              <span>{ar ? 'معاينة دليل الهوية (PDF)' : 'Guidelines PDF Preview'}</span>
            </h2>
            <a
              href={brand.guidelinesPdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-[#0F4C81] hover:underline"
            >
              {ar ? 'فتح في نافذة جديدة' : 'Open in new tab'}
            </a>
          </div>
          <div className="aspect-[16/10] w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
            <iframe
              src={brand.guidelinesPdfUrl}
              title={ar ? 'دليل الهوية' : 'Brand Guidelines PDF'}
              className="w-full h-full"
            />
          </div>
        </section>
      )}

      {/* Public Downloadable Assets (Strictly excludes internal files) */}
      {publicAssets.length > 0 && (
        <section className="p-6 rounded-2xl border border-slate-200 bg-white space-y-4">
          <h2 className="text-lg font-bold text-[#0F294A]">
            {ar ? 'الملفات العامة المنشورة للهوية' : 'Published Brand Assets'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {publicAssets.map((asset) => (
              <a
                key={asset.id}
                href={asset.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                download
                className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-3 hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#0F294A] truncate">{asset.fileName}</div>
                  <div className="text-[11px] text-slate-500 uppercase tabular-nums">
                    {asset.fileType}
                    {asset.fileSizeBytes ? ` · ${formatBytes(asset.fileSizeBytes)}` : ''}
                  </div>
                </div>
                <Download className="w-4 h-4 text-[#0F4C81] shrink-0" />
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-[#0F294A]/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-white rounded-2xl p-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              className="absolute -top-3 -end-3 w-9 h-9 rounded-full bg-white border border-slate-200 shadow-md flex items-center justify-center text-[#0F294A] hover:bg-slate-100"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </button>
            <img src={lightboxUrl} alt="Mockup preview" className="w-full max-h-[80vh] object-contain rounded-xl" />
          </div>
        </div>
      )}
    </div>
  );
};
