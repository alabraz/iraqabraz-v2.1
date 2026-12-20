import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Calendar,
  Download,
  FileText,
  Layers,
  Users,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { MediaImage } from '../components/MediaImage';
import { ParallaxMediaFrame, RevealSection } from '../components/MotionPrimitives';
import { formatBytes } from '../utils/fileUpload';
import type { PortfolioEntityType } from '../types/platform';

const ENTITY_TYPE_LABELS: Record<PortfolioEntityType, { ar: string; en: string }> = {
  individual: { ar: 'فرد', en: 'Individual' },
  company: { ar: 'شركة', en: 'Company' },
  organization: { ar: 'منظمة', en: 'Organization' },
  office: { ar: 'مكتب', en: 'Office' },
  team: { ar: 'فريق', en: 'Team' },
  institution: { ar: 'مؤسسة', en: 'Institution' },
  government: { ar: 'جهة حكومية', en: 'Government Entity' },
  other: { ar: 'جهة أخرى', en: 'Other Entity' },
};

const CATEGORY_LABELS: Record<string, { ar: string; en: string }> = {
  websites: { ar: 'المواقع والمنصات', en: 'Websites' },
  applications: { ar: 'التطبيقات', en: 'Applications' },
  business_systems: { ar: 'أنظمة الأعمال', en: 'Business Systems' },
  financial_projects: { ar: 'المشاريع المالية', en: 'Financial Projects' },
  administrative_solutions: { ar: 'الحلول الإدارية', en: 'Administrative Solutions' },
  digital_transformation: { ar: 'التحول الرقمي', en: 'Digital Transformation' },
  consulting: { ar: 'الاستشارات', en: 'Consulting' },
  design: { ar: 'التصميم', en: 'Design' },
  automation: { ar: 'الأتمتة', en: 'Automation' },
  data_analysis: { ar: 'تحليل البيانات', en: 'Data Analysis' },
  other: { ar: 'أخرى', en: 'Other' },
};

