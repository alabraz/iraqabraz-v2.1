import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, ExternalLink, X } from 'lucide-react';
import type { CoreServicePillar, CorporateExperienceConfig } from '../../types/corporateExperience';
import { buildServiceRequestUrl } from '../../utils/corporateExperience';
import { ABRAZ_EASE } from '../../lib/motionTokens';
import { ServiceCard } from './ServiceCard';

interface ServicesShowcaseProps {
  config: CorporateExperienceConfig;
  lang: 'ar' | 'en';
  onNavigate: (path: string) => void;
  onRequestCategory: (intakeCategory: string) => void;
}

const BENTO_LAYOUT = [
  'md:col-span-7', // 01 — Flagship Administrative Engineering
  'md:col-span-5', // 02 — Financial Audit & Internal Control
  'md:col-span-5', // 03 — Automation & Databases
  'md:col-span-7', // 04 — Financial Reporting & Contracts
];

export const ServicesShowcase: React.FC<ServicesShowcaseProps> = ({
  config,
  lang,
  onNavigate,
  onRequestCategory,
}) => {
  const ar = lang === 'ar';
  const ArrowIcon = ar ? ArrowLeft : ArrowRight;
  const [selectedService, setSelectedService] = useState<CoreServicePillar | null>(null);

  const services = config.services.slice(0, 4);

  useEffect(() => {
    if (!selectedService) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedService(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedService]);

  const handleRequest = (service: CoreServicePillar) => {
    setSelectedService(null);
    onRequestCategory(service.intakeCategory);
    onNavigate(buildServiceRequestUrl(service.intakeCategory, service.id));
  };

  const relatedServices = selectedService
    ? services.filter((s) => selectedService.relatedServiceSlugs.includes(s.slug) && s.id !== selectedService.id)
    : [];

  return (
    <section
      id="services-showcase"
      aria-labelledby="services-showcase-heading"
      className="relative bg-[#F7F9FC] py-20 lg:py-28 border-b border-[#E2E8F0]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold tracking-wide text-[#1D4ED8]">
              {ar ? 'ماذا نقدّم' : 'What We Deliver'}
            </p>
            <h2
              id="services-showcase-heading"
              className="font-display text-3xl sm:text-4xl font-bold text-[#0B192C] leading-tight text-balance"
            >
              {ar ? config.servicesHeadlineAr : config.servicesHeadlineEn}
            </h2>
            <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
              {ar ? config.servicesSubtitleAr : config.servicesSubtitleEn}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('/services')}
            className="self-start lg:self-auto inline-flex items-center gap-2 text-sm font-semibold text-[#1E3A5F] hover:text-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg py-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{ar ? 'عرض دليل الخدمات التفصيلي' : 'Full Services Directory'}</span>
            <ArrowIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Asymmetric Architectural Bento Grid (Strictly 4 Core Services) */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 lg:gap-6">
          {services.map((service, idx) => (
            <ServiceCard
              key={service.id}
              service={service}
              lang={lang}
              spanClass={BENTO_LAYOUT[idx] || 'md:col-span-6'}
              featured={idx === 0 || idx === 3}
              index={idx}
              onExplore={setSelectedService}
              onRequest={handleRequest}
            />
          ))}
        </div>
      </div>

      {/* Rich Service Scope Drawer / Modal */}
      <AnimatePresence>
        {selectedService && (
          <div
            className="fixed inset-0 z-50 flex justify-end"
            role="dialog"
            aria-modal="true"
            aria-labelledby="service-drawer-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setSelectedService(null)}
              className="fixed inset-0 bg-[#0B192C]/45 backdrop-blur-[2px]"
            />

            <motion.aside
              initial={{ x: ar ? '-100%' : '100%' }}
              animate={{ x: 0 }}
              exit={{ x: ar ? '-100%' : '100%' }}
              transition={{ duration: 0.32, ease: ABRAZ_EASE }}
              className="relative z-10 w-full max-w-xl bg-white h-full overflow-y-auto border-s border-[#E2E8F0] shadow-2xl flex flex-col"
            >
              <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm border-b border-[#E2E8F0] px-6 py-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-display tabular-nums text-sm font-bold text-[#1D4ED8]">
                    {selectedService.number}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">/</span>
                  <span className="text-xs font-medium text-[#475569] truncate">
                    {ar ? 'نطاق الخدمة التفصيلي' : 'Service Scope Detail'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedService(null)}
                  aria-label={ar ? 'إغلاق التفاصيل' : 'Close details'}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8F0] text-[#475569] hover:text-[#0B192C] hover:border-[#0B192C]/30 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 p-6 sm:p-8 space-y-8">
                <div className="space-y-3">
                  <h3
                    id="service-drawer-title"
                    className="font-display text-2xl sm:text-3xl font-bold text-[#0B192C] leading-snug"
                  >
                    {ar ? selectedService.titleAr : selectedService.titleEn}
                  </h3>
                  <p className="text-sm font-medium text-[#1D4ED8]">
                    {ar ? selectedService.subtitleAr : selectedService.subtitleEn}
                  </p>
                  <p className="text-sm sm:text-[15px] text-[#475569] leading-relaxed">
                    {ar ? selectedService.summaryAr : selectedService.summaryEn}
                  </p>
                </div>

                {/* Problems solved */}
                <div className="space-y-3 pt-6 border-t border-[#E2E8F0]">
                  <h4 className="text-sm font-bold text-[#0B192C]">
                    {ar ? 'المشكلات التي تعالجها الخدمة' : 'Challenges Addressed'}
                  </h4>
                  <ul className="space-y-2.5 text-sm text-[#475569]">
                    {(ar ? selectedService.problemsSolvedAr : selectedService.problemsSolvedEn).map(
                      (problem, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                          <span className="mt-2 h-1.5 w-1.5 rounded-full bg-[#1E3A5F] shrink-0" aria-hidden="true" />
                          <span>{problem}</span>
                        </li>
                      )
                    )}
                  </ul>
                </div>

                {/* Deliverables */}
                <div className="space-y-3 pt-6 border-t border-[#E2E8F0]">
                  <h4 className="text-sm font-bold text-[#0B192C]">
                    {ar ? 'المخرجات الرئيسية' : 'Core Deliverables'}
                  </h4>
                  <ul className="space-y-2.5 text-sm text-[#0B192C]">
                    {(ar ? selectedService.deliverablesAr : selectedService.deliverablesEn).map(
                      (item, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                          <Check className="w-4 h-4 text-[#1D4ED8] mt-0.5 shrink-0" />
                          <span>{item}</span>
                        </li>
                      )
                    )}
                  </ul>
                </div>

                {/* Execution method */}
                <div className="space-y-2.5 pt-6 border-t border-[#E2E8F0]">
                  <h4 className="text-sm font-bold text-[#0B192C]">
                    {ar ? 'طريقة التنفيذ' : 'Execution Approach'}
                  </h4>
                  <p className="text-sm text-[#475569] leading-relaxed bg-[#F7F9FC] p-4 rounded-xl border border-[#E2E8F0]">
                    {ar ? selectedService.executionMethodAr : selectedService.executionMethodEn}
                  </p>
                </div>

                {/* Related services */}
                {relatedServices.length > 0 && (
                  <div className="space-y-3 pt-6 border-t border-[#E2E8F0]">
                    <h4 className="text-sm font-bold text-[#0B192C]">
                      {ar ? 'خدمات مرتبطة' : 'Related Services'}
                    </h4>
                    <div className="flex flex-col gap-2">
                      {relatedServices.map((rel) => (
                        <button
                          key={rel.id}
                          type="button"
                          onClick={() => setSelectedService(rel)}
                          className="flex items-center justify-between p-3.5 rounded-xl border border-[#E2E8F0] hover:border-[#2563EB]/40 text-start transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-semibold tabular-nums text-[#1D4ED8] me-2">
                              {rel.number}
                            </span>
                            <span className="text-sm font-semibold text-[#0B192C]">
                              {ar ? rel.titleAr : rel.titleEn}
                            </span>
                          </div>
                          <ArrowIcon className="w-4 h-4 text-[#475569] shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="sticky bottom-0 bg-white border-t border-[#E2E8F0] px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const slug = selectedService.slug;
                    setSelectedService(null);
                    onNavigate(`/services/${slug}`);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#1E3A5F] hover:text-[#1D4ED8] whitespace-nowrap cursor-pointer"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>{ar ? 'فتح الصفحة الكاملة' : 'Open Full Page'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRequest(selectedService)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-xl bg-[#0B192C] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>{ar ? 'اطلب هذه الخدمة' : 'Request This Service'}</span>
                  <ArrowIcon className="w-4 h-4" />
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
};
