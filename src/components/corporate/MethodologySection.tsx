import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, CheckCircle2, Layers, RefreshCw, Wrench } from 'lucide-react';
import type { CorporateExperienceConfig } from '../../types/corporateExperience';
import { ABRAZ_EASE } from '../../lib/motionTokens';
import { MethodologyStagePanel } from './MethodologyStage';

interface MethodologySectionProps {
  config: CorporateExperienceConfig;
  lang: 'ar' | 'en';
  onNavigate: (path: string) => void;
}

function renderContrastHeadline(headline: string, highlight: string) {
  if (!highlight || !headline.includes(highlight)) {
    return <span>{headline}</span>;
  }
  const idx = headline.indexOf(highlight);
  const before = headline.slice(0, idx);
  const after = headline.slice(idx + highlight.length);
  return (
    <>
      <span>{before}</span>
      <span className="text-[#1D4ED8]">{highlight}</span>
      <span>{after}</span>
    </>
  );
}

export const MethodologySection: React.FC<MethodologySectionProps> = ({
  config,
  lang,
  onNavigate,
}) => {
  const ar = lang === 'ar';
  const ArrowIcon = ar ? ArrowLeft : ArrowRight;
  const stages = useMemo(
    () => [...config.methodologyStages].sort((a, b) => a.displayOrder - b.displayOrder).slice(0, 6),
    [config.methodologyStages]
  );

  const [activeIdx, setActiveIdx] = useState<number>(0);
  const activeStage = stages[activeIdx] || stages[0];

  const execStage = stages.find((s) => s.key === 'execution');
  const reviewStage = stages.find((s) => s.key === 'review');
  const improveStage = stages.find((s) => s.key === 'improvement');

  return (
    <section
      id="methodology"
      aria-labelledby="methodology-heading"
      className="relative bg-[#F7F9FC] py-20 lg:py-28 border-b border-[#E2E8F0] overflow-x-clip"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
        {/* Top Statement Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-3xl space-y-3">
            <p className="text-xs font-semibold tracking-wide text-[#1D4ED8]">
              {ar ? 'منهجية الأبرز' : 'ABRAZ Methodology'}
            </p>
            <h2
              id="methodology-heading"
              className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#0B192C] leading-[1.2] text-balance"
            >
              {renderContrastHeadline(
                ar ? config.methodologyHeadlineAr : config.methodologyHeadlineEn,
                ar ? config.methodologyHeadlineHighlightAr : config.methodologyHeadlineHighlightEn
              )}
            </h2>
            <p className="text-base sm:text-lg text-[#475569] leading-relaxed">
              {ar ? config.methodologySubtitleAr : config.methodologySubtitleEn}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('/methodology')}
            className="self-start lg:self-auto inline-flex items-center gap-2 text-sm font-semibold text-[#1E3A5F] hover:text-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg py-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{ar ? 'استعراض المنهجية الكاملة' : 'Full Methodology Guide'}</span>
            <ArrowIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive 6-Stage Horizontal Stepper */}
        <div
          role="tablist"
          aria-label={ar ? 'مراحل المنهجية الست' : 'Six Methodology Stages'}
          className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-[#E2E8F0]"
        >
          {stages.map((stage, idx) => {
            const isActive = idx === activeIdx;
            const isSeparateLayer =
              stage.key === 'execution' || stage.key === 'review' || stage.key === 'improvement';
            return (
              <button
                key={stage.id}
                type="button"
                role="tab"
                id={`methodology-tab-${stage.key}`}
                aria-selected={isActive}
                aria-controls={`methodology-panel-${stage.key}`}
                data-testid={`methodology-tab-${stage.number}`}
                onClick={() => setActiveIdx(idx)}
                className={`relative px-4 py-2.5 min-h-[42px] rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                  isActive
                    ? 'bg-[#0B192C] text-white shadow-sm'
                    : isSeparateLayer
                    ? 'bg-white text-[#1E3A5F] border border-[#E2E8F0] hover:border-[#2563EB]/45'
                    : 'bg-white/70 text-[#475569] border border-[#E2E8F0]/80 hover:text-[#0B192C] hover:bg-white'
                }`}
              >
                <span
                  className={`font-display tabular-nums text-xs ${
                    isActive ? 'text-[#93C5FD]' : 'text-[#1D4ED8]'
                  }`}
                >
                  {stage.number}
                </span>
                <span>{ar ? stage.labelAr : stage.labelEn}</span>
              </button>
            );
          })}
        </div>

        {/* Main Split: Architectural Layered Depth Visual + Active Stage Details */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Interactive Architectural Layers Stack */}
          <div
            className="lg:col-span-5 relative py-4"
            aria-label={ar ? 'طبقات المنهجية التفاعلية' : 'Interactive Methodology Layers'}
          >
            <div className="flex flex-col gap-2.5">
              {stages.map((stage, idx) => {
                const isActive = idx === activeIdx;
                const isPast = idx < activeIdx;
                // Subtle horizontal depth step mimicking architectural blueprints
                const depthOffset = isActive ? 0 : (idx - activeIdx) * 4;
                const isQualityLoop = stage.key === 'review' || stage.key === 'improvement';

                return (
                  <motion.button
                    key={stage.id}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    animate={{
                      x: ar ? -depthOffset : depthOffset,
                      scale: isActive ? 1.015 : 1,
                    }}
                    transition={{ duration: 0.28, ease: ABRAZ_EASE }}
                    className={`w-full flex items-center justify-between px-5 py-3.5 rounded-xl border text-start transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                      isActive
                        ? 'bg-[#0B192C] border-[#0B192C] text-white shadow-[0_14px_30px_-18px_rgba(11,25,44,0.45)]'
                        : isPast
                        ? 'bg-white border-[#CBD5E1] text-[#0B192C] hover:border-[#2563EB]/45'
                        : isQualityLoop
                        ? 'bg-[#EFF6FF]/65 border-[#BFDBFE] text-[#1E3A5F] hover:border-[#1D4ED8]/50'
                        : 'bg-white/80 border-[#E2E8F0] text-[#475569] hover:border-[#CBD5E1] hover:text-[#0B192C]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className={`font-display tabular-nums text-xs font-bold shrink-0 ${
                          isActive
                            ? 'text-[#93C5FD]'
                            : isQualityLoop
                            ? 'text-[#1D4ED8]'
                            : 'text-[#64748B]'
                        }`}
                      >
                        {stage.number}
                      </span>
                      <span className="font-display text-sm sm:text-[15px] font-bold truncate">
                        {ar ? stage.labelAr : stage.labelEn}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 text-[11px] font-medium">
                      <span className={isActive ? 'text-slate-300' : 'text-[#64748B]'}>
                        {ar ? stage.labelEn : stage.labelAr}
                      </span>
                      <Layers
                        className={`w-3.5 h-3.5 ${
                          isActive ? 'text-[#93C5FD]' : 'text-[#94A3B8]'
                        }`}
                      />
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Active Stage Content Panel */}
          <div className="lg:col-span-7">
            <AnimatePresence mode="wait">
              {activeStage && <MethodologyStagePanel stage={activeStage} lang={lang} />}
            </AnimatePresence>
          </div>
        </div>

        {/* Signature Differentiator: Explicit Visual Separation of Execution ≠ Review ≠ Improvement */}
        <div
          data-testid="methodology-separation-diagram"
          className="rounded-2xl border border-[#E2E8F0] bg-white p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#E2E8F0]">
            <div>
              <h3 className="font-display text-lg sm:text-xl font-bold text-[#0B192C]">
                {ar
                  ? 'الفصل المنهجي بين التنفيذ والمراجعة والتحسين'
                  : 'Clear Separation Between Execution, Review & Improvement'}
              </h3>
              <p className="text-xs sm:text-sm text-[#475569] mt-1">
                {ar
                  ? 'لا نخلط بين بناء الحل والتحقق من جودته ومعالجة ملاحظاته؛ كل مسار له مخرج واضح ومترابط.'
                  : 'Implementation, quality review, and iterative improvement run as three distinct, connected tracks.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5 relative">
            {/* Track A: Execution */}
            <button
              type="button"
              onClick={() => setActiveIdx(3)}
              className={`text-start p-5 rounded-xl border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                activeStage?.key === 'execution'
                  ? 'border-[#0B192C] bg-[#F7F9FC] shadow-xs'
                  : 'border-[#E2E8F0] bg-white hover:border-[#0B192C]/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#0B192C] text-white">
                  <Wrench className="w-4 h-4" />
                </span>
                <span className="font-display tabular-nums text-xs font-bold text-[#0B192C]">
                  {execStage?.number || '04'}
                </span>
              </div>
              <div className="text-xs font-semibold text-[#475569] mb-1">
                {ar ? 'المسار الأول' : 'Track A'}
              </div>
              <div className="font-display text-base font-bold text-[#0B192C] mb-1.5">
                {ar ? 'التنفيذ — تطبيق الحل' : 'Execution — Build & Apply'}
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">
                {ar
                  ? 'إعداد النماذج والأنظمة والأدلة التشغيلية وتفعيلها وفق التصميم المعتمد.'
                  : 'Building and deploying approved systems, manuals, and operational controls.'}
              </p>
            </button>

            {/* Track B: Review */}
            <button
              type="button"
              onClick={() => setActiveIdx(4)}
              className={`text-start p-5 rounded-xl border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                activeStage?.key === 'review'
                  ? 'border-[#1D4ED8] bg-[#EFF6FF]/60 shadow-xs'
                  : 'border-[#E2E8F0] bg-white hover:border-[#1D4ED8]/45'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#1D4ED8] text-white">
                  <CheckCircle2 className="w-4 h-4" />
                </span>
                <span className="font-display tabular-nums text-xs font-bold text-[#1D4ED8]">
                  {reviewStage?.number || '05'}
                </span>
              </div>
              <div className="text-xs font-semibold text-[#1D4ED8] mb-1">
                {ar ? 'المسار الثاني · منفصل' : 'Track B · Distinct'}
              </div>
              <div className="font-display text-base font-bold text-[#0B192C] mb-1.5">
                {ar ? 'المراجعة — التحقق من الجودة' : 'Review — Verify Accuracy'}
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">
                {ar
                  ? 'فحص مطابقة التنفيذ مع التصميم والأهداف، وتوثيق الملاحظات والفجوات بدقة.'
                  : 'Verifying execution against blueprint criteria and logging findings clearly.'}
              </p>
            </button>

            {/* Track C: Improvement */}
            <button
              type="button"
              onClick={() => setActiveIdx(5)}
              className={`text-start p-5 rounded-xl border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                activeStage?.key === 'improvement'
                  ? 'border-[#2563EB] bg-[#EFF6FF]/40 shadow-xs'
                  : 'border-[#E2E8F0] bg-white hover:border-[#2563EB]/45'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#1E3A5F] text-white">
                  <RefreshCw className="w-4 h-4" />
                </span>
                <span className="font-display tabular-nums text-xs font-bold text-[#2563EB]">
                  {improveStage?.number || '06'}
                </span>
              </div>
              <div className="text-xs font-semibold text-[#1E3A5F] mb-1">
                {ar ? 'المسار الثالث · تطويري' : 'Track C · Evolutionary'}
              </div>
              <div className="font-display text-base font-bold text-[#0B192C] mb-1.5">
                {ar ? 'التحسين — معالجة وتطوير' : 'Improvement — Resolve & Evolve'}
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">
                {ar
                  ? 'إغلاق ملاحظات المراجعة وتحويل الاستخدام الفعلي إلى تحديثات مستدامة.'
                  : 'Closing review items and refining the system around evolving needs.'}
              </p>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
