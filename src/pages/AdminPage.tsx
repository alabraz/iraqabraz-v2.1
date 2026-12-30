import React, { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  Activity,
  AlertCircle,
  BarChart3,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  Cookie,
  CreditCard,
  Database,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  Inbox,
  KeyRound,
  Layers,
  LogOut,
  Mail,
  Menu,
  Printer,
  QrCode,
  Radar,
  Save,
  Server,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { getSupabaseBrowserClient, isSupabaseBrowserConfigured } from '../lib/supabase';
import { usePlatform } from '../context/PlatformContext';
import {
  downloadPrintableHtmlReport,
  exportAdminTabToExcel,
  exportAllAdminToExcel,
} from '../utils/adminExport';
import {
  adminFetch,
  canRoleAccess,
  type AdminOverviewPayload,
  type AdminPrintTarget,
  type AdminTabId,
} from '../components/admin/adminTypes';
import { AdminPrintView } from '../components/admin/AdminPrintView';
import { AdminOverviewPanel } from '../components/admin/AdminOverviewPanel';
import { TeamAdminPanel } from '../components/admin/TeamAdminPanel';
import { LibraryAdminPanel } from '../components/admin/LibraryAdminPanel';
import { CoursesAdminPanel } from '../components/admin/CoursesAdminPanel';
import {
  ContactMessagesAdminPanel,
  PricingAdminPanel,
  RecruitmentAdminPanel,
  ServiceRequestsAdminPanel,
} from '../components/admin/OperationsAdminPanels';
import { MethodologyAdminPanel } from '../components/admin/MethodologyAdminPanel';
import { CorporateExperienceAdminPanel } from '../components/admin/CorporateExperienceAdminPanel';
import { InsightsProductsAdminPanel } from '../components/admin/InsightsProductsAdminPanel';
import { DataQualityAdminPanel } from '../components/admin/DataQualityAdminPanel';
import { CatalogCrudPanel, WebsiteCmsPanel } from '../components/admin/CatalogCmsPanels';
import { ClientsAdminPanel } from '../components/admin/ClientsAdminPanel';
import { SupabaseAdminPanel } from '../components/admin/SupabaseAdminPanel';
import { UnifiedRequestsAdminPanel } from '../components/admin/UnifiedRequestsAdminPanel';
import { PaymentSettingsAdminPanel } from '../components/admin/PaymentSettingsAdminPanel';
import { SocialMediaAdminPanel } from '../components/admin/SocialMediaAdminPanel';
import { FormAndTemplateAdminPanel } from '../components/admin/FormAndTemplateAdminPanel';
import { RbacAdminPanel } from '../components/admin/RbacAdminPanel';
import { VisitorIntelligenceAdminPanel } from '../components/admin/VisitorIntelligenceAdminPanel';
import { CookiePrivacyAdminPanel } from '../components/admin/CookiePrivacyAdminPanel';
import { BrandingAdminPanel } from '../components/admin/BrandingAdminPanel';
import { DocumentBuilderPanel } from '../components/admin/DocumentBuilderPanel';
import { TeamAccountsAdminPanel } from '../components/admin/TeamAccountsAdminPanel';
import { PortfolioPartnersAdminPanel } from '../components/admin/PortfolioPartnersAdminPanel';
import { GoogleSignInButton } from '../components/auth/GoogleSignInButton';
import { QrAuthModal } from '../components/auth/QrAuthModal';
import { BranchedMenu, type BranchedMenuGroup } from '../components/fx/ReactBitsEquivalents';
import { BrandMark } from '../components/BrandMark';

export const AdminPage: React.FC = () => {
  const {
    lang,
    authToken,
    adminUser,
    sessionExpiresAt,
    setAuthSession,
    logoutAdmin,
    refreshPublicData,
    showToast,
    navigate,
  } = usePlatform();

  const [authStatus, setAuthStatus] = useState<{
    loaded: boolean;
    hasSuperAdmin: boolean;
    sessionIdleMinutes: number;
  }>({ loaded: false, hasSuperAdmin: true, sessionIdleMinutes: 60 });

  const [authMode, setAuthMode] = useState<'login' | 'forgot'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [authForm, setAuthForm] = useState({ username: '', password: '' });
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [forgotUsername, setForgotUsername] = useState('');
  const [forgotFeedback, setForgotFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [recoveryToken, setRecoveryToken] = useState<{
    accessToken?: string;
    tokenHash?: string;
  } | null>(null);
  const [recoveryForm, setRecoveryForm] = useState({ newPassword: '', confirmPassword: '' });
  const [verifyingRecovery, setVerifyingRecovery] = useState(false);

  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTabId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [printTarget, setPrintTarget] = useState<AdminPrintTarget | null>(null);
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [exportingMode, setExportingMode] = useState<'tab' | 'all' | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [teamSubView, setTeamSubView] = useState<'directory' | 'accounts'>('directory');

  const [primaryAdminForm, setPrimaryAdminForm] = useState({
    displayName: '',
    username: '',
    password: '',
  });
  const [savingPrimaryAdmin, setSavingPrimaryAdmin] = useState(false);

  useEffect(() => {
    const handleAfterPrint = () => {
      setPrintTarget(null);
      setShowPrintPreview(false);
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => window.removeEventListener('afterprint', handleAfterPrint);
  }, []);

  const attemptNativePrint = useCallback((): boolean => {
    let beforePrintFired = false;
    const onBeforePrint = () => {
      beforePrintFired = true;
    };
    window.addEventListener('beforeprint', onBeforePrint, { once: true });
    try {
      window.print();
    } catch {
      // Blocked inside sandboxed iframe
    }
    window.removeEventListener('beforeprint', onBeforePrint);
    return beforePrintFired;
  }, []);

  const triggerPrint = useCallback(
    (target: AdminPrintTarget) => {
      flushSync(() => {
        setPrintTarget(target);
      });

      const opened = attemptNativePrint();
      if (!opened) {
        setShowPrintPreview(true);
      }
    },
    [attemptNativePrint]
  );

  const handleDownloadPrintableHtml = useCallback(() => {
    const el = document.getElementById('abraz-print-preview-sheet');
    if (!el) return;
    const prefix =
      printTarget?.kind === 'all'
        ? 'abraz-full-report'
        : printTarget?.kind === 'unified_request'
        ? `abraz-request-${printTarget.request.requestNumber}`
        : printTarget?.kind === 'applicant'
        ? 'abraz-applicant-dossier'
        : printTarget?.kind === 'service_request'
        ? 'abraz-service-request'
        : `abraz-print-${activeTab}`;
    downloadPrintableHtmlReport(el, prefix, lang);
    showToast(
      lang === 'ar'
        ? 'تم تحميل ملف التقرير الجاهز للطباعة. افتحه في المتصفح للطباعة أو الحفظ كـ PDF.'
        : 'Printable HTML report downloaded. Open it in your browser to print or save as PDF.',
      'success'
    );
  }, [activeTab, lang, printTarget, showToast]);

  const handleExportTabExcel = useCallback(async () => {
    if (!overview) return;
    setExportingMode('tab');
    try {
      await exportAdminTabToExcel(activeTab, overview, lang);
      showToast(
        lang === 'ar' ? 'تم تحميل ملف الإكسل للقسم الحالي.' : 'Excel file downloaded for current section.',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Excel export failed.', 'error');
    } finally {
      setExportingMode(null);
    }
  }, [activeTab, lang, overview, showToast]);

  const handleExportAllExcel = useCallback(async () => {
    if (!overview) return;
    setExportingMode('all');
    try {
      await exportAllAdminToExcel(overview, lang);
      showToast(
        lang === 'ar' ? 'تم تحميل ملف الإكسل الشامل لجميع الأقسام.' : 'Full multi-sheet Excel workbook downloaded.',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Full Excel export failed.', 'error');
    } finally {
      setExportingMode(null);
    }
  }, [lang, overview, showToast]);

  useEffect(() => {
    fetch('/api/auth/status')
      .then((r) => r.json())
      .then((d) => {
        setAuthStatus({
          loaded: true,
          hasSuperAdmin: Boolean(d.hasSuperAdmin),
          sessionIdleMinutes: Number(d.sessionIdleMinutes) || 60,
        });
      })
      .catch(() =>
        setAuthStatus({
          loaded: true,
          hasSuperAdmin: true,
          sessionIdleMinutes: 60,
        })
      );
  }, []);

  const fetchOverview = useCallback(async () => {
    if (!authToken) return;
    setLoadingOverview(true);
    try {
      const payload = await adminFetch<AdminOverviewPayload>('/api/admin/overview', authToken);
      setOverview(payload);
      const primary = payload.adminUsers[0];
      if (primary) {
        setPrimaryAdminForm({
          displayName: primary.displayName || '',
          username: primary.username || 'abraz',
          password: '',
        });
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load admin overview.', 'error');
      logoutAdmin();
    } finally {
      setLoadingOverview(false);
    }
  }, [authToken, logoutAdmin, showToast]);

  useEffect(() => {
    if (authToken) {
      fetchOverview();
    } else {
      setOverview(null);
    }
  }, [authToken, fetchOverview]);

  useEffect(() => {
    const hashStr = window.location.hash ? window.location.hash.replace(/^#/, '') : '';
    const hashParams = new URLSearchParams(hashStr);
    const searchParams = new URLSearchParams(window.location.search);

    const errorDesc = hashParams.get('error_description') || searchParams.get('error_description');
    const errorCode = hashParams.get('error') || searchParams.get('error');
    if (errorDesc || errorCode) {
      const msg =
        lang === 'ar'
          ? 'انتهت صلاحية رابط استعادة كلمة المرور أو تم استخدامه مسبقاً. يرجى طلب رابط جديد.'
          : errorDesc || 'Password recovery link expired or already used.';
      setForgotFeedback({ type: 'error', message: msg });
      setAuthMode('forgot');
      showToast(msg, 'error');
      window.history.replaceState({}, '', '/admin');
      return;
    }

    const accessToken = hashParams.get('access_token') || searchParams.get('access_token') || undefined;
    const tokenHash = searchParams.get('token_hash') || hashParams.get('token_hash') || undefined;
    const type = searchParams.get('type') || hashParams.get('type') || undefined;
    const authCode = searchParams.get('code') || undefined;
    const isRecovery = type === 'recovery' || searchParams.get('recovery') === '1';

    if (!isRecovery && !tokenHash) {
      // Handle Google OAuth return (only if not password recovery and not already signed in)
      const isOAuthReturn =
        Boolean(accessToken) ||
        Boolean(authCode) ||
        searchParams.get('provider') === 'google';
      if (!isOAuthReturn || authToken) return;
      if (!isSupabaseBrowserConfigured()) return;

      let cancelled = false;
      const finishGoogleLogin = async () => {
        setAuthSubmitting(true);
        setGoogleError(null);
        try {
          const sb = getSupabaseBrowserClient();
          let tokenToVerify = accessToken || '';
          if (!tokenToVerify && authCode) {
            const { data, error } = await sb.auth.exchangeCodeForSession(authCode);
            if (error) throw new Error(error.message);
            tokenToVerify = data.session?.access_token || '';
          }
          if (!tokenToVerify) {
            const { data } = await sb.auth.getSession();
            tokenToVerify = data.session?.access_token || '';
          }
          if (!tokenToVerify) return;

          const res = await fetch('/api/auth/google', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ accessToken: tokenToVerify }),
          });
          const payload = await res.json().catch(() => ({}));
          await sb.auth.signOut().catch(() => {});
          if (cancelled) return;
          if (!res.ok) {
            throw new Error(
              payload?.error ||
                (lang === 'ar'
                  ? 'هذا الحساب غير مصرح له بالدخول إلى لوحة الإدارة.'
                  : 'This Google account is not authorized for the Admin Console.')
            );
          }
          setAuthSession(payload.token, payload.user, payload.expiresAt);
          window.history.replaceState({}, '', '/admin');
          showToast(
            lang === 'ar'
              ? 'تم تسجيل الدخول عبر Google بنجاح.'
              : 'Signed in via Google successfully.',
            'success'
          );
        } catch (err) {
          if (!cancelled) {
            const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
            setGoogleError(msg);
            showToast(msg, 'error');
            window.history.replaceState({}, '', '/admin');
          }
        } finally {
          if (!cancelled) setAuthSubmitting(false);
        }
      };
      finishGoogleLogin();
      return () => {
        cancelled = true;
      };
    }

    if (accessToken || tokenHash) {
      setRecoveryToken({ accessToken, tokenHash });
      window.history.replaceState({}, '', '/admin');
      return;
    }

    if (authCode && isRecovery) {
      let cancelled = false;
      const exchangeCode = async () => {
        setVerifyingRecovery(true);
        try {
          if (isSupabaseBrowserConfigured()) {
            const sb = getSupabaseBrowserClient();
            const { data } = await sb.auth.exchangeCodeForSession(authCode);
            if (!cancelled && data.session?.access_token) {
              setRecoveryToken({ accessToken: data.session.access_token });
              window.history.replaceState({}, '', '/admin');
              return;
            }
          }
          if (!cancelled) {
            const msg =
              lang === 'ar'
                ? 'تعذر استخلاص رمز استعادة كلمة المرور من الرابط. تأكد من إضافة رابط الموقع في Supabase Redirect URLs ثم اطلب رابطاً جديداً.'
                : 'Could not extract recovery token from link.';
            setForgotFeedback({ type: 'error', message: msg });
            setAuthMode('forgot');
            showToast(msg, 'error');
            window.history.replaceState({}, '', '/admin');
          }
        } finally {
          if (!cancelled) setVerifyingRecovery(false);
        }
      };
      exchangeCode();
      return () => {
        cancelled = true;
      };
    }
  }, [authToken, lang, setAuthSession, showToast]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: authForm.username.trim(),
          password: authForm.password,
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload?.error || 'Authentication failed.');
      setAuthSession(payload.token, payload.user, payload.expiresAt);
      setAuthForm((f) => ({ ...f, password: '' }));
      showToast(
        lang === 'ar' ? 'تم تسجيل الدخول بنجاح عبر Supabase Auth.' : 'Signed in to ABRAZ Admin via Supabase Auth.',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Authentication error.', 'error');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleAdminForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetUsername = forgotUsername.trim().toLowerCase();
    if (!targetUsername) return;
    setAuthSubmitting(true);
    setForgotFeedback(null);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: targetUsername }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload?.error || 'Failed to send password recovery email.');
      const msg =
        lang === 'ar'
          ? 'إذا كان اسم المستخدم مرتبطاً بحساب SUPER_ADMIN نشط في Supabase، فقد تم إرسال رابط استعادة كلمة المرور إلى بريده المسجل.'
          : 'If this username is linked to an active Supabase SUPER_ADMIN account, a recovery link has been sent to its registered email.';
      setForgotFeedback({ type: 'success', message: msg });
      showToast(msg, 'success');
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Could not send recovery email.';
      setForgotFeedback({ type: 'error', message: errMsg });
      showToast(errMsg, 'error');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleAdminCompleteRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryToken) return;
    if (recoveryForm.newPassword.length < 8) {
      showToast(
        lang === 'ar' ? 'يجب أن لا تقل كلمة المرور الجديدة عن 8 أحرف.' : 'Password must be at least 8 characters.',
        'error'
      );
      return;
    }
    if (recoveryForm.newPassword !== recoveryForm.confirmPassword) {
      showToast(
        lang === 'ar' ? 'كلمة المرور الجديدة وتأكيدها غير متطابقتين.' : 'Passwords do not match.',
        'error'
      );
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/auth/update-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accessToken: recoveryToken.accessToken,
          tokenHash: recoveryToken.tokenHash,
          newPassword: recoveryForm.newPassword,
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload?.error || 'Could not update administrator password.');
      setRecoveryToken(null);
      setRecoveryForm({ newPassword: '', confirmPassword: '' });
      setAuthSession(payload.token, payload.user, payload.expiresAt);
      showToast(
        lang === 'ar'
          ? 'تم تحديث كلمة مرور المشرف العام وتسجيل دخولك بنجاح.'
          : 'Super Admin password updated and signed in.',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Password update failed.', 'error');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleMarkNotificationsRead = async () => {
    if (!authToken) return;
    try {
      await adminFetch('/api/admin/notifications/mark-read', authToken, { method: 'POST' });
      setOverview((prev) =>
        prev ? { ...prev, notifications: prev.notifications.map((n) => ({ ...n, isRead: true })) } : prev
      );
    } catch {
      // ignore
    }
  };

  const handleUpdatePrimaryAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !overview?.adminUsers[0]) return;
    setSavingPrimaryAdmin(true);
    try {
      const updated = await adminFetch<AdminOverviewPayload['adminUsers'][0]>(
        `/api/admin/users/${overview.adminUsers[0].id}`,
        authToken,
        {
          method: 'PATCH',
          body: JSON.stringify({
            displayName: primaryAdminForm.displayName,
            username: primaryAdminForm.username,
            ...(primaryAdminForm.password ? { password: primaryAdminForm.password } : {}),
          }),
        }
      );
      setOverview((prev) => (prev ? { ...prev, adminUsers: [updated] } : prev));
      setPrimaryAdminForm((f) => ({ ...f, password: '' }));
      showToast(lang === 'ar' ? 'تم تحديث بيانات المشرف العام.' : 'Primary Admin credentials updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setSavingPrimaryAdmin(false);
    }
  };

  // Unauthenticated View (Sole Primary Admin Login + Supabase Pass Recovery)
  if (!authToken || !adminUser) {
    if (verifyingRecovery) {
      return (
        <div className="max-w-md mx-auto px-4 py-20 text-center space-y-4">
          <BrandMark size="lg" framed className="mx-auto" />
          <p className="text-sm font-semibold text-slate-700">
            {lang === 'ar'
              ? 'جاري التحقق من رابط استعادة كلمة مرور الإدارة عبر Supabase...'
              : 'Verifying Supabase administrator recovery link...'}
          </p>
        </div>
      );
    }

    if (recoveryToken) {
      return (
        <div className="max-w-md mx-auto px-4 py-16">
          <div className="p-7 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-5">
            <div className="text-center space-y-2">
              <BrandMark size="lg" framed className="mx-auto" />
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#0F4C81]">
                ABRAZ ADMIN RECOVERY
              </div>
              <h1 className="font-display text-xl font-bold text-slate-950">
                {lang === 'ar' ? 'تعيين كلمة مرور جديدة للأدمن' : 'Set New Administrator Password'}
              </h1>
              <p className="text-xs text-slate-500">
                {lang === 'ar'
                  ? 'أدخل كلمة المرور الجديدة لحساب المشرف المصرح له في Supabase.'
                  : 'Enter a new password for your authorized Supabase administrator account.'}
              </p>
            </div>
            <form onSubmit={handleAdminCompleteRecovery} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium mb-1">
                  {lang === 'ar' ? 'كلمة المرور الجديدة (8 أحرف على الأقل)' : 'New Password (min 8 chars)'}
                </label>
                <input
                  required
                  minLength={8}
                  type="password"
                  value={recoveryForm.newPassword}
                  onChange={(e) => setRecoveryForm((f) => ({ ...f, newPassword: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-transparent text-sm"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">
                  {lang === 'ar' ? 'تأكيد كلمة المرور الجديدة' : 'Confirm New Password'}
                </label>
                <input
                  required
                  minLength={8}
                  type="password"
                  value={recoveryForm.confirmPassword}
                  onChange={(e) => setRecoveryForm((f) => ({ ...f, confirmPassword: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-transparent text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full py-2.5 rounded-lg bg-[#0A0F1A] hover:bg-[#0F4C81] text-white text-sm font-semibold disabled:opacity-60"
              >
                {authSubmitting
                  ? '...'
                  : lang === 'ar'
                  ? 'حفظ كلمة المرور ودخول لوحة التحكم'
                  : 'Save Password & Enter Console'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRecoveryToken(null);
                  setAuthMode('login');
                }}
                className="w-full text-center text-xs text-slate-500 hover:underline"
              >
                {lang === 'ar' ? 'إلغاء والعودة لتسجيل الدخول' : 'Cancel and return to login'}
              </button>
            </form>
          </div>
        </div>
      );
    }

    const isForgotFlow = authMode === 'forgot';
    return (
      <div className="min-h-[82vh] flex items-center justify-center px-4 py-16 bg-gradient-to-br from-slate-100/80 via-[#F5F8FC] to-blue-50/70">
        <div className="w-full max-w-md p-8 rounded-[2rem] border border-white/80 bg-white/85 backdrop-blur-2xl shadow-[0_24px_64px_rgba(15,23,42,0.1)] space-y-6">
          <div className="space-y-2.5 text-center">
            <BrandMark size="xl" framed className="mx-auto" />
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0F4C81]">
              {lang === 'ar' ? 'بوابة إدارة الأبرز' : 'ABRAZ Admin Portal'}
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950">
              {!authStatus.loaded
                ? lang === 'ar'
                  ? 'جاري التحقق...'
                  : 'Checking Access...'
                : isForgotFlow
                ? lang === 'ar'
                  ? 'استعادة كلمة مرور الإدارة'
                  : 'Admin Password Recovery'
                : lang === 'ar'
                ? 'تسجيل دخول المشرف العام'
                : 'Super Administrator Login'}
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              {isForgotFlow
                ? lang === 'ar'
                  ? 'أدخل اسم المستخدم الإداري لإرسال رابط إعادة تعيين كلمة المرور إلى البريد المرتبط بالحساب.'
                  : 'Enter your administrator username to receive a password recovery link on the bound account email.'
                : lang === 'ar'
                ? 'أدخل اسم المستخدم الإداري وكلمة المرور للوصول إلى مركز إدارة منصة الأبرز.'
                : 'Enter your administrator credentials to access the ABRAZ command center.'}
            </p>
          </div>

          {authStatus.loaded && !authStatus.hasSuperAdmin && (
            <div className="p-3.5 rounded-2xl border border-amber-200/80 bg-amber-50/85 text-amber-900 text-[11px] leading-relaxed flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>
                {lang === 'ar'
                  ? 'إعدادات حساب المشرف العام على الخادم غير مكتملة حالياً. يرجى مراجعة متغيرات البيئة الآمنة.'
                  : 'Administrator authentication is not fully configured on this server environment yet.'}
              </span>
            </div>
          )}

          {authStatus.loaded && isForgotFlow ? (
            <form onSubmit={handleAdminForgotPassword} className="space-y-4 text-xs">
              {forgotFeedback && (
                <div
                  role="status"
                  className={`p-3.5 rounded-xl border text-xs leading-relaxed flex items-start gap-2.5 ${
 forgotFeedback.type === 'success'
 ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900 '
 : 'border-rose-200 bg-rose-50/80 text-rose-900 '
 }`}
                >
                  {forgotFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  )}
                  <span>{forgotFeedback.message}</span>
                </div>
              )}

              <div>
                <label className="block font-medium mb-1">
                  {lang === 'ar' ? 'اسم المستخدم الإداري' : 'Admin Username'}
                </label>
                <input
                  required
                  type="text"
                  autoComplete="username"
                  dir="ltr"
                  value={forgotUsername}
                  onChange={(e) => setForgotUsername(e.target.value)}
                  placeholder="abraz"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-transparent text-sm font-mono"
                />
              </div>

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full py-2.5 rounded-lg bg-[#0A0F1A] hover:bg-[#0F4C81] text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {authSubmitting
                  ? lang === 'ar'
                    ? 'جاري الإرسال...'
                    : 'Sending...'
                  : lang === 'ar'
                  ? 'إرسال رابط استعادة كلمة المرور'
                  : 'Send Recovery Link'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setForgotFeedback(null);
                  setAuthMode('login');
                }}
                className="w-full text-center text-xs text-slate-500 hover:underline"
              >
                {lang === 'ar' ? 'العودة لتسجيل دخول الأدمن' : 'Back to Admin Login'}
              </button>
            </form>
          ) : authStatus.loaded ? (
            <form onSubmit={handleAuthSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium mb-1">
                  {lang === 'ar' ? 'اسم المستخدم الإداري' : 'Admin Username'}
                </label>
                <input
                  required
                  type="text"
                  autoComplete="username"
                  dir="ltr"
                  value={authForm.username}
                  onChange={(e) => setAuthForm((f) => ({ ...f, username: e.target.value }))}
                  placeholder="abraz"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-transparent text-sm font-mono"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-medium">
                    {lang === 'ar' ? 'كلمة المرور' : 'Password'}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotUsername(authForm.username.trim() || 'abraz');
                      setForgotFeedback(null);
                      setAuthMode('forgot');
                    }}
                    className="text-[11px] text-[#0F4C81] hover:underline"
                  >
                    {lang === 'ar' ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
                  </button>
                </div>
                <div className="relative">
                  <input
                    required
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={authForm.password}
                    onChange={(e) => setAuthForm((f) => ({ ...f, password: e.target.value }))}
                    className="w-full px-3.5 py-2.5 pe-10 rounded-lg border border-slate-200 bg-transparent text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute top-1/2 -translate-y-1/2 end-3 text-slate-400 hover:text-slate-700"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full py-2.5 rounded-lg bg-[#0A0F1A] hover:bg-[#0F4C81] text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {authSubmitting
                  ? '...'
                  : lang === 'ar'
                  ? 'تسجيل دخول الأدمن'
                  : 'Sign In to Admin'}
              </button>

              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center" aria-hidden="true">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-white px-2.5 text-[11px] text-slate-400">
                    {lang === 'ar' ? 'أو' : 'OR'}
                  </span>
                </div>
              </div>

              {googleError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-[#DC2626] text-[11px] leading-relaxed">
                  {googleError}
                </div>
              )}

              <div className="space-y-2.5">
                <GoogleSignInButton
                  lang={lang}
                  disabled={authSubmitting}
                  redirectTo={
                    typeof window !== 'undefined' ? `${window.location.origin}/admin?provider=google` : '/admin?provider=google'
                  }
                  label={lang === 'ar' ? 'المتابعة باستخدام Google' : 'Continue with Google'}
                  onError={(msg) => setGoogleError(msg)}
                  testId="admin-google-signin"
                />
                <button
                  type="button"
                  disabled={authSubmitting}
                  onClick={() => {
                    setGoogleError(null);
                    setQrOpen(true);
                  }}
                  data-testid="admin-qr-signin"
                  className="abraz-glass-pill w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-[#0F294A] hover:bg-white hover:border-[#0F4C81]/35 transition-all disabled:opacity-55"
                >
                  <QrCode className="w-4 h-4 text-[#0F4C81]" />
                  <span>
                    {lang === 'ar' ? 'مسح رمز QR بهاتفك' : 'Scan QR with your phone'}
                  </span>
                </button>
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <button type="button" onClick={() => navigate('/')} className="hover:underline">
                  {lang === 'ar' ? 'العودة للرئيسية' : 'Back to Home'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/team/login')}
                  className="text-[#0F4C81] font-medium hover:underline"
                >
                  {lang === 'ar' ? 'دخول أعضاء الفريق ←' : 'Team Member Sign-In →'}
                </button>
              </div>
            </form>
          ) : null}
        </div>
        <QrAuthModal
          open={qrOpen}
          onClose={() => setQrOpen(false)}
          lang={lang}
          onAuthenticated={({ role, redirectTo }) => {
            setQrOpen(false);
            if (role === 'team_member') {
              navigate(redirectTo || '/team/dashboard');
            }
          }}
        />
      </div>
    );
  }

  if (loadingOverview || !overview) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="h-24 rounded-3xl bg-slate-200/70 animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-3 h-[520px] rounded-3xl bg-slate-200/70 animate-pulse" />
          <div className="lg:col-span-9 space-y-4">
            <div className="h-28 rounded-3xl bg-slate-200/70 animate-pulse" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-28 rounded-3xl bg-slate-200/70 animate-pulse" />
              ))}
            </div>
            <div className="h-64 rounded-3xl bg-slate-200/70 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  const role = overview.role;
  const unreadNotifs = overview.notifications.filter((n) => !n.isRead).length;
  const pendingReceiptsCount = (overview.siteRequests || []).filter(
    (r) => r.paymentStatus === 'pending_verification'
  ).length;

  const pendingPrivacyCount = (overview.privacyRequests || []).filter((r) => r.status === 'pending').length;

  const navItems: Array<{
    id: AdminTabId;
    group: 'command' | 'offerings' | 'operations' | 'governance';
    scope: string;
    ar: string;
    en: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', group: 'command', scope: 'analytics', ar: 'نظرة عامة', en: 'Overview', icon: BarChart3, badge: unreadNotifs },
    {
      id: 'unified_requests',
      group: 'command',
      scope: 'requests',
      ar: 'الطلبات الموحدة',
      en: 'Unified Requests',
      icon: ClipboardList,
      badge: (overview.siteRequests || []).filter((r) => r.status === 'new').length,
    },
    {
      id: 'payments',
      group: 'command',
      scope: 'payments',
      ar: 'الدفع والتحويلات QR',
      en: 'QR Payments',
      icon: QrCode,
      badge: pendingReceiptsCount,
    },
    { id: 'clients', group: 'command', scope: 'requests', ar: 'العملاء والـ CRM', en: 'CRM Customers', icon: UserCheck },
    { id: 'requests', group: 'command', scope: 'requests', ar: 'طلبات الخدمات', en: 'Service Requests', icon: Inbox },
    { id: 'recruitment', group: 'command', scope: 'recruitment', ar: 'التوظيف والانضمام', en: 'Recruitment', icon: UserPlus },
    { id: 'services', group: 'offerings', scope: 'services', ar: 'الخدمات', en: 'Services', icon: Briefcase },
    { id: 'methodology', group: 'offerings', scope: 'content', ar: 'منهجية العمل', en: 'Methodology', icon: SlidersHorizontal },
    { id: 'insights', group: 'offerings', scope: 'content', ar: 'المقالات والمنتجات الرقمية', en: 'Insights & Products', icon: BookOpen },
    { id: 'systems', group: 'offerings', scope: 'systems', ar: 'الأنظمة', en: 'Systems', icon: Server },
    { id: 'portfolio', group: 'offerings', scope: 'portfolio', ar: 'إدارة الأعمال والعملاء', en: 'Portfolio & Clients', icon: Layers },
    { id: 'courses', group: 'offerings', scope: 'courses', ar: 'الدورات والمبيعات', en: 'Courses & Sales', icon: GraduationCap },
    { id: 'library', group: 'offerings', scope: 'library', ar: 'المكتبة الرقمية', en: 'Digital Library', icon: BookOpen },
    { id: 'pricing', group: 'offerings', scope: 'pricing', ar: 'التسعير والعملات', en: 'Pricing', icon: CreditCard },
    { id: 'cms', group: 'offerings', scope: 'content', ar: 'محتوى الموقع وSEO', en: 'Website & SEO', icon: Globe },
    { id: 'branding', group: 'offerings', scope: 'brand:manage', ar: 'الهوية البصرية والشعار', en: 'Branding & Identity', icon: ImageIcon },
    { id: 'social_media', group: 'offerings', scope: 'content', ar: 'منصات التواصل الاجتماعي', en: 'Social Media Registry', icon: Share2 },
    { id: 'team', group: 'operations', scope: 'team', ar: 'فريق العمل وأعماله', en: 'Team & Works', icon: Users },
    { id: 'forms_templates', group: 'operations', scope: 'content', ar: 'النماذج الديناميكية والطباعة A4', en: 'Forms & Print Templates', icon: SlidersHorizontal },
    {
      id: 'documents',
      group: 'operations',
      scope: 'documents:read',
      ar: 'إدارة المستندات PDF',
      en: 'Document Management',
      icon: FileText,
      badge: (overview.documents || []).length,
    },
    { id: 'contact', group: 'operations', scope: 'contact', ar: 'رسائل التواصل', en: 'Contact Messages', icon: Mail },
    { id: 'visitor_intelligence', group: 'governance', scope: 'analytics', ar: 'تحليل الزوار والعملاء', en: 'Visitor Intelligence', icon: Radar },
    {
      id: 'cookie_privacy',
      group: 'governance',
      scope: 'content',
      ar: 'الكوكيز والخصوصية',
      en: 'Cookies & Privacy DSR',
      icon: Cookie,
      badge: pendingPrivacyCount,
    },
    { id: 'data_quality', group: 'governance', scope: 'analytics', ar: 'جودة وحوكمة البيانات', en: 'Data Quality & Governance', icon: Database },
    { id: 'rbac_roles', group: 'governance', scope: '*', ar: 'مصفوفة الصلاحيات RBAC', en: 'RBAC Roles', icon: KeyRound },
    { id: 'security', group: 'governance', scope: '*', ar: 'الأمان والسجل', en: 'Security & Logs', icon: ShieldCheck },
    { id: 'supabase', group: 'governance', scope: '*', ar: 'إعدادات Supabase', en: 'Supabase & Node.js', icon: Database },
  ];

  const allowedNav = navItems.filter((n) => canRoleAccess(role, n.scope));

  const groupLabels: Record<'command' | 'offerings' | 'operations' | 'governance', { ar: string; en: string }> = {
    command: { ar: 'القيادة والطلبات', en: 'Command & Intake' },
    offerings: { ar: 'الخدمات والمحتوى والمنصات', en: 'Offerings & Brand' },
    operations: { ar: 'الفريق والنماذج والتواصل', en: 'Team, Forms & Inbox' },
    governance: { ar: 'الذكاء والخصوصية والأمان', en: 'Intelligence & Governance' },
  };

  const branchedGroups: Array<BranchedMenuGroup<AdminTabId>> = (['command', 'offerings', 'operations', 'governance'] as const).map(
    (gid) => ({
      id: gid,
      label: lang === 'ar' ? groupLabels[gid].ar : groupLabels[gid].en,
      items: allowedNav
        .filter((n) => n.group === gid)
        .map((n) => {
          const Icon = n.icon;
          return {
            id: n.id,
            label: lang === 'ar' ? n.ar : n.en,
            icon: <Icon className="w-4 h-4 shrink-0" />,
            badge: n.badge,
          };
        }),
    })
  );

  return (
    <>
      <AdminPrintView
        lang={lang}
        overview={overview}
        adminUser={adminUser}
        target={printTarget || { kind: 'tab', tab: activeTab }}
      />

      {showPrintPreview && (
        <div className="print:hidden fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-100 border border-slate-200 rounded-2xl max-w-5xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-950">
                  {lang === 'ar' ? 'معاينة التقرير الجاهز للطباعة' : 'Printable Report Preview'}
                </h2>
                <p className="text-[11px] text-slate-500">
                  {lang === 'ar'
                    ? 'إذا حجب متصفح المعاينة نافذة الطباعة المباشرة، اضغط Ctrl+P أو حمّل ملف الطباعة الجاهز.'
                    : 'If embedded preview restricts direct print, press Ctrl+P or download the ready-to-print HTML file.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const ok = attemptNativePrint();
                    if (!ok) {
                      showToast(
                        lang === 'ar'
                          ? 'نافذة المعاينة المدمجة تمنع الطباعة التلقائية — استخدم "تحميل ملف للطباعة" أو Ctrl+P.'
                          : 'Embedded frame blocks auto-print — use Download Printable File or Ctrl+P.',
                        'info'
                      );
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A0F1A] text-white text-xs font-semibold"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'طباعة' : 'Print'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPrintableHtml}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-700 text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'تحميل ملف طباعة / PDF' : 'Download Printable File'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPrintPreview(false);
                    setPrintTarget(null);
                  }}
                  className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                  aria-label="Close Print Preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <div className="max-w-4xl mx-auto">
                <AdminPrintView
                  lang={lang}
                  overview={overview}
                  adminUser={adminUser}
                  target={printTarget || { kind: 'tab', tab: activeTab }}
                  previewMode
                  containerId="abraz-print-preview-sheet"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="print:hidden min-h-screen bg-gradient-to-br from-slate-100/80 via-[#F4F7FC] to-blue-50/50">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Top Admin Header (Apple-Inspired Frosted Glass) */}
        <div className="p-5 sm:p-6 rounded-3xl border border-white/80 bg-white/82 backdrop-blur-2xl shadow-[0_12px_40px_rgba(15,23,42,0.06)] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <BrandMark size="lg" framed />
            <div>
              <div className="text-xs font-mono text-[#0F4C81] flex flex-wrap items-center gap-2">
                <span>ABRAZ ADMIN · {adminUser.displayName} ({role})</span>
                {sessionExpiresAt && (
                  <span className="text-[11px] text-slate-400">
                    · {lang === 'ar' ? 'انتهاء الجلسة:' : 'Expires:'}{' '}
                    {new Date(sessionExpiresAt).toLocaleTimeString(lang === 'ar' ? 'ar-IQ' : 'en-US', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                )}
              </div>
              <h1 className="text-xl font-bold text-slate-950">
                {lang === 'ar' ? 'مركز إدارة منصة الأبرز' : 'ABRAZ Administrative Command Center'}
              </h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exportingMode !== null}
              onClick={handleExportTabExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 text-emerald-700 text-xs font-semibold hover:bg-emerald-100/80 disabled:opacity-60"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{exportingMode === 'tab' ? '...' : lang === 'ar' ? 'تحميل إكسل' : 'Excel'}</span>
            </button>
            <button
              type="button"
              disabled={exportingMode !== null}
              onClick={handleExportAllExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 text-emerald-700 text-xs font-semibold hover:bg-emerald-50 disabled:opacity-60"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{exportingMode === 'all' ? '...' : lang === 'ar' ? 'إكسل شامل' : 'Full Excel'}</span>
            </button>
            <button
              type="button"
              onClick={() => triggerPrint({ kind: 'tab', tab: activeTab })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'طباعة' : 'Print'}</span>
            </button>
            <button
              type="button"
              onClick={() => triggerPrint({ kind: 'all' })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'طباعة الكل' : 'Print All'}</span>
            </button>
            <button
              type="button"
              onClick={fetchOverview}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50"
            >
              {lang === 'ar' ? 'تحديث' : 'Refresh'}
            </button>
            <button
              type="button"
              onClick={logoutAdmin}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 text-xs font-semibold"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'خروج' : 'Sign Out'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6">
          {/* Mobile App-Style Module Drawer Trigger */}
          <div className="lg:hidden">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-expanded={mobileNavOpen}
              className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border border-slate-200/80 bg-white/90 backdrop-blur-xl shadow-sm text-sm font-semibold text-slate-900"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Menu className="w-4 h-4 text-[#0F4C81] shrink-0" />
                <span className="truncate">
                  {navItems.find((n) => n.id === activeTab)?.[lang === 'ar' ? 'ar' : 'en'] ||
                    (lang === 'ar' ? 'أقسام لوحة التحكم' : 'Dashboard Menu')}
                </span>
              </span>
              <span className="text-[11px] font-medium text-slate-500 shrink-0">
                {mobileNavOpen
                  ? lang === 'ar' ? 'إغلاق' : 'Close'
                  : lang === 'ar' ? 'القائمة' : 'Modules'}
              </span>
            </button>

            {mobileNavOpen && (
              <div className="fixed inset-0 z-50 flex lg:hidden">
                <div
                  className="fixed inset-0 bg-black/55 backdrop-blur-xs"
                  onClick={() => setMobileNavOpen(false)}
                />
                <aside className="relative z-10 w-80 max-w-[88vw] h-full overflow-y-auto p-4 bg-white border-e border-slate-200 shadow-2xl space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                    <span className="font-display font-bold text-slate-950">
                      {lang === 'ar' ? 'أقسام الإدارة' : 'Admin Modules'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setMobileNavOpen(false)}
                      aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <BranchedMenu
                    groups={branchedGroups}
                    activeId={activeTab}
                    onSelect={(tab) => {
                      setActiveTab(tab);
                      setMobileNavOpen(false);
                    }}
                  />
                </aside>
              </div>
            )}
          </div>

          {/* Desktop Branched Sidebar Rail */}
          <aside className="hidden lg:block lg:col-span-3">
            <div className="p-3 rounded-3xl border border-white/80 bg-white/80 backdrop-blur-2xl shadow-[0_10px_34px_rgba(15,23,42,0.05)] lg:sticky lg:top-6">
              <BranchedMenu
                groups={branchedGroups}
                activeId={activeTab}
                onSelect={setActiveTab}
              />
            </div>
          </aside>

          {/* Main Workspace */}
          <main className="lg:col-span-9 min-w-0 overflow-x-hidden">
            {activeTab === 'overview' && (
              <AdminOverviewPanel
                lang={lang}
                overview={overview}
                onNavigateTab={setActiveTab}
                onMarkNotificationsRead={handleMarkNotificationsRead}
              />
            )}

            {activeTab === 'unified_requests' && (
              <UnifiedRequestsAdminPanel
                lang={lang}
                token={authToken}
                initialRequests={overview.siteRequests || []}
                team={overview.team}
                onUpdated={(siteRequests) => setOverview((p) => (p ? { ...p, siteRequests } : p))}
                showToast={showToast}
                onPrint={triggerPrint}
              />
            )}

            {activeTab === 'payments' && (
              <PaymentSettingsAdminPanel
                lang={lang}
                token={authToken}
                initialMethods={overview.paymentMethods || []}
                siteRequests={overview.siteRequests || []}
                onMethodsSaved={(paymentMethods) => {
                  setOverview((p) => (p ? { ...p, paymentMethods } : p));
                  refreshPublicData();
                }}
                onRequestPaymentUpdated={(updated) =>
                  setOverview((p) =>
                    p
                      ? {
                          ...p,
                          siteRequests: (p.siteRequests || []).map((r) =>
                            r.id === updated.id ? updated : r
                          ),
                        }
                      : p
                  )
                }
                showToast={showToast}
              />
            )}

            {activeTab === 'team' && (
              <div className="space-y-5">
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setTeamSubView('directory')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                      teamSubView === 'directory'
                        ? 'bg-white text-[#0F294A] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {lang === 'ar' ? 'دليل الفريق العام' : 'Public Team Directory'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTeamSubView('accounts')}
                    data-testid="admin-team-accounts-subtab"
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                      teamSubView === 'accounts'
                        ? 'bg-white text-[#0F294A] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {lang === 'ar' ? 'حسابات الفريق (TEAM_MEMBER)' : 'Team Accounts (TEAM_MEMBER)'}
                  </button>
                </div>

                {teamSubView === 'directory' ? (
                  <TeamAdminPanel
                    lang={lang}
                    token={authToken}
                    initialTeam={overview.team}
                    initialTeamWorks={overview.teamWorks || []}
                    portfolioProjects={overview.portfolio}
                    socialPlatforms={overview.socialPlatforms}
                    onSaved={(team) => {
                      setOverview((p) => (p ? { ...p, team } : p));
                      refreshPublicData();
                    }}
                    onTeamWorksSaved={(teamWorks) => {
                      setOverview((p) => (p ? { ...p, teamWorks } : p));
                      refreshPublicData();
                    }}
                    showToast={showToast}
                  />
                ) : (
                  <TeamAccountsAdminPanel />
                )}
              </div>
            )}

            {activeTab === 'courses' && (
              <CoursesAdminPanel
                lang={lang}
                token={authToken}
                initialCourses={overview.courses || []}
                initialEnrollments={overview.courseEnrollments || []}
                team={overview.team}
                onSaved={(courses, courseEnrollments) => {
                  setOverview((p) => (p ? { ...p, courses, courseEnrollments } : p));
                  refreshPublicData();
                }}
                showToast={showToast}
              />
            )}

            {activeTab === 'library' && (
              <LibraryAdminPanel
                lang={lang}
                token={authToken}
                initialItems={overview.libraryItems}
                initialCategories={overview.libraryCategories}
                onSaved={(libraryItems, libraryCategories) => {
                  setOverview((p) => (p ? { ...p, libraryItems, libraryCategories } : p));
                  refreshPublicData();
                }}
                showToast={showToast}
              />
            )}

            {activeTab === 'recruitment' && (
              <RecruitmentAdminPanel
                lang={lang}
                token={authToken}
                initialApps={overview.recruitmentApplications}
                onUpdated={(recruitmentApplications) =>
                  setOverview((p) => (p ? { ...p, recruitmentApplications } : p))
                }
                showToast={showToast}
                onPrint={triggerPrint}
              />
            )}

            {activeTab === 'requests' && (
              <ServiceRequestsAdminPanel
                lang={lang}
                token={authToken}
                initialRequests={overview.serviceRequests}
                onUpdated={(serviceRequests) => setOverview((p) => (p ? { ...p, serviceRequests } : p))}
                showToast={showToast}
                onPrint={triggerPrint}
              />
            )}

            {activeTab === 'clients' && (
              <ClientsAdminPanel
                lang={lang}
                token={authToken}
                initialClients={overview.clients || []}
                serviceRequests={overview.serviceRequests}
                siteRequests={overview.siteRequests || []}
                visitorLogs={overview.visitorLogs || []}
                visitorProfiles={overview.visitorProfiles || []}
                consentRecords={overview.consentRecords || []}
                pushSubscriptions={overview.pushSubscriptions || []}
                onUpdated={(clients) => setOverview((p) => (p ? { ...p, clients } : p))}
                showToast={showToast}
                onPrint={triggerPrint}
              />
            )}

            {activeTab === 'contact' && (
              <ContactMessagesAdminPanel
                lang={lang}
                token={authToken}
                initialMessages={overview.contactMessages}
                onUpdated={(contactMessages) => setOverview((p) => (p ? { ...p, contactMessages } : p))}
                showToast={showToast}
              />
            )}

            {activeTab === 'pricing' && (
              <PricingAdminPanel
                lang={lang}
                token={authToken}
                initialPackages={overview.pricingPackages}
                initialSettings={overview.pricingSettings}
                onSaved={(pricingPackages, pricingSettings) => {
                  setOverview((p) => (p ? { ...p, pricingPackages, pricingSettings } : p));
                  refreshPublicData();
                }}
                showToast={showToast}
              />
            )}

            {activeTab === 'cms' && (
              <WebsiteCmsPanel
                lang={lang}
                token={authToken}
                initialCompany={overview.company}
                initialHomepage={overview.homepage}
                initialTestimonials={overview.testimonials}
                onSaved={() => {
                  fetchOverview();
                  refreshPublicData();
                }}
                showToast={showToast}
              />
            )}

            {(activeTab === 'services' || activeTab === 'systems') && (
              <CatalogCrudPanel
                mode={activeTab}
                lang={lang}
                token={authToken}
                initialServices={overview.services}
                initialSystems={overview.systems}
                initialPortfolio={overview.portfolio}
                team={overview.team}
                clients={overview.clients || []}
                onSaved={() => {
                  fetchOverview();
                  refreshPublicData();
                }}
                showToast={showToast}
              />
            )}

            {activeTab === 'portfolio' && (
              <PortfolioPartnersAdminPanel
                lang={lang}
                token={authToken}
                showToast={showToast}
                onChanged={() => {
                  fetchOverview();
                  refreshPublicData();
                }}
              />
            )}

            {activeTab === 'methodology' && (
              <div className="space-y-6">
                <CorporateExperienceAdminPanel
                  lang={lang}
                  token={authToken}
                  initialConfig={overview.corporateExperience}
                  onRefresh={async () => {
                    await fetchOverview();
                    await refreshPublicData();
                  }}
                  showToast={showToast}
                />
                <div className="pt-6 border-t border-slate-200">
                  <MethodologyAdminPanel
                    lang={lang}
                    token={authToken}
                    stages={overview.methodologyStages || []}
                    onRefresh={async () => {
                      await fetchOverview();
                      await refreshPublicData();
                    }}
                    showToast={showToast}
                  />
                </div>
              </div>
            )}

            {activeTab === 'insights' && (
              <InsightsProductsAdminPanel
                lang={lang}
                token={authToken}
                categories={overview.contentCategories || []}
                articles={overview.articles || []}
                digitalProducts={overview.digitalProducts || []}
                onRefresh={async () => {
                  await fetchOverview();
                  await refreshPublicData();
                }}
                showToast={showToast}
              />
            )}

            {activeTab === 'data_quality' && (
              <DataQualityAdminPanel
                lang={lang}
                token={authToken}
                onNavigateTab={setActiveTab}
                showToast={showToast}
              />
            )}

            {activeTab === 'security' && (
              <div className="space-y-6 text-xs">
                {/* Sole Primary Super Admin Account Card */}
                <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-slate-950">
                        {lang === 'ar'
                          ? 'حساب المشرف العام الوحيد (Single-Admin Policy)'
                          : 'Primary Super Admin Account (Single-Admin Policy)'}
                      </h2>
                      <p className="text-slate-500 mt-0.5">
                        {lang === 'ar'
                          ? 'تم تعطيل إنشاء أي حسابات إدارة إضافية أو حسابات دخول لأعضاء الفريق لضمان أقصى درجات الأمان.'
                          : 'Multi-admin creation and team portal logins are permanently disabled. Only the sole Primary Admin controls the platform.'}
                      </p>
                    </div>
                  </div>

                  {overview.adminUsers[0] && (
                    <form
                      onSubmit={handleUpdatePrimaryAdmin}
                      className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100"
                    >
                      <div>
                        <label className="block font-medium mb-1">{lang === 'ar' ? 'الاسم المعروض' : 'Display Name'}</label>
                        <input
                          required
                          value={primaryAdminForm.displayName}
                          onChange={(e) => setPrimaryAdminForm((f) => ({ ...f, displayName: e.target.value }))}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-transparent"
                        />
                      </div>
                      <div>
                        <label className="block font-medium mb-1">{lang === 'ar' ? 'اسم المستخدم' : 'Username'}</label>
                        <input
                          required
                          dir="ltr"
                          value={primaryAdminForm.username}
                          onChange={(e) => setPrimaryAdminForm((f) => ({ ...f, username: e.target.value }))}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-transparent font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-medium mb-1">
                          {lang === 'ar' ? 'كلمة مرور جديدة (اختياري)' : 'New Password (optional)'}
                        </label>
                        <input
                          type="password"
                          minLength={8}
                          placeholder="••••••••"
                          value={primaryAdminForm.password}
                          onChange={(e) => setPrimaryAdminForm((f) => ({ ...f, password: e.target.value }))}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-transparent"
                        />
                      </div>
                      <div className="flex items-end">
                        <button
                          type="submit"
                          disabled={savingPrimaryAdmin}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A0F1A] text-white font-semibold"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{savingPrimaryAdmin ? '...' : lang === 'ar' ? 'تحديث البيانات' : 'Update Admin'}</span>
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                {/* Hostinger Deployment Checklist */}
                <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-2">
                  <h3 className="text-base font-bold">
                    {lang === 'ar' ? 'إعدادات النشر الآمن على Hostinger' : 'Hostinger Deployment Security Checklist'}
                  </h3>
                  <ol className="list-decimal list-inside space-y-1 text-slate-600 leading-relaxed">
                    <li>
                      {lang === 'ar'
                        ? 'المصادقة محصورة بـ Supabase Auth وحساب SUPER_ADMIN واحد فقط (اسم المستخدم abraz)، مع فحص الدور من قاعدة البيانات في كل طلب.'
                        : 'Authentication uses Supabase Auth exclusively for one SUPER_ADMIN account verified against Supabase DB on every request.'}
                    </li>
                    <li>
                      {lang === 'ar'
                        ? 'يتطلب بناء Vite متغيري VITE_SUPABASE_URL و VITE_SUPABASE_PUBLISHABLE_KEY العامين فقط (بدون أي مفاتيح سرية في Frontend).'
                        : 'Vite Frontend strictly uses only 2 public env vars: VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.'}
                    </li>
                    <li>
                      {lang === 'ar'
                        ? 'مفتاح SUPABASE_SECRET_KEY و SESSION_SECRET يبقيان حصرياً في متغيرات الخادم وSupabase Edge Function Secrets.'
                        : 'SUPABASE_SECRET_KEY and SESSION_SECRET remain strictly server-side.'}
                    </li>
                    <li>
                      {lang === 'ar'
                        ? 'نقطة الدخول المعتمدة هي server.ts عبر الأمر npm run build ثم npm start.'
                        : 'Configured Node.js entry file is server.ts using `npm run build` and `npm start`.'}
                    </li>
                  </ol>
                </div>

                {/* Immutable Activity Audit Log */}
                <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-3">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <Activity className="w-4 h-4 text-[#0F4C81]" />
                    <span>{lang === 'ar' ? 'سجل العمليات الإدارية (Audit Log)' : 'Activity Audit Log'}</span>
                  </div>
                  <div className="space-y-1.5 max-h-64 overflow-y-auto font-mono text-[11px]">
                    {overview.activityLogs.map((log) => (
                      <div key={log.id} className="p-2 rounded bg-slate-50 flex flex-wrap justify-between gap-2">
                        <span>
                          <strong>{log.action}</strong> · {log.details} ({log.actorUsername || log.actorEmail})
                        </span>
                        <span className="text-slate-400">{log.timestamp.slice(0, 19).replace('T', ' ')}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'social_media' && (
              <SocialMediaAdminPanel
                lang={lang}
                token={authToken}
                initialPlatforms={overview.socialPlatforms || []}
                initialCompany={overview.company}
                contentEntities={{
                  project: (overview.portfolio || []).map((p) => ({
                    id: p.id,
                    label: lang === 'ar' ? p.titleAr : p.titleEn || p.titleAr,
                  })),
                  partner: (overview.portfolioClients || []).map((c) => ({
                    id: c.id,
                    label: lang === 'ar' ? c.nameAr : c.nameEn || c.nameAr,
                  })),
                  article: (overview.articles || []).map((a) => ({
                    id: a.id,
                    label: lang === 'ar' ? a.titleAr : a.titleEn || a.titleAr,
                  })),
                  service: (overview.services || []).map((s) => ({
                    id: s.id,
                    label: lang === 'ar' ? s.titleAr : s.titleEn || s.titleAr,
                  })),
                  team_member: (overview.team || []).map((m) => ({
                    id: m.id,
                    label: lang === 'ar' ? m.nameAr : m.nameEn || m.nameAr,
                  })),
                  post: (overview.teamWorks || []).map((w) => ({
                    id: w.id,
                    label: lang === 'ar' ? w.titleAr : w.titleEn || w.titleAr,
                  })),
                  reel: (overview.articles || []).map((a) => ({
                    id: a.id,
                    label: lang === 'ar' ? a.titleAr : a.titleEn || a.titleAr,
                  })),
                }}
                onSaved={(socialPlatforms, company) => {
                  setOverview((p) => (p ? { ...p, socialPlatforms, company } : p));
                  refreshPublicData();
                }}
                onContentLinksSaved={() => {
                  fetchOverview();
                  refreshPublicData();
                }}
                showToast={showToast}
              />
            )}

            {activeTab === 'forms_templates' && (
              <FormAndTemplateAdminPanel
                lang={lang}
                token={authToken}
                overview={overview}
                adminUser={adminUser}
                onSaved={() => {
                  fetchOverview();
                  refreshPublicData();
                }}
                showToast={showToast}
              />
            )}

            {activeTab === 'branding' && (
              <BrandingAdminPanel
                lang={lang}
                token={authToken}
                initialBrand={overview.brandSettings}
                onUpdated={(brandSettings) => {
                  setOverview((p) =>
                    p
                      ? {
                          ...p,
                          brandSettings,
                          company: {
                            ...p.company,
                            logoLightUrl: brandSettings.lightLogoUrl || p.company.logoLightUrl,
                            logoDarkUrl: brandSettings.darkLogoUrl || p.company.logoDarkUrl,
                          },
                        }
                      : p
                  );
                  refreshPublicData();
                }}
                showToast={showToast}
              />
            )}

            {activeTab === 'documents' && (
              <DocumentBuilderPanel
                lang={lang}
                token={authToken}
                initialDocuments={overview.documents || []}
                initialTemplates={overview.documentTemplates || []}
                initialRevisions={overview.documentRevisions || []}
                initialSettings={overview.documentSettings}
                brandSettings={overview.brandSettings}
                onRefresh={fetchOverview}
                showToast={showToast}
              />
            )}

            {activeTab === 'visitor_intelligence' && (
              <VisitorIntelligenceAdminPanel
                lang={lang}
                visitorProfiles={overview.visitorProfiles || []}
                visitorLogs={overview.visitorLogs || []}
                clients={overview.clients || []}
                consentRecords={overview.consentRecords || []}
                pushSubscriptions={overview.pushSubscriptions || []}
              />
            )}

            {activeTab === 'cookie_privacy' && (
              <CookiePrivacyAdminPanel
                lang={lang}
                token={authToken}
                initialConfig={overview.cookieBannerConfig}
                consentHistory={overview.consentHistory || []}
                privacyRequests={overview.privacyRequests || []}
                onConfigSaved={(cookieBannerConfig) => {
                  setOverview((p) => (p ? { ...p, cookieBannerConfig } : p));
                  refreshPublicData();
                }}
                onPrivacyRequestUpdated={(updated) =>
                  setOverview((p) =>
                    p
                      ? {
                          ...p,
                          privacyRequests: (p.privacyRequests || []).map((r) =>
                            r.id === updated.id ? updated : r
                          ),
                        }
                      : p
                  )
                }
                showToast={showToast}
              />
            )}

            {activeTab === 'rbac_roles' && (
              <RbacAdminPanel
                lang={lang}
                token={authToken}
                initialRoles={overview.rbacRoles || []}
                onSaved={(rbacRoles) => setOverview((p) => (p ? { ...p, rbacRoles } : p))}
                showToast={showToast}
              />
            )}

            {activeTab === 'supabase' && (
              <SupabaseAdminPanel
                lang={lang}
                token={authToken}
                showToast={showToast}
              />
            )}
          </main>
        </div>
      </div>
      </div>
    </>
  );
};
