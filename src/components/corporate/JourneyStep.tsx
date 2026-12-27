import React from 'react';
import type { ClientJourneyStage } from '../../types/corporateExperience';

interface JourneyStepProps {
  stage: ClientJourneyStage;
  lang: 'ar' | 'en';
  index: number;
  isReached: boolean;
  isCurrent: boolean;
}

export const JourneyStep: React.FC<JourneyStepProps> = ({
  stage,
  lang,
  index,
  isReached,
  isCurrent,
}) => {
  const ar = lang === 'ar';
  const alignStartOnDesktop = index % 2 === 0;
  const title = ar ? stage.titleAr : stage.titleEn;
  const summary = ar ? stage.summaryAr : stage.summaryEn;
  const focus = ar ? stage.focusAr : stage.focusEn;
  const outputs = ar ? stage.outputsAr : stage.outputsEn;

  return (
    <div
      data-journey-step
      data-testid={`journey-step-${stage.number}`}
      data-active={isCurrent ? 'true' : 'false'}
      className="relative grid grid-cols-1 md:grid-cols-12 items-center gap-4 md:gap-8"
    >
      {/* Mobile anchor dot on single vertical rail */}
      <span
        aria-hidden="true"
        className={`md:hidden absolute start-4 top-8 -translate-x-1/2 rtl:translate-x-1/2 h-4 w-4 rounded-full border-2 transition-colors duration-300 z-10 ${
          isReached
            ? 'bg-[#1D4ED8] border-white shadow-[0_0_0_3px_rgba(29,78,216,0.2)]'
            : 'bg-white border-[#CBD5E1]'
        }`}
      />

      {/* Desktop spacer column for alternating rhythm */}
      {!alignStartOnDesktop && <div className="hidden md:block md:col-span-7" aria-hidden="true" />}

      {/* Stage Card */}
      <article
        className={`ms-10 md:ms-0 md:col-span-5 rounded-2xl border p-6 sm:p-7 transition-[border-color,background-color,box-shadow] duration-300 ${
          isCurrent
            ? 'bg-white border-[#2563EB]/50 shadow-[0_18px_40px_-24px_rgba(11,25,44,0.25)]'
            : isReached
            ? 'bg-white border-[#CBD5E1] shadow-[0_6px_20px_-16px_rgba(11,25,44,0.14)]'
            : 'bg-[#F7F9FC] border-[#E2E8F0]'
        }`}
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="space-y-1">
            <span
              className={`font-display tabular-nums text-xs font-bold tracking-wide transition-colors duration-300 ${
                isReached ? 'text-[#1D4ED8]' : 'text-[#64748B]'
              }`}
            >
              {ar ? `المرحلة ${stage.number}` : `Stage ${stage.number}`}
            </span>
            <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0B192C] leading-snug">
              {title}
            </h3>
          </div>
          <span
            aria-hidden="true"
            className={`font-display tabular-nums text-3xl sm:text-4xl font-bold leading-none select-none transition-colors duration-300 ${
              isCurrent
                ? 'text-[#1D4ED8]/28'
                : isReached
                ? 'text-[#1E3A5F]/18'
                : 'text-[#0B192C]/[0.08]'
            }`}
          >
            {stage.number}
          </span>
        </div>

        <p className="text-sm sm:text-[15px] text-[#475569] leading-relaxed mb-5">
          {summary}
        </p>

        <div className="pt-4 border-t border-[#E2E8F0] space-y-2.5">
          <p className="text-xs font-semibold text-[#1E3A5F]">{focus}</p>
          {outputs.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#475569]">
              {outputs.map((out, i) => (
                <React.Fragment key={i}>
                  {i > 0 && (
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                  )}
                  <span>{out}</span>
                </React.Fragment>
              ))}
            </div>
          )}
        </div>
      </article>

      {/* Desktop spacer column on opposite side */}
      {alignStartOnDesktop && <div className="hidden md:block md:col-span-7" aria-hidden="true" />}
    </div>
  );
};
