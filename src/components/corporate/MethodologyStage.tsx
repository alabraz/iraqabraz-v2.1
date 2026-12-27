import React from 'react';
import { motion } from 'motion/react';
import type { CorporateMethodologyStage } from '../../types/corporateExperience';
import { ABRAZ_EASE } from '../../lib/motionTokens';

interface MethodologyStageProps {
  stage: CorporateMethodologyStage;
  lang: 'ar' | 'en';
}

const TRACK_LABELS: Record<
  CorporateMethodologyStage['track'],
  { ar: string; en: string; toneClass: string }
> = {
  understand: {
    ar: 'مسار الفهم والتخطيط',
    en: 'Understanding & Planning Track',
    toneClass: 'text-[#1E3A5F]',
  },
  design: {
    ar: 'مسار التصميم المعماري',
    en: 'Architectural Design Track',
    toneClass: 'text-[#1E3A5F]',
  },
  execute: {
    ar: 'مسار التنفيذ (تطبيق الحل)',
    en: 'Execution Track (Implementation)',
    toneClass: 'text-[#0B192C]',
  },
  review: {
    ar: 'مسار المراجعة (منفصل عن التنفيذ)',
    en: 'Review Track (Separate Verification)',
    toneClass: 'text-[#1D4ED8]',
  },
  improve: {
    ar: 'مسار التحسين (معالجة الملاحظات)',
    en: 'Improvement Track (Resolution & Growth)',
    toneClass: 'text-[#2563EB]',
  },
};

export const MethodologyStagePanel: React.FC<MethodologyStageProps> = ({ stage, lang }) => {
  const ar = lang === 'ar';
  const track = TRACK_LABELS[stage.track];

  return (
    <motion.div
      key={stage.id}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.3, ease: ABRAZ_EASE }}
      role="tabpanel"
      id={`methodology-panel-${stage.key}`}
      aria-labelledby={`methodology-tab-${stage.key}`}
      data-testid={`methodology-panel-${stage.number}`}
      className="rounded-2xl border border-[#E2E8F0] bg-white p-6 sm:p-8 space-y-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className={`text-xs font-semibold ${track.toneClass}`}>
            {ar ? track.ar : track.en}
          </div>
          <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#0B192C] leading-snug">
            {ar ? stage.titleAr : stage.titleEn}
          </h3>
        </div>
        <span className="font-display tabular-nums text-4xl sm:text-5xl font-bold text-[#1D4ED8]/18 leading-none select-none shrink-0">
          {stage.number}
        </span>
      </div>

      <p className="text-sm sm:text-[15px] text-[#475569] leading-relaxed">
        {ar ? stage.descriptionAr : stage.descriptionEn}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5 border-t border-[#E2E8F0]">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[#1E3A5F]">
            {ar ? 'ما الذي نفعله في هذه الطبقة' : 'Primary Focus'}
          </div>
          <p className="text-sm text-[#0B192C] leading-relaxed">
            {ar ? stage.keyActionAr : stage.keyActionEn}
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[#1D4ED8]">
            {ar ? 'المخرج المعتمد' : 'Key Output'}
          </div>
          <p className="text-sm text-[#0B192C] leading-relaxed">
            {ar ? stage.outputAr : stage.outputEn}
          </p>
        </div>
      </div>
    </motion.div>
  );
};