export const PortfolioProjectPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { lang, data, navigate } = usePlatform();
  const ar = lang === 'ar';
  if (!data) return null;

  const decodedSlug = (() => {
    try {
      return decodeURIComponent(slug);
    } catch {
      return slug;
    }
  })();

  const project = data.portfolio.find((p) => p.slug === slug || p.slug === decodedSlug || p.id === slug);
  if (!project) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-950 dark:text-white">
          {ar ? 'المشروع غير موجود' : 'Project Not Found'}
        </h1>
        <button
          type="button"
          onClick={() => navigate('/portfolio')}
          className="px-5 py-2.5 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-sm font-semibold"
        >
          {ar ? 'العودة إلى سجل الأعمال' : 'Back to Portfolio'}
        </button>
      </div>
    );
  }

  const BackArrow = ar ? ArrowRight : ArrowLeft;
  const entityType = (project.entityType || 'company') as PortfolioEntityType;
  const showClientName = Boolean(project.clientPermitted && (project.showClientName !== false) && project.clientName);
  const showClientLogo = Boolean(project.clientPermitted && (project.showClientLogo !== false) && project.clientLogoUrl);

  const contributors = (project.contributorIds || [])
    .map((cid) => {
      const member = data.team.find((m) => m.id === cid);
      if (!member) return null;
      const customRole = project.contributorRoles?.find((r) => r.memberId === cid);
      return { member, role: customRole ? (ar ? customRole.roleAr : customRole.roleEn) : (ar ? member.titleAr : member.titleEn) };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <button
        type="button"
        onClick={() => navigate('/portfolio')}
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white"
      >
        <BackArrow className="w-4 h-4" />
        <span>{ar ? 'جميع المشاريع والأعمال' : 'All Portfolio Projects'}</span>
      </button>

      {/* Hero Header */}
      <RevealSection immediate className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] overflow-hidden">
        <div className="p-6 sm:p-10 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0F4C81]/10 text-[#0F4C81] dark:text-blue-400">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{ar ? ENTITY_TYPE_LABELS[entityType]?.ar : ENTITY_TYPE_LABELS[entityType]?.en}</span>
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {ar ? CATEGORY_LABELS[project.category]?.ar || project.category : CATEGORY_LABELS[project.category]?.en || project.category}
                </span>
                <span className="inline-flex items-center gap-1 text-slate-500 tabular-nums">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{project.projectDate}</span>
                </span>
              </div>
              <h1 className="font-display text-2xl sm:text-4xl font-bold text-slate-950 dark:text-white">
                {ar ? project.titleAr : project.titleEn}
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-3xl">
                {ar ? project.summaryAr : project.summaryEn}
              </p>
            </div>

            {(showClientName || showClientLogo) && (
              <div className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 shrink-0">
                {showClientLogo && (
                  <div className="w-12 h-12 rounded-lg overflow-hidden bg-white border border-slate-200 dark:border-slate-700 p-1 shrink-0">
                    <MediaImage
                      src={project.clientLogoUrl!}
                      alt={project.clientName || 'Client Logo'}
                      className="w-full h-full object-contain"
                    />
                  </div>
                )}
                {showClientName && (
                  <div className="text-xs">
                    <div className="text-slate-400">{ar ? 'الجهة المستفيدة' : 'Client / Entity'}</div>
                    <div className="font-bold text-slate-900 dark:text-white">{project.clientName}</div>
                  </div>
                )}
              </div>
            )}
          </div>

          <ParallaxMediaFrame immediate parallaxDistance={12} className="aspect-video rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <MediaImage
              src={project.coverImageUrl}
              alt={ar ? project.titleAr : project.titleEn}
              className="w-full h-full object-cover"
            />
          </ParallaxMediaFrame>
        </div>
      </RevealSection>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-6">
          {/* Full Overview */}
          <section className="p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-4">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              {ar ? 'وصف المشروع والنطاق المنفذ' : 'Project Overview & Execution'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {ar ? project.descriptionAr : project.descriptionEn}
            </p>
          </section>

          {/* Problem / Solution / Outcome */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {ar ? 'التحدي / المتطلب الأساسي' : 'Problem & Challenge'}
              </h3>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {ar ? project.problemAr : project.problemEn}
              </p>
            </div>
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {ar ? 'المعالجة والحل الهندسي' : 'Engineered Solution'}
              </h3>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {ar ? project.solutionAr : project.solutionEn}
              </p>
            </div>
          </div>

          {(project.resultsAr || project.resultsEn) && (
            <div className="p-6 rounded-2xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                {ar ? 'النتائج والأثر الموثق' : 'Verified Results & Impact'}
              </h3>
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {ar ? project.resultsAr : project.resultsEn}
              </p>
            </div>
          )}

          {/* Gallery Images */}
          {project.galleryUrls && project.galleryUrls.length > 0 && (
            <section className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-4">
              <h2 className="text-base font-bold text-slate-950 dark:text-white">
                {ar ? 'معرض صور المشروع' : 'Project Gallery'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {project.galleryUrls.map((img, i) => (
                  <div
                    key={i}
                    className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900"
                  >
                    <MediaImage src={img} alt={`${project.titleEn} ${i + 1}`} className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right Sidebar: Services, Tech, PDFs, Links, Contributors */}
        <aside className="lg:col-span-4 space-y-5">
          {project.servicesProvided && project.servicesProvided.length > 0 && (
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-3">
              <h3 className="text-sm font-bold text-slate-950 dark:text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#0F4C81] dark:text-blue-400" />
                <span>{ar ? 'الخدمات المقدمة' : 'Services Delivered'}</span>
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                {project.servicesProvided.map((svc, idx) => (
                  <li key={idx}>• {svc}</li>
                ))}
              </ul>
            </div>
          )}

          {project.technologies && project.technologies.length > 0 && (
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-3">
              <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                {ar ? 'التقنيات والأدوات' : 'Technologies & Stack'}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {project.technologies.map((tech, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          )}

          {project.pdfs && project.pdfs.length > 0 && (
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-3">
              <h3 className="text-sm font-bold text-slate-950 dark:text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0F4C81] dark:text-blue-400" />
                <span>{ar ? 'مرفقات ووثائق PDF' : 'Case Study Documents (PDF)'}</span>
              </h3>
              <div className="space-y-2">
                {project.pdfs.map((pdf) => (
                  <a
                    key={pdf.id}
                    href={`${pdf.fileUrl}${pdf.fileUrl.includes('?') ? '&' : '?'}download=1`}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {pdf.title}
                      </div>
                      {pdf.fileSizeBytes ? (
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {formatBytes(pdf.fileSizeBytes)}
                        </div>
                      ) : null}
                    </div>
                    <Download className="w-4 h-4 text-[#0F4C81] dark:text-blue-400 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {(project.externalUrl || (project.entityLinks && project.entityLinks.length > 0)) && (
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-2.5">
              <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                {ar ? 'الروابط الرسمية' : 'Official Links'}
              </h3>
              {project.externalUrl && (
                <a
                  href={project.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0F4C81] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <span>{ar ? 'معاينة المشروع / الموقع' : 'Visit Project / Platform'}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </a>
              )}
              {(project.entityLinks || []).map((lnk, idx) => (
                <a
                  key={idx}
                  href={lnk.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <span>{lnk.label}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </a>
              ))}
            </div>
          )}

          {contributors.length > 0 && (
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-3">
              <h3 className="text-sm font-bold text-slate-950 dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-[#0F4C81] dark:text-blue-400" />
                <span>{ar ? 'فريق العمل المشارك' : 'Project Contributors'}</span>
              </h3>
              <div className="space-y-2.5">
                {contributors.map(({ member, role }) => (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => navigate(`/team/${member.slug}`)}
                    className="w-full text-start flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-slate-200">
                      <MediaImage src={member.photoUrl} alt={member.nameEn} className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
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
    </div>
  );
};
