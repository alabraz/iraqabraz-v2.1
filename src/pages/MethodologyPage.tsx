import React, { useEffect } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Layers } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { applyPageSeo } from '../utils/seo';
import { HowWeWorkShowcase } from '../components/motion/HowWeWorkShowcase';

export const MethodologyPage: React.FC = () => {
  const { lang, data, navigate } = usePlatform();
  const ar = lang === 'ar';
  const ArrowIcon = ar ? ArrowLeft : ArrowRight;

  const stages = (data?.methodologyStages || [])
    .filter((s) => s.status === 'published')
    .sort((a, b) => a.displayOrder - b.displayOrder);

  useEffect(() => {
    applyPageSeo({
      title: ar
        ? 'منهجية العمل — من الاستراتيجية إلى التنفيذ | الأبرز'
        : 'Methodology — From Strategy to Execution | ABRAZ',
      description: ar
        ? 'تعرف على منهجية الأبرز المؤسسية المكونة من مراحل مترابطة تبدأ بالاكتشاف والتحليل وتنتهي بالإطلاق والتحسين المستمر.'
        : 'Explore ABRAZ structured execution methodology from discovery and analysis to launch and continuous improvement.',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'HowTo',
        name: ar ? 'منهجية تنفيذ المشاريع في الأبرز' : 'ABRAZ Project Delivery Methodology',
        step: stages.map((st, i) => ({
          '@type': 'HowToStep',
          position: i + 1,
          name: ar ? st.titleAr : st.titleEn,
          text: ar ? st.descriptionAr : st.descriptionEn,
        })),
      },
    });
  }, [ar, stages]);

  return (
    <div className="bg-white min-h-screen">
      {/* Page Intro */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8 space-y-4">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-slate-500">
          <button type="button" onClick={() => navigate('/')} className="hover:text-[#0F294A]">
            {ar ? 'الرئيسية' : 'Home'}
          </button>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-[#0F294A]">
            {ar ? 'منهجية العمل' : 'Methodology'}
          </span>
        </nav>

        <div className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
            <Layers className="w-4 h-4" />
            <span>{ar ? 'إطار العمل المؤسسي' : 'Institutional Delivery Framework'}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F294A]">
            {ar ? 'من الاستراتيجية إلى التنفيذ' : 'From Strategy to Execution'}
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            {ar
              ? 'نعتمد في الأبرز منهجية واضحة وموثقة تقلل المخاطر وتربط كل مرحلة بمخرجات محددة قابلة للمراجعة والقياس.'
              : 'ABRAZ follows a documented, transparent delivery lifecycle tying every stage to verifiable inputs, activities, and approved deliverables.'}
          </p>
        </div>
      </section>

      {/* Interactive Timeline */}
      <HowWeWorkShowcase hideExploreLink hideHeader compact />

      {/* Structured Overview Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
        <h2 className="font-display text-2xl font-bold text-[#0F294A]">
          {ar ? 'ملخص المراحل والمخرجات' : 'Stages & Deliverables Summary'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {stages.map((stage) => (
            <article
              key={stage.id}
              className="rounded-2xl border border-slate-200 bg-[#FAFBFD] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-bold text-[#2563EB]">{stage.stageNumber}</span>
                  {(stage.estimatedDurationAr || stage.estimatedDurationEn) && (
                    <span className="text-slate-500">
                      {ar ? stage.estimatedDurationAr : stage.estimatedDurationEn}
                    </span>
                  )}
                </div>
                <h3 className="text-base font-bold text-[#0F294A]">
                  {ar ? stage.titleAr : stage.titleEn}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {ar ? stage.goalAr || stage.descriptionAr : stage.goalEn || stage.descriptionEn}
                </p>
              </div>
              {stage.deliverables.length > 0 && (
                <div className="pt-3 border-t border-slate-200/80 space-y-1.5">
                  {stage.deliverables.slice(0, 2).map((d) => (
                    <div key={d.id} className="flex items-start gap-1.5 text-xs text-slate-700">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{ar ? d.titleAr : d.titleEn}</span>
                    </div>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-[#F6F9FD] p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-2xl">
            <h3 className="font-display text-xl font-bold text-[#0F294A]">
              {ar ? 'جاهز لتطبيق هذه المنهجية على مشروعك؟' : 'Ready to apply this methodology?'}
            </h3>
            <p className="text-sm text-slate-600">
              {ar
                ? 'اطلب جلسة اكتشاف أولية لمراجعة متطلباتك ووضع خارطة طريق تنفيذية واضحة.'
                : 'Request an initial discovery session to align scope and build an actionable roadmap.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/request-service?source_type=methodology&intent=service_inquiry')}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0F294A] hover:bg-[#0F4C81] text-white text-sm font-semibold shrink-0 transition-colors"
          >
            <span>{ar ? 'اطلب خدمة الآن' : 'Request Service'}</span>
            <ArrowIcon className="w-4 h-4" />
          </button>
        </div>
      </section>
    </div>
  );
};
