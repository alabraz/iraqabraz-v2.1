import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import type {
  Language,
  Currency,
  PlatformPublicBootstrap,
  AdminRole,
  ConsentStatus,
  CookieConsentPreferences,
  ApproxLocation,
  PushNotificationPreferences,
  PushSubscriptionRecord,
} from '../types/platform';
import { splitRouteAndSearch } from '../utils/serviceRequestRouting';

export interface AdminUserSession {
  id: string;
  username?: string;
  email?: string;
  displayName: string;
  role: AdminRole;
}

export interface TeamUserSession {
  id: string;
  authUserId: string;
  username: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
  jobTitle?: string;
  bio?: string;
  status: string;
  role: 'team_member';
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

const CONSENT_STORAGE_KEY = 'abraz_cookie_consent_v1';
const CONSENT_COOKIE_NAME = 'abraz_consent';
const VISITOR_ID_STORAGE_KEY = 'abraz_visitor_id';
const GEO_STORAGE_KEY = 'abraz_approx_location_v1';
const PUSH_SUB_STORAGE_KEY = 'abraz_push_sub_v1';
const BOOTSTRAP_CACHE_KEY = 'abraz_public_bootstrap_v1';
const LANG_STORAGE_KEY = 'abraz_lang';
const LEGACY_THEME_STORAGE_KEY = 'abraz_theme';
const CURRENCY_STORAGE_KEY = 'abraz_currency';

export const CONSENT_POLICY_VERSION = '2026.12';
const CONSENT_MAX_AGE_DAYS = 180;
const CONSENT_MAX_AGE_MS = CONSENT_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;

function getOrCreateVisitorId(): string {
  try {
    const existing = localStorage.getItem(VISITOR_ID_STORAGE_KEY);
    if (existing) return existing;
    const generated = `vis-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(VISITOR_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `vis-${Date.now().toString(36)}`;
  }
}

function detectInitialTrafficSource(): string {
  if (typeof window === 'undefined') return 'direct';
  try {
    const params = new URLSearchParams(window.location.search);
    const utmSource = params.get('utm_source') || params.get('ref');
    if (utmSource) return utmSource.slice(0, 80);
    if (document.referrer) {
      const url = new URL(document.referrer);
      if (url.hostname && url.hostname !== window.location.hostname) {
        return url.hostname;
      }
    }
  } catch {
    // ignore URL parse error
  }
  return 'direct';
}

function buildDefaultConsent(visitorId: string): CookieConsentPreferences {
  const now = new Date().toISOString();
  return {
    visitorId,
    necessary: true,
    analytics: false,
    preferences: false,
    notifications_marketing: false,
    geolocationOptIn: false,
    consentStatus: 'rejected_non_essential',
    policyVersion: CONSENT_POLICY_VERSION,
    consentedAt: now,
    updatedAt: now,
  };
}

function deriveConsentStatus(prefs: {
  analytics: boolean;
  preferences: boolean;
  notifications_marketing: boolean;
}): ConsentStatus {
  if (prefs.analytics && prefs.preferences && prefs.notifications_marketing) {
    return 'accepted_all';
  }
  if (!prefs.analytics && !prefs.preferences && !prefs.notifications_marketing) {
    return 'rejected_non_essential';
  }
  return 'customized';
}

function readConsentCookie(): Partial<CookieConsentPreferences> | null {
  if (typeof document === 'undefined') return null;
  try {
    const prefix = `${CONSENT_COOKIE_NAME}=`;
    const match = document.cookie
      .split(';')
      .map((c) => c.trim())
      .find((c) => c.startsWith(prefix));
    if (!match) return null;
    const raw = decodeURIComponent(match.slice(prefix.length));
    return JSON.parse(raw) as Partial<CookieConsentPreferences>;
  } catch {
    return null;
  }
}

function writeConsentCookie(prefs: CookieConsentPreferences): void {
  if (typeof document === 'undefined') return;
  try {
    const summary = {
      v: prefs.policyVersion,
      st: prefs.consentStatus,
      an: prefs.analytics,
      pr: prefs.preferences,
      mk: prefs.notifications_marketing,
      ts: prefs.updatedAt,
    };
    const maxAgeSec = CONSENT_MAX_AGE_DAYS * 24 * 60 * 60;
    const secureFlag = window.location?.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${CONSENT_COOKIE_NAME}=${encodeURIComponent(JSON.stringify(summary))}; Max-Age=${maxAgeSec}; Path=/; SameSite=Lax${secureFlag}`;
  } catch {
    // ignore cookie errors
  }
}

function loadStoredConsent(visitorId: string): {
  prefs: CookieConsentPreferences;
  decided: boolean;
} {
  try {
    const rawLocal = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (rawLocal) {
      const parsed = JSON.parse(rawLocal) as Partial<CookieConsentPreferences>;
      const stamp = Date.parse(parsed.consentedAt || parsed.updatedAt || '');
      const validVersion = parsed.policyVersion === CONSENT_POLICY_VERSION;
      const notExpired = Number.isFinite(stamp) && Date.now() - stamp <= CONSENT_MAX_AGE_MS;
      if (validVersion && notExpired) {
        const merged: CookieConsentPreferences = {
          ...buildDefaultConsent(visitorId),
          ...parsed,
          visitorId,
          necessary: true,
          consentStatus:
            parsed.consentStatus ||
            deriveConsentStatus({
              analytics: Boolean(parsed.analytics),
              preferences: Boolean(parsed.preferences),
              notifications_marketing: Boolean(parsed.notifications_marketing),
            }),
        };
        return { prefs: merged, decided: true };
      }
    } else {
      const cookieVal = readConsentCookie() as Record<string, unknown> | null;
      if (cookieVal && cookieVal.v === CONSENT_POLICY_VERSION) {
        const merged: CookieConsentPreferences = {
          ...buildDefaultConsent(visitorId),
          analytics: Boolean(cookieVal.an),
          preferences: Boolean(cookieVal.pr),
          notifications_marketing: Boolean(cookieVal.mk),
          consentStatus: (cookieVal.st as ConsentStatus) || 'customized',
          updatedAt: typeof cookieVal.ts === 'string' ? cookieVal.ts : new Date().toISOString(),
        };
        return { prefs: merged, decided: true };
      }
    }
  } catch {
    // ignore invalid storage
  }
  return { prefs: buildDefaultConsent(visitorId), decided: false };
}

function clearNonEssentialStorage(): void {
  try {
    localStorage.removeItem(LANG_STORAGE_KEY);
    localStorage.removeItem(LEGACY_THEME_STORAGE_KEY);
    localStorage.removeItem(CURRENCY_STORAGE_KEY);
    localStorage.removeItem(GEO_STORAGE_KEY);
  } catch {
    // ignore
  }
}

interface PlatformContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  currency: Currency;
  setCurrency: (c: Currency) => void;
  route: string;
  routeSearch: string;
  navigate: (to: string) => void;
  data: PlatformPublicBootstrap | null;
  loading: boolean;
  error: string | null;
  refreshPublicData: () => Promise<void>;
  preselectedService: string;
  setPreselectedService: (cat: string) => void;
  // Admin session (Sole Primary Admin strictly in memory)
  authToken: string | null;
  adminUser: AdminUserSession | null;
  sessionExpiresAt: string | null;
  setAuthSession: (token: string, user: AdminUserSession, expiresAt?: string) => void;
  logoutAdmin: () => Promise<void> | void;
  // Team member session (strictly in memory; zero admin privilege)
  teamToken: string | null;
  teamUser: TeamUserSession | null;
  teamSessionExpiresAt: string | null;
  setTeamSession: (token: string, user: TeamUserSession, expiresAt?: string) => void;
  updateTeamUserLocal: (partial: Partial<TeamUserSession>) => void;
  logoutTeam: () => Promise<void> | void;
  // Consent, Analytics Gate, Approximate Geolocation & Push Notifications
  visitorId: string;
  consentPrefs: CookieConsentPreferences;
  hasDecidedCookies: boolean;
  isCookieModalOpen: boolean;
  setCookieModalOpen: (open: boolean) => void;
  saveConsentPrefs: (
    partial: Partial<CookieConsentPreferences>,
    explicitStatus?: ConsentStatus
  ) => Promise<void>;
  acceptAllCookies: () => Promise<void>;
  rejectNonEssentialCookies: () => Promise<void>;
  withdrawConsent: () => Promise<void>;
  trafficSource: string | undefined;
  approxLocation: ApproxLocation | null;
  requestApproxLocation: (email?: string) => Promise<ApproxLocation | null>;
  clearApproxLocation: () => Promise<void>;
  pushSub: PushSubscriptionRecord | null;
  subscribePushNotifications: (
    prefs: Partial<PushNotificationPreferences>,
    email?: string
  ) => Promise<PushSubscriptionRecord | null>;
  updatePushPreferences: (
    prefs: Partial<PushNotificationPreferences>
  ) => Promise<PushSubscriptionRecord | null>;
  unsubscribePushNotifications: () => Promise<void>;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  toasts: ToastItem[];
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

export const PlatformProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [visitorId] = useState<string>(() => getOrCreateVisitorId());
  const rawTrafficSourceRef = useRef<string>(detectInitialTrafficSource());

