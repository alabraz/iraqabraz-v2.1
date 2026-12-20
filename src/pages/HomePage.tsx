import React from 'react';
import {
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  FileText,
  GraduationCap,
  Linkedin,
  Mail,
  Phone,
  Check,
} from 'lucide-react';
import { motion } from 'motion/react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT, t } from '../i18n/translations';
import { MediaImage } from '../components/MediaImage';
import { BrandMark } from '../components/BrandMark';
import {
  APPLE_EASE,
  AnimatedWordCycle,
  CinematicWordReveal,
  MagneticButton,
  MagneticLink,
  ParallaxMediaFrame,
  PinnedPortfolioShowcase,
  RevealSection,
  SpotlightCard,
  StaggerCard,
  StaggerGrid,
} from '../components/MotionPrimitives';
import { CrosshairZone } from '../components/fx/InteractiveCursors';
import { GhostType, MagicTransform } from '../components/fx/ReactBitsEquivalents';
import { BlackHoleBackdrop, TerminalRainBackdrop } from '../components/fx/ShaderBackdrops';
import { HowWeWorkShowcase } from '../components/motion/HowWeWorkShowcase';
import { TeamMotionShowcase } from '../components/motion/TeamMotionShowcase';
import { AbrazReachThreeScene } from '../components/motion/AbrazReachThreeScene';
import { AbrazBadge3D } from '../components/motion/AbrazBadge3D';
export const HomePage: React.FC = () => {
  const { lang, currency, data, navigate, setPreselectedService } = usePlatform();

  if (!data) return null;
  const { company, homepage, services, systems, portfolio, team, courses, libraryItems, testimonials } = data;
  const vis = homepage.visibleSections;
  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  const featuredServices = services.filter((s) => s.isFeatured).slice(0, 6);
  const featuredSystems = systems.filter((s) => s.isFeatured).slice(0, 3);
  const featuredPortfolio = portfolio.filter((p) => p.isFeatured).slice(0, 3);
  const featuredCourses = (courses || []).filter((c) => c.isVisible && c.approvalStatus === 'approved').slice(0, 4);
  const featuredBooklets = libraryItems
    .filter((i) =>
      ['lib-management-booklet', 'lib-expenses-booklet', 'lib-accounting-booklet'].includes(i.id) ||
      i.contentType === 'training' ||
      i.contentType === 'template'
    )
    .slice(0, 3);
  const featuredLibrary = libraryItems.slice(0, 3);
  const founder = team.find((m) => m.isFounder);
  const otherTeam = team.filter((m) => !m.isFounder).slice(0, 4);

  const kineticPhrases =
    lang === 'ar'
      ? ['الإدارة المالية والحوكمة', 'التحول الرقمي والأنظمة', 'التدريب الاحترافي والإكسل', 'نمو المشاريع المؤسسية']
      : ['Financial Architecture', 'Bespoke Digital Systems', 'Executive Excel & Training', 'Sustainable Business Growth'];

  const handleRequestCategory = (cat: string) => {
    setPreselectedService(cat);
    navigate('/request-service');
  };

  return (
    <div className="divide-y divide-slate-200/80 dark:divide-white/10">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-[#FAFBFD] dark:bg-[#070B14]">
        <BlackHoleBackdrop
          intensity="hero"
          className="hidden dark:block absolute inset-0 opacity-90 pointer-events-none"
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.04, ease: APPLE_EASE }}
                className="text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2.5"
              >
                <BrandMark size="sm" framed />
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {lang === 'ar' ? 'الأبرز للحلول المؤسسية' : 'ABRAZ+ Enterprise Solutions'}
                </span>
                <span aria-hidden="true">·</span>
                <AnimatedWordCycle
                  words={kineticPhrases}
                  className="font-semibold text-[#0F4C81] dark:text-cyan-400"
                />
              </motion.div>

              <GhostType
                as="h1"
                mode={lang === 'ar' ? 'clip' : 'words'}
                text={lang === 'ar' ? homepage.heroHeadlineAr : homepage.heroHeadlineEn}
                className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-950 dark:text-white leading-[1.15] text-balance"
              />

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.72, delay: 0.34, ease: APPLE_EASE }}
                className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl"
              >
                {lang === 'ar' ? homepage.heroSubtitleAr : homepage.heroSubtitleEn}
              </motion.p>

              {/* Primary + Supporting CTAs */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.68, delay: 0.46, ease: APPLE_EASE }}
                className="flex flex-wrap items-center gap-3 pt-2"
              >
                <MagneticButton
                  type="button"
                  onClick={() => navigate('/request-service')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 hover:bg-[#0F4C81] dark:hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <span>{t(UI_TEXT.actions.requestService, lang)}</span>
                  <ArrowIcon className="w-4 h-4" />
                </MagneticButton>
                <MagneticButton
                  type="button"
                  onClick={() => navigate('/courses')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/60 text-sm font-medium transition-colors whitespace-nowrap"
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>{t(UI_TEXT.nav.courses, lang)}</span>
                </MagneticButton>
                <MagneticButton
                  type="button"
                  onClick={() => navigate('/systems')}
                  className="px-3 py-3 text-sm font-medium text-[#0F4C81] dark:text-blue-400 hover:underline whitespace-nowrap"
                >
                  {t(UI_TEXT.actions.discoverSystems, lang)}
                </MagneticButton>
              </motion.div>
            </div>

            <RevealSection immediate delay={0.18} className="lg:col-span-6 flex">
              <CrosshairZone className="relative w-full min-h-[280px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-slate-200 dark:border-cyan-500/25 bg-slate-100 dark:bg-[#0B1120] shadow-sm dark:shadow-[0_20px_50px_-15px_rgba(6,182,212,0.22)]">
                <ParallaxMediaFrame immediate parallaxDistance={20} className="w-full h-full">
                  <MediaImage
                    src={homepage.heroImageUrl || '/assets/aistudio/img-u7533726663467722118-1-edited_dc4f9c61.jpg'}
                    alt={lang === 'ar' ? 'مقر الأبرز للاستشارات والحلول الرقمية' : 'ABRAZ Corporate Architecture'}
                    className="w-full h-full object-cover"
                    fallbackTitle="ABRAZ Digital Architecture"
                    priority
                  />
                </ParallaxMediaFrame>
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#070B14]/95 via-[#070B14]/65 to-transparent p-6 pt-12 flex items-center gap-4 pointer-events-none">
                  <BrandMark size="lg" tone="dark" framed />
                  <div className="min-w-0">
                    <div className="font-display text-sm sm:text-base font-extrabold tracking-tight text-white">
                      {lang === 'ar' ? 'الأبرز | ABRAZ' : 'ABRAZ | الأبرز'}
                    </div>
                    <p className="text-xs text-white/85 font-medium truncate">
                      {lang === 'ar' ? company.taglineEn : company.taglineAr}
                    </p>
                  </div>
                </div>
              </CrosshairZone>
            </RevealSection>
          </div>

          {/* Full-width 4-Column Structural Platform Strip */}
          <RevealSection delay={0.2} className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-slate-200 dark:border-slate-800 pt-8">
            <div>
              <div className="text-2xl font-bold tabular-nums text-slate-950 dark:text-white">
                {data.stats.activeServicesCount}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {lang === 'ar' ? 'مجالات خدمات متخصصة' : 'Specialized Service Pillars'}
              </div>
            </div>
            <div>
              <div className="text-2xl font-bold tabular-nums text-slate-950 dark:text-white">
                {data.stats.publishedCoursesCount ?? featuredCourses.length}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {lang === 'ar' ? 'دورات تدريبية تخصصية' : 'Professional Training Courses'}
              </div>
            </div>
            <div>
              <div className="text-2xl font-bold tabular-nums text-slate-950 dark:text-white">
                {data.stats.publishedTeamCount}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {lang === 'ar' ? 'خبراء ومتعاونون منشورون' : 'Published Network Specialists'}
              </div>
            </div>
            <div>
              <div className="text-2xl font-bold tabular-nums text-slate-950 dark:text-white">
                {data.stats.publishedLibraryCount}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {lang === 'ar' ? 'كتيبات وإصدارات معرفية' : 'Booklets & Library Editions'}
              </div>
            </div>
          </RevealSection>
        </div>
      </section>

      {/* 2. ABOUT ABRAZ & 3. CORE CAPABILITIES */}
      {vis.about && (
        <section className="bg-white dark:bg-[#0D1320] py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <RevealSection className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-5 space-y-4">
                <div className="flex items-center gap-3">
                  <BrandMark size="md" framed />
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81] dark:text-blue-400">
                    {lang === 'ar' ? 'عن الأبرز' : 'About ABRAZ'}
                  </span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white leading-snug text-balance">
                  {lang === 'ar' ? homepage.aboutHeadingAr : homepage.aboutHeadingEn}
                </h2>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                  {lang === 'ar' ? homepage.aboutBodyAr : homepage.aboutBodyEn}
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => navigate('/about')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F4C81] dark:text-blue-400 hover:underline"
                  >
                    <span>{lang === 'ar' ? 'اكتشف الرؤية والمنهجية الكاملة' : 'Read full vision & methodology'}</span>
                    <ArrowIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {vis.capabilities && (
                <StaggerGrid className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {homepage.capabilities.map((cap) => (
                    <StaggerCard
                      key={cap.id}
                      className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#FAFBFD] dark:bg-[#111726]"
                    >
                      <div className="text-xs font-mono font-semibold text-slate-400 dark:text-slate-500 tabular-nums mb-2">
                        {cap.index}.
                      </div>
                      <h3 className="text-base font-semibold text-slate-950 dark:text-white mb-2">
                        {lang === 'ar' ? cap.titleAr : cap.titleEn}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {lang === 'ar' ? cap.descAr : cap.descEn}
                      </p>
                    </StaggerCard>
                  ))}
                </StaggerGrid>
              )}
            </RevealSection>
          </div>
        </section>
      )}

      {/* 4. SERVICES OVERVIEW */}
      {vis.services && (
        <section className="py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <RevealSection className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81] dark:text-blue-400">
                  {t(UI_TEXT.nav.services, lang)}
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white mt-1">
                  {lang === 'ar' ? 'منظومة الخدمات المتكاملة' : 'Integrated Service Architecture'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/services')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white hover:text-[#0F4C81] dark:hover:text-blue-400"
              >
                <span>{lang === 'ar' ? 'جميع الخدمات' : 'All Services'}</span>
                <ArrowIcon className="w-4 h-4" />
              </button>
            </RevealSection>

            <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {featuredServices.map((srv, idx) => (
                <StaggerCard
                  key={srv.id}
                  className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] flex flex-col justify-between gap-5 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-sm transition-all"
                >
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mb-3 flex items-center gap-2 tabular-nums">
                      <span>0{idx + 1}</span>
                      <span aria-hidden="true">·</span>
                      <span>{srv.category.replace('_', ' ')}</span>
                    </div>
                    <h3 className="text-lg font-semibold text-slate-950 dark:text-white mb-2">
                      {lang === 'ar' ? srv.titleAr : srv.titleEn}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {lang === 'ar' ? srv.shortDescAr : srv.shortDescEn}
                    </p>
                  </div>
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => handleRequestCategory(srv.category)}
                      className="text-xs font-semibold text-[#0F4C81] dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                    >
                      <span>{lang === 'ar' ? srv.ctaLabelAr : srv.ctaLabelEn}</span>
                      <ArrowIcon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/services')}
                      className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
                    >
                      {t(UI_TEXT.actions.viewDetails, lang)}
                    </button>
                  </div>
                </StaggerCard>
              ))}
            </StaggerGrid>
          </div>
        </section>
      )}

      {/* 4B. FEATURED PROFESSIONAL COURSES & BOOKLETS */}
      {featuredCourses.length > 0 && (
        <section className="bg-white dark:bg-[#0D1320] py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <RevealSection className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81] dark:text-blue-400">
                  {t(UI_TEXT.nav.courses, lang)}
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white mt-1">
                  {lang === 'ar'
                    ? 'الدورات التدريبية الاحترافية وكتيبات الإدارة والمحاسبة'
                    : 'Executive Training Courses & Practical Booklets'}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 max-w-2xl">
                  {lang === 'ar'
                    ? 'دورات تطبيقية في الإكسل والإدارة ومبادئ المحاسبة مع إمكانية الشراء المباشر أو اقتراح دورة للإدارة.'
                    : 'Applied programs in Excel, Modern Management, and Accounting Principles with direct enrollment and downloadable executive booklets.'}
                </p>
              </div>
              <MagneticButton
                type="button"
                onClick={() => navigate('/courses')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-xs font-semibold hover:bg-[#0F4C81] whitespace-nowrap"
              >
                <span>{lang === 'ar' ? 'تصفح الدورات والشراء' : 'Explore Courses & Purchase'}</span>
                <ArrowIcon className="w-4 h-4" />
              </MagneticButton>
            </RevealSection>

            <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {featuredCourses.map((course) => {
                const displayPrice =
                  course.showPrice && (course.priceUSD || course.priceIQD)
                    ? currency === 'IQD' && course.priceIQD
                      ? `${course.priceIQD.toLocaleString()} د.ع`
                      : course.priceUSD
                      ? `$${course.priceUSD}`
                      : t(UI_TEXT.pricing.quoteFallback, lang)
                    : t(UI_TEXT.pricing.quoteFallback, lang);

                return (
                  <StaggerCard
                    key={course.id}
                    onClick={() => navigate('/courses')}
                    className="cursor-pointer p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#FAFBFD] dark:bg-[#111726] flex flex-col justify-between gap-4 hover:border-[#0F4C81]/50 transition-colors"
                  >
                    <div className="space-y-2">
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex items-center justify-between">
                        <span className="uppercase">{course.category.replace('_', ' ')}</span>
                        <span>{lang === 'ar' ? course.durationAr : course.durationEn}</span>
                      </div>
                      <h3 className="text-base font-bold text-slate-950 dark:text-white leading-snug">
                        {lang === 'ar' ? course.titleAr : course.titleEn}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                        {lang === 'ar' ? course.shortDescAr : course.shortDescEn}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-xs">
                      <span className="font-bold tabular-nums text-slate-950 dark:text-white">{displayPrice}</span>
                      <span className="font-semibold text-[#0F4C81] dark:text-blue-400 inline-flex items-center gap-1">
                        <span>{lang === 'ar' ? 'التفاصيل والشراء' : 'Enroll'}</span>
                        <ArrowIcon className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </StaggerCard>
                );
              })}
            </StaggerGrid>

            {featuredBooklets.length > 0 && (
              <div className="pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <BookOpen className="w-4 h-4 text-[#0F4C81] dark:text-blue-400 shrink-0" />
                  <span>
                    {lang === 'ar'
                      ? 'كتيبات PDF جاهزة للتحميل: الإدارة · إدارة المصاريف · مبادئ المحاسبة'
                      : 'Downloadable PDF Booklets: Management · Expenses · Accounting Principles'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {featuredBooklets.map((bk) => (
                    <button
                      key={bk.id}
                      type="button"
                      onClick={() => navigate(`/library/${bk.slug}`)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#0F4C81] transition-colors"
                    >
                      {lang === 'ar' ? bk.titleAr : bk.titleEn}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 5. FEATURED SYSTEMS + MAGIC TRANSFORM */}
      {vis.systems && featuredSystems.length > 0 && (
        <section className="relative overflow-hidden py-16 lg:py-20 dark:bg-[#070B14]">
          <TerminalRainBackdrop className="hidden dark:block absolute inset-0 pointer-events-none" opacity={0.11} />
          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <RevealSection className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-5 space-y-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81] dark:text-cyan-400">
                  {t(UI_TEXT.nav.systems, lang)}
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white text-balance">
                  {lang === 'ar' ? 'الأنظمة الجاهزة والبرمجيات المخصصة' : 'Ready-Made & Bespoke Business Systems'}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {lang === 'ar'
                    ? 'نفصل بوضوح بين الأنظمة المحاسبية والإدارية الجاهزة للتشغيل وبين الحلول الهندسية المصممة خصيصاً لمتطلبات مؤسستك.'
                    : 'Clear separation between deployable accounting and operations suites and custom-engineered ERP, CRM, and automation platforms.'}
                </p>
                <CrosshairZone className="rounded-xl border border-slate-200 dark:border-cyan-500/20">
                  <ParallaxMediaFrame className="aspect-video bg-slate-900">
                    <MediaImage
                      src="/assets/systems-erp.jpg"
                      alt="ABRAZ ERP & Financial Systems"
                      className="w-full h-full object-cover"
                      fallbackTitle="ABRAZ Systems Suite"
                    />
                  </ParallaxMediaFrame>
                </CrosshairZone>
                <MagneticButton
                  type="button"
                  onClick={() => navigate('/systems')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0A0F1A] dark:bg-cyan-600 text-white text-sm font-semibold hover:bg-[#0F4C81] dark:hover:bg-cyan-500 transition-colors"
                >
                  <span>{t(UI_TEXT.actions.discoverSystems, lang)}</span>
                  <ArrowIcon className="w-4 h-4" />
                </MagneticButton>
              </div>

              <StaggerGrid className="lg:col-span-7 space-y-4">
                {featuredSystems.map((sys) => (
                  <StaggerCard
                    key={sys.id}
                    className="p-6 rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0E1424]/95"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
                      <span>{sys.kind === 'ready_made' ? (lang === 'ar' ? 'نظام جاهز' : 'Ready-Made System') : (lang === 'ar' ? 'نظام مخصص' : 'Custom Engineering')}</span>
                      <span>{sys.category}</span>
                    </div>
                    <h3 className="text-lg font-semibold text-slate-950 dark:text-white mb-2">
                      {lang === 'ar' ? sys.nameAr : sys.nameEn}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
                      {lang === 'ar' ? sys.shortDescAr : sys.shortDescEn}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(lang === 'ar' ? sys.featuresAr : sys.featuresEn).slice(0, 4).map((f, i) => (
                        <div key={i} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                          <Check className="w-3.5 h-3.5 text-[#0F4C81] dark:text-cyan-400 shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </div>
                      ))}
                    </div>
                  </StaggerCard>
                ))}
              </StaggerGrid>
            </RevealSection>

            <MagicTransform
              lang={lang}
              beforeTitle={lang === 'ar' ? 'التشغيل اليدوي والملفات المبعثرة' : 'Fragmented Manual Operations'}
              beforeItems={
                lang === 'ar'
                  ? [
                      'جداول منفصلة وتأخر في استخراج التقارير المالية والإدارية',
                      'اعتماد عشوائي على رسائل متفرقة بدون توثيق أو سجل متابعة',
                      'صعوبة قياس الأداء والامتثال والرقابة على المهام والمدفوعات',
                    ]
                  : [
                      'Disconnected spreadsheets and slow financial reporting cycles',
                      'Unstructured client requests scattered across messaging threads',
                      'Limited operational visibility and audit traceability',
                    ]
              }
              afterTitle={lang === 'ar' ? 'منظومة الأبرز+ الرقمية المتكاملة' : 'ABRAZ+ Unified Architecture'}
              afterItems={
                lang === 'ar'
                  ? [
                      'أتمتة إدارية ومالية موحدة مع تقارير تنفيذية لحظية دقيقة',
                      'نظام طلبات ذكي يدعم الملفات والرسائل الصوتية والتقارير المهيكلة',
                      'حوكمة متقدمة للصلاحيات والخصوصية وتتبع الأداء والنمو',
                    ]
                  : [
                      'Integrated financial & operational workflows with live analytics',
                      'Structured intake supporting multi-file attachments & voice briefs',
                      'Granular governance, compliance controls, and scalable systems',
                    ]
              }
            />
          </div>
        </section>
      )}

      {/* 6. FEATURED PORTFOLIO (Pinned Scroll Showcase on Desktop) */}
      {vis.portfolio && featuredPortfolio.length > 0 && (
        <section className="bg-white dark:bg-[#0D1320] py-16 lg:py-0">
          <PinnedPortfolioShowcase
            items={featuredPortfolio.map((proj) => ({
              id: proj.id,
              categoryLabel: proj.category.replace('_', ' '),
              date: proj.projectDate,
              title: lang === 'ar' ? proj.titleAr : proj.titleEn,
              summary: lang === 'ar' ? proj.summaryAr : proj.summaryEn,
              coverImageUrl: proj.coverImageUrl,
              technologies: proj.technologies,
            }))}
            sectionLabel={t(UI_TEXT.nav.portfolio, lang)}
            sectionHeading={lang === 'ar' ? 'نماذج الأعمال والمنهجيات المنجزة' : 'Selected Architectural & Operational Work'}
            exploreLabel={lang === 'ar' ? 'استعرض جميع الأعمال' : 'Explore Portfolio'}
            viewDetailsLabel={t(UI_TEXT.actions.viewDetails, lang)}
            onExplore={() => navigate('/portfolio')}
            arrowIcon={<ArrowIcon className="w-4 h-4" />}
            renderImage={(item) => (
              <MediaImage
                src={item.coverImageUrl}
                alt={item.title}
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                fallbackTitle={item.title}
              />
            )}
          />
        </section>
      )}

      {/* 7. OUR TEAM (UPGRADED EXECUTIVE SHOWCASE) */}
      {vis.team && team.length > 0 && (
        <section className="py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <RevealSection className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81] dark:text-blue-400">
                  {company.teamTerminologyMode === 'network'
                    ? lang === 'ar'
                      ? 'فريق الأبرز والشبكة المهنية'
                      : 'Our Team & Professional Network'
                    : t(UI_TEXT.nav.team, lang)}
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white mt-1">
                  {lang === 'ar' ? 'القيادة والخبرات التخصصية' : 'Leadership & Domain Specialists'}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => navigate('/join')}
                  className="text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white"
                >
                  {t(UI_TEXT.nav.join, lang)}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/team')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F4C81] dark:text-blue-400 hover:underline"
                >
                  <span>{lang === 'ar' ? 'دليل الفريق الكامل' : 'Full Team Directory'}</span>
                  <ArrowIcon className="w-4 h-4" />
                </button>
              </div>
            </RevealSection>

            {/* 15s Dynamic Team Motion Showcase (Strictly Real Published Team) */}
            <TeamMotionShowcase members={team} />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {founder && (
                <SpotlightCard className="lg:col-span-5 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] flex flex-col justify-between gap-5 shadow-xs">
                  <div className="flex items-start gap-4">
                    <ParallaxMediaFrame parallaxDistance={10} className="w-20 h-20 rounded-xl border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-200">
                      <MediaImage
                        src={founder.photoUrl}
                        alt={lang === 'ar' ? founder.nameAr : founder.nameEn}
                        className="w-full h-full object-cover"
                      />
                    </ParallaxMediaFrame>
                    <div>
                      <div className="text-xs font-medium text-[#0F4C81] dark:text-blue-400 mb-1">
                        {lang === 'ar' ? founder.titleAr : founder.titleEn}
                      </div>
                      <h3 className="text-xl font-bold text-slate-950 dark:text-white">
                        {lang === 'ar' ? founder.nameAr : founder.nameEn}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {lang === 'ar' ? founder.nameEn : founder.nameAr}
                      </p>
                    </div>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {lang === 'ar' ? founder.shortDescAr : founder.shortDescEn}
                  </p>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => navigate(`/team/${founder.slug}`)}
                      className="text-sm font-semibold text-slate-950 dark:text-white hover:text-[#0F4C81] dark:hover:text-blue-400 inline-flex items-center gap-1"
                    >
                      <span>{t(UI_TEXT.actions.viewProfile, lang)}</span>
                      <ArrowIcon className="w-4 h-4" />
                    </button>
                    {founder.socialLinks[0] && (
                      <a
                        href={founder.socialLinks[0].url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-slate-500 hover:text-[#0F4C81] dark:hover:text-blue-400 p-1.5"
                        aria-label="LinkedIn"
                      >
                        <Linkedin className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </SpotlightCard>
              )}

              <StaggerGrid className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {otherTeam.map((member) => (
                  <StaggerCard
                    key={member.id}
                    onClick={() => navigate(`/team/${member.slug}`)}
                    className="cursor-pointer p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] flex flex-col justify-between gap-4 hover:border-[#0F4C81]/60 dark:hover:border-blue-500/50 transition-colors"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-14 h-14 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-200">
                        <MediaImage
                          src={member.photoUrl}
                          alt={lang === 'ar' ? member.nameAr : member.nameEn}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-slate-950 dark:text-white truncate">
                          {lang === 'ar' ? member.nameAr : member.nameEn}
                        </h3>
                        <p className="text-xs font-medium text-[#0F4C81] dark:text-blue-400 truncate mt-0.5">
                          {lang === 'ar' ? member.specializationAr : member.specializationEn}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-slate-800">
                      <span className="text-xs font-semibold text-[#0F4C81] dark:text-blue-400 hover:underline">
                        {t(UI_TEXT.actions.viewProfile, lang)}
                      </span>
                      {member.socialLinks[0] && (
                        <a
                          href={member.socialLinks[0].url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="text-slate-400 hover:text-[#0F4C81] dark:hover:text-blue-400"
                          aria-label={`${member.nameEn} LinkedIn`}
                        >
                          <Linkedin className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  </StaggerCard>
                ))}
              </StaggerGrid>
            </div>
          </div>
        </section>
      )}

      {/* 8. FEATURED DIGITAL LIBRARY */}
      {vis.library && featuredLibrary.length > 0 && (
        <section className="bg-white dark:bg-[#0D1320] py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <RevealSection className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81] dark:text-blue-400">
                  {t(UI_TEXT.nav.library, lang)}
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white mt-1">
                  {lang === 'ar' ? 'المكتبة الرقمية ومستودع المعرفة' : 'Digital Knowledge Library'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/library')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white hover:text-[#0F4C81]"
              >
                <span>{lang === 'ar' ? 'تصفح المكتبة' : 'Browse Library'}</span>
                <ArrowIcon className="w-4 h-4" />
              </button>
            </RevealSection>

            <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {featuredLibrary.map((item) => (
                <StaggerCard
                  key={item.id}
                  onClick={() => navigate(`/library/${item.slug}`)}
                  className="cursor-pointer p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#FAFBFD] dark:bg-[#111726] hover:border-slate-300 dark:hover:border-slate-700 transition-colors flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 mb-2 uppercase tabular-nums">
                      <FileText className="w-3.5 h-3.5" />
                      <span>{item.fileType}</span>
                      <span aria-hidden="true">·</span>
                      <span>v{item.version}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.publicationDate}</span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-950 dark:text-white mb-2">
                      {lang === 'ar' ? item.titleAr : item.titleEn}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                      {lang === 'ar' ? item.shortDescAr : item.shortDescEn}
                    </p>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span>{lang === 'ar' ? item.authorNameAr : item.authorNameEn}</span>
                    <span className="font-semibold text-[#0F4C81] dark:text-blue-400">
                      {t(UI_TEXT.actions.preview, lang)}
                    </span>
                  </div>
                </StaggerCard>
              ))}
            </StaggerGrid>
          </div>
        </section>
      )}

      {/* 9. BUSINESS SOLUTIONS & 10. WHY ABRAZ */}
      {(vis.solutions || vis.whyAbraz) && (
        <section className="py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
            {vis.solutions && (
              <RevealSection>
                <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white mb-6">
                  {lang === 'ar' ? 'حلول مصممة حسب مرحلة مشروعك' : 'Solutions by Business Stage'}
                </h2>
                <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {homepage.solutions.map((sol) => (
                    <StaggerCard
                      key={sol.id}
                      className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]"
                    >
                      <div className="text-xs font-medium text-[#0F4C81] dark:text-blue-400 mb-2">
                        {lang === 'ar' ? sol.targetAudienceAr : sol.targetAudienceEn}
                      </div>
                      <h3 className="text-base font-semibold text-slate-950 dark:text-white mb-2">
                        {lang === 'ar' ? sol.titleAr : sol.titleEn}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {lang === 'ar' ? sol.summaryAr : sol.summaryEn}
                      </p>
                    </StaggerCard>
                  ))}
                </StaggerGrid>
              </RevealSection>
            )}

            {vis.whyAbraz && (
              <RevealSection className="pt-8 border-t border-slate-200 dark:border-slate-800">
                <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white mb-6">
                  {lang === 'ar' ? 'لماذا الأبرز؟' : 'Why Organizations Choose ABRAZ'}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {(lang === 'ar' ? company.whyChooseAr : company.whyChooseEn).map((item, idx) => (
                    <div key={item.id} className="space-y-2">
                      <div className="text-xs font-mono text-slate-400 tabular-nums">0{idx + 1}.</div>
                      <h3 className="text-base font-semibold text-slate-950 dark:text-white">{item.title}</h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{item.desc}</p>
                    </div>
                  ))}
                </div>
              </RevealSection>
            )}
          </div>
        </section>
      )}

      {/* 11. VERIFIED TESTIMONIALS (only rendered when admin adds verified entries) */}
      {vis.testimonials && testimonials.length > 0 && (
        <section className="py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white mb-8">
              {lang === 'ar' ? 'شهادات موثقة' : 'Verified Client Perspectives'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {testimonials.map((tst) => (
                <blockquote
                  key={tst.id}
                  className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]"
                >
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed mb-4">
                    “{lang === 'ar' ? tst.quoteAr : tst.quoteEn}”
                  </p>
                  <footer className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-900 dark:text-white">{tst.authorName}</span>
                    {' · '}
                    <span>{tst.role}, {tst.organization}</span>
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 12. CALL TO ACTION & 13. CONTACT SECTION */}
      {/* How We Work — 15s Interactive 7-Stage Process Presentation */}
      <HowWeWorkShowcase />

      {/* ABRAZ Reach & Impact — 30s Interactive Three.js Verified Data Experience */}
      <AbrazReachThreeScene />

      {/* ABRAZ Interactive 3D Emblem Badge Showcase */}
      <section className="py-16 bg-[#FAFBFC] dark:bg-[#080C16] border-b border-slate-200/70 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-3 text-center lg:text-start">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81] dark:text-blue-400">
              {lang === 'ar' ? 'تجربة العلامة التفاعلية' : 'Interactive Brand Seal'}
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white">
              {lang === 'ar'
                ? 'هوية الأبرز الرسمية بتفاصيل ثلاثية الأبعاد'
                : 'The Official ABRAZ Emblem in 3D'}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mx-auto lg:mx-0">
              {lang === 'ar'
                ? 'وسام تفاعلي يستجيب لحركة المؤشر أو اللمس بسلاسة فائقة ليعكس دقة وجودة الحلول التي نقدمها.'
                : 'A tactile emblem badge with smooth cursor and touch physics reflecting the precision of our executive solutions.'}
            </p>
          </div>
          <div className="lg:col-span-6 flex justify-center">
            <AbrazBadge3D />
          </div>
        </div>
      </section>

      {vis.cta && (
        <section className="py-16 lg:py-20 bg-[#0A0F1A] text-white">
          <RevealSection className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="max-w-2xl flex items-start gap-4">
              <BrandMark size="xl" tone="dark" framed className="hidden sm:inline-flex mt-0.5" />
              <div className="space-y-3">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-balance">
                  {lang === 'ar' ? homepage.ctaHeadingAr : homepage.ctaHeadingEn}
                </h2>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  {lang === 'ar' ? homepage.ctaBodyAr : homepage.ctaBodyEn}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <MagneticButton
                type="button"
                onClick={() => navigate('/request-service')}
                className="px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                {t(UI_TEXT.actions.requestService, lang)}
              </MagneticButton>
              <MagneticButton
                type="button"
                onClick={() => navigate('/contact')}
                className="px-5 py-3 rounded-lg border border-white/20 hover:bg-white/10 text-white text-sm font-medium transition-colors whitespace-nowrap"
              >
                {t(UI_TEXT.actions.contactUs, lang)}
              </MagneticButton>
            </div>
          </RevealSection>
        </section>
      )}

      {vis.contact && (
        <section className="py-12 bg-[#FAFBFD] dark:bg-[#090D16]">
          <RevealSection className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <h3 className="text-base font-semibold text-slate-950 dark:text-white">
                {lang === 'ar' ? 'قنوات التواصل الرسمية' : 'Official Communication Channels'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {lang === 'ar' ? company.businessHoursAr : company.businessHoursEn}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <MagneticLink
                href={`mailto:${company.email}`}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111726] text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-slate-400"
              >
                <Mail className="w-4 h-4" />
                <span>{company.email}</span>
              </MagneticLink>
              <MagneticLink
                href={`https://wa.me/${company.whatsappIntl.replace(/[^0-9]/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111726] text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-slate-400 tabular-nums"
              >
                <Phone className="w-4 h-4" />
                <span dir="ltr">{company.phone}</span>
              </MagneticLink>
              <MagneticLink
                href={`https://www.instagram.com/${company.instagramHandle}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111726] text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-slate-400"
              >
                <span>@{company.instagramHandle}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </MagneticLink>
            </div>
          </RevealSection>
        </section>
      )}
    </div>
  );
};
