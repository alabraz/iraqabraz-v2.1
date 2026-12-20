import React, { useState } from 'react';
import {
  Menu,
  X,
  ChevronDown,
  Globe,
  Sun,
  Moon,
  ArrowUpRight,
  Mail,
  Phone,
  Cookie,
  CheckCircle2,
  AlertCircle,
  Info,
} from 'lucide-react';
import { useScroll, useMotionValueEvent, motion } from 'motion/react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT, t } from '../i18n/translations';
import {
  APPLE_EASE,
  MagneticButton,
  PageTransition,
  useLenisSmoothScroll,
} from './MotionPrimitives';
import { FloatingContactButtons } from './FloatingContactButtons';
import { BrandMark } from './BrandMark';
import { CookieConsentBanner } from './CookieConsentBanner';
import { InteractiveCursors } from './fx/InteractiveCursors';
import { BranchedMenu } from './fx/ReactBitsEquivalents';
import { SocialPlatformIcon } from './SocialPlatformIcon';
import { MobileBottomNav } from './MobileBottomNav';
import { PWAInstallButton } from './pwa/PWAInstallButton';
import { OfflineBanner } from './pwa/OfflineBanner';
import { SplashIntro } from './pwa/SplashIntro';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { lang, toggleLang, theme, toggleTheme, route, navigate, data, toasts, setCookieModalOpen } = usePlatform();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useLenisSmoothScroll(route);
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, 'change', (latest) => {
    const isScrolled = latest > 24;
    setScrolled((prev) => (prev === isScrolled ? prev : isScrolled));
  });

  const company = data?.company;

  const primaryLinks = [
    { path: '/', label: t(UI_TEXT.nav.home, lang) },
    { path: '/services', label: t(UI_TEXT.nav.services, lang) },
    { path: '/systems', label: t(UI_TEXT.nav.systems, lang) },
    { path: '/courses', label: t(UI_TEXT.nav.courses, lang) },
    { path: '/team', label: t(UI_TEXT.nav.team, lang) },
    { path: '/library', label: t(UI_TEXT.nav.library, lang) },
  ];

  const secondaryLinks = [
    { path: '/portfolio', label: t(UI_TEXT.nav.portfolio, lang) },
    { path: '/about', label: t(UI_TEXT.nav.about, lang) },
    { path: '/pricing', label: t(UI_TEXT.nav.pricing, lang) },
    { path: '/join', label: t(UI_TEXT.nav.join, lang) },
    { path: '/contact', label: t(UI_TEXT.nav.contact, lang) },
  ];

  const allNavLinks = [
    ...primaryLinks,
    ...secondaryLinks,
    { path: '/request-service', label: t(UI_TEXT.nav.request, lang) },
  ];

  const isActive = (path: string) =>
    path === '/' ? route === '/' : route === path || route.startsWith(path + '/');

  const handleNav = (path: string) => {
    setMobileOpen(false);
    setMoreOpen(false);
    navigate(path);
  };

  const websiteHost = (() => {
    try {
      return new URL(company?.websiteUrl || 'https://iraqabraz.com/').hostname.replace(/^www\./, '');
    } catch {
      return 'iraqabraz.com';
    }
  })();

  const companySocials = (company?.socialLinks || []).filter(
    (s) => s.isVisible && s.url && /^https?:|^mailto:|^tel:/i.test(s.url)
  );
  const footerSocials = companySocials.filter(
    (s) => !s.displayLocations || s.displayLocations.length === 0 || s.displayLocations.includes('footer')
  );
  const isAdminRoute = route.startsWith('/admin');

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFBFD] dark:bg-[#070B14] text-slate-900 dark:text-slate-100 transition-colors duration-200 print:min-h-0 print:bg-white print:text-slate-950">
      <SplashIntro />
      <OfflineBanner />
      <InteractiveCursors enabled={!isAdminRoute} />
      {/* Top Bar: Clean 3-Zone Contract — Shrinks & turns frosted-glass on scroll */}
      <motion.header
        animate={{
          backgroundColor: scrolled
            ? theme === 'dark'
              ? 'rgba(7, 11, 20, 0.78)'
              : 'rgba(250, 251, 253, 0.78)'
            : theme === 'dark'
            ? 'rgba(7, 11, 20, 0.92)'
            : 'rgba(250, 251, 253, 0.92)',
        }}
        transition={{ duration: 0.28, ease: APPLE_EASE }}
        className={`print:hidden sticky top-0 z-40 border-b transition-[backdrop-filter,box-shadow,border-color] duration-300 ${
          scrolled
            ? 'backdrop-blur-xl border-slate-200/90 dark:border-cyan-500/20 shadow-[0_8px_28px_-6px_rgba(10,15,26,0.08)] dark:shadow-[0_8px_32px_-6px_rgba(6,182,212,0.18)]'
            : 'backdrop-blur-md border-slate-200/80 dark:border-white/10'
        }`}
      >
        <motion.div
          animate={{ height: scrolled ? 56 : 64 }}
          transition={{ duration: 0.28, ease: APPLE_EASE }}
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 lg:gap-8"
        >
          {/* Zone 1: Single-line Brand Wordmark + Official Logo */}
          <button
            type="button"
            onClick={() => handleNav('/')}
            className="flex items-center gap-3 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-xl py-1 pe-1 group"
            aria-label="ABRAZ Home"
          >
            <BrandMark size="md" framed className="group-hover:scale-[1.03] transition-transform" />
            <div className="flex items-baseline gap-2">
              <span className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-slate-950 dark:text-white group-hover:text-[#0F4C81] dark:group-hover:text-blue-400 transition-colors">
                {lang === 'ar'
                  ? (company?.nameAr || 'الأبرز').replace(/\+/g, '').trim()
                  : (company?.nameEn || 'ABRAZ').replace(/\+/g, '').trim()}
              </span>
              <span className="hidden sm:inline text-xs font-semibold text-slate-400 dark:text-slate-500">
                {lang === 'ar' ? 'ABRAZ' : 'الأبرز'}
              </span>
            </div>
          </button>

          {/* Zone 2: Clean Single-Line Typography Navigation */}
          <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-slate-600 dark:text-slate-300" aria-label="Main Navigation">
            {primaryLinks.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNav(item.path)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  isActive(item.path)
                    ? 'border-[#0F4C81] dark:border-blue-500 text-slate-950 dark:text-white font-semibold'
                    : 'border-transparent hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}

            {/* Explore Dropdown for Portfolio, About, Pricing, Join Us, Contact */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                className={`flex items-center gap-1 whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  secondaryLinks.some((s) => isActive(s.path))
                    ? 'border-[#0F4C81] dark:border-blue-500 text-slate-950 dark:text-white font-semibold'
                    : 'border-transparent hover:text-slate-950 dark:hover:text-white'
                }`}
                aria-expanded={moreOpen}
              >
                <span>{t(UI_TEXT.nav.more, lang)}</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${moreOpen ? 'rotate-180' : ''}`} />
              </button>
              {moreOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMoreOpen(false)} />
                  <div className="absolute top-full mt-2 end-0 w-56 z-20 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] shadow-lg py-1.5">
                    {secondaryLinks.map((sub) => (
                      <button
                        key={sub.path}
                        type="button"
                        onClick={() => handleNav(sub.path)}
                        className={`w-full text-start px-4 py-2 text-sm transition-colors ${
                          isActive(sub.path)
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-950 dark:text-white font-medium'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        {sub.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </nav>

          {/* Zone 3: Language, Theme & Primary CTA */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white border border-slate-200 dark:border-slate-700 rounded-lg whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors"
              aria-label="Switch Language"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'EN' : 'AR'}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white border border-slate-200 dark:border-slate-700 rounded-lg transition-colors"
              aria-label="Toggle Color Theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <PWAInstallButton compact className="hidden md:inline-flex" />

            <MagneticButton
              type="button"
              onClick={() => handleNav('/request-service')}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0A0F1A] dark:bg-blue-600 hover:bg-[#0F4C81] dark:hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <span>{t(UI_TEXT.nav.request, lang)}</span>
            </MagneticButton>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden p-2 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </motion.div>
      </motion.header>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex print:hidden">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-80 max-w-[85vw] bg-white dark:bg-[#111726] h-full overflow-y-auto p-6 flex flex-col justify-between border-e border-slate-200 dark:border-slate-800 z-10">
            <div>
              <div className="flex items-center justify-between pb-5 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <BrandMark size="md" framed />
                  <span className="font-display font-extrabold text-lg text-slate-950 dark:text-white">
                    {lang === 'ar' ? 'الأبرز' : 'ABRAZ'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  aria-label="Close Menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-4">
                <BranchedMenu
                  activeId={route}
                  onSelect={handleNav}
                  groups={[
                    {
                      id: 'core',
                      label: lang === 'ar' ? 'المنصة الأساسية' : 'Core Platform',
                      items: primaryLinks.map((l) => ({ id: l.path, label: l.label })),
                    },
                    {
                      id: 'company',
                      label: lang === 'ar' ? 'المؤسسة والنمو' : 'Company & Growth',
                      items: [
                        ...secondaryLinks.map((l) => ({ id: l.path, label: l.label })),
                        { id: '/request-service', label: t(UI_TEXT.nav.request, lang) },
                      ],
                    },
                  ]}
                />
              </div>
            </div>

            <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <PWAInstallButton className="w-full py-2.5" />
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setCookieModalOpen(true);
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                <Cookie className="w-4 h-4" />
                <span>{lang === 'ar' ? 'إعدادات الكوكيز' : 'Cookie Settings'}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content with Smooth Professional Page Transitions & Mobile Nav Clearance */}
      <main className={`flex-1 ${isAdminRoute ? '' : 'pb-20 lg:pb-0 print:pb-0'}`}>
        <PageTransition routeKey={route}>{children}</PageTransition>
      </main>

      {/* Quiet Corporate Footer */}
      <footer className="print:hidden border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B101B]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
            <div className="space-y-4">
              <div className="flex items-center gap-3.5">
                <BrandMark size="lg" framed />
                <div className="flex flex-col">
                  <span className="font-display font-extrabold text-xl tracking-tight text-slate-950 dark:text-white leading-none">
                    {lang === 'ar' ? 'الأبرز | ABRAZ' : 'ABRAZ | الأبرز'}
                  </span>
                </div>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {lang === 'ar'
                  ? company?.taglineAr || 'نحوّل الأفكار إلى حلول، والأعمال إلى فرص نمو.'
                  : company?.taglineEn || 'Empowering Projects, Enabling Growth.'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'ar' ? company?.locationAr : company?.locationEn}
              </p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-950 dark:text-white mb-4">
                {lang === 'ar' ? 'المنصة' : 'Platform'}
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
                {primaryLinks.map((item) => (
                  <li key={item.path}>
                    <button
                      type="button"
                      onClick={() => handleNav(item.path)}
                      className="hover:text-slate-950 dark:hover:text-white transition-colors"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-950 dark:text-white mb-4">
                {lang === 'ar' ? 'المؤسسة والانضمام' : 'Company & Careers'}
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
                {secondaryLinks.map((item) => (
                  <li key={item.path}>
                    <button
                      type="button"
                      onClick={() => handleNav(item.path)}
                      className="hover:text-slate-950 dark:hover:text-white transition-colors"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
                <li>
                  <button
                    type="button"
                    onClick={() => handleNav('/privacy')}
                    className="hover:text-slate-950 dark:hover:text-white transition-colors"
                  >
                    {lang === 'ar' ? 'سياسة الخصوصية' : 'Privacy Policy'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNav('/cookies')}
                    className="hover:text-slate-950 dark:hover:text-white transition-colors"
                  >
                    {lang === 'ar' ? 'سياسة ملفات الارتباط' : 'Cookie Policy'}
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-950 dark:text-white mb-4">
                {lang === 'ar' ? 'التواصل المباشر' : 'Direct Contact'}
              </h3>
              <a
                href={`mailto:${company?.email || 'admin@iraqabraz.com'}`}
                className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white"
              >
                <Mail className="w-4 h-4 shrink-0" />
                <span>{company?.email || 'admin@iraqabraz.com'}</span>
              </a>
              <a
                href={`https://wa.me/${(company?.whatsappIntl || '+9647809858673').replace(/[^0-9]/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white tabular-nums"
              >
                <Phone className="w-4 h-4 shrink-0" />
                <span dir="ltr">{company?.phone || '07809858673'}</span>
              </a>
              <a
                href={company?.websiteUrl || 'https://iraqabraz.com/'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0F4C81] dark:text-cyan-400 hover:underline pt-1"
              >
                <span>{websiteHost}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>

              {footerSocials.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  {footerSocials.map((soc) => (
                    <a
                      key={soc.id}
                      href={soc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={soc.label || soc.platform}
                      aria-label={soc.label || soc.platform}
                      className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1322] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-cyan-500 hover:border-cyan-500/40 transition-colors"
                    >
                      <SocialPlatformIcon
                        platform={soc.platformKey || soc.platform}
                        customSvg={soc.customSvg}
                        platforms={data?.socialPlatforms}
                        className="w-3.5 h-3.5"
                      />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-slate-200 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
            <p>
              © {new Date().getFullYear()} {lang === 'ar' ? 'الأبرز ABRAZ. جميع الحقوق محفوظة.' : 'ABRAZ. All rights reserved.'}
            </p>
            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => setCookieModalOpen(true)}
                className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                <Cookie className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'إعدادات الكوكيز' : 'Cookie Settings'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleNav('/privacy')}
                className="text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                {lang === 'ar' ? 'سياسة الخصوصية' : 'Privacy Policy'}
              </button>
              <button
                type="button"
                onClick={() => handleNav('/cookies')}
                className="text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                {lang === 'ar' ? 'سياسة ملفات الارتباط' : 'Cookie Policy'}
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Permanent Floating WhatsApp & Official ABRAZ Email Buttons (Public Pages Only) */}
      {!isAdminRoute && <FloatingContactButtons />}

      {/* Native-feel Fixed Mobile Bottom Navigation Bar (Public Pages Only) */}
      {!isAdminRoute && (
        <MobileBottomNav
          onOpenMore={() => setMobileOpen(true)}
          moreOpen={mobileOpen}
        />
      )}

      {/* Cookie Consent Banner & Preferences Modal */}
      <CookieConsentBanner />

      {/* Toast Stack */}
      <div
        className={`print:hidden fixed end-4 lg:end-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] sm:w-full pointer-events-none ${
          isAdminRoute
            ? 'bottom-5'
            : 'bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] lg:bottom-5'
        }`}
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111726] shadow-lg text-sm text-slate-900 dark:text-slate-100"
          >
            {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
            {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />}
            {toast.type === 'info' && <Info className="w-4 h-4 text-blue-600 shrink-0" />}
            <span>{toast.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
