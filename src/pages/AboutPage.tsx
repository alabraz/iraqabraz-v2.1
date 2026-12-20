import React from 'react';
import { ArrowRight, ArrowLeft } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT, t } from '../i18n/translations';
import { BrandMark } from '../components/BrandMark';
import {
  MagneticButton,
  RevealSection,
  StaggerCard,
  StaggerGrid,
} from '../components/MotionPrimitives';

export const AboutPage: React.FC = () => {
  const { lang, data, navigate } = usePlatform();
  if (!data) return null;
  const { company, homepage } = data;
  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-16">
      <RevealSection immediate className="max-w-3xl space-y-4">
        <div className="flex items-center gap-3">
          <BrandMark size="md" framed />
          <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81] dark:text-blue-400">
            {t(UI_TEXT.nav.about, lang)}
          </span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-950 dark:text-white text-balance">
          {lang === 'ar' ? company.taglineAr : company.taglineEn}
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
          {lang === 'ar' ? company.introAr : company.introEn}
        </p>
      </RevealSection>

      {/* Vision, Mission, Philosophy */}
      <StaggerGrid immediate className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StaggerCard className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]">
          <h2 className="text-sm font-semibold text-[#0F4C81] dark:text-blue-400 mb-3">
            {lang === 'ar' ? 'الرؤية' : 'Vision'}
          </h2>
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {lang === 'ar' ? company.visionAr : company.visionEn}
          </p>
        </StaggerCard>

        <StaggerCard className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]">
          <h2 className="text-sm font-semibold text-[#0F4C81] dark:text-blue-400 mb-3">
            {lang === 'ar' ? 'الرسالة' : 'Mission'}
          </h2>
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {lang === 'ar' ? company.missionAr : company.missionEn}
          </p>
        </StaggerCard>

        <StaggerCard className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]">
          <h2 className="text-sm font-semibold text-[#0F4C81] dark:text-blue-400 mb-3">
            {lang === 'ar' ? 'فلسفة العمل' : 'Business Philosophy'}
          </h2>
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {lang === 'ar' ? company.philosophyAr : company.philosophyEn}
          </p>
        </StaggerCard>
      </StaggerGrid>

      {/* Core Values */}
      <div>
        <RevealSection>
          <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white mb-6">
            {lang === 'ar' ? 'القيم المؤسسية' : 'Core Values'}
          </h2>
        </RevealSection>
        <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {company.values.map((val, i) => (
            <StaggerCard key={val.id} className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]">
              <div className="text-xs font-mono text-slate-400 mb-2 tabular-nums">0{i + 1}.</div>
              <h3 className="text-base font-semibold text-slate-950 dark:text-white mb-2">
                {lang === 'ar' ? val.titleAr : val.titleEn}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {lang === 'ar' ? val.descAr : val.descEn}
              </p>
            </StaggerCard>
          ))}
        </StaggerGrid>
      </div>

      {/* Strategic Approach & Methodology */}
      <RevealSection className="grid grid-cols-1 lg:grid-cols-2 gap-8 p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]">
        <div className="space-y-3">
          <h2 className="text-xl font-bold text-slate-950 dark:text-white">
            {lang === 'ar' ? 'النهج الاستراتيجي' : 'Strategic Approach'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {lang === 'ar' ? company.strategicApproachAr : company.strategicApproachEn}
          </p>
        </div>
        <div className="space-y-3">
          <h2 className="text-xl font-bold text-slate-950 dark:text-white">
            {lang === 'ar' ? 'منهجية التنفيذ' : 'Execution Methodology'}
          </h2>
          <p className="text-sm font-medium text-[#0F4C81] dark:text-blue-400 leading-relaxed">
            {lang === 'ar' ? company.methodologyAr : company.methodologyEn}
          </p>
        </div>
      </RevealSection>

      {/* Capabilities */}
      <div>
        <RevealSection>
          <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white mb-6">
            {lang === 'ar' ? 'القدرات والخبرات التخصصية' : 'Capabilities & Core Expertise'}
          </h2>
        </RevealSection>
        <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {homepage.capabilities.map((cap) => (
            <StaggerCard key={cap.id} className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]">
              <div className="text-xs font-mono text-slate-400 mb-2">{cap.index}.</div>
              <h3 className="text-base font-semibold text-slate-950 dark:text-white mb-1.5">
                {lang === 'ar' ? cap.titleAr : cap.titleEn}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {lang === 'ar' ? cap.descAr : cap.descEn}
              </p>
            </StaggerCard>
          ))}
        </StaggerGrid>
      </div>

      {/* Why ABRAZ & CTA */}
      <RevealSection className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 p-8 rounded-2xl bg-[#0A0F1A] text-white">
        <div className="flex items-start gap-4 max-w-xl">
          <BrandMark size="xl" tone="dark" framed className="hidden sm:inline-flex mt-0.5" />
          <div className="space-y-2">
            <h2 className="text-xl font-bold">
              {lang === 'ar' ? 'شريكك في التنظيم والنمو الرقمي' : 'Your Partner in Structure & Digital Growth'}
            </h2>
            <p className="text-sm text-slate-300">
              {lang === 'ar' ? 'تواصل معنا أو قدم طلب خدمة مخصصاً لمشروعك.' : 'Connect with our team or initiate a scoped service request.'}
            </p>
          </div>
        </div>
        <MagneticButton
          type="button"
          onClick={() => navigate('/request-service')}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-sm font-semibold whitespace-nowrap"
        >
          <span>{t(UI_TEXT.actions.requestService, lang)}</span>
          <ArrowIcon className="w-4 h-4" />
        </MagneticButton>
      </RevealSection>
    </div>
  );
};
