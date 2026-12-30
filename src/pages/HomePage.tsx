import React, { useMemo } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT, t } from '../i18n/translations';
import { MediaImage } from '../components/MediaImage';
import { BrandMark } from '../components/BrandMark';
import {
  APPLE_EASE,
  AnimatedWordCycle,
  MagneticButton,
  ParallaxMediaFrame,
  RevealSection,
} from '../components/MotionPrimitives';
import { CrosshairZone } from '../components/fx/InteractiveCursors';
import { GhostType } from '../components/fx/ReactBitsEquivalents';
import { normalizeCorporateExperience } from '../utils/corporateExperience';
import { ServicesShowcase } from '../components/corporate/ServicesShowcase';
import { ClientJourney } from '../components/corporate/ClientJourney';
import { MethodologySection } from '../components/corporate/MethodologySection';
import { FoundingTeam } from '../components/corporate/FoundingTeam';
import { FinalCTA } from '../components/corporate/FinalCTA';

export const HomePage: React.FC = () => {
  const { lang, data, navigate, setPreselectedService } = usePlatform();

  const experience = useMemo(
    () => normalizeCorporateExperience(data?.corporateExperience),
    [data?.corporateExperience]
  );

  if (!data) return null;
  const ar = lang === 'ar';
  const { company, homepage, team } = data;
  const ArrowIcon = ar ? ArrowLeft : ArrowRight;

  const kineticPhrases = ar
    ? ['الهندسة الإدارية', 'التدقيق والرقابة المالية', 'الأتمتة وقواعد البيانات', 'التقارير وإدارة العقود']
    : ['Administrative Engineering', 'Financial Control & Audit', 'Automation & Databases', 'Reporting & Contracts'];

  const handleRequestCategory = (cat: string) => {
    setPreselectedService(cat);
  };

  return (
    <div className="bg-white">
      {/* HERO SECTION — Executive Entry */}
      <section className="relative overflow-hidden bg-white border-b border-[#E2E8F0]">
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.04, ease: APPLE_EASE }}
                className="text-xs font-medium tracking-wide text-[#475569] flex flex-wrap items-center gap-2.5"
              >
                <BrandMark size="sm" framed />
                <span className="font-semibold text-[#0B192C]">
                  {ar ? 'الأبرز للحلول المؤسسية' : 'ABRAZ Corporate Solutions'}
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <AnimatedWordCycle words={kineticPhrases} className="font-semibold text-[#1D4ED8]" />
              </motion.div>

              <GhostType
                as="h1"
                mode={ar ? 'clip' : 'words'}
                text={ar ? homepage.heroHeadlineAr : homepage.heroHeadlineEn}
                className="font-display text-3xl sm:text-4xl lg:text-[46px] font-bold tracking-tight text-[#0B192C] leading-[1.18] text-balance"
              />

              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.22, ease: APPLE_EASE }}
                className="text-base sm:text-[17px] text-[#475569] leading-relaxed max-w-xl"
              >
                {ar ? homepage.heroSubtitleAr : homepage.heroSubtitleEn}
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.32, ease: APPLE_EASE }}
                className="flex flex-wrap items-center gap-3 pt-2"
              >
                <MagneticButton
                  type="button"
                  onClick={() => navigate('/request-service?source_type=home&intent=service_inquiry')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 min-h-[46px] rounded-xl bg-[#0B192C] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>{ar ? 'ابدأ مشروعك معنا' : t(UI_TEXT.actions.requestService, lang)}</span>
                  <ArrowIcon className="w-4 h-4" />
                </MagneticButton>
                <MagneticButton
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('methodology');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                    else navigate('/methodology');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-3.5 min-h-[46px] rounded-xl border border-[#E2E8F0] bg-white text-[#0B192C] hover:border-[#1E3A5F]/40 hover:bg-[#F7F9FC] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>{ar ? 'تعرّف على منهجيتنا' : 'Explore Methodology'}</span>
                </MagneticButton>
              </motion.div>
            </div>

            <RevealSection immediate delay={0.14} className="lg:col-span-6 flex">
              <CrosshairZone className="relative w-full min-h-[280px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-[#E2E8F0] bg-[#F7F9FC]">
                <ParallaxMediaFrame immediate parallaxDistance={14} className="w-full h-full">
                  <MediaImage
                    src={homepage.heroImageUrl || '/assets/hero-abraz.jpg'}
                    alt={ar ? 'مقر الأبرز للحلول المؤسسية والتحول الرقمي' : 'ABRAZ Corporate Architecture'}
                    className="w-full h-full object-cover"
                    fallbackTitle="ABRAZ Digital Architecture"
                    priority
                  />
                </ParallaxMediaFrame>
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-white/95 via-white/85 to-transparent p-5 pt-10 flex items-center gap-3.5 border-t border-white/60 backdrop-blur-[2px]">
                  <BrandMark size="md" framed />
                  <div className="min-w-0">
                    <div className="font-display text-sm sm:text-base font-extrabold tracking-tight text-[#0B192C]">
                      {ar ? 'الأبرز | ABRAZ' : 'ABRAZ | الأبرز'}
                    </div>
                    <p dir={ar ? 'ltr' : 'rtl'} className="text-xs text-[#475569] font-medium truncate">
                      {ar ? company.taglineEn : company.taglineAr}
                    </p>
                  </div>
                </div>
              </CrosshairZone>
            </RevealSection>
          </div>

          {/* Clickable Real Database-Backed Summary Strip (Keeps Full Site One Click Away) */}
          <RevealSection delay={0.14} className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-[#E2E8F0] pt-8">
            <button
              type="button"
              onClick={() => navigate('/services')}
              className="text-start group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg"
            >
              <div className="text-2xl font-bold tabular-nums text-[#0B192C] group-hover:text-[#1D4ED8] transition-colors">
                {experience.services.length}
              </div>
              <div className="text-xs text-[#475569] mt-1">
                {ar ? 'خدمات مؤسسية رئيسية' : 'Core Corporate Services'}
              </div>
            </button>
            <button
              type="button"
              onClick={() => navigate('/methodology')}
              className="text-start group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg"
            >
              <div className="text-2xl font-bold tabular-nums text-[#0B192C] group-hover:text-[#1D4ED8] transition-colors">
                {experience.methodologyStages.length}
              </div>
              <div className="text-xs text-[#475569] mt-1">
                {ar ? 'مراحل منهجية مترابطة' : 'Structured Methodology Layers'}
              </div>
            </button>
            <button
              type="button"
              onClick={() => navigate('/portfolio')}
              className="text-start group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg"
            >
              <div className="text-2xl font-bold tabular-nums text-[#0B192C] group-hover:text-[#1D4ED8] transition-colors">
                {data.stats.publishedProjectsCount}
              </div>
              <div className="text-xs text-[#475569] mt-1">
                {ar ? 'مشاريع منشورة في السجل' : 'Published Portfolio Projects'}
              </div>
            </button>
            <button
              type="button"
              onClick={() => navigate('/insights')}
              className="text-start group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg"
            >
              <div className="text-2xl font-bold tabular-nums text-[#0B192C] group-hover:text-[#1D4ED8] transition-colors">
                {data.stats.publishedArticlesCount ?? (data.articles?.length || 0)}
              </div>
              <div className="text-xs text-[#475569] mt-1">
                {ar ? 'مقالات ودراسات تطبيقية' : 'Published Insights & Guides'}
              </div>
            </button>
          </RevealSection>
        </div>
      </section>

      {/* 1. SERVICES SHOWCASE (Strictly 4 Approved Core Services) */}
      <ServicesShowcase
        config={experience}
        lang={lang}
        onNavigate={navigate}
        onRequestCategory={handleRequestCategory}
      />

      {/* 2. CLIENT JOURNEY (GSAP ScrollTrigger Winding SVG Path — 4 Stages) */}
      <ClientJourney config={experience} lang={lang} />

      {/* 3. METHODOLOGY (Layered Architectural Stack — 6 Stages + Execution ≠ Review ≠ Improvement) */}
      <MethodologySection config={experience} lang={lang} onNavigate={navigate} />

      {/* 4. FOUNDING TEAM (Strictly 2 People: Muhamad Omar Al-Abraz & Ahmed Al-Ameen) */}
      <FoundingTeam
        config={experience}
        team={team}
        lang={lang}
        onNavigate={navigate}
      />

      {/* 5. FINAL CALL TO ACTION */}
      <FinalCTA
        config={experience}
        company={company}
        lang={lang}
        onNavigate={navigate}
      />
    </div>
  );
};
