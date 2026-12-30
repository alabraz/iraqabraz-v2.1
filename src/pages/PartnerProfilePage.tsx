import React, { useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Calendar,
  Download,
  FileText,
  Layers,
  Palette,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { MediaImage } from '../components/MediaImage';
import { RevealSection } from '../components/MotionPrimitives';
import { applyPageSeo } from '../utils/seo';
import {
  buildPartnerJsonLd,
  filterPublicPortfolioAssets,
  normalizeProjectStatus,
  sanitizeExternalHref,
} from '../utils/portfolioMath';
import {
  getCategoryLabel,
  PROJECT_LIFECYCLE_LABELS,
  RELATIONSHIP_STATUS_LABELS,
  RELATIONSHIP_TYPE_LABELS,
} from '../utils/portfolioLabels';
import { formatBytes } from '../utils/fileUpload';
import { createServiceRequestUrl } from '../utils/serviceRequestRouting';
import { ContentSocialIcons } from '../components/ContentSocialIcons';

export const PartnerProfilePage: React.FC<{ slug: string }> = ({ slug }) => {
  const { lang, data, navigate } = usePlatform();
  const ar = lang === 'ar';
  const BackArrow = ar ? ArrowRight : ArrowLeft;
  const ForwardArrow = ar ? ArrowLeft : ArrowRight;

  const decodedSlug = useMemo(() => {
    try {
      return decodeURIComponent(slug);
    } catch {
      return slug;
    }
  }, [slug]);

  const partner = useMemo(
    () =>
      (data?.portfolioClients || []).find(
        (c) => (c.slug === slug || c.slug === decodedSlug || c.id === slug) && c.isPublic && !c.isArchived
      ),
    [data?.portfolioClients, slug, decodedSlug]
  );

  const clientProjects = useMemo(() => {
    if (!partner || !data) return [];
    return data.portfolio
      .filter((p) => p.isVisible && !p.isArchived && p.partnerClientId === partner.id)
      .sort((a, b) => (b.projectDate || '').localeCompare(a.projectDate || ''));
  }, [data, partner]);

  const linkedBrands = useMemo(() => {
    if (!partner || !data) return [];
    return (data.brandIdentities || []).filter(
      (b) => b.isPublic && !b.isArchived && b.clientId === partner.id
    );
  }, [data, partner]);

  const publicAssets = useMemo(() => {
    if (!partner || !data) return [];
    return filterPublicPortfolioAssets(data.portfolioAssets || [], { clientId: partner.id });
  }, [data, partner]);

  useEffect(() => {
    if (!partner) return;
    const name = ar ? partner.nameAr : partner.nameEn || partner.nameAr;
    const desc = ar ? partner.descriptionAr : partner.descriptionEn || partner.descriptionAr;
    applyPageSeo({
      title: `${name} | ${ar ? 'شركاؤنا وعملاؤنا — الأبرز' : 'Partners & Clients — ABRAZ'}`,
      description: desc.slice(0, 160),
      image: partner.logoUrl,
      type: 'website',
      jsonLd: buildPartnerJsonLd(partner, window.location.origin, lang),
    });
  }, [partner, ar, lang]);

  if (!data) return null;

  if (!partner) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-24 text-center space-y-4">
        <Building2 className="w-10 h-10 text-slate-300 mx-auto" />
        <h1 className="text-2xl font-bold text-[#0F294A]">
          {ar ? 'ملف الجهة غير موجود' : 'Partner Profile Not Found'}
        </h1>
        <button
          type="button"
          onClick={() => navigate('/partners')}
          className="px-5 py-2.5 rounded-xl bg-[#0F294A] text-white text-sm font-semibold hover:bg-[#0F4C81]"
        >
          {ar ? 'العودة إلى الشركاء والعملاء' : 'Back to Partners'}
        </button>
      </div>
    );
  }

  const relType = RELATIONSHIP_TYPE_LABELS[partner.relationshipType];
  const relStatus = RELATIONSHIP_STATUS_LABELS[partner.relationshipStatus];
  const websiteHref = sanitizeExternalHref(partner.websiteUrl);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <button
        type="button"
        onClick={() => navigate('/partners')}
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-[#0F294A]"
      >
        <BackArrow className="w-4 h-4" />
        <span>{ar ? 'جميع الشركاء والعملاء' : 'All Partners & Clients'}</span>
      </button>

      {/* Profile Header */}
      <RevealSection immediate className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="p-6 sm:p-10 flex flex-col md:flex-row gap-8 items-start md:items-center">
          <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-2xl border border-slate-200 bg-[#F6F8FC] flex items-center justify-center p-5 shrink-0">
            {partner.logoUrl ? (
              <img
                src={partner.logoUrl}
                alt={ar ? partner.nameAr : partner.nameEn || partner.nameAr}
                className="max-w-full max-h-full object-contain"
              />
            ) : (
              <Building2 className="w-12 h-12 text-slate-300" />
            )}
          </div>

          <div className="flex-1 space-y-4 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${relStatus.badgeClass}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${relStatus.dotClass}`} />
                {ar ? relStatus.ar : relStatus.en}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-[#0F4C81]/10 text-[#0F4C81]">
                {ar ? relType?.ar : relType?.en}
              </span>
              {(partner.businessActivityAr || partner.businessActivityEn || partner.industry) && (
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                  {ar
                    ? partner.businessActivityAr || partner.industry
                    : partner.businessActivityEn || partner.industry}
                </span>
              )}
              {partner.cooperationStartDate && (
                <span className="inline-flex items-center gap-1 text-slate-500 tabular-nums">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>
                    {ar ? `بداية التعاون: ${partner.cooperationStartDate}` : `Since ${partner.cooperationStartDate}`}
                  </span>
                </span>
              )}
            </div>

            <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#0F294A]">
              {ar ? partner.nameAr : partner.nameEn || partner.nameAr}
            </h1>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-3xl">
              {ar ? partner.descriptionAr : partner.descriptionEn || partner.descriptionAr}
            </p>

            {websiteHref && (
              <div className="pt-1">
                <a
                  href={websiteHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#0F4C81]/25 bg-[#F4F8FC] text-xs font-semibold text-[#0F4C81] hover:bg-[#0F4C81] hover:text-white transition-colors"
                >
                  <span>{ar ? 'زيارة الموقع الرسمي' : 'Visit Official Website'}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </a>
              </div>
            )}

            <ContentSocialIcons
              links={data.contentSocialLinks}
              entityType="partner"
              entityId={partner.id}
              lang={lang}
              showSectionHeading
              headingAr="الحسابات والروابط الرسمية"
              headingEn="Official Channels"
              className="pt-1"
            />
          </div>
        </div>
      </RevealSection>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Client Timeline of Executed Projects */}
        <div className="lg:col-span-8 space-y-6">
          <section className="p-6 sm:p-8 rounded-2xl border border-slate-200 bg-white space-y-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-[#0F294A]">
                {ar ? 'الخط الزمني للمشاريع المنفذة' : 'Executed Projects Timeline'}
              </h2>
              <span className="text-xs font-semibold text-slate-500 tabular-nums">
                {clientProjects.length} {ar ? 'مشروع' : 'projects'}
              </span>
            </div>

            {clientProjects.length === 0 ? (
              <p className="text-sm text-slate-500">
                {ar
                  ? 'لا توجد مشاريع منشورة مرتبطة بهذه الجهة حالياً.'
                  : 'No published projects are currently linked to this partner.'}
              </p>
            ) : (
              <div className="relative space-y-6 before:content-[''] before:absolute before:top-2 before:bottom-2 before:start-[7px] before:w-px before:bg-slate-200">
                {clientProjects.map((proj) => {
                  const lc = PROJECT_LIFECYCLE_LABELS[normalizeProjectStatus(proj)];
                  return (
                    <div key={proj.id} className="relative ps-7">
                      <span className={`w-3.5 h-3.5 rounded-full border-2 border-white ring-2 ring-slate-200 absolute top-2 start-0 ${lc.dotClass}`} />
                      <div
                        onClick={() => navigate(`/portfolio/${proj.slug}`)}
                        className="group cursor-pointer p-4 rounded-2xl border border-slate-200 bg-[#FAFBFD] hover:bg-white hover:border-[#0F4C81]/40 transition-all flex flex-col sm:flex-row gap-4"
                      >
                        <div className="w-full sm:w-40 aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                          <MediaImage
                            src={proj.coverImageUrl}
                            alt={ar ? proj.titleAr : proj.titleEn}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                            <span className="text-[#0F4C81]">{getCategoryLabel(proj.category, lang)}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-500 tabular-nums">{proj.projectDate}</span>
                            <span className={`px-2 py-0.5 rounded-full border ${lc.badgeClass}`}>
                              {ar ? lc.ar : lc.en}
                            </span>
                          </div>
                          <h3 className="text-base font-bold text-[#0F294A] group-hover:text-[#0F4C81]">
                            {ar ? proj.titleAr : proj.titleEn}
                          </h3>
                          <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                            {ar ? proj.summaryAr : proj.summaryEn}
                          </p>
                          <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F4C81] pt-1">
                            <span>{ar ? 'عرض دراسة الحالة' : 'View Case Study'}</span>
                            <ForwardArrow className="w-3.5 h-3.5" />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Linked Brand Identities */}
          {linkedBrands.length > 0 && (
            <section className="p-6 sm:p-8 rounded-2xl border border-slate-200 bg-white space-y-4">
              <h2 className="text-lg font-bold text-[#0F294A] flex items-center gap-2">
                <Palette className="w-5 h-5 text-[#0F4C81]" />
                <span>{ar ? 'الهويات البصرية المرتبطة' : 'Linked Brand Identities'}</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {linkedBrands.map((brand) => (
                  <button
                    key={brand.id}
                    type="button"
                    onClick={() => navigate(`/brand-identities/${brand.slug}`)}
                    className="text-start p-4 rounded-2xl border border-slate-200 bg-[#FAFBFD] hover:bg-white hover:border-[#0F4C81]/40 transition-all space-y-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl border border-slate-200 bg-white p-2 flex items-center justify-center shrink-0">
                        <img
                          src={brand.primaryLogoUrl}
                          alt={ar ? brand.brandNameAr : brand.brandNameEn}
                          className="max-w-full max-h-full object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#0F294A] truncate">
                          {ar ? brand.brandNameAr : brand.brandNameEn}
                        </div>
                        <div className="text-xs text-slate-500">
                          {brand.colorPalette.length} {ar ? 'ألوان' : 'colors'} · {brand.typography.length} {ar ? 'خطوط' : 'fonts'}
                        </div>
                      </div>
                    </div>
                    {brand.colorPalette.length > 0 && (
                      <div className="flex h-2.5 rounded-full overflow-hidden border border-slate-200/80">
                        {brand.colorPalette.slice(0, 6).map((c) => (
                          <div key={c.id} className="flex-1" style={{ backgroundColor: c.hex }} />
                        ))}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Sidebar */}
        <aside className="lg:col-span-4 space-y-5">
          {partner.servicesDelivered && partner.servicesDelivered.length > 0 && (
            <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-3">
              <h3 className="text-sm font-bold text-[#0F294A] flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#0F4C81]" />
                <span>{ar ? 'الخدمات المقدمة' : 'Services Delivered'}</span>
              </h3>
              <ul className="space-y-2 text-xs text-slate-700">
                {partner.servicesDelivered.map((svc, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB] mt-1.5 shrink-0" />
                    <span>{svc}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {publicAssets.length > 0 && (
            <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-3">
              <h3 className="text-sm font-bold text-[#0F294A] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0F4C81]" />
                <span>{ar ? 'الملفات العامة المتاحة' : 'Public Downloads'}</span>
              </h3>
              <div className="space-y-2">
                {publicAssets.map((asset) => (
                  <a
                    key={asset.id}
                    href={asset.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    download
                    className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2 hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#0F294A] truncate">
                        {asset.fileName}
                      </div>
                      <div className="text-[11px] text-slate-400 uppercase tabular-nums">
                        {asset.fileType}
                        {asset.fileSizeBytes ? ` · ${formatBytes(asset.fileSizeBytes)}` : ''}
                      </div>
                    </div>
                    <Download className="w-4 h-4 text-[#0F4C81] shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}

          <div className="p-5 rounded-2xl border border-[#0F4C81]/20 bg-[#F4F8FC] space-y-3">
            <h3 className="text-sm font-bold text-[#0F294A]">
              {ar ? 'هل ترغب بتعاون مماثل؟' : 'Looking for a similar partnership?'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {ar
                ? 'تواصل معنا لمناقشة احتياجات شركتك وبناء حل رقمي أو نظام تشغيلي مخصص.'
                : 'Reach out to discuss your organization goals and build a tailored digital solution.'}
            </p>
            <button
              type="button"
              onClick={() => {
                const pName = ar ? partner.nameAr : partner.nameEn || partner.nameAr;
                navigate(
                  createServiceRequestUrl({
                    sourceType: 'partner',
                    sourceId: partner.id,
                    partnerId: partner.id,
                    partnerName: pName,
                    intent: 'similar_project',
                    label: pName,
                  })
                );
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#0F294A] text-white text-xs font-semibold hover:bg-[#0F4C81] transition-colors"
            >
              {ar ? 'أريد خدمة مشابهة / مشروع مشابه' : 'Request Similar Service / Project'}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
