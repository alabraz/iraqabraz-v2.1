import React, { Suspense, lazy } from 'react';
import { MotionConfig } from 'motion/react';
import { PlatformProvider, usePlatform } from './context/PlatformContext';
import { Layout } from './components/Layout';
import { UI_TEXT, t } from './i18n/translations';
import { HomePage } from './pages/HomePage';

const AboutPage = lazy(() => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })));
const TeamDirectoryPage = lazy(() =>
  import('./pages/TeamDirectoryPage').then((m) => ({ default: m.TeamDirectoryPage }))
);
const TeamProfilePage = lazy(() =>
  import('./pages/TeamProfilePage').then((m) => ({ default: m.TeamProfilePage }))
);
const JoinUsPage = lazy(() => import('./pages/JoinUsPage').then((m) => ({ default: m.JoinUsPage })));
const ServicesPage = lazy(() =>
  import('./pages/ServicesPage').then((m) => ({ default: m.ServicesPage }))
);
const SystemsPage = lazy(() =>
  import('./pages/SystemsPage').then((m) => ({ default: m.SystemsPage }))
);
const PortfolioPage = lazy(() =>
  import('./pages/PortfolioPage').then((m) => ({ default: m.PortfolioPage }))
);
const PortfolioProjectPage = lazy(() =>
  import('./pages/PortfolioProjectPage').then((m) => ({ default: m.PortfolioProjectPage }))
);
const LibraryPage = lazy(() =>
  import('./pages/LibraryPage').then((m) => ({ default: m.LibraryPage }))
);
const LibraryItemPage = lazy(() =>
  import('./pages/LibraryItemPage').then((m) => ({ default: m.LibraryItemPage }))
);
const PricingPage = lazy(() =>
  import('./pages/PricingPage').then((m) => ({ default: m.PricingPage }))
);
const RequestServicePage = lazy(() =>
  import('./pages/RequestServicePage').then((m) => ({ default: m.RequestServicePage }))
);
const ContactPage = lazy(() =>
  import('./pages/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const PrivacyPage = lazy(() =>
  import('./pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage }))
);
const CoursesPage = lazy(() =>
  import('./pages/CoursesPage').then((m) => ({ default: m.CoursesPage }))
);
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));

const AppRouter: React.FC = () => {
  const { route, lang, loading, error, refreshPublicData, navigate } = usePlatform();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#FAFBFC] dark:bg-[#070A11] text-slate-600 dark:text-slate-300 text-sm">
        <span className="inline-flex items-center justify-center p-3 rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#141C2F] shadow-xs">
          <img
            src="/assets/brand/abraz-mark-light-v2.png"
            alt="ABRAZ"
            className="h-12 w-12 object-contain dark:hidden"
          />
          <img
            src="/assets/brand/abraz-mark-dark-v2.png"
            alt="ABRAZ"
            className="h-12 w-12 object-contain hidden dark:block"
          />
        </span>
        <span>{t(UI_TEXT.states.loading, lang)}</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#FAFBFC] dark:bg-[#070A11] text-slate-700 dark:text-slate-200 px-4 text-center">
        <p className="text-sm">{t(UI_TEXT.states.error, lang)}</p>
        <button
          type="button"
          onClick={refreshPublicData}
          className="px-4 py-2 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-xs font-semibold"
        >
          {lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}
        </button>
      </div>
    );
  }

  const normalizedRoute = route === '/' ? '/' : route.replace(/\/+$/, '');
  const isAdminRoute =
    normalizedRoute === '/admin' ||
    normalizedRoute === '/admin/login' ||
    normalizedRoute === '/admin-login';

  const renderPage = () => {
    if (isAdminRoute) return <AdminPage />;
    if (normalizedRoute === '/') return <HomePage />;
    if (normalizedRoute === '/about') return <AboutPage />;
    if (normalizedRoute === '/team') return <TeamDirectoryPage />;
    if (normalizedRoute.startsWith('/team/')) {
      const slug = normalizedRoute.slice('/team/'.length);
      return <TeamProfilePage slug={slug} />;
    }
    if (normalizedRoute === '/team-portal' || normalizedRoute.startsWith('/team-portal/')) {
      return <TeamDirectoryPage />;
    }
    if (normalizedRoute === '/client-portal' || normalizedRoute === '/client-login') {
      return <HomePage />;
    }
    if (normalizedRoute === '/join') return <JoinUsPage />;
    if (normalizedRoute === '/services') return <ServicesPage />;
    if (normalizedRoute === '/systems') return <SystemsPage />;
    if (normalizedRoute === '/portfolio') return <PortfolioPage />;
    if (normalizedRoute.startsWith('/portfolio/')) {
      const slug = normalizedRoute.slice('/portfolio/'.length);
      return <PortfolioProjectPage slug={slug} />;
    }
    if (normalizedRoute === '/courses') return <CoursesPage />;
    if (normalizedRoute.startsWith('/courses/')) {
      const slug = normalizedRoute.slice('/courses/'.length);
      return <CoursesPage slug={slug} />;
    }
    if (normalizedRoute === '/library') return <LibraryPage />;
    if (normalizedRoute.startsWith('/library/')) {
      const slug = normalizedRoute.slice('/library/'.length);
      return <LibraryItemPage slug={slug} />;
    }
    if (normalizedRoute === '/pricing') return <PricingPage />;
    if (normalizedRoute === '/request-service') return <RequestServicePage />;
    if (normalizedRoute === '/contact') return <ContactPage />;
    if (normalizedRoute === '/privacy') return <PrivacyPage />;
    if (normalizedRoute === '/cookies') return <PrivacyPage focusCookies />;

    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-slate-950 dark:text-white">404</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {lang === 'ar' ? 'الصفحة المطلوبة غير موجودة.' : 'The requested page could not be found.'}
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="px-5 py-2.5 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-xs font-semibold"
        >
          {t(UI_TEXT.nav.home, lang)}
        </button>
      </div>
    );
  };

  return (
    <Layout>
      <Suspense
        fallback={
          <div className="min-h-[50vh] flex items-center justify-center text-sm text-slate-500">
            {t(UI_TEXT.states.loading, lang)}
          </div>
        }
      >
        {renderPage()}
      </Suspense>
    </Layout>
  );
};

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#FAFBFC] dark:bg-[#070A11] text-slate-700 dark:text-slate-200 px-4 text-center">
          <p className="text-sm">حدث خطأ غير متوقع في عرض الصفحة. يرجى إعادة التحميل.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-xs font-semibold"
          >
            إعادة تحميل الصفحة / Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <PlatformProvider>
          <AppRouter />
        </PlatformProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