  const initialConsent = useRef(loadStoredConsent(visitorId));

  const [hasDecidedCookies, setHasDecidedCookies] = useState<boolean>(
    () => initialConsent.current.decided
  );

  const [consentPrefs, setConsentPrefs] = useState<CookieConsentPreferences>(
    () => initialConsent.current.prefs
  );

  const [lang, setLangState] = useState<Language>(() => {
    if (!initialConsent.current.prefs.preferences) return 'ar';
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'en' ? 'en' : 'ar';
    } catch {
      return 'ar';
    }
  });

  // Platform is strictly Light Mode Only; remove any legacy saved theme preference.

  const [currency, setCurrencyState] = useState<Currency>(() => {
    if (!initialConsent.current.prefs.preferences) return 'USD';
    try {
      const saved = localStorage.getItem(CURRENCY_STORAGE_KEY);
      return saved === 'IQD' ? 'IQD' : 'USD';
    } catch {
      return 'USD';
    }
  });

  const [isCookieModalOpen, setCookieModalOpen] = useState(false);

  const [approxLocation, setApproxLocation] = useState<ApproxLocation | null>(() => {
    if (!initialConsent.current.prefs.geolocationOptIn) return null;
    try {
      const saved = localStorage.getItem(GEO_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as ApproxLocation;
        return parsed?.consentGranted ? parsed : null;
      }
    } catch {
      // ignore
    }
    return null;
  });

  const [pushSub, setPushSub] = useState<PushSubscriptionRecord | null>(() => {
    try {
      const saved = localStorage.getItem(PUSH_SUB_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as PushSubscriptionRecord;
    } catch {
      // ignore
    }
    return null;
  });

  const [route, setRoute] = useState<string>(() => splitRouteAndSearch(window.location.pathname || '/').pathname);
  const [routeSearch, setRouteSearch] = useState<string>(() => window.location.search || '');
  const [data, setData] = useState<PlatformPublicBootstrap | null>(() => {
    try {
      const cached = localStorage.getItem(BOOTSTRAP_CACHE_KEY);
      if (cached) {
        return JSON.parse(cached) as PlatformPublicBootstrap;
      }
    } catch {
      // ignore invalid cache
    }
    return null;
  });
  const [loading, setLoading] = useState<boolean>(() => {
    try {
      return !localStorage.getItem(BOOTSTRAP_CACHE_KEY);
    } catch {
      return true;
    }
  });
  const [error, setError] = useState<string | null>(null);
  const [preselectedService, setPreselectedService] = useState<string>('');
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<AdminUserSession | null>(null);
  const [sessionExpiresAt, setSessionExpiresAt] = useState<string | null>(null);
  const [teamToken, setTeamToken] = useState<string | null>(null);
  const [teamUser, setTeamUser] = useState<TeamUserSession | null>(null);
  const [teamSessionExpiresAt, setTeamSessionExpiresAt] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const setLang = useCallback(
    (nextLang: Language) => {
      setLangState(nextLang);
      if (!consentPrefs.preferences) return;
      try {
        localStorage.setItem(LANG_STORAGE_KEY, nextLang);
      } catch {
        // ignore storage failure
      }
    },
    [consentPrefs.preferences]
  );

  const toggleLang = useCallback(() => {
    setLang(lang === 'ar' ? 'en' : 'ar');
  }, [lang, setLang]);

  const setCurrency = useCallback(
    (nextCurrency: Currency) => {
      setCurrencyState(nextCurrency);
      if (!consentPrefs.preferences) return;
      try {
        localStorage.setItem(CURRENCY_STORAGE_KEY, nextCurrency);
      } catch {
        // ignore
      }
    },
    [consentPrefs.preferences]
  );

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.remove('dark');
    try {
      localStorage.removeItem(LEGACY_THEME_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const refreshPublicData = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch('/api/public/bootstrap');
      if (!res.ok) throw new Error('Failed to load platform data.');
      const payload = (await res.json()) as PlatformPublicBootstrap;
      setData(payload);
      if (payload.pricingSettings?.activeCurrency && !localStorage.getItem(CURRENCY_STORAGE_KEY)) {
        setCurrencyState(payload.pricingSettings.activeCurrency);
      }
      // If admin bumped cookie policyVersion or reduced expirationDays, re-prompt visitor cleanly
      const remoteVersion = payload.cookieBannerConfig?.policyVersion;
      const remoteMaxDays = payload.cookieBannerConfig?.expirationDays || CONSENT_MAX_AGE_DAYS;
      if (remoteVersion) {
        try {
          const rawLocal = localStorage.getItem(CONSENT_STORAGE_KEY);
          if (rawLocal) {
            const parsed = JSON.parse(rawLocal) as Partial<CookieConsentPreferences>;
            const stamp = Date.parse(parsed.consentedAt || parsed.updatedAt || '');
            const expired = !Number.isFinite(stamp) || Date.now() - stamp > remoteMaxDays * 24 * 60 * 60 * 1000;
            if (parsed.policyVersion !== remoteVersion || expired) {
              setHasDecidedCookies(false);
            }
          }
        } catch {
          // ignore parse error
        }
      }
      try {
        localStorage.setItem(BOOTSTRAP_CACHE_KEY, JSON.stringify(payload));
      } catch {
        // ignore storage quota errors
      }
    } catch (err) {
      setData((prev) => {
        if (!prev) {
          setError(err instanceof Error ? err.message : 'Network error');
        }
        return prev;
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshPublicData();
  }, [refreshPublicData]);

  // Dynamic Branding sync: update browser favicon, apple-touch-icon, and manifest link live
  useEffect(() => {
    const brand = data?.brandSettings;
    if (!brand) return;
    const ver = encodeURIComponent(String(brand.version || 2));
    const faviconHref = brand.faviconUrl
      ? `${brand.faviconUrl}${brand.faviconUrl.includes('?') ? '&' : '?'}v=${ver}`
      : `/favicon-v2.png?v=${ver}`;
    const touchHref = brand.pwaIconUrl
      ? `${brand.pwaIconUrl}${brand.pwaIconUrl.includes('?') ? '&' : '?'}v=${ver}`
      : `/apple-touch-icon-v2.png?v=${ver}`;

    let iconEl = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!iconEl) {
      iconEl = document.createElement('link');
      iconEl.rel = 'icon';
      document.head.appendChild(iconEl);
    }
    iconEl.href = faviconHref;

    let appleEl = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    if (!appleEl) {
      appleEl = document.createElement('link');
      appleEl.rel = 'apple-touch-icon';
      document.head.appendChild(appleEl);
    }
    appleEl.href = touchHref;

    // Point manifest to dynamic server endpoint when branding has been customized
    if (brand.version > 2) {
      const mEl = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
      if (mEl) {
        mEl.href = `/api/manifest.webmanifest?v=${ver}`;
      }
    }
  }, [data?.brandSettings]);

  // Dynamic SEO title & meta updates per route + language
  useEffect(() => {
    if (!data?.company) return;
    if (
      route.startsWith('/portfolio/') ||
      route === '/partners' ||
      route.startsWith('/partners/') ||
      route === '/brand-identities' ||
      route.startsWith('/brand-identities/') ||
      route.startsWith('/services/') ||
      route === '/methodology' ||
      route === '/insights' ||
      route.startsWith('/insights/')
    ) {
      return;
    }
    const seoMap = data.company.seoByPage || {};
    const pageKey =
      route === '/'
        ? 'home'
        : route.startsWith('/about')
        ? 'about'
        : route.startsWith('/services')
        ? 'services'
        : route.startsWith('/systems')
        ? 'systems'
        : route.startsWith('/portfolio')
        ? 'portfolio'
        : route.startsWith('/courses')
        ? 'courses'
        : route.startsWith('/team')
        ? 'team'
        : route.startsWith('/library')
        ? 'library'
        : 'home';

    const meta = seoMap[pageKey] || seoMap.home;
    if (meta) {
      const title = lang === 'ar' ? meta.titleAr : meta.titleEn;
      const desc = lang === 'ar' ? meta.descriptionAr : meta.descriptionEn;
      document.title = title;
      const descEl = document.querySelector('meta[name="description"]');
      if (descEl) descEl.setAttribute('content', desc);
    }
  }, [route, lang, data]);

  const recordConsentVisit = useCallback(
    (targetPath: string, consentGranted: boolean) => {
      if (!consentGranted) return;
      if (
        targetPath.startsWith('/admin') ||
        targetPath.startsWith('/team/dashboard') ||
        targetPath.startsWith('/team/login') ||
        targetPath.startsWith('/auth/qr') ||
        targetPath.startsWith('/client-portal') ||
        targetPath.startsWith('/client-login')
      ) {
        return;
      }
      const teamSlug = targetPath.startsWith('/team/')
        ? targetPath.replace('/team/', '').split('/')[0]
        : undefined;

      fetch('/api/public/track-view', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitorId,
          pageKey: targetPath || '/',
          teamSlug,
          analyticsConsent: true,
        }),
      }).catch(() => {});

      fetch('/api/public/track-visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitorId,
          pagePath: targetPath || '/',
          trafficSource: rawTrafficSourceRef.current,
          analyticsConsent: true,
          country: approxLocation?.country,
          city: approxLocation?.city,
        }),
      }).catch(() => {});
    },
    [visitorId, approxLocation]
  );

  // Track initial load ONLY if analytics consent was already explicitly granted
  const initialVisitSentRef = useRef(false);
  useEffect(() => {
    if (initialVisitSentRef.current) return;
    if (consentPrefs.analytics) {
      initialVisitSentRef.current = true;
      recordConsentVisit(route || '/', true);
    }
  }, [consentPrefs.analytics, recordConsentVisit, route]);

  // SPA navigation & consent-gated analytics
  const navigate = useCallback(
    (to: string) => {
      const { pathname, search } = splitRouteAndSearch(to);
      const nextFullUrl = `${pathname}${search}`;
      const currentFullUrl = `${route}${routeSearch}`;
      if (nextFullUrl === currentFullUrl) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      window.history.pushState({}, '', nextFullUrl);
      setRoute(pathname);
      setRouteSearch(search);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });

      if (consentPrefs.analytics) {
        recordConsentVisit(pathname, true);
      }
    },
    [route, routeSearch, consentPrefs.analytics, recordConsentVisit]
  );

  useEffect(() => {
    const onPopState = () => {
      const nextPathname = splitRouteAndSearch(window.location.pathname || '/').pathname;
      setRoute(nextPathname);
      setRouteSearch(window.location.search || '');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const saveConsentPrefs = useCallback(
    async (partial: Partial<CookieConsentPreferences>, explicitStatus?: ConsentStatus) => {
      const now = new Date().toISOString();
      const analytics = partial.analytics ?? consentPrefs.analytics;
      const preferences = partial.preferences ?? consentPrefs.preferences;
      const notifications_marketing =
        partial.notifications_marketing ?? consentPrefs.notifications_marketing;
      const geolocationOptIn = partial.geolocationOptIn ?? consentPrefs.geolocationOptIn;

      const consentStatus =
        explicitStatus ||
        deriveConsentStatus({ analytics, preferences, notifications_marketing });

      const activeVersion = data?.cookieBannerConfig?.policyVersion || CONSENT_POLICY_VERSION;
      const next: CookieConsentPreferences = {
        ...consentPrefs,
        ...partial,
        visitorId,
        necessary: true,
        analytics,
        preferences,
        notifications_marketing,
        geolocationOptIn,
        consentStatus,
        policyVersion: activeVersion,
        consentedAt: hasDecidedCookies
          ? consentPrefs.consentedAt || now
          : now,
        updatedAt: now,
      };

      setConsentPrefs(next);
      setHasDecidedCookies(true);

      try {
        localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      writeConsentCookie(next);

      if (next.preferences) {
        try {
          localStorage.setItem(LANG_STORAGE_KEY, lang);
          localStorage.setItem(CURRENCY_STORAGE_KEY, currency);
        } catch {
          // ignore
        }
      } else {
        clearNonEssentialStorage();
      }

      if (!next.geolocationOptIn) {
        setApproxLocation(null);
        try {
          localStorage.removeItem(GEO_STORAGE_KEY);
        } catch {
          // ignore
        }
      }

      try {
        await fetch('/api/public/consent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(next),
        });
      } catch {
        // keep local consent saved even offline
      }

      if (next.analytics && !initialVisitSentRef.current) {
        initialVisitSentRef.current = true;
        recordConsentVisit(route || '/', true);
      }
    },
    [
      consentPrefs,
      currency,
      data?.cookieBannerConfig?.policyVersion,
      hasDecidedCookies,
      lang,
      recordConsentVisit,
      route,
      visitorId,
    ]
  );

  const acceptAllCookies = useCallback(async () => {
    // Accepting all cookie categories (Essential, Analytics, Preferences, Marketing)
    // NEVER triggers browser Push Notification permission automatically.
    await saveConsentPrefs(
      {
        analytics: true,
        preferences: true,
        notifications_marketing: true,
      },
      'accepted_all'
    );
    setCookieModalOpen(false);
    showToast(
      lang === 'ar' ? 'تم قبول تفضيلات ملفات الارتباط بنجاح.' : 'Cookie preferences saved.',
      'success'
    );
  }, [lang, saveConsentPrefs, showToast]);

  const rejectNonEssentialCookies = useCallback(async () => {
    const hadGeo = Boolean(approxLocation);
    await saveConsentPrefs(
      {
        analytics: false,
        preferences: false,
        notifications_marketing: false,
        geolocationOptIn: false,
      },
      'rejected_non_essential'
    );
    if (hadGeo) {
      fetch(`/api/public/geolocation?visitorId=${encodeURIComponent(visitorId)}`, {
        method: 'DELETE',
      }).catch(() => {});
    }
    setCookieModalOpen(false);
    showToast(
      lang === 'ar'
        ? 'تم الاقتصار على ملفات الارتباط الضرورية فقط.'
        : 'Only strictly necessary cookies remain active.',
      'info'
    );
  }, [approxLocation, lang, saveConsentPrefs, showToast, visitorId]);

  const withdrawConsent = useCallback(async () => {
    const hadGeo = Boolean(approxLocation);
    await saveConsentPrefs(
      {
        analytics: false,
        preferences: false,
        notifications_marketing: false,
        geolocationOptIn: false,
      },
      'withdrawn'
    );
    if (hadGeo) {
      fetch(`/api/public/geolocation?visitorId=${encodeURIComponent(visitorId)}`, {
        method: 'DELETE',
      }).catch(() => {});
    }
    setCookieModalOpen(false);
    showToast(
      lang === 'ar'
        ? 'تم سحب الموافقة على جميع ملفات الارتباط الاختيارية وحذف بيانات التخصيص.'
        : 'All optional consent withdrawn and non-essential storage cleared.',
      'info'
    );
  }, [approxLocation, lang, saveConsentPrefs, showToast, visitorId]);

  const requestApproxLocation = useCallback(
    async (email?: string): Promise<ApproxLocation | null> => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        showToast(
          lang === 'ar'
            ? 'المتصفح لا يدعم خدمة تحديد الموقع التقريبي.'
            : 'Geolocation is not supported in this browser.',
          'error'
        );
        return null;
      }

      return new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            // Round coordinates to 2 decimals (~1.1km precision) to keep location strictly approximate
            const roundedLat = Math.round(pos.coords.latitude * 100) / 100;
            const roundedLng = Math.round(pos.coords.longitude * 100) / 100;
            const approx: ApproxLocation = {
              lat: roundedLat,
              lng: roundedLng,
              label: `${roundedLat.toFixed(2)}, ${roundedLng.toFixed(2)}`,
              capturedAt: new Date().toISOString(),
              consentGranted: true,
            };

            setApproxLocation(approx);
            try {
              localStorage.setItem(GEO_STORAGE_KEY, JSON.stringify(approx));
            } catch {
              // ignore
            }
            await saveConsentPrefs({ geolocationOptIn: true });

            try {
              const res = await fetch('/api/public/geolocation', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  ...approx,
                  visitorId,
                  email,
                }),
              });
              if (res.ok) {
                const payload = await res.json();
                if (payload?.location) {
                  setApproxLocation(payload.location);
                }
              }
            } catch {
              // keep local approxLocation
            }
            resolve(approx);
          },
          () => {
            showToast(
              lang === 'ar'
                ? 'تم رفض أو تعذر تحديد الموقع الجغرافي. يمكنك المتابعة بإدخال المدينة يدوياً.'
                : 'Location permission declined or unavailable. City input remains manual.',
              'info'
            );
            resolve(null);
          },
          { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 }
        );
      });
    },
    [lang, saveConsentPrefs, showToast, visitorId]
  );

  const clearApproxLocation = useCallback(async () => {
    setApproxLocation(null);
    try {
      localStorage.removeItem(GEO_STORAGE_KEY);
    } catch {
      // ignore
    }
    await saveConsentPrefs({ geolocationOptIn: false });
    try {
      await fetch(`/api/public/geolocation?visitorId=${encodeURIComponent(visitorId)}`, {
        method: 'DELETE',
      });
    } catch {
      // ignore
    }
    showToast(
      lang === 'ar' ? 'تم مسح بيانات الموقع الجغرافي التقريبي.' : 'Approximate location removed.',
      'success'
    );
  }, [lang, saveConsentPrefs, showToast, visitorId]);

  const subscribePushNotifications = useCallback(
    async (
      prefs: Partial<PushNotificationPreferences>,
      email?: string
    ): Promise<PushSubscriptionRecord | null> => {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        try {
          if (Notification.permission === 'default') {
            await Notification.requestPermission();
          }
        } catch {
          // continue registering push subscription preferences cleanly
        }
      }

      try {
        const res = await fetch('/api/public/push-subscriptions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subscriptionId: pushSub?.subscriptionId,
            visitorId,
            email,
            preferences: {
              orderStatus: prefs.orderStatus !== false,
              bookingConfirmations: prefs.bookingConfirmations !== false,
              serviceUpdates: prefs.serviceUpdates !== false,
              orderCompletion: prefs.orderCompletion !== false,
              offersAndUpdates: Boolean(prefs.offersAndUpdates === true),
            },
          }),
        });
        const payload = await res.json();
        if (!res.ok) throw new Error(payload?.error || 'Could not enable notifications.');
        setPushSub(payload);
        try {
          localStorage.setItem(PUSH_SUB_STORAGE_KEY, JSON.stringify(payload));
        } catch {
          // ignore
        }
        return payload as PushSubscriptionRecord;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Notification error.', 'error');
        return null;
      }
    },
    [pushSub?.subscriptionId, showToast, visitorId]
  );

  const updatePushPreferences = useCallback(
    async (prefs: Partial<PushNotificationPreferences>): Promise<PushSubscriptionRecord | null> => {
      if (!pushSub?.subscriptionId) {
        return subscribePushNotifications(prefs);
      }
      try {
        const res = await fetch(
          `/api/public/push-subscriptions/${encodeURIComponent(pushSub.subscriptionId)}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              preferences: {
                ...pushSub.preferences,
                ...prefs,
              },
              status: 'active',
            }),
          }
        );
        const payload = await res.json();
        if (!res.ok) throw new Error(payload?.error || 'Update failed.');
        setPushSub(payload);
        try {
          localStorage.setItem(PUSH_SUB_STORAGE_KEY, JSON.stringify(payload));
        } catch {
          // ignore
        }
        return payload as PushSubscriptionRecord;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Error updating preferences.', 'error');
        return null;
      }
    },
    [pushSub, showToast, subscribePushNotifications]
  );

  const unsubscribePushNotifications = useCallback(async () => {
    if (!pushSub?.subscriptionId) return;
    try {
      await fetch(
        `/api/public/push-subscriptions/${encodeURIComponent(pushSub.subscriptionId)}`,
        { method: 'DELETE' }
      );
    } catch {
      // ignore
    }
    const next: PushSubscriptionRecord = {
      ...pushSub,
      status: 'unsubscribed',
      unsubscribedAt: new Date().toISOString(),
    };
    setPushSub(next);
    try {
      localStorage.setItem(PUSH_SUB_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    showToast(
      lang === 'ar' ? 'تم إلغاء الاشتراك في الإشعارات.' : 'Unsubscribed from browser notifications.',
      'info'
    );
  }, [lang, pushSub, showToast]);

  const setAuthSession = useCallback((token: string, user: AdminUserSession, expiresAt?: string) => {
    setAuthToken(token);
    setAdminUser(user);
    setSessionExpiresAt(expiresAt || null);
  }, []);

  const logoutAdmin = useCallback(async () => {
    const activeToken = authToken;
    setAuthToken(null);
    setAdminUser(null);
    setSessionExpiresAt(null);
    if (activeToken) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${activeToken}` },
        });
      } catch {
        // ignore network errors during sign-out
      }
    }
  }, [authToken]);

  const setTeamSession = useCallback((token: string, user: TeamUserSession, expiresAt?: string) => {
    setTeamToken(token);
    setTeamUser(user);
    setTeamSessionExpiresAt(expiresAt || null);
  }, []);

  const updateTeamUserLocal = useCallback((partial: Partial<TeamUserSession>) => {
    setTeamUser((prev) => (prev ? { ...prev, ...partial } : prev));
  }, []);

  const logoutTeam = useCallback(async () => {
    const activeToken = teamToken;
    setTeamToken(null);
    setTeamUser(null);
    setTeamSessionExpiresAt(null);
    if (activeToken) {
      try {
        await fetch('/api/team/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${activeToken}` },
        });
      } catch {
        // ignore network errors during sign-out
      }
    }
  }, [teamToken]);

  // Monitor session expiration & live server verification while authenticated
  useEffect(() => {
    if (!authToken) return;
    const interval = window.setInterval(async () => {
      if (sessionExpiresAt && new Date(sessionExpiresAt).getTime() <= Date.now()) {
        setAuthToken(null);
        setAdminUser(null);
        setSessionExpiresAt(null);
        showToast(
          lang === 'ar'
            ? 'انتهت مدة الجلسة الإدارية. يرجى تسجيل الدخول مجدداً.'
            : 'Administrator session expired. Please sign in again.',
          'info'
        );
        return;
      }
      try {
        const res = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (res.status === 401 || res.status === 403) {
          setAuthToken(null);
          setAdminUser(null);
          setSessionExpiresAt(null);
          showToast(
            lang === 'ar'
              ? 'تم إنهاء الجلسة أو إلغاء الصلاحية من الخادم.'
              : 'Administrator session ended or revoked.',
            'info'
          );
        }
      } catch {
        // ignore transient network check failures
      }
    }, 60 * 1000);
    return () => window.clearInterval(interval);
  }, [authToken, lang, sessionExpiresAt, showToast]);

  const trafficSource = consentPrefs.analytics ? rawTrafficSourceRef.current : undefined;

  return (
    <PlatformContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        currency,
        setCurrency,
        route,
        routeSearch,
        navigate,
        data,
        loading,
        error,
        refreshPublicData,
        preselectedService,
        setPreselectedService,
        authToken,
        adminUser,
        sessionExpiresAt,
        setAuthSession,
        logoutAdmin,
        teamToken,
        teamUser,
        teamSessionExpiresAt,
        setTeamSession,
        updateTeamUserLocal,
        logoutTeam,
        visitorId,
        consentPrefs,
        hasDecidedCookies,
        isCookieModalOpen,
        setCookieModalOpen,
        saveConsentPrefs,
        acceptAllCookies,
        rejectNonEssentialCookies,
        withdrawConsent,
        trafficSource,
        approxLocation,
        requestApproxLocation,
        clearApproxLocation,
        pushSub,
        subscribePushNotifications,
        updatePushPreferences,
        unsubscribePushNotifications,
        showToast,
        toasts,
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
};

export function usePlatform() {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error('usePlatform must be used within PlatformProvider');
  return ctx;
}
