import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Compass,
  BarChart3,
  Map,
  Layers,
  Code2,
  ShieldCheck,
  Rocket,
  TrendingUp,
  ArrowLeft,
  ArrowRight,
  Clock,
  CheckCircle2,
  FileText,
  Target,
  Inbox,
  ListChecks,
  ExternalLink,
} from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import type { MethodologyStage } from '../../types/platform';

const ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  compass: Compass,
  'bar-chart': BarChart3,
  barchart3: BarChart3,
  analytics: BarChart3,
  map: Map,
  layers: Layers,
  architecture: Layers,
  code: Code2,
  boxes: Layers,
  'shield-check': ShieldCheck,
  shieldcheck: ShieldCheck,
  shield: ShieldCheck,
  rocket: Rocket,
  'trending-up': TrendingUp,
  trendingup: TrendingUp,
  growth: TrendingUp,
};

function resolveStageIcon(iconName?: string): React.FC<{ className?: string }> {
  if (!iconName) return Compass;
  return ICON_MAP[iconName.toLowerCase()] || Compass;
}

interface HowWeWorkShowcaseProps {
  compact?: boolean;
  hideExploreLink?: boolean;
  hideHeader?: boolean;
}

export const HowWeWorkShowcase: React.FC<HowWeWorkShowcaseProps> = ({
  compact = false,
  hideExploreLink = false,
  hideHeader = false,
}) => {
  const { lang, data, navigate } = usePlatform();
  const ar = lang === 'ar';
  const NextIcon = ar ? ArrowLeft : ArrowRight;
  const PrevIcon = ar ? ArrowRight : ArrowLeft;

  const stages: MethodologyStage[] = useMemo(() => {
    const raw = data?.methodologyStages || [];
    return [...raw]
      .filter((s) => s.status === 'published')
      .sort((a, b) => a.displayOrder - b.displayOrder);
  }, [data?.methodologyStages]);

  const [activeIndex, setActiveIndex] = useState(0);

  if (stages.length === 0) {
    return null;
  }

  const safeIndex = Math.min(Math.max(activeIndex, 0), stages.length - 1);
  const activeStage = stages[safeIndex];
  const ActiveIcon = resolveStageIcon(activeStage.icon);
  const activities = ar ? activeStage.activitiesAr : activeStage.activitiesEn;
  const inputs = ar ? activeStage.inputsAr : activeStage.inputsEn;
  const progressPct = ((safeIndex + 1) / stages.length) * 100;

  return (
    <section
      data-testid="how-we-work-section"
      className={`${compact ? 'py-10' : 'py-16 lg:py-22'} bg-[#FAFBFD] border-y border-slate-200/80`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Section Header */}
        {!hideHeader ? (
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                {ar ? 'من الاستراتيجية إلى التنفيذ' : 'From Strategy to Execution'}
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F294A] leading-tight">
                {ar ? 'منهجية العمل في الأبرز' : 'ABRAZ Execution Methodology'}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {ar
                  ? 'منهجية مؤسسية تفاعلية مرتبطة بقاعدة البيانات تضمن وضوح النطاق، جودة المخرجات، واستمرارية التطوير عبر مراحل مترابطة.'
                  : 'A database-driven institutional methodology ensuring scope clarity, measurable deliverables, and continuous optimization across connected stages.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 shrink-0">
              <div dir="ltr" className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-600 bg-white border border-slate-200 rounded-xl px-3.5 py-2 shadow-2xs">
                <span className="font-bold text-[#0F294A]">{activeStage.stageNumber}</span>
                <span className="text-slate-300">/</span>
                <span>{String(stages.length).padStart(2, '0')}</span>
                <span className="w-16 sm:w-20 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                  <motion.span
                    className="block h-full rounded-full bg-[#2563EB]"
                    animate={{ width: `${progressPct}%` }}
                    transition={{ type: 'spring', stiffness: 260, damping: 28 }}
                  />
                </span>
              </div>

              {!hideExploreLink && (
                <button
                  type="button"
                  onClick={() => navigate('/methodology')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F4C81] hover:text-[#2563EB] transition-colors"
                >
                  <span>{ar ? 'عرض المنهجية الكاملة' : 'Explore Full Methodology'}</span>
                  <NextIcon className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-4">
            <div dir="ltr" className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-600 bg-white border border-slate-200 rounded-xl px-3.5 py-2 shadow-2xs">
              <span className="font-bold text-[#0F294A]">{activeStage.stageNumber}</span>
              <span className="text-slate-300">/</span>
              <span>{String(stages.length).padStart(2, '0')}</span>
              <span className="w-16 sm:w-24 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <motion.span
                  className="block h-full rounded-full bg-[#2563EB]"
                  animate={{ width: `${progressPct}%` }}
                  transition={{ type: 'spring', stiffness: 260, damping: 28 }}
                />
              </span>
            </div>
          </div>
        )}

        {/* Interactive Stage Selector Bar */}
        <div
          role="tablist"
          aria-label={ar ? 'مراحل منهجية العمل' : 'Methodology Stages'}
          className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2"
        >
          {stages.map((stage, idx) => {
            const active = idx === safeIndex;
            const StageIcon = resolveStageIcon(stage.icon);
            return (
              <button
                key={stage.id}
                role="tab"
                type="button"
                aria-selected={active}
                data-testid={`how-stage-${idx + 1}`}
                onClick={() => setActiveIndex(idx)}
                className={`relative rounded-xl border px-3 py-3 text-start transition-colors overflow-hidden ${
                  active
                    ? 'border-[#2563EB]/40 bg-white text-[#0F294A] shadow-sm'
                    : 'border-slate-200/90 bg-white/70 text-slate-600 hover:bg-white hover:border-slate-300'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="methodology-active-bar"
                    className="absolute inset-x-0 top-0 h-1 bg-[#2563EB]"
                    transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                  />
                )}
                <div className="flex items-center justify-between gap-1 mb-1.5">
                  <span
                    className={`text-[11px] font-mono font-bold tabular-nums ${
                      active ? 'text-[#2563EB]' : 'text-slate-400'
                    }`}
                  >
                    {stage.stageNumber}
                  </span>
                  <StageIcon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      active ? 'text-[#2563EB]' : 'text-slate-400'
                    }`}
                  />
                </div>
                <div className="text-xs font-semibold leading-snug line-clamp-2">
                  {ar ? stage.titleAr : stage.titleEn}
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Stage Detail Card (Light Glassmorphic Executive Layout) */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeStage.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-6"
          >
            {/* Stage Top Header */}
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5 pb-6 border-b border-slate-100">
              <div className="flex items-start gap-4 max-w-3xl">
                <div className="w-12 h-12 rounded-2xl bg-[#EEF4FF] border border-[#2563EB]/20 text-[#2563EB] flex items-center justify-center shrink-0">
                  <ActiveIcon className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-bold text-[#2563EB]">
                      {ar ? `المرحلة ${activeStage.stageNumber}` : `Stage ${activeStage.stageNumber}`}
                    </span>
                    {(activeStage.estimatedDurationAr || activeStage.estimatedDurationEn) && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
                          <Clock className="w-3.5 h-3.5 text-[#0F4C81]" />
                          {ar ? activeStage.estimatedDurationAr : activeStage.estimatedDurationEn}
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0F294A]">
                    {ar ? activeStage.titleAr : activeStage.titleEn}
                  </h3>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                    {ar ? activeStage.descriptionAr : activeStage.descriptionEn}
                  </p>
                </div>
              </div>

              {(activeStage.goalAr || activeStage.goalEn) && (
                <div className="lg:max-w-sm w-full rounded-xl bg-[#F6F9FD] border border-slate-200/80 p-4 space-y-1.5 shrink-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F4C81]">
                    <Target className="w-3.5 h-3.5" />
                    <span>{ar ? 'هدف المرحلة' : 'Stage Objective'}</span>
                  </div>
                  <p className="text-sm text-[#0F294A] leading-relaxed font-medium">
                    {ar ? activeStage.goalAr : activeStage.goalEn}
                  </p>
                </div>
              )}
            </div>

            {/* Stage Structured Grid: Activities / Inputs / Deliverables */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Activities */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <ListChecks className="w-4 h-4 text-[#0F4C81]" />
                  <span>{ar ? 'الأنشطة الرئيسية' : 'Key Activities'}</span>
                </div>
                <ul className="space-y-2.5">
                  {activities.length > 0 ? (
                    activities.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-sm text-slate-700 bg-[#FAFBFD] border border-slate-100 rounded-xl px-3.5 py-2.5"
                      >
                        <span className="text-[11px] font-mono text-[#2563EB] font-semibold mt-0.5 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="leading-relaxed">{item}</span>
                      </li>
                    ))
                  ) : (
                    <li className="text-xs text-slate-400">
                      {ar ? 'لا توجد أنشطة مضافة.' : 'No activities listed.'}
                    </li>
                  )}
                </ul>
              </div>

              {/* Inputs */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <Inbox className="w-4 h-4 text-[#0F4C81]" />
                  <span>{ar ? 'المدخلات المطلوبة' : 'Required Inputs'}</span>
                </div>
                <ul className="space-y-2.5">
                  {inputs.length > 0 ? (
                    inputs.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-sm text-slate-700 bg-[#FAFBFD] border border-slate-100 rounded-xl px-3.5 py-2.5"
                      >
                        <CheckCircle2 className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                        <span className="leading-relaxed">{item}</span>
                      </li>
                    ))
                  ) : (
                    <li className="text-xs text-slate-400">
                      {ar ? 'تُحدد حسب نطاق المشروع.' : 'Defined per project scope.'}
                    </li>
                  )}
                </ul>

                {activeStage.linkedDocuments && activeStage.linkedDocuments.length > 0 && (
                  <div className="pt-2 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-[#0F4C81]" />
                      <span>{ar ? 'مستندات وروابط مرجعية' : 'Linked Documents'}</span>
                    </div>
                    <div className="space-y-1.5">
                      {activeStage.linkedDocuments.map((doc) => (
                        <a
                          key={doc.id}
                          href={doc.url}
                          onClick={(e) => {
                            if (doc.url.startsWith('/')) {
                              e.preventDefault();
                              navigate(doc.url);
                            }
                          }}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:border-[#2563EB]/40 text-xs font-medium text-[#0F4C81] transition-colors"
                        >
                          <span className="truncate">{ar ? doc.titleAr : doc.titleEn}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Deliverables */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>{ar ? 'المخرجات المعتمدة' : 'Approved Deliverables'}</span>
                </div>
                <div className="space-y-2.5">
                  {activeStage.deliverables && activeStage.deliverables.length > 0 ? (
                    activeStage.deliverables.map((del) => (
                      <div
                        key={del.id}
                        className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3.5 space-y-1"
                      >
                        <div className="text-sm font-semibold text-[#0F294A]">
                          {ar ? del.titleAr : del.titleEn}
                        </div>
                        {(del.descriptionAr || del.descriptionEn) && (
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {ar ? del.descriptionAr : del.descriptionEn}
                          </p>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400">
                      {ar ? 'لا توجد مخرجات مضافة.' : 'No deliverables listed.'}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Footer Navigation: Previous / Next Stage */}
            <div className="pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={safeIndex === 0}
                onClick={() => setActiveIndex((prev) => Math.max(0, prev - 1))}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#0F294A] hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <PrevIcon className="w-4 h-4" />
                <span>{ar ? 'المرحلة السابقة' : 'Previous Stage'}</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/request-service')}
                className="text-xs font-semibold text-[#0F4C81] hover:underline"
              >
                {ar ? 'ابدأ مشروعك بهذه المنهجية' : 'Start your project with this methodology'}
              </button>

              <button
                type="button"
                disabled={safeIndex === stages.length - 1}
                onClick={() => setActiveIndex((prev) => Math.min(stages.length - 1, prev + 1))}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F294A] hover:bg-[#0F4C81] text-white text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <span>{ar ? 'المرحلة التالية' : 'Next Stage'}</span>
                <NextIcon className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
};
