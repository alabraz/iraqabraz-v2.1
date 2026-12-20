import React, { useEffect, useState } from 'react';
import { Cookie, Save, ShieldCheck } from 'lucide-react';
import type {
  ConsentHistoryItem,
  CookieBannerConfig,
  Language,
  PrivacyDataRequest,
  PrivacyRequestStatus,
} from '../../types/platform';
import { adminFetch } from './adminTypes';

interface CookiePrivacyAdminPanelProps {
  lang: Language;
  token: string;
  initialConfig?: CookieBannerConfig;
  consentHistory?: ConsentHistoryItem[];
  privacyRequests?: PrivacyDataRequest[];
  onConfigSaved: (cfg: CookieBannerConfig) => void;
  onPrivacyRequestUpdated: (req: PrivacyDataRequest) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const DEFAULT_CFG: CookieBannerConfig = {
  titleAr: 'إعدادات الخصوصية وملفات الارتباط (Cookies)',
  titleEn: 'Privacy & Cookie Preferences',
  bodyAr:
    'نستخدم ملفات ارتباط أساسية لتشغيل الموقع بأمان، ويمكنك تفعيل ملفات التحليلات والتفضيلات والتسويق بموافقتك الحرة.',
  bodyEn:
    'We use essential cookies for secure operation, plus optional analytics, preferences, and marketing cookies only with your explicit consent.',
  acceptAllLabelAr: 'قبول الكل',
  acceptAllLabelEn: 'Accept All',
  rejectLabelAr: 'رفض غير الضرورية',
  rejectLabelEn: 'Reject Non-Essential',
  customizeLabelAr: 'تخصيص',
  customizeLabelEn: 'Customize',
  saveLabelAr: 'حفظ التفضيلات',
  saveLabelEn: 'Save Preferences',
  categoryDescriptions: {
    necessary: {
      titleAr: '1. الكوكيز الضرورية (Essential)',
      titleEn: '1. Essential Cookies (Always Active)',
      descriptionAr: 'ضرورية لتشغيل النماذج، حفظ سجل الموافقة، وحماية الجلسة.',
      descriptionEn: 'Required for forms, storing consent, and core site security.',
    },
    analytics: {
      titleAr: '2. التحليلات والإحصائيات (Analytics)',
      titleEn: '2. Analytics Cookies',
      descriptionAr: 'قياس الزيارات ونوع الجهاز ومصدر الوصول بموافقتك.',
      descriptionEn: 'Measures visit counts, devices, and referral sources when enabled.',
    },
    preferences: {
      titleAr: '3. التفضيلات (Preferences)',
      titleEn: '3. Preferences Cookies',
      descriptionAr: 'تذكر اللغة والمظهر والعملة المفضلة بين الزيارات.',
      descriptionEn: 'Remembers language, color theme, and currency across visits.',
    },
    notifications_marketing: {
      titleAr: '4. التسويق والعروض (Marketing)',
      titleEn: '4. Marketing Cookies',
      descriptionAr: 'قياس الحملات ولا يفعّل إشعارات المتصفح تلقائياً.',
      descriptionEn: 'Measures promotional campaigns cleanly without auto push opt-in.',
    },
  },
  policyVersion: '2026-04',
  expirationDays: 180,
  showFloatingTrigger: true,
  updatedAt: new Date().toISOString(),
};

export const CookiePrivacyAdminPanel: React.FC<CookiePrivacyAdminPanelProps> = ({
  lang,
  token,
  initialConfig,
  consentHistory = [],
  privacyRequests = [],
  onConfigSaved,
  onPrivacyRequestUpdated,
  showToast,
}) => {
  const ar = lang === 'ar';
  const [cfg, setCfg] = useState<CookieBannerConfig>(initialConfig || DEFAULT_CFG);
  const [savingCfg, setSavingCfg] = useState(false);
  const [updatingReqId, setUpdatingReqId] = useState<string | null>(null);
  const [notesDrafts, setNotesDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (initialConfig) setCfg(initialConfig);
  }, [initialConfig]);

