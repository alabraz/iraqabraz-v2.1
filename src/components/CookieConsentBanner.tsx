import React, { useEffect, useState } from 'react';
import { Cookie, RotateCcw, ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import type { ConsentStatus } from '../types/platform';

const STATUS_LABELS: Record<ConsentStatus, { ar: string; en: string; cls: string }> = {
  accepted_all: {
    ar: 'مقبول بالكامل',
    en: 'Accepted All',
    cls: 'bg-emerald-100 text-emerald-700 ',
  },
  rejected_non_essential: {
    ar: 'الضرورية فقط',
    en: 'Essential Only',
    cls: 'bg-amber-100 text-amber-800 ',
  },
  customized: {
    ar: 'تخصيص محدد',
    en: 'Customized',
    cls: 'bg-blue-100 text-blue-700 ',
  },
  withdrawn: {
    ar: 'مسحوبة',
    en: 'Withdrawn',
    cls: 'bg-rose-100 text-rose-700 ',
  },
};

export const CookieConsentBanner: React.FC = () => {
  const {
    lang,
    route,
    navigate,
    data,
    consentPrefs,
    hasDecidedCookies,
    isCookieModalOpen,
    setCookieModalOpen,
    saveConsentPrefs,
    acceptAllCookies,
    rejectNonEssentialCookies,
    withdrawConsent,
  } = usePlatform();

  const ar = lang === 'ar';
  const cfg = data?.cookieBannerConfig;
  const [draft, setDraft] = useState({
    analytics: consentPrefs.analytics,
    preferences: consentPrefs.preferences,
    notifications_marketing: consentPrefs.notifications_marketing,
  });

  useEffect(() => {
    setDraft({
      analytics: consentPrefs.analytics,
      preferences: consentPrefs.preferences,
      notifications_marketing: consentPrefs.notifications_marketing,
    });
  }, [consentPrefs, isCookieModalOpen]);

  const isAdminScreen = route.startsWith('/admin');
  const currentStatus =
    STATUS_LABELS[consentPrefs.consentStatus || 'rejected_non_essential'] ||
    STATUS_LABELS.rejected_non_essential;

  const bannerTitle = ar
    ? cfg?.titleAr || 'إعدادات الخصوصية وملفات الارتباط (Cookies)'
    : cfg?.titleEn || 'Privacy & Cookie Preferences';
  const bannerBody = ar
    ? cfg?.bodyAr ||
      'نستخدم ملفات ارتباط أساسية لتشغيل الموقع بأمان، ويمكنك تفعيل ملفات التحليلات والتفضيلات والتسويق بموافقتك الحرة. لا تُسجَّل التحليلات أو تُحفَظ تفضيلات العرض دون موافقتك، ويمكنك التعديل أو السحب في أي وقت.'
    : cfg?.bodyEn ||
      'We use essential cookies for secure operation, plus optional analytics, preferences, and marketing cookies only with your explicit consent. You can adjust or withdraw anytime.';

  const catCopy = {
    necessary: {
      title: ar
        ? cfg?.categoryDescriptions?.necessary?.titleAr || '1. الكوكيز الضرورية (Essential)'
        : cfg?.categoryDescriptions?.necessary?.titleEn || '1. Essential Cookies (Always Active)',
      desc: ar
        ? cfg?.categoryDescriptions?.necessary?.descriptionAr ||
          'ضرورية لتشغيل النماذج، حفظ سجل الموافقة نفسه، وحماية الجلسة الأساسية. لا يمكن تعطيلها.'
        : cfg?.categoryDescriptions?.necessary?.descriptionEn ||
          'Strictly required for form delivery, storing your privacy decision, and core site security.',
    },
    analytics: {
      title: ar
        ? cfg?.categoryDescriptions?.analytics?.titleAr || '2. التحليلات والإحصائيات (Analytics)'
        : cfg?.categoryDescriptions?.analytics?.titleEn || '2. Analytics Cookies',
      desc: ar
        ? cfg?.categoryDescriptions?.analytics?.descriptionAr ||
          'قياس الزيارات اليومية، الصفحات الأكثر زيارة، نوع الجهاز والمتصفح، ومصدر الوصول لتحسين الأداء.'
        : cfg?.categoryDescriptions?.analytics?.descriptionEn ||
          'Measures visit counts, device/browser diagnostics, and referral traffic sources only when approved.',
    },
    preferences: {
      title: ar
        ? cfg?.categoryDescriptions?.preferences?.titleAr || '3. التفضيلات (Preferences)'
        : cfg?.categoryDescriptions?.preferences?.titleEn || '3. Preferences Cookies',
      desc: ar
        ? cfg?.categoryDescriptions?.preferences?.descriptionAr ||
          'تذكر اختيار اللغة (عربي/إنجليزي) والعملة المفضلة (USD / IQD) بين الزيارات.'
        : cfg?.categoryDescriptions?.preferences?.descriptionEn ||
          'Persists your preferred language and currency (USD / IQD) across sessions.',
    },
    marketing: {
      title: ar
        ? cfg?.categoryDescriptions?.notifications_marketing?.titleAr || '4. التسويق والعروض (Marketing)'
        : cfg?.categoryDescriptions?.notifications_marketing?.titleEn || '4. Marketing Cookies',
      desc: ar
        ? cfg?.categoryDescriptions?.notifications_marketing?.descriptionAr ||
          'قياس حملات الأبرز والعروض الترويجية. تفعيلها لا يشترك تلقائياً في إشعارات المتصفح الفورية.'
        : cfg?.categoryDescriptions?.notifications_marketing?.descriptionEn ||
          'Measures promotional campaigns cleanly. Never auto-subscribes you to browser push notifications.',
    },
  };

  const customizeLabel = ar ? cfg?.customizeLabelAr || 'تخصيص' : cfg?.customizeLabelEn || 'Customize';
  const rejectLabel = ar ? cfg?.rejectLabelAr || 'رفض غير الضرورية' : cfg?.rejectLabelEn || 'Reject Non-Essential';
  const acceptAllLabel = ar ? cfg?.acceptAllLabelAr || 'قبول الكل' : cfg?.acceptAllLabelEn || 'Accept All';
  const saveLabel = ar ? cfg?.saveLabelAr || 'حفظ التفضيلات' : cfg?.saveLabelEn || 'Save Preferences';

  return (
    <>
      {/* First-Visit Cookie Consent Banner (hidden once decided or inside Admin Console) */}
      {!hasDecidedCookies && !isAdminScreen && (
        <div
          role="dialog"
          aria-label={bannerTitle}
          className="print:hidden fixed bottom-4 inset-x-4 sm:inset-x-auto sm:start-5 sm:max-w-xl z-40 rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-md shadow-2xl p-5 space-y-3.5"
        >
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-cyan-500/10 text-[#0F4C81] shrink-0">
              <Cookie className="w-5 h-5" />
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-sm text-slate-950">{bannerTitle}</h3>
                {cfg?.policyVersion && (
                  <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-[10px] text-slate-500">
                    v{cfg.policyVersion}
                  </span>
                )}
              </div>
              <p className="text-slate-600 leading-relaxed">{bannerBody}</p>
              <div className="flex flex-wrap gap-3 pt-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => navigate('/privacy')}
                  className="text-[#0F4C81] hover:underline font-semibold"
                >
                  {ar ? 'مركز الخصوصية وطلبات البيانات' : 'Privacy Center & Data Rights'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/cookies')}
                  className="text-[#0F4C81] hover:underline font-semibold"
                >
                  {ar ? 'سياسة ملفات الارتباط' : 'Cookie Policy'}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setCookieModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{customizeLabel}</span>
            </button>
            <button
              type="button"
              onClick={rejectNonEssentialCookies}
              className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {rejectLabel}
            </button>
            <button
              type="button"
              onClick={acceptAllCookies}
              className="px-4 py-2 rounded-lg bg-[#0A0F1A] hover:bg-[#0F4C81] text-white text-xs font-semibold transition-colors"
            >
              {acceptAllLabel}
            </button>
          </div>
        </div>
      )}

      {/* 4-Category Granular Preferences Modal */}
      {isCookieModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[#0F4C81] shrink-0" />
                <div>
                  <h2 className="font-bold text-base text-slate-950">{bannerTitle}</h2>
                  {hasDecidedCookies && (
                    <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px]">
                      <span className={`px-2 py-0.5 rounded font-semibold ${currentStatus.cls}`}>
                        {ar ? currentStatus.ar : currentStatus.en}
                      </span>
                      <span className="text-slate-400 font-mono">
                        v{cfg?.policyVersion || consentPrefs.policyVersion} ·{' '}
                        {new Date(consentPrefs.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCookieModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              {/* 1. Essential */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="font-bold text-sm text-slate-950">{catCopy.necessary.title}</div>
                  <p className="text-slate-600 leading-relaxed">{catCopy.necessary.desc}</p>
                </div>
                <span className="px-2.5 py-1 rounded bg-emerald-100 text-emerald-700 font-semibold shrink-0">
                  {ar ? 'مفعّلة دائماً' : 'Always Active'}
                </span>
              </div>

              {/* 2. Analytics */}
              <label className="p-4 rounded-xl border border-slate-200 flex items-start justify-between gap-4 cursor-pointer hover:border-[#0F4C81]/50">
                <div className="space-y-1">
                  <div className="font-bold text-sm text-slate-950">{catCopy.analytics.title}</div>
                  <p className="text-slate-600 leading-relaxed">{catCopy.analytics.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={draft.analytics}
                  onChange={(e) => setDraft((d) => ({ ...d, analytics: e.target.checked }))}
                  className="mt-1 w-4 h-4 accent-[#0F4C81]"
                />
              </label>

              {/* 3. Preferences */}
              <label className="p-4 rounded-xl border border-slate-200 flex items-start justify-between gap-4 cursor-pointer hover:border-[#0F4C81]/50">
                <div className="space-y-1">
                  <div className="font-bold text-sm text-slate-950">{catCopy.preferences.title}</div>
                  <p className="text-slate-600 leading-relaxed">{catCopy.preferences.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={draft.preferences}
                  onChange={(e) => setDraft((d) => ({ ...d, preferences: e.target.checked }))}
                  className="mt-1 w-4 h-4 accent-[#0F4C81]"
                />
              </label>

              {/* 4. Marketing */}
              <label className="p-4 rounded-xl border border-slate-200 flex items-start justify-between gap-4 cursor-pointer hover:border-[#0F4C81]/50">
                <div className="space-y-1">
                  <div className="font-bold text-sm text-slate-950">{catCopy.marketing.title}</div>
                  <p className="text-slate-600 leading-relaxed">{catCopy.marketing.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={draft.notifications_marketing}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, notifications_marketing: e.target.checked }))
                  }
                  className="mt-1 w-4 h-4 accent-[#0F4C81]"
                />
              </label>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={rejectNonEssentialCookies}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50"
                >
                  {rejectLabel}
                </button>
                {hasDecidedCookies && (
                  <button
                    type="button"
                    onClick={withdrawConsent}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{ar ? 'سحب الموافقة' : 'Withdraw'}</span>
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={async () => {
                  await saveConsentPrefs(draft);
                  setCookieModalOpen(false);
                }}
                className="px-5 py-2 rounded-lg bg-[#0A0F1A] hover:bg-[#0F4C81] text-white text-xs font-semibold"
              >
                {saveLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
