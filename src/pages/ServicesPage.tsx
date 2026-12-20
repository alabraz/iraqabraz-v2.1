import React, { useState } from 'react';
import { ArrowRight, ArrowLeft, Check, Clock, X } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT, t } from '../i18n/translations';
import { BrandMark } from '../components/BrandMark';
import {
  MagneticButton,
  RevealSection,
  StaggerCard,
  StaggerGrid,
} from '../components/MotionPrimitives';
import type { ServiceCategoryId, ServiceItem } from '../types/platform';

const CATEGORY_LABELS: Record<ServiceCategoryId, { ar: string; en: string }> = {
  administrative: { ar: 'الخدمات الإدارية', en: 'Administrative' },
  financial: { ar: 'المالية والمحاسبية', en: 'Financial & Accounting' },
  digital: { ar: 'الرقمية والتقنية', en: 'Digital & Technology' },
  business_dev: { ar: 'تطوير الأعمال', en: 'Business Development' },
  design_branding: { ar: 'التصميم والهوية', en: 'Design & Branding' },
  training: { ar: 'التدريب والتطوير', en: 'Training & Development' },
};

export const ServicesPage: React.FC = () => {
  const { lang, data, currency, navigate, setPreselectedService } = usePlatform();
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [activeService, setActiveService] = useState<ServiceItem | null>(null);

  if (!data) return null;
  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  const filtered = data.services.filter(
    (s) => selectedCat === 'all' || s.category === selectedCat
  );

  const renderPriceText = (srv: ServiceItem) => {
    if (srv.pricingModel === 'custom_quote' || (!srv.startingPriceUSD && !srv.startingPriceIQD)) {
      return t(UI_TEXT.pricing.quoteFallback, lang);
    }
    const price = currency === 'IQD' ? srv.startingPriceIQD : srv.startingPriceUSD;
    if (!price) return t(UI_TEXT.pricing.quoteFallback, lang);
    const maxPrice = currency === 'IQD' ? srv.priceMaxIQD : srv.priceMaxUSD;
    const fmt = (n: number) => `${n.toLocaleString()} ${currency}`;
    if (maxPrice && maxPrice > price) return `${fmt(price)} – ${fmt(maxPrice)}`;
    return `${lang === 'ar' ? 'يبدأ من' : 'From'} ${fmt(price)}`;
  };

  const requestThisService = (srv: ServiceItem) => {
    setPreselectedService(srv.category);
    setActiveService(null);
    navigate('/request-service');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      <RevealSection immediate className="max-w-3xl space-y-3">
        <div className="flex items-center gap-2.5">
          <BrandMark size="sm" framed />
          <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81] dark:text-blue-400">
            {t(UI_TEXT.nav.services, lang)}
          </span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-950 dark:text-white">
          {lang === 'ar' ? 'الخدمات الإدارية والمالية والتقنية' : 'Administrative, Financial & Digital Services'}
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300">
          {lang === 'ar'
            ? 'اختر التصنيف لاستعراض المخرجات، آلية العمل، وطلب الخدمة المناسبة لمشروعك.'
            : 'Filter by discipline to inspect deliverables, execution steps, and initiate a tailored request.'}
        </p>
      </RevealSection>

      {/* Interactive Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-slate-100 dark:bg-[#111726] border border-slate-200 dark:border-slate-800 w-fit">
        <button
          type="button"
          onClick={() => setSelectedCat('all')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
            selectedCat === 'all'
              ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
          }`}
        >
          {t(UI_TEXT.actions.all, lang)}
        </button>
        {(Object.keys(CATEGORY_LABELS) as ServiceCategoryId[]).map((catKey) => (
          <button
            key={catKey}
            type="button"
            onClick={() => setSelectedCat(catKey)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              selectedCat === catKey
                ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            {lang === 'ar' ? CATEGORY_LABELS[catKey].ar : CATEGORY_LABELS[catKey].en}
          </button>
        ))}
      </div>

      {/* Services Grid */}
      {filtered.length === 0 ? (
        <div className="p-12 text-center rounded-xl border border-slate-200 dark:border-slate-800 text-sm text-slate-500">
          {t(UI_TEXT.states.empty, lang)}
        </div>
      ) : (
        <StaggerGrid key={selectedCat} immediate className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((srv, idx) => (
            <StaggerCard
              key={srv.id}
              className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] flex flex-col justify-between gap-6"
            >
              <div className="space-y-3">
                <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 tabular-nums">
                  <span>0{idx + 1}</span>
                  <span aria-hidden="true">·</span>
                  <span>{lang === 'ar' ? CATEGORY_LABELS[srv.category]?.ar : CATEGORY_LABELS[srv.category]?.en}</span>
                </div>
                <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                  {lang === 'ar' ? srv.titleAr : srv.titleEn}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {lang === 'ar' ? srv.shortDescAr : srv.shortDescEn}
                </p>

                <div className="pt-2 space-y-1.5">
                  {(lang === 'ar' ? srv.deliverablesAr : srv.deliverablesEn).slice(0, 3).map((del, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                      <Check className="w-3.5 h-3.5 text-[#0F4C81] dark:text-blue-400 shrink-0 mt-0.5" />
                      <span>{del}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {lang === 'ar' ? srv.estimatedDurationAr : srv.estimatedDurationEn}
                  </span>
                </div>
                <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                  {renderPriceText(srv)}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <MagneticButton
                    type="button"
                    onClick={() => requestThisService(srv)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 hover:bg-[#0F4C81] text-white text-xs font-semibold transition-colors"
                  >
                    <span>{lang === 'ar' ? srv.ctaLabelAr : srv.ctaLabelEn}</span>
                    <ArrowIcon className="w-3.5 h-3.5" />
                  </MagneticButton>
                  <button
                    type="button"
                    onClick={() => setActiveService(srv)}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {t(UI_TEXT.actions.viewDetails, lang)}
                  </button>
                </div>
              </div>
            </StaggerCard>
          ))}
        </StaggerGrid>
      )}

      {/* Service Detail Modal */}
      {activeService && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-8 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-[#0F4C81] dark:text-blue-400 font-semibold mb-1">
                  {lang === 'ar' ? CATEGORY_LABELS[activeService.category]?.ar : CATEGORY_LABELS[activeService.category]?.en}
                </div>
                <h2 className="text-2xl font-bold text-slate-950 dark:text-white">
                  {lang === 'ar' ? activeService.titleAr : activeService.titleEn}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveService(null)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {lang === 'ar' ? activeService.descriptionAr : activeService.descriptionEn}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                  {lang === 'ar' ? 'المزايا المحققة' : 'Key Benefits'}
                </h3>
                <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                  {(lang === 'ar' ? activeService.benefitsAr : activeService.benefitsEn).map((b, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#0F4C81] dark:text-blue-400 shrink-0 mt-0.5" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                  {lang === 'ar' ? 'المخرجات' : 'Deliverables'}
                </h3>
                <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                  {(lang === 'ar' ? activeService.deliverablesAr : activeService.deliverablesEn).map((d, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                {lang === 'ar' ? 'مراحل التنفيذ' : 'Delivery Process'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(lang === 'ar' ? activeService.processAr : activeService.processEn).map((step, i) => (
                  <div key={i} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
                    <span className="font-mono text-slate-400">0{i + 1}. </span>
                    <span className="text-slate-800 dark:text-slate-200 font-medium">{step}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                {renderPriceText(activeService)}
              </div>
              <MagneticButton
                type="button"
                onClick={() => requestThisService(activeService)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-sm font-semibold"
              >
                <span>{lang === 'ar' ? activeService.ctaLabelAr : activeService.ctaLabelEn}</span>
                <ArrowIcon className="w-4 h-4" />
              </MagneticButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