  const handleSaveConfig = async () => {
    setSavingCfg(true);
    try {
      const saved = await adminFetch<CookieBannerConfig>('/api/admin/cookie-banner', token, {
        method: 'PUT',
        body: JSON.stringify(cfg),
      });
      setCfg(saved);
      onConfigSaved(saved);
      showToast(ar ? 'تم حفظ إعدادات بانر الكوكيز بنجاح.' : 'Cookie banner settings saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSavingCfg(false);
    }
  };

  const handleUpdatePrivacyRequest = async (
    reqItem: PrivacyDataRequest,
    status: PrivacyRequestStatus
  ) => {
    setUpdatingReqId(reqItem.id);
    try {
      const updated = await adminFetch<PrivacyDataRequest>(
        `/api/admin/privacy-requests/${reqItem.id}`,
        token,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status,
            adminNotes: notesDrafts[reqItem.id] ?? reqItem.adminNotes,
          }),
        }
      );
      onPrivacyRequestUpdated(updated);
      showToast(ar ? 'تم تحديث حالة طلب الخصوصية.' : 'Privacy request updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed', 'error');
    } finally {
      setUpdatingReqId(null);
    }
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Section A: Cookie Consent Banner Copy & Versioning CMS */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-950 dark:text-white flex items-center gap-2">
              <Cookie className="w-4 h-4 text-cyan-500" />
              <span>{ar ? 'إدارة نصوص بانر ملفات الارتباط' : 'Cookie Consent Banner Copy & Versioning CMS'}</span>
            </h2>
            <p className="text-slate-500 mt-0.5">
              {ar
                ? 'تحديث Policy Version يطلب تلقائياً تجديد موافقة الزوار عند عودتهم.'
                : 'Incrementing Policy Version automatically prompts visitors to review updated privacy terms.'}
            </p>
          </div>
          <button
            type="button"
            disabled={savingCfg}
            onClick={handleSaveConfig}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A0F1A] dark:bg-cyan-600 text-white font-semibold disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingCfg ? '...' : ar ? 'حفظ الإعدادات' : 'Save Banner Config'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-medium mb-1">{ar ? 'العنوان (عربي)' : 'Banner Title (AR)'}</label>
            <input value={cfg.titleAr} onChange={(e) => setCfg({ ...cfg, titleAr: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
          </div>
          <div>
            <label className="block font-medium mb-1">{ar ? 'العنوان (إنجليزي)' : 'Banner Title (EN)'}</label>
            <input value={cfg.titleEn} onChange={(e) => setCfg({ ...cfg, titleEn: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
          </div>
          <div>
            <label className="block font-medium mb-1">{ar ? 'النص التوضيحي (عربي)' : 'Banner Body (AR)'}</label>
            <textarea rows={2} value={cfg.bodyAr} onChange={(e) => setCfg({ ...cfg, bodyAr: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
          </div>
          <div>
            <label className="block font-medium mb-1">{ar ? 'النص التوضيحي (إنجليزي)' : 'Banner Body (EN)'}</label>
            <textarea rows={2} value={cfg.bodyEn} onChange={(e) => setCfg({ ...cfg, bodyEn: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
          </div>
          <div>
            <label className="block font-medium mb-1">Policy Version</label>
            <input dir="ltr" value={cfg.policyVersion} onChange={(e) => setCfg({ ...cfg, policyVersion: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent font-mono" />
          </div>
          <div>
            <label className="block font-medium mb-1">{ar ? 'مدة الانتهاء (أيام)' : 'Expiration (Days)'}</label>
            <input type="number" min={1} max={730} value={cfg.expirationDays} onChange={(e) => setCfg({ ...cfg, expirationDays: Number(e.target.value) || 180 })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent font-mono" />
          </div>
        </div>

        {/* Live Banner Preview */}
        <div className="p-4 rounded-xl border border-dashed border-cyan-500/40 bg-slate-50/70 dark:bg-[#090D18] space-y-2.5">
          <div className="text-[11px] font-mono uppercase text-cyan-600 dark:text-cyan-400">
            {ar ? 'معاينة البانر المباشرة' : 'Live Banner Preview'}
          </div>
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-3">
            <div className="font-bold text-sm">{ar ? cfg.titleAr : cfg.titleEn}</div>
            <p className="text-slate-600 dark:text-slate-300">{ar ? cfg.bodyAr : cfg.bodyEn}</p>
            <div className="flex flex-wrap gap-2 justify-end">
              <span className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold">
                {ar ? cfg.customizeLabelAr : cfg.customizeLabelEn}
              </span>
              <span className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold">
                {ar ? cfg.rejectLabelAr : cfg.rejectLabelEn}
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-cyan-600 text-white font-semibold">
                {ar ? cfg.acceptAllLabelAr : cfg.acceptAllLabelEn}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Section B: Data Subject Privacy Requests */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-4">
        <h2 className="text-base font-bold text-slate-950 dark:text-white flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-cyan-500" />
          <span>
            {ar ? 'طلبات حقوق البيانات والخصوصية' : 'Data Subject Privacy Requests'} ({privacyRequests.length})
          </span>
        </h2>

        {privacyRequests.length === 0 ? (
          <div className="p-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-slate-400">
            {ar ? 'لا توجد طلبات وصول أو حذف بيانات حالياً.' : 'No privacy access, correction, or deletion requests submitted yet.'}
          </div>
        ) : (
          <div className="space-y-3">
            {privacyRequests.map((pr) => (
              <div
                key={pr.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-cyan-600 dark:text-cyan-400 me-2">
                      {pr.requestNumber}
                    </span>
                    <span className="font-bold text-slate-950 dark:text-white">{pr.fullName}</span>
                    <span className="text-slate-400 ms-2">({pr.email})</span>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono uppercase text-[11px]">
                    {pr.requestType}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-300">{pr.details}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={notesDrafts[pr.id] ?? pr.adminNotes ?? ''}
                    onChange={(e) => setNotesDrafts((d) => ({ ...d, [pr.id]: e.target.value }))}
                    placeholder={ar ? 'ملاحظات التنفيذ الإدارية...' : 'Admin fulfillment notes...'}
                    className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                  <select
                    disabled={updatingReqId === pr.id}
                    value={pr.status}
                    onChange={(e) => handleUpdatePrivacyRequest(pr, e.target.value as PrivacyRequestStatus)}
                    className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                  >
                    <option value="pending">pending</option>
                    <option value="in_review">in_review</option>
                    <option value="fulfilled">fulfilled</option>
                    <option value="rejected">rejected</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section C: Recent Consent Audit History */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-3">
        <h3 className="font-bold text-sm text-slate-950 dark:text-white">
          {ar ? 'سجل تغييرات موافقة ملفات الارتباط' : 'Recent Consent Decision Log'} ({consentHistory.length})
        </h3>
        <div className="space-y-1.5 max-h-56 overflow-y-auto font-mono text-[11px]">
          {consentHistory.slice(0, 30).map((item) => (
            <div key={item.id} className="p-2 rounded bg-slate-50 dark:bg-slate-900 flex flex-wrap justify-between gap-2">
              <span>
                {item.visitorId.slice(0, 12)} · {item.previousStatus || 'initial'} → <strong>{item.newStatus}</strong> (v{item.policyVersion})
              </span>
              <span className="text-slate-400">{item.timestamp.slice(0, 19).replace('T', ' ')}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
