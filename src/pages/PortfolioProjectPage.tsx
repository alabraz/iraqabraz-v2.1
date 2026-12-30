import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Layers,
  MessageCircle,
  Palette,
  Send,
  Users,
  X,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { MediaImage } from '../components/MediaImage';
import { ParallaxMediaFrame, RevealSection } from '../components/MotionPrimitives';
import { formatBytes } from '../utils/fileUpload';
import { applyPageSeo } from '../utils/seo';
import {
  buildProjectJsonLd,
  buildProjectWhatsAppUrl,
  filterPublicPortfolioAssets,
  mapPortfolioCategoryToServiceId,
  normalizeProjectStatus,
  sanitizeExternalHref,
} from '../utils/portfolioMath';
import {
  ENTITY_TYPE_LABELS,
  getCategoryLabel,
  PROJECT_LIFECYCLE_LABELS,
} from '../utils/portfolioLabels';
import type { PortfolioEntityType } from '../types/platform';
import { createServiceRequestUrl } from '../utils/serviceRequestRouting';
import { ContentSocialIcons } from '../components/ContentSocialIcons';

export const PortfolioProjectPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { lang, data, navigate } = usePlatform();
  const ar = lang === 'ar';
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const decodedSlug = useMemo(() => {
    try {
      return decodeURIComponent(slug);
    } catch {
      return slug;
    }
  }, [slug]);

  const project = useMemo(
    () =>
      data?.portfolio.find(
        (p) => (p.slug === slug || p.slug === decodedSlug || p.id === slug) && p.isVisible && !p.isArchived
      ),
    [data?.portfolio, slug, decodedSlug]
  );

  const linkedPartner = useMemo(() => {
    if (!project?.partnerClientId || !data) return null;
    return (
      (data.portfolioClients || []).find(
        (c) => c.id === project.partnerClientId && c.isPublic && !c.isArchived
      ) || null
    );
  }, [project, data]);

  const linkedBrand = useMemo(() => {
    if (!project || !data) return null;
    if (project.brandIdentityId) {
      return (
        (data.brandIdentities || []).find(
          (b) => b.id === project.brandIdentityId && b.isPublic && !b.isArchived
        ) || null
      );
    }
    return (
      (data.brandIdentities || []).find(
        (b) => b.projectId === project.id && b.isPublic && !b.isArchived
      ) || null
    );
  }, [project, data]);

  const publicAssets = useMemo(() => {
    if (!project || !data) return [];
    return filterPublicPortfolioAssets(data.portfolioAssets || [], { projectId: project.id });
  }, [project, data]);

  const relatedProjects = useMemo(() => {
    if (!project || !data) return [];
    return data.portfolio
      .filter((other) => {
        if (other.id === project.id || !other.isVisible || other.isArchived) return false;
        if ((project.relatedProjectIds || []).includes(other.id)) return true;
        if (project.partnerClientId && other.partnerClientId === project.partnerClientId) return true;
        if (other.category === project.category) return true;
        return false;
      })
      .slice(0, 3);
  }, [project, data]);

  useEffect(() => {
    if (!project) return;
    const title = ar
      ? project.seoTitleAr || project.titleAr
      : project.seoTitleEn || project.titleEn;
    const description = ar
      ? project.seoDescriptionAr || project.summaryAr
      : project.seoDescriptionEn || project.summaryEn;
    applyPageSeo({
      title: `${title} | ${ar ? 'أعمال الأبرز' : 'ABRAZ Portfolio'}`,
      description: description.slice(0, 160),
      image: project.ogImageUrl || project.coverImageUrl,
      type: 'article',
      jsonLd: buildProjectJsonLd(project, window.location.origin, lang),
    });
  }, [project, ar, lang]);

  if (!data) return null;

  if (!project) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#0F294A]">
          {ar ? 'المشروع غير موجود' : 'Project Not Found'}
        </h1>
        <button
          type="button"
          onClick={() => navigate('/portfolio')}
          className="px-5 py-2.5 rounded-xl bg-[#0F294A] text-white text-sm font-semibold hover:bg-[#0F4C81]"
        >
          {ar ? 'العودة إلى سجل الأعمال' : 'Back to Portfolio'}
        </button>
      </div>
    );
  }

  const BackArrow = ar ? ArrowRight : ArrowLeft;
  const ForwardArrow = ar ? ArrowLeft : ArrowRight;
  const entityType = (project.entityType || 'company') as PortfolioEntityType;
  const lc = PROJECT_LIFECYCLE_LABELS[normalizeProjectStatus(project)];
  const showClientName = Boolean(
    project.clientPermitted && project.showClientName !== false && (project.clientName || linkedPartner)
  );
  const showClientLogo = Boolean(
    project.clientPermitted && project.showClientLogo !== false && (project.clientLogoUrl || linkedPartner?.logoUrl)
  );
  const displayClientLogo = project.clientLogoUrl || linkedPartner?.logoUrl;
  const displayClientName =
    project.clientName || (ar ? linkedPartner?.nameAr : linkedPartner?.nameEn || linkedPartner?.nameAr);

  const liveHref = sanitizeExternalHref(project.liveUrl || project.externalUrl);
  const previewHref = sanitizeExternalHref(project.previewUrl);

  const categoryLabel = getCategoryLabel(project.category, lang);
  const projectTitle = ar ? project.titleAr : project.titleEn;
  const whatsappUrl = buildProjectWhatsAppUrl(
    projectTitle,
    categoryLabel,
    data.company.whatsappIntl || '9647809858673',
    lang
  );
  const inquiryServiceId = mapPortfolioCategoryToServiceId(project.category);

  const contributors = (project.contributorIds || [])
    .map((cid) => {
      const member = data.team.find((m) => m.id === cid);
      if (!member) return null;
      const customRole = project.contributorRoles?.find((r) => r.memberId === cid);
      return {
        member,
        role: customRole ? (ar ? customRole.roleAr : customRole.roleEn) : ar ? member.titleAr : member.titleEn,
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <button
        type="button"
        onClick={() => navigate('/portfolio')}
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-[#0F294A]"
      >
        <BackArrow className="w-4 h-4" />
        <span>{ar ? 'جميع المشاريع والأعمال' : 'All Portfolio Projects'}</span>
      </button>

      {/* Case Study Hero */}
      <RevealSection immediate className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="p-6 sm:p-10 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="space-y-3 flex-1 min-w-[260px]">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${lc.badgeClass}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${lc.dotClass}`} />
                  {ar ? lc.ar : lc.en}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0F4C81]/10 text-[#0F4C81]">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{ar ? ENTITY_TYPE_LABELS[entityType]?.ar : ENTITY_TYPE_LABELS[entityType]?.en}</span>
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                  {categoryLabel}
                </span>
                {project.projectDate && (
                  <span className="inline-flex items-center gap-1 text-slate-500 tabular-nums">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{project.projectDate}</span>
                  </span>
                )}
              </div>

              <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#0F294A]">
                {projectTitle}
              </h1>

              <p className="text-sm sm:text-base text-slate-600 max-w-3xl leading-relaxed">
                {ar ? project.summaryAr : project.summaryEn}
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {liveHref && (
                  <a
                    href={liveHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F294A] text-white text-xs font-semibold hover:bg-[#0F4C81] transition-colors"
                  >
                    <span>{ar ? 'زيارة الموقع المباشر' : 'Visit Live Website'}</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </a>
                )}
                {previewHref && previewHref !== liveHref && (
                  <a
                    href={previewHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
                  >
                    <ExternalLink className="w-4 h-4 text-[#0F4C81]" />
                    <span>{ar ? 'رابط المعاينة' : 'Preview Link'}</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      createServiceRequestUrl({
                        sourceType: 'project',
                        sourceId: project.id,
                        projectId: project.id,
                        projectName: projectTitle,
                        serviceCategory: inquiryServiceId,
                        partnerId: linkedPartner?.id,
                        partnerName: linkedPartner ? (ar ? linkedPartner.nameAr : linkedPartner.nameEn || linkedPartner.nameAr) : undefined,
                        intent: 'similar_project',
                        label: projectTitle,
                      })
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#0F4C81]/30 bg-[#F4F8FC] text-xs font-semibold text-[#0F4C81] hover:bg-[#0F4C81] hover:text-white transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{ar ? 'اطلب خدمة مشابهة' : 'Request Similar Service'}</span>
                </button>
              </div>
              <ContentSocialIcons
                links={data.contentSocialLinks}
                entityType="project"
                entityId={project.id}
                lang={lang}
                className="pt-1"
              />
            </div>

            {(showClientName || showClientLogo) && (
              <div
                onClick={() => linkedPartner && navigate(`/partners/${linkedPartner.slug}`)}
                className={`flex items-center gap-3 p-4 rounded-2xl border border-slate-200 bg-[#FAFBFD] shrink-0 ${
                  linkedPartner ? 'cursor-pointer hover:border-[#0F4C81]/40 hover:bg-white transition-colors' : ''
                }`}
              >
                {showClientLogo && displayClientLogo && (
                  <div className="w-12 h-12 rounded-xl overflow-hidden bg-white border border-slate-200 p-1.5 shrink-0 flex items-center justify-center">
                    <img
                      src={displayClientLogo}
                      alt={displayClientName || 'Client Logo'}
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                )}
                {showClientName && displayClientName && (
                  <div className="text-xs">
                    <div className="text-slate-400">{ar ? 'الجهة المستفيدة' : 'Client / Partner'}</div>
                    <div className="font-bold text-[#0F294A]">{displayClientName}</div>
                    {linkedPartner && (
                      <div className="text-[11px] font-semibold text-[#0F4C81] mt-0.5">
                        {ar ? 'عرض ملف الشريك ←' : 'View Partner Profile →'}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <ParallaxMediaFrame
            immediate
            parallaxDistance={12}
            className="aspect-video rounded-xl overflow-hidden bg-slate-100 border border-slate-200"
          >
            <MediaImage
              src={project.coverImageUrl}
              alt={projectTitle}
              className="w-full h-full object-cover"
            />
          </ParallaxMediaFrame>
        </div>
      </RevealSection>

      {/* Main Content + Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-6">
          {/* Full Overview */}
          <section className="p-6 sm:p-8 rounded-2xl border border-slate-200 bg-white space-y-4">
            <h2 className="text-lg font-bold text-[#0F294A]">
              {ar ? 'وصف المشروع والنطاق المنفذ' : 'Project Overview & Execution Scope'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
              {ar ? project.descriptionAr : project.descriptionEn}
            </p>
          </section>

          {/* Problem / Solution */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {ar ? 'التحدي / الحاجة الفعلية' : 'Client Need & Challenge'}
              </h3>
              <p className="text-sm text-slate-700 leading-relaxed">
                {ar ? project.problemAr : project.problemEn}
              </p>
            </div>
            <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F4C81]">
                {ar ? 'الحل والمنهجية المنفذة' : 'Engineered Solution'}
              </h3>
              <p className="text-sm text-slate-700 leading-relaxed">
                {ar ? project.solutionAr : project.solutionEn}
              </p>
            </div>
          </div>

          {/* Work Stages Timeline */}
          {project.workStages && project.workStages.length > 0 && (
            <section className="p-6 sm:p-8 rounded-2xl border border-slate-200 bg-white space-y-5">
              <h2 className="text-lg font-bold text-[#0F294A]">
                {ar ? 'مراحل العمل والتنفيذ' : 'Work Stages & Delivery Phases'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {project.workStages.map((stage, idx) => (
                  <div
                    key={stage.id || idx}
                    className="p-4 rounded-xl border border-slate-200 bg-[#FAFBFD] space-y-1.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-[#0F294A] text-white text-[11px] font-bold flex items-center justify-center tabular-nums shrink-0">
                        {idx + 1}
                      </span>
                      <h3 className="text-sm font-bold text-[#0F294A]">
                        {ar ? stage.titleAr : stage.titleEn || stage.titleAr}
                      </h3>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {ar ? stage.descAr : stage.descEn || stage.descAr}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Verified Results */}
          {(project.resultsAr || project.resultsEn) && (
            <div className="p-6 rounded-2xl border border-emerald-200 bg-emerald-50/50 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>{ar ? 'النتائج والأثر الموثق' : 'Verified Results & Impact'}</span>
              </h3>
              <p className="text-sm text-slate-800 leading-relaxed">
                {ar ? project.resultsAr : project.resultsEn}
              </p>
            </div>
          )}

          {/* Interface Gallery with Lightbox */}
          {project.galleryUrls && project.galleryUrls.length > 0 && (
            <section className="p-6 rounded-2xl border border-slate-200 bg-white space-y-4">
              <h2 className="text-base font-bold text-[#0F294A]">
                {ar ? 'معرض واجهات وصور المشروع' : 'Interface Gallery'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {project.galleryUrls.map((img, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setLightboxUrl(img)}
                    className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100 group"
                  >
                    <MediaImage
                      src={img}
                      alt={`${projectTitle} ${i + 1}`}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Linked Brand Identity Card */}
          {linkedBrand && (
            <section className="p-6 rounded-2xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl border border-slate-200 bg-[#F6F8FC] p-2.5 flex items-center justify-center shrink-0">
                  <img
                    src={linkedBrand.primaryLogoUrl}
                    alt={ar ? linkedBrand.brandNameAr : linkedBrand.brandNameEn}
                    className="max-w-full max-h-full object-contain"
                  />
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-[#0F4C81] flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5" />
                    <span>{ar ? 'الهوية البصرية المرتبطة' : 'Linked Brand Identity'}</span>
                  </div>
                  <h3 className="text-base font-bold text-[#0F294A]">
                    {ar ? linkedBrand.brandNameAr : linkedBrand.brandNameEn}
                  </h3>
                  {linkedBrand.colorPalette.length > 0 && (
                    <div className="flex items-center gap-1 pt-0.5">
                      {linkedBrand.colorPalette.slice(0, 6).map((c) => (
                        <span
                          key={c.id}
                          className="w-4 h-4 rounded-full border border-slate-200"
                          style={{ backgroundColor: c.hex }}
                          title={`${c.name} ${c.hex}`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate(`/brand-identities/${linkedBrand.slug}`)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-[#FAFBFD] text-xs font-semibold text-[#0F294A] hover:border-[#0F4C81]/40 hover:bg-white shrink-0"
              >
                <span>{ar ? 'استعراض دليل الهوية' : 'Open Brand Book'}</span>
                <ForwardArrow className="w-3.5 h-3.5" />
              </button>
            </section>
          )}
        </div>

        {/* Right Sidebar */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Inquiry CTA Card */}
          <div className="p-6 rounded-2xl border border-[#0F294A]/15 bg-[#F4F8FC] space-y-4">
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-[#0F294A]">
                {ar ? 'هل تحتاج حلاً مشابهاً؟' : 'Need a similar solution?'}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {ar
                  ? 'أرسل طلب خدمة مشابهة وسيتحول تلقائياً بتصنيف المشروع واسمه إلى فريق الأبرز.'
                  : 'Request a similar project and this reference will be attached automatically for our team.'}
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() =>
                  navigate(
                    createServiceRequestUrl({
                      sourceType: 'project',
                      sourceId: project.id,
                      projectId: project.id,
                      projectName: projectTitle,
                      serviceCategory: inquiryServiceId,
                      partnerId: linkedPartner?.id,
                      partnerName: linkedPartner ? (ar ? linkedPartner.nameAr : linkedPartner.nameEn || linkedPartner.nameAr) : undefined,
                      intent: 'similar_project',
                      label: projectTitle,
                    })
                  )
                }
                className="w-full py-2.5 px-4 rounded-xl bg-[#0F294A] text-white text-xs font-semibold hover:bg-[#0F4C81] transition-colors flex items-center justify-center gap-2"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{ar ? 'طلب خدمة مشابهة' : 'Request Similar Service'}</span>
              </button>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-4 rounded-xl border border-emerald-600/30 bg-white text-emerald-700 text-xs font-semibold hover:bg-emerald-50 transition-colors flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>{ar ? 'استفسار مباشر عبر واتساب' : 'Inquire via WhatsApp'}</span>
              </a>
            </div>
          </div>

          {project.servicesProvided && project.servicesProvided.length > 0 && (
            <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-3">
              <h3 className="text-sm font-bold text-[#0F294A] flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#0F4C81]" />
                <span>{ar ? 'الخدمات المقدمة' : 'Services Delivered'}</span>
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-700">
                {project.servicesProvided.map((svc, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB] mt-1.5 shrink-0" />
                    <span>{svc}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {project.technologies && project.technologies.length > 0 && (
            <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-3">
              <h3 className="text-sm font-bold text-[#0F294A]">
                {ar ? 'التقنيات والأدوات' : 'Technologies & Stack'}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {project.technologies.map((tech, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-medium text-slate-700"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* PDFs + Public Portfolio Assets */}
          {((project.pdfs && project.pdfs.length > 0) || publicAssets.length > 0) && (
            <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-3">
              <h3 className="text-sm font-bold text-[#0F294A] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0F4C81]" />
                <span>{ar ? 'الملفات والمرفقات العامة' : 'Public Files & Documents'}</span>
              </h3>
              <div className="space-y-2">
                {(project.pdfs || []).map((pdf) => (
                  <a
                    key={pdf.id}
                    href={`${pdf.fileUrl}${pdf.fileUrl.includes('?') ? '&' : '?'}download=1`}
                    className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2 hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#0F294A] truncate">{pdf.title}</div>
                      {pdf.fileSizeBytes ? (
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {formatBytes(pdf.fileSizeBytes)}
                        </div>
                      ) : null}
                    </div>
                    <Download className="w-4 h-4 text-[#0F4C81] shrink-0" />
                  </a>
                ))}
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
                      <div className="text-xs font-semibold text-[#0F294A] truncate">{asset.fileName}</div>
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

          {(liveHref || previewHref || (project.entityLinks && project.entityLinks.length > 0)) && (
            <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-2.5">
              <h3 className="text-sm font-bold text-[#0F294A]">
                {ar ? 'الروابط الرسمية' : 'Official Links'}
              </h3>
              {liveHref && (
                <a
                  href={liveHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#0F4C81] hover:bg-slate-50"
                >
                  <span>{ar ? 'الموقع المباشر' : 'Live Website'}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </a>
              )}
              {previewHref && previewHref !== liveHref && (
                <a
                  href={previewHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <span>{ar ? 'رابط المعاينة' : 'Preview URL'}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </a>
              )}
              {(project.entityLinks || []).map((lnk, idx) => {
                const safe = sanitizeExternalHref(lnk.url);
                if (!safe) return null;
                return (
                  <a
                    key={idx}
                    href={safe}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <span>{lnk.label}</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </a>
                );
              })}
            </div>
          )}

          {contributors.length > 0 && (
            <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-3">
              <h3 className="text-sm font-bold text-[#0F294A] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#0F4C81]" />
                <span>{ar ? 'فريق العمل المشارك' : 'Project Contributors'}</span>
              </h3>
              <div className="space-y-2.5">
                {contributors.map(({ member, role }) => (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => navigate(`/team/${member.slug}`)}
                    className="w-full text-start flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50"
                  >
                    <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-slate-200">
                      <MediaImage src={member.photoUrl} alt={member.nameEn} className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0F294A] truncate">
                        {ar ? member.nameAr : member.nameEn}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{role}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Related Projects */}
      {relatedProjects.length > 0 && (
        <section className="pt-4 space-y-5">
          <h2 className="font-display text-xl font-bold text-[#0F294A]">
            {ar ? 'مشاريع ذات صلة' : 'Related Projects'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {relatedProjects.map((rel) => (
              <div
                key={rel.id}
                onClick={() => navigate(`/portfolio/${rel.slug}`)}
                className="group cursor-pointer rounded-2xl border border-slate-200 bg-white overflow-hidden hover:border-[#0F4C81]/40 transition-all"
              >
                <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                  <MediaImage
                    src={rel.coverImageUrl}
                    alt={ar ? rel.titleAr : rel.titleEn}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-4 space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#0F4C81]">
                    {getCategoryLabel(rel.category, lang)}
                  </div>
                  <h3 className="text-sm font-bold text-[#0F294A] group-hover:text-[#0F4C81]">
                    {ar ? rel.titleAr : rel.titleEn}
                  </h3>
                </div>
              </div>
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
            <img src={lightboxUrl} alt="Project image preview" className="w-full max-h-[80vh] object-contain rounded-xl" />
          </div>
        </div>
      )}
    </div>
  );
};
