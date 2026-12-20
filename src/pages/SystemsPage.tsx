import React, { useState } from 'react';
import { Check, ArrowUpRight, ArrowRight, ArrowLeft, Server } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT, t } from '../i18n/translations';
import { MediaImage } from '../components/MediaImage';
import { BrandMark } from '../components/BrandMark';
import {
  MagneticButton,
  ParallaxMediaFrame,
  RevealSection,
  StaggerCard,
  StaggerGrid,
} from '../components/MotionPrimitives';
import type { SystemStatus } from '../types/platform';

const STATUS_LABELS: Record<SystemStatus, { ar: string; en: string }> = {
  available: { ar: 'متاح للتشغيل والتخصيص', en: 'Available for Deployment' },
  pilot: { ar: 'نسخة تجريبية (Pilot)', en: 'Pilot Release' },
  custom_only: { ar: 'يُبنى حسب متطلبات العميل', en: 'Custom Engineering' },
  in_development: { ar: 'قيد التطوير', en: 'In Development' },
};

export const SystemsPage: React.FC = () => {
  const { lang, data, navigate, setPreselectedService } = usePlatform();
  const [tab, setTab] = useState<'all' | 'ready_made' | 'custom'>('all');

  if (!data) return null;
  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  const readyMade = data.systems.filter((s) => s.kind === 'ready_made');
  const custom = data.systems.filter((s) => s.kind === 'custom');

  const requestSystem = (kind: string) => {
    setPreselectedService(kind === 'custom' ? 'erp' : 'business_system');
    navigate('/request-service');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
      <RevealSection immediate className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl space-y-3">
          <div className="flex items-center gap-2.5">
            <BrandMark size="sm" framed />
            <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81] dark:text-blue-400">
              {t(UI_TEXT.nav.systems, lang)}
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-950 dark:text-white">
            {lang === 'ar' ? 'الأنظمة والمنتجات الرقمية' : 'Business Systems & Digital Products'}
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300">
            {lang === 'ar'
              ? 'نميّز بوضوح بين الأنظمة الجاهزة للتطبيق الفوري وبين الأنظمة التي يتم هندستها وبناؤها حسب احتياج المؤسسة.'
              : 'Clear distinction between deployable ready-made operational suites and custom systems engineered around client workflows.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#111726] border border-slate-200 dark:border-slate-800 w-fit">
          {[
            { id: 'all', label: t(UI_TEXT.actions.all, lang) },
            { id: 'ready_made', label: lang === 'ar' ? 'الأنظمة الجاهزة' : 'Ready-Made Systems' },
            { id: 'custom', label: lang === 'ar' ? 'الأنظمة المخصصة' : 'Custom Systems' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === item.id
                  ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </RevealSection>

      {/* Ready-Made Systems Section */}
      {(tab === 'all' || tab === 'ready_made') && (
        <section className="space-y-6">
          <RevealSection immediate className="border-b border-slate-200 dark:border-slate-800 pb-3">
            <h2 className="text-xl font-bold text-slate-950 dark:text-white">
              {lang === 'ar' ? 'أولاً: الأنظمة الجاهزة للتشغيل والتخصيص' : '01. Ready-Made Systems'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {lang === 'ar'
                ? 'حلول مجربة قابلة للعرض التجريبي والتهيئة المباشرة داخل مؤسستك.'
                : 'Validated operational suites ready for walkthrough, configuration, and rollout.'}
            </p>
          </RevealSection>
          <StaggerGrid key={`ready-${tab}`} immediate className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {readyMade.map((sys) => (
              <StaggerCard
                key={sys.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] flex flex-col justify-between"
              >
                <div>
                  <ParallaxMediaFrame className="aspect-video bg-slate-100 dark:bg-slate-900">
                    <MediaImage
                      src={sys.screenshots[0] || '/assets/systems-erp.jpg'}
                      alt={lang === 'ar' ? sys.nameAr : sys.nameEn}
                      className="w-full h-full object-cover"
                    />
                  </ParallaxMediaFrame>
                  <div className="p-6 space-y-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{sys.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#0F4C81] dark:text-blue-400">
                        {lang === 'ar' ? STATUS_LABELS[sys.status].ar : STATUS_LABELS[sys.status].en}
                      </span>
                    </div>
                    <h3 className="text-xl font-bold text-slate-950 dark:text-white">
                      {lang === 'ar' ? sys.nameAr : sys.nameEn}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {lang === 'ar' ? sys.descriptionAr : sys.descriptionEn}
                    </p>
                    <div className="space-y-2 pt-2">
                      {(lang === 'ar' ? sys.featuresAr : sys.featuresEn).map((feat, i) => (
                        <div key={i} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                          <Check className="w-3.5 h-3.5 text-[#0F4C81] dark:text-blue-400 shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </div>
                      ))}
                    </div>
                    <div className="pt-2 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                      <Server className="w-3.5 h-3.5" />
                      <span>{(lang === 'ar' ? sys.deploymentOptionsAr : sys.deploymentOptionsEn).join(' · ')}</span>
                    </div>
                  </div>
                </div>
                <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                  <MagneticButton
                    type="button"
                    onClick={() => requestSystem(sys.kind)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-xs font-semibold hover:bg-[#0F4C81] transition-colors"
                  >
                    <span>{lang === 'ar' ? sys.ctaLabelAr : sys.ctaLabelEn}</span>
                    <ArrowIcon className="w-3.5 h-3.5" />
                  </MagneticButton>
                  {sys.demoUrl && (
                    <a
                      href={sys.demoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0F4C81] dark:text-blue-400 hover:underline"
                    >
                      <span>{lang === 'ar' ? 'معاينة' : 'Demo'}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </StaggerCard>
            ))}
          </StaggerGrid>
        </section>
      )}

      {/* Custom Systems Section */}
      {(tab === 'all' || tab === 'custom') && (
        <section className="space-y-6">
          <RevealSection className="border-b border-slate-200 dark:border-slate-800 pb-3">
            <h2 className="text-xl font-bold text-slate-950 dark:text-white">
              {lang === 'ar' ? 'ثانياً: الأنظمة الهندسية المخصصة (حسب متطلبات العميل)' : '02. Custom Engineered Systems'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {lang === 'ar'
                ? 'تصميم وبرمجة أنظمة ERP و CRM والموارد البشرية والأتمتة وفق متطلبات كل منشأة دون افتراض جاهزيتها المسبقة.'
                : 'Bespoke ERP, CRM, HR, booking, and automation platforms engineered strictly from client requirements.'}
            </p>
          </RevealSection>
          <StaggerGrid key={`custom-${tab}`} immediate className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {custom.map((sys) => (
              <StaggerCard
                key={sys.id}
                className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{sys.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-amber-700 dark:text-amber-400">
                      {lang === 'ar' ? STATUS_LABELS[sys.status].ar : STATUS_LABELS[sys.status].en}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-slate-950 dark:text-white">
                    {lang === 'ar' ? sys.nameAr : sys.nameEn}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {lang === 'ar' ? sys.descriptionAr : sys.descriptionEn}
                  </p>
                  <div className="space-y-2">
                    {(lang === 'ar' ? sys.featuresAr : sys.featuresEn).map((feat, i) => (
                      <div key={i} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                        <Check className="w-3.5 h-3.5 text-[#0F4C81] dark:text-blue-400 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <MagneticButton
                    type="button"
                    onClick={() => requestSystem(sys.kind)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-xs font-semibold hover:bg-[#0F4C81] transition-colors"
                  >
                    <span>{lang === 'ar' ? sys.ctaLabelAr : sys.ctaLabelEn}</span>
                    <ArrowIcon className="w-3.5 h-3.5" />
                  </MagneticButton>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {t(UI_TEXT.pricing.quoteFallback, lang)}
                  </span>
                </div>
              </StaggerCard>
            ))}
          </StaggerGrid>
        </section>
      )}
    </div>
  );
};
