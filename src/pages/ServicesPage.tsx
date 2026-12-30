import React, { useMemo, useState } from 'react';
import { ArrowRight, ArrowLeft, Check, Clock, Layers } from 'lucide-react';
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
import { createServiceRequestUrl } from '../utils/serviceRequestRouting';

const LEGACY_CATEGORY_LABELS: Record<ServiceCategoryId, { ar: string; en: string }> = {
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

  if (!data) return null;
  const ar = lang === 'ar';
  const ArrowIcon = ar ? ArrowLeft : ArrowRight;

  const strategicCategories = useMemo(
    () =>
      [...(data.serviceCategories || [])]
        .filter((c) => c.isActive)
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [data.serviceCategories]
  );

  const useStrategic = strategicCategories.length > 0;

  const filtered = useMemo(() => {
    return data.services.filter((s) => {
      if (selectedCat === 'all') return true;
      if (useStrategic) {
        return s.strategicCategoryId === selectedCat || s.category === selectedCat;
      }
      return s.category === selectedCat;
    });
  }, [data.services, selectedCat, useStrategic]);

  const getCategoryLabel = (srv: ServiceItem) => {
    if (srv.strategicCategoryId && strategicCategories.length > 0) {
      const cat = strategicCategories.find((c) => c.id === srv.strategicCategoryId);
      if (cat) return ar ? cat.nameAr : cat.nameEn;
    }
    return ar
      ? LEGACY_CATEGORY_LABELS[srv.category]?.ar || srv.category
      : LEGACY_CATEGORY_LABELS[srv.category]?.en || srv.category;
  };

  const renderPriceText = (srv: ServiceItem) => {
    if (srv.pricingModel === 'custom_quote' || (!srv.startingPriceUSD && !srv.startingPriceIQD)) {
      return t(UI_TEXT.pricing.quoteFallback, lang);
    }
    const price = currency === 'IQD' ? srv.startingPriceIQD : srv.startingPriceUSD;
    if (!price) return t(UI_TEXT.pricing.quoteFallback, lang);
    const maxPrice = currency === 'IQD' ? srv.priceMaxIQD : srv.priceMaxUSD;
    const fmt = (n: number) => `${n.toLocaleString()} ${currency}`;
    if (maxPrice && maxPrice > price) return `${fmt(price)} – ${fmt(maxPrice)}`;
    return `${ar ? 'يبدأ من' : 'From'} ${fmt(price)}`;
  };

  const requestThisService = (srv: ServiceItem) => {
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      <RevealSection immediate className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="max-w-3xl space-y-3">
          <div className="flex items-center gap-2.5">
            <BrandMark size="sm" framed />
            <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81]">
              {t(UI_TEXT.nav.services, lang)}
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F294A]">
            {ar
              ? 'منظومة الخدمات والحلول المؤسسية'
              : 'Enterprise Services & Solutions Catalog'}
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            {ar
              ? 'استعرض خدماتنا حسب المجال الاستراتيجي، وافتح الصفحة التفصيلية لكل خدمة للاطلاع على المشكلات التي تعالجها، المخرجات، ومراحل التنفيذ.'
              : 'Browse services by strategic pillar and open any dedicated service page to inspect problems solved, deliverables, linked projects, and FAQs.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/methodology')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:border-[#2563EB]/40 text-xs font-semibold text-[#0F294A] shrink-0 transition-colors"
        >
          <Layers className="w-4 h-4 text-[#2563EB]" />
          <span>{ar ? 'منهجية التنفيذ (8 مراحل)' : 'Execution Methodology (8 Stages)'}</span>
        </button>
      </RevealSection>

      {/* Category Filter Tabs (Strategic 8 Categories with fallback to legacy) */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-slate-100 border border-slate-200">
        <button
          type="button"
          onClick={() => setSelectedCat('all')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
            selectedCat === 'all'
              ? 'bg-white text-[#0F294A] shadow-2xs'
              : 'text-slate-600 hover:text-[#0F294A]'
          }`}
        >
          {t(UI_TEXT.actions.all, lang)}
        </button>

        {useStrategic
          ? strategicCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCat(cat.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  selectedCat === cat.id
                    ? 'bg-white text-[#0F294A] shadow-2xs'
                    : 'text-slate-600 hover:text-[#0F294A]'
                }`}
              >
                {ar ? cat.nameAr : cat.nameEn}
              </button>
            ))
          : (Object.keys(LEGACY_CATEGORY_LABELS) as ServiceCategoryId[]).map((catKey) => (
              <button
                key={catKey}
                type="button"
                onClick={() => setSelectedCat(catKey)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  selectedCat === catKey
                    ? 'bg-white text-[#0F294A] shadow-2xs'
                    : 'text-slate-600 hover:text-[#0F294A]'
                }`}
              >
                {ar ? LEGACY_CATEGORY_LABELS[catKey].ar : LEGACY_CATEGORY_LABELS[catKey].en}
              </button>
            ))}
      </div>

      {/* Services Grid */}
      {filtered.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-slate-200 bg-white text-sm text-slate-500">
          {ar
            ? 'لا توجد خدمات منشورة ضمن هذا التصنيف حالياً.'
            : 'No published services are assigned to this category yet.'}
        </div>
      ) : (
        <StaggerGrid key={selectedCat} immediate className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((srv, idx) => (
            <StaggerCard
              key={srv.id}
              className="p-6 rounded-2xl border border-slate-200 bg-white hover:border-[#2563EB]/35 transition-all flex flex-col justify-between gap-6"
            >
              <div className="space-y-3">
                <div className="text-xs text-slate-500 flex items-center gap-2 tabular-nums">
                  <span className="font-mono font-bold text-[#2563EB]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{getCategoryLabel(srv)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(`/services/${srv.slug}`)}
                  className="text-start group"
                >
                  <h2 className="text-lg font-bold text-[#0F294A] group-hover:text-[#0F4C81] transition-colors">
                    {ar ? srv.titleAr : srv.titleEn}
                  </h2>
                </button>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {ar ? srv.shortDescAr : srv.shortDescEn}
                </p>

                <div className="pt-2 space-y-1.5">
                  {(ar ? srv.deliverablesAr : srv.deliverablesEn).slice(0, 3).map((del, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-slate-700">
                      <Check className="w-3.5 h-3.5 text-[#0F4C81] shrink-0 mt-0.5" />
                      <span>{del}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {ar ? srv.estimatedDurationAr : srv.estimatedDurationEn}
                  </span>
                  <span className="font-semibold text-[#0F294A]">{renderPriceText(srv)}</span>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <MagneticButton
                    type="button"
                    onClick={() => requestThisService(srv)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#0F4C81] text-white text-xs font-semibold transition-colors"
                  >
                    <span>{ar ? srv.ctaLabelAr : srv.ctaLabelEn}</span>
                    <ArrowIcon className="w-3.5 h-3.5" />
                  </MagneticButton>
                  <button
                    type="button"
                    onClick={() => navigate(`/services/${srv.slug}`)}
                    className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-[#0F294A] hover:bg-slate-50 whitespace-nowrap"
                  >
                    {t(UI_TEXT.actions.viewDetails, lang)}
                  </button>
                </div>
              </div>
            </StaggerCard>
          ))}
        </StaggerGrid>
      )}
    </div>
  );
};
