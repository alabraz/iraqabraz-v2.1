import React from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Mail, Phone } from 'lucide-react';
import type { CorporateExperienceConfig } from '../../types/corporateExperience';
import type { CompanyInfo } from '../../types/platform';
import { ABRAZ_EASE } from '../../lib/motionTokens';
import { BrandMark } from '../BrandMark';

interface FinalCTAProps {
  config: CorporateExperienceConfig;
  company: CompanyInfo;
  lang: 'ar' | 'en';
  onNavigate: (path: string) => void;
}

export const FinalCTA: React.FC<FinalCTAProps> = ({
  config,
  company,
  lang,
  onNavigate,
}) => {
  const ar = lang === 'ar';
  const ArrowIcon = ar ? ArrowLeft : ArrowRight;
  const cta = config.finalCta;
  const whatsappClean = (company.whatsappIntl || '+9647809858673').replace(/[^0-9]/g, '');

  return (
    <section
      id="final-cta"
      aria-labelledby="final-cta-heading"
      className="relative bg-[#F7F9FC] py-20 lg:py-28"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.6, ease: ABRAZ_EASE }}
          className="relative rounded-3xl border border-[#E2E8F0] bg-white p-8 sm:p-12 lg:p-16 overflow-hidden"
        >
          {/* Subtle architectural top line accent */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-[#1D4ED8] via-[#1E3A5F] to-[#0B192C]"
          />

          <div className="max-w-3xl space-y-6">
            <div className="flex items-center gap-3">
              <BrandMark size="md" framed />
              <span className="text-xs font-semibold text-[#1E3A5F]">
                {ar ? 'الأبرز للحلول المؤسسية' : 'ABRAZ Corporate Solutions'}
              </span>
            </div>

            <h2
              id="final-cta-heading"
              className="font-display text-3xl sm:text-4xl font-bold text-[#0B192C] leading-[1.22] text-balance"
            >
              {ar ? cta.headlineAr : cta.headlineEn}
            </h2>

            <p className="text-base sm:text-lg text-[#475569] leading-relaxed max-w-2xl">
              {ar ? cta.subtitleAr : cta.subtitleEn}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/request-service')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[46px] rounded-xl bg-[#0B192C] hover:bg-[#1D4ED8] text-white text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>{ar ? cta.primaryButtonAr : cta.primaryButtonEn}</span>
                <ArrowIcon className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('/contact')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[46px] rounded-xl border border-[#E2E8F0] bg-white hover:border-[#1E3A5F]/40 hover:bg-[#F7F9FC] text-[#0B192C] text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>{ar ? cta.secondaryButtonAr : cta.secondaryButtonEn}</span>
              </button>
            </div>

            {/* Quiet unboxed official communication channels */}
            <div className="pt-6 border-t border-[#E2E8F0] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-[#475569]">
              <a
                href={`https://wa.me/${whatsappClean}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 hover:text-[#1D4ED8] transition-colors tabular-nums"
              >
                <Phone className="w-4 h-4 text-[#1E3A5F]" />
                <span dir="ltr">{company.phone || '07809858673'}</span>
              </a>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                ·
              </span>
              <a
                href={`mailto:${company.email || 'admin@iraqabraz.com'}`}
                className="inline-flex items-center gap-2 hover:text-[#1D4ED8] transition-colors"
              >
                <Mail className="w-4 h-4 text-[#1E3A5F]" />
                <span>{company.email || 'admin@iraqabraz.com'}</span>
              </a>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
