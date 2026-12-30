import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  Layers,
  AlertCircle,
  Lightbulb,
  Users,
  ClipboardList,
  Cpu,
  FolderKanban,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { applyPageSeo } from '../utils/seo';
import { MediaImage } from '../components/MediaImage';
import { RevealSection } from '../components/MotionPrimitives';
import type { MethodologyStage, PortfolioProject, ServiceItem } from '../types/platform';
import { createServiceRequestUrl } from '../utils/serviceRequestRouting';
import { ContentSocialIcons } from '../components/ContentSocialIcons';

interface ServiceDetailResponse {
  service: ServiceItem;
  category?: {
    id: string;
    slug: string;
    nameAr: string;
    nameEn: string;
  } | null;
  relatedServices: ServiceItem[];
  relatedProjects: PortfolioProject[];
  implementationStages: MethodologyStage[];
}

export const ServiceDetailPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { lang, currency, data, navigate, setPreselectedService } = usePlatform();
  const ar = lang === 'ar';
  const ArrowIcon = ar ? ArrowLeft : ArrowRight;

  const [detail, setDetail] = useState<ServiceDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/public/services/${encodeURIComponent(slug)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active) return;
        if (payload?.service) {
          setDetail(payload);
        } else {
          // Fallback to bootstrap data if available
          const localSrv = data?.services.find((s) => s.slug === slug);
          if (localSrv) {
            setDetail({
              service: localSrv,
              category: data?.serviceCategories?.find((c) => c.id === localSrv.strategicCategoryId) || null,
              relatedServices: (data?.services || []).filter((s) => localSrv.relatedServiceIds?.includes(s.id)),
              relatedProjects: (data?.portfolio || []).filter((p) => localSrv.relatedProjectIds?.includes(p.id)),
              implementationStages: (data?.methodologyStages || []).filter((st) =>
                localSrv.implementationStageIds?.includes(st.id)
              ),
            });
          } else {
            setDetail(null);
          }
        }
      })
      .catch(() => {
        if (!active) return;
        setDetail(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, data]);

  useEffect(() => {
    if (!detail?.service) return;
    const srv = detail.service;
    const title = ar
      ? srv.seoTitleAr || `${srv.titleAr} | الأبرز`
      : srv.seoTitleEn || `${srv.titleEn} | ABRAZ`;
    const description = ar
      ? srv.seoDescriptionAr || srv.shortDescAr
      : srv.seoDescriptionEn || srv.shortDescEn;

    applyPageSeo({
      title,
      description,
      image: srv.ogImageUrl || srv.coverImageUrl,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: ar ? srv.titleAr : srv.titleEn,
        description,
        provider: {
          '@type': 'Organization',
          name: 'ABRAZ | الأبرز',
          url: 'https://iraqabraz.com',
        },
        serviceType: detail.category ? (ar ? detail.category.nameAr : detail.category.nameEn) : srv.category,
        areaServed: 'IQ',
      },
    });
  }, [detail, ar]);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-24 text-center text-sm text-slate-500">
        {ar ? 'جاري تحميل تفاصيل الخدمة...' : 'Loading service details...'}
      </div>
    );
  }

  if (!detail?.service) {
    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#0F294A]">
          {ar ? 'الخدمة غير موجودة' : 'Service not found'}
        </h1>
        <button
          type="button"
          onClick={() => navigate('/services')}
          className="px-5 py-2.5 rounded-xl bg-[#0F294A] text-white text-xs font-semibold"
        >
          {ar ? 'العودة إلى الخدمات' : 'Back to Services'}
        </button>
      </div>
    );
  }

  const srv = detail.service;
  const problems = (ar ? srv.businessProblemsAr : srv.businessProblemsEn) || [];
  const solutions = (ar ? srv.proposedSolutionsAr : srv.proposedSolutionsEn) || [];
  const deliverables = (ar ? srv.deliverablesAr : srv.deliverablesEn) || [];
  const benefits = (ar ? srv.benefitsAr : srv.benefitsEn) || [];
  const targetAudience = (ar ? srv.targetAudienceAr : srv.targetAudienceEn) || [];
  const requirements = (ar ? srv.requirementsAr : srv.requirementsEn) || [];
  const technologies = srv.technologies || [];
  const faqs = srv.faqs || [];

  const priceDisplay = (() => {
    if (srv.pricingModel === 'custom_quote' || (!srv.startingPriceUSD && !srv.startingPriceIQD)) {
      return ar ? 'عرض سعر مخصص حسب النطاق' : 'Custom quote by scope';
    }
    const min = currency === 'IQD' ? srv.startingPriceIQD : srv.startingPriceUSD;
    const max = currency === 'IQD' ? srv.priceMaxIQD : srv.priceMaxUSD;
    if (!min) return ar ? 'عرض سعر مخصص حسب النطاق' : 'Custom quote by scope';
    return max && max > min
      ? `${min.toLocaleString()} – ${max.toLocaleString()} ${currency}`
      : `${ar ? 'يبدأ من' : 'From'} ${min.toLocaleString()} ${currency}`;
  })();

  const handleRequest = () => {
    setPreselectedService(srv.category);
    navigate(
      createServiceRequestUrl({
        sourceType: 'service',
        sourceId: srv.id,
        serviceId: srv.id,
        serviceSlug: srv.slug,
        serviceCategory: srv.category,
        intent: 'service_inquiry',
        label: ar ? srv.titleAr : srv.titleEn,
      })
    );
  };

  return (
    <div className="bg-[#FAFBFD] min-h-screen">
      {/* Header & Breadcrumbs */}
      <section className="bg-white border-b border-slate-200/80 py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <button type="button" onClick={() => navigate('/')} className="hover:text-[#0F294A]">
              {ar ? 'الرئيسية' : 'Home'}
            </button>
            <span aria-hidden="true">/</span>
            <button type="button" onClick={() => navigate('/services')} className="hover:text-[#0F294A]">
              {ar ? 'الخدمات' : 'Services'}
            </button>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-[#0F294A]">
              {ar ? srv.titleAr : srv.titleEn}
            </span>
          </nav>

          <RevealSection immediate className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8 space-y-4">
              {detail.category && (
                <div className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                  {ar ? detail.category.nameAr : detail.category.nameEn}
                </div>
              )}
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F294A] leading-tight">
                {ar ? srv.titleAr : srv.titleEn}
              </h1>
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-3xl">
                {ar ? srv.descriptionAr : srv.descriptionEn}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleRequest}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0F294A] hover:bg-[#0F4C81] text-white text-sm font-semibold transition-colors"
                >
                  <span>{ar ? srv.ctaLabelAr : srv.ctaLabelEn}</span>
                  <ArrowIcon className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/methodology')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-300 bg-white text-[#0F294A] hover:bg-slate-50 text-sm font-medium transition-colors"
                >
                  <Layers className="w-4 h-4 text-[#0F4C81]" />
                  <span>{ar ? 'منهجية التنفيذ' : 'Execution Methodology'}</span>
                </button>
              </div>

              <ContentSocialIcons
                links={data?.contentSocialLinks}
                entityType="service"
                entityId={srv.id}
                lang={lang}
                className="pt-1"
              />
            </div>

            <aside className="lg:col-span-4 w-full rounded-2xl border border-slate-200 bg-[#F6F9FD] p-6 space-y-4">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-slate-500">
                  {ar ? 'التقدير الزمني المعتاد' : 'Typical Timeline'}
                </div>
                <div className="flex items-center gap-2 text-sm font-bold text-[#0F294A]">
                  <Clock className="w-4 h-4 text-[#2563EB]" />
                  <span>{ar ? srv.estimatedDurationAr : srv.estimatedDurationEn}</span>
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200/80 space-y-1">
                <div className="text-xs font-semibold text-slate-500">
                  {ar ? 'نموذج التسعير' : 'Pricing Model'}
                </div>
                <div className="text-sm font-bold text-[#0F294A]">{priceDisplay}</div>
              </div>
              {benefits.length > 0 && (
                <div className="pt-3 border-t border-slate-200/80 space-y-2">
                  <div className="text-xs font-semibold text-slate-500">
                    {ar ? 'أبرز القيم المضافة' : 'Key Outcomes'}
                  </div>
                  <ul className="space-y-1.5">
                    {benefits.slice(0, 3).map((b, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-slate-700">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </aside>
          </RevealSection>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
        {/* Problems & Solutions */}
        {(problems.length > 0 || solutions.length > 0) && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {problems.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                <div className="flex items-center gap-2 text-sm font-bold text-[#0F294A]">
                  <AlertCircle className="w-4 h-4 text-[#DC2626]" />
                  <span>{ar ? 'التحديات والمشكلات التي تعالجها الخدمة' : 'Business Problems Addressed'}</span>
                </div>
                <ul className="space-y-2.5">
                  {problems.map((p, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 leading-relaxed">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626] shrink-0 mt-2" />
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {solutions.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                <div className="flex items-center gap-2 text-sm font-bold text-[#0F294A]">
                  <Lightbulb className="w-4 h-4 text-[#2563EB]" />
                  <span>{ar ? 'الحلول المعمارية والتشغيلية المقترحة' : 'Proposed Solutions'}</span>
                </div>
                <ul className="space-y-2.5">
                  {solutions.map((sol, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 leading-relaxed">
                      <Check className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                      <span>{sol}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* Deliverables */}
        {deliverables.length > 0 && (
          <section className="space-y-5">
            <h2 className="font-display text-2xl font-bold text-[#0F294A]">
              {ar ? 'المخرجات المعتمدة' : 'Approved Deliverables'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {deliverables.map((del, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-white p-5 flex items-start gap-3"
                >
                  <span className="w-7 h-7 rounded-lg bg-[#EEF4FF] text-[#2563EB] text-xs font-mono font-bold flex items-center justify-center shrink-0 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="text-sm font-medium text-[#0F294A] leading-relaxed">{del}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Linked Methodology Stages */}
        {detail.implementationStages.length > 0 && (
          <section className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="font-display text-2xl font-bold text-[#0F294A]">
                {ar ? 'مراحل التنفيذ المرتبطة بمنهجية الأبرز' : 'Implementation Stages'}
              </h2>
              <button
                type="button"
                onClick={() => navigate('/methodology')}
                className="text-xs font-semibold text-[#0F4C81] hover:underline"
              >
                {ar ? 'استعراض جميع المراحل' : 'View All Methodology Stages'}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {detail.implementationStages.map((stage) => (
                <div
                  key={stage.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 space-y-2"
                >
                  <div className="text-xs font-mono font-bold text-[#2563EB]">
                    {stage.stageNumber}
                  </div>
                  <h3 className="text-sm font-bold text-[#0F294A]">
                    {ar ? stage.titleAr : stage.titleEn}
                  </h3>
                  <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                    {ar ? stage.goalAr || stage.descriptionAr : stage.goalEn || stage.descriptionEn}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Audience, Requirements & Technologies */}
        {(targetAudience.length > 0 || requirements.length > 0 || technologies.length > 0) && (
          <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {targetAudience.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <Users className="w-4 h-4 text-[#0F4C81]" />
                  <span>{ar ? 'الجهات المستفيدة' : 'Target Audience'}</span>
                </div>
                <ul className="space-y-2 text-sm text-slate-700">
                  {targetAudience.map((aud, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#0F4C81] shrink-0 mt-0.5" />
                      <span>{aud}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {requirements.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <ClipboardList className="w-4 h-4 text-[#0F4C81]" />
                  <span>{ar ? 'متطلبات البدء' : 'Engagement Requirements'}</span>
                </div>
                <ul className="space-y-2 text-sm text-slate-700">
                  {requirements.map((req, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0 mt-2" />
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {technologies.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <Cpu className="w-4 h-4 text-[#0F4C81]" />
                  <span>{ar ? 'الأدوات والتقنيات' : 'Tools & Technologies'}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {technologies.map((tech) => (
                    <span
                      key={tech}
                      className="px-3 py-1 rounded-lg border border-slate-200 bg-[#FAFBFD] text-xs font-medium text-[#0F294A]"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Related Projects */}
        {detail.relatedProjects.length > 0 && (
          <section className="space-y-5">
            <div className="flex items-center gap-2">
              <FolderKanban className="w-5 h-5 text-[#0F4C81]" />
              <h2 className="font-display text-2xl font-bold text-[#0F294A]">
                {ar ? 'مشاريع ذات صلة' : 'Related Projects'}
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {detail.relatedProjects.map((proj) => (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => navigate(`/portfolio/${proj.slug}`)}
                  className="text-start rounded-2xl border border-slate-200 bg-white overflow-hidden hover:border-[#2563EB]/40 transition-all group"
                >
                  <div className="aspect-video bg-slate-100 overflow-hidden">
                    <MediaImage
                      src={proj.coverImageUrl}
                      alt={ar ? proj.titleAr : proj.titleEn}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </div>
                  <div className="p-4 space-y-1">
                    <h3 className="text-sm font-bold text-[#0F294A] group-hover:text-[#0F4C81]">
                      {ar ? proj.titleAr : proj.titleEn}
                    </h3>
                    <p className="text-xs text-slate-600 line-clamp-2">
                      {ar ? proj.summaryAr : proj.summaryEn}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* FAQs */}
        {faqs.length > 0 && (
          <section className="space-y-5 max-w-4xl">
            <h2 className="font-display text-2xl font-bold text-[#0F294A]">
              {ar ? 'الأسئلة الشائعة' : 'Frequently Asked Questions'}
            </h2>
            <div className="space-y-3">
              {faqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div key={faq.id} className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      className="w-full flex items-center justify-between gap-4 px-5 py-4 text-start text-sm font-semibold text-[#0F294A]"
                    >
                      <span>{ar ? faq.questionAr : faq.questionEn}</span>
                      <ChevronDown className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                        {ar ? faq.answerAr : faq.answerEn}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Related Services */}
        {detail.relatedServices.length > 0 && (
          <section className="space-y-5 pt-4 border-t border-slate-200">
            <h2 className="font-display text-xl font-bold text-[#0F294A]">
              {ar ? 'خدمات مكملة' : 'Related Services'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {detail.relatedServices.map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => navigate(`/services/${rel.slug}`)}
                  className="text-start rounded-xl border border-slate-200 bg-white p-5 hover:border-[#2563EB]/40 transition-colors space-y-2"
                >
                  <div className="text-sm font-bold text-[#0F294A]">
                    {ar ? rel.titleAr : rel.titleEn}
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">
                    {ar ? rel.shortDescAr : rel.shortDescEn}
                  </p>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
