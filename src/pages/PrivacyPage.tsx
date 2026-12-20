import React, { useState } from 'react';
import { usePlatform } from '../context/PlatformContext';
import { RevealSection } from '../components/MotionPrimitives';
import { PushNotificationsOptIn } from '../components/PushNotificationsOptIn';
import { CheckCircle2, Cookie, FileCheck2, RotateCcw, Send, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import type { ConsentStatus, PrivacyRequestType } from '../types/platform';

const STATUS_BADGES: Record<ConsentStatus, { ar: string; en: string; cls: string }> = {
  accepted_all: {
    ar: 'مقبول بالكامل',
    en: 'Accepted All',
    cls: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300',
  },
  rejected_non_essential: {
    ar: 'مقتصر على الضرورية',
    en: 'Essential Only',
    cls: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300',
  },
  customized: {
    ar: 'تخصيص مخصص',
    en: 'Customized',
    cls: 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300',
  },
  withdrawn: {
    ar: 'تم سحب الموافقة',
    en: 'Withdrawn',
    cls: 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300',
  },
};

export const PrivacyPage: React.FC<{ focusCookies?: boolean }> = ({ focusCookies = false }) => {
  const {
    lang,
    data,
    visitorId,
    consentPrefs,
    hasDecidedCookies,
    saveConsentPrefs,
    withdrawConsent,
    setCookieModalOpen,
    showToast,
  } = usePlatform();

  const ar = lang === 'ar';
  const cfg = data?.cookieBannerConfig;
  const [saving, setSaving] = useState(false);

  const [dsrForm, setDsrForm] = useState<{
    requestType: PrivacyRequestType;
    fullName: string;
    email: string;
    details: string;
  }>({
    requestType: 'access',
    fullName: '',
    email: '',
    details: '',
  });
  const [submittingDsr, setSubmittingDsr] = useState(false);
  const [submittedRequestNumber, setSubmittedRequestNumber] = useState<string | null>(null);

  const toggleConsent = async (
    key: 'analytics' | 'preferences' | 'notifications_marketing',
    val: boolean
  ) => {
    setSaving(true);
    await saveConsentPrefs({ [key]: val });
    setSaving(false);
    showToast(ar ? 'تم حفظ تفضيلات الخصوصية.' : 'Privacy preferences updated.', 'success');
  };

  const handleSubmitDsr = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingDsr(true);
    try {
      const res = await fetch('/api/public/privacy-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...dsrForm,
          visitorId,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload?.error || (ar ? 'تعذر إرسال طلب الخصوصية.' : 'Failed to submit privacy request.'));
      }
      setSubmittedRequestNumber(payload.requestNumber || 'DSR');
      setDsrForm({ requestType: 'access', fullName: '', email: '', details: '' });
      showToast(
        ar ? 'تم تسجيل طلب حقوق البيانات بنجاح.' : 'Data privacy request recorded successfully.',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Request failed', 'error');
    } finally {
      setSubmittingDsr(false);
    }
  };

  const badge =
    STATUS_BADGES[consentPrefs.consentStatus || 'rejected_non_essential'] ||
    STATUS_BADGES.rejected_non_essential;

  const activePolicyVersion = cfg?.policyVersion || consentPrefs.policyVersion;

  return (
    <RevealSection immediate className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F4C81] dark:text-cyan-400">
          {focusCookies ? <Cookie className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
          <span>
            {focusCookies
              ? ar
                ? 'سياسة ملفات الارتباط والخصوصية'
                : 'Cookie & Tracking Policy'
              : ar
              ? 'مركز الخصوصية وحماية البيانات'
              : 'Privacy Center & Data Protection'}
          </span>
          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px]">
            v{activePolicyVersion}
          </span>
        </div>
        <h1 className="font-display text-3xl font-bold text-slate-950 dark:text-white">
          {focusCookies
            ? ar
              ? 'سياسة ملفات الارتباط (Cookies Policy)'
              : 'ABRAZ+ Cookie Policy & Controls'
            : ar
            ? 'مركز الخصوصية وحقوق البيانات'
            : 'Privacy Policy & Data Subject Rights'}
        </h1>
      </div>

      {/* Policy Statement */}
      <div className="p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1323] space-y-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        <p>
          {ar
            ? 'تلتزم منصة الأبرز+ (ABRAZ+ | iraqabraz.com) بحماية سرية جميع بيانات العملاء والزوار، بما يشمل الطلبات، وثائق الدفع، السير الذاتية، وسجل التعاملات في نظام CRM.'
            : 'ABRAZ+ (iraqabraz.com) is committed to protecting all client and visitor data including service inquiries, payment transfer proofs, recruitment CVs, and CRM interaction logs.'}
        </p>
        <p>
          {ar
            ? 'لا يتم تشغيل تحليلات الزيارة أو حفظ تفضيلات الواجهة أو تفعيل ملفات التسويق تلقائياً أبداً؛ كل منها يخضع لموافقة مستقلة وصريحة يمكنك تعديلها أو سحبها في أي لحظة.'
            : 'Analytics logging, preference storage, and marketing cookies are never activated automatically. Each operates strictly on explicit consent that you can adjust or withdraw anytime.'}
        </p>
        <p>
          {ar
            ? 'تُحفظ السير الذاتية وإيصالات التحويل في مساحات تخزين خاصة مقيدة للإدارة الأساسية فقط، كما يُربط معرف الزائر ببيانات العميل فقط عند إدخال البريد الإلكتروني طوعياً في النماذج الرسمية.'
            : 'CVs and transfer receipts are stored strictly in private storage accessible solely to primary administration, and visitor telemetry is linked to customer records only upon voluntary form submission.'}
        </p>
      </div>

      {/* Inline 4-Category Cookie Consent Controls */}
      <section className="p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1323] space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                {ar ? 'فئات ملفات الارتباط الأربع' : 'Four Cookie Consent Categories'}
              </h2>
              <span className={`px-2.5 py-0.5 rounded text-[11px] font-semibold ${badge.cls}`}>
                {ar ? badge.ar : badge.en}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {hasDecidedCookies
                ? ar
                  ? `النسخة ${activePolicyVersion} · تاريخ الموافقة: ${new Date(
                      consentPrefs.consentedAt || consentPrefs.updatedAt
                    ).toLocaleString()} · آخر تحديث: ${new Date(consentPrefs.updatedAt).toLocaleString()}`
                  : `Policy v${activePolicyVersion} · Consented: ${new Date(
                      consentPrefs.consentedAt || consentPrefs.updatedAt
                    ).toLocaleString()} · Updated: ${new Date(consentPrefs.updatedAt).toLocaleString()}`
                : ar
                ? 'يمكنك تعديل اختياراتك مباشرة أدناه أو عبر نافذة إعدادات الكوكيز.'
                : 'Adjust your consent preferences directly below or via the Cookie Settings modal.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={withdrawConsent}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/30"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{ar ? 'سحب الموافقة' : 'Withdraw Consent'}</span>
            </button>
            <button
              type="button"
              onClick={() => setCookieModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{ar ? 'نافذة التخصيص' : 'Customize Modal'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-950 dark:text-white">
                {ar
                  ? cfg?.categoryDescriptions?.necessary?.titleAr || '1. الكوكيز الضرورية (Essential)'
                  : cfg?.categoryDescriptions?.necessary?.titleEn || '1. Essential Cookies'}
              </span>
              <span className="text-emerald-600 font-semibold">{ar ? 'نشطة دائماً' : 'Always Active'}</span>
            </div>
            <p className="text-slate-600 dark:text-slate-400">
              {ar
                ? cfg?.categoryDescriptions?.necessary?.descriptionAr || 'تضمن أمان الجلسة والنماذج وحفظ حالة الموافقة.'
                : cfg?.categoryDescriptions?.necessary?.descriptionEn || 'Ensures security, form submission, and storing your consent status.'}
            </p>
          </div>

          <label className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 cursor-pointer">
            <div className="space-y-1">
              <div className="font-bold text-slate-950 dark:text-white">
                {ar
                  ? cfg?.categoryDescriptions?.analytics?.titleAr || '2. التحليلات والإحصائيات (Analytics)'
                  : cfg?.categoryDescriptions?.analytics?.titleEn || '2. Analytics & Traffic Source'}
              </div>
              <p className="text-slate-600 dark:text-slate-400">
                {ar
                  ? cfg?.categoryDescriptions?.analytics?.descriptionAr || 'تسجيل الصفحات والأجهزة ومصدر الوصول بموافقتك.'
                  : cfg?.categoryDescriptions?.analytics?.descriptionEn || 'Records page metrics, devices, and referral source when enabled.'}
              </p>
            </div>
            <input
              type="checkbox"
              disabled={saving}
              checked={consentPrefs.analytics}
              onChange={(e) => toggleConsent('analytics', e.target.checked)}
              className="mt-1 w-4 h-4 accent-[#0F4C81]"
            />
          </label>

          <label className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 cursor-pointer">
            <div className="space-y-1">
              <div className="font-bold text-slate-950 dark:text-white">
                {ar
                  ? cfg?.categoryDescriptions?.preferences?.titleAr || '3. التفضيلات (Preferences)'
                  : cfg?.categoryDescriptions?.preferences?.titleEn || '3. Functional Preferences'}
              </div>
              <p className="text-slate-600 dark:text-slate-400">
                {ar
                  ? cfg?.categoryDescriptions?.preferences?.descriptionAr || 'حفظ اللغة والمظهر والعملة المفضلة بين الزيارات.'
                  : cfg?.categoryDescriptions?.preferences?.descriptionEn || 'Persists preferred language, color theme, and currency.'}
              </p>
            </div>
            <input
              type="checkbox"
              disabled={saving}
              checked={consentPrefs.preferences}
              onChange={(e) => toggleConsent('preferences', e.target.checked)}
              className="mt-1 w-4 h-4 accent-[#0F4C81]"
            />
          </label>

          <label className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 cursor-pointer">
            <div className="space-y-1">
              <div className="font-bold text-slate-950 dark:text-white">
                {ar
                  ? cfg?.categoryDescriptions?.notifications_marketing?.titleAr || '4. التسويق والعروض (Marketing)'
                  : cfg?.categoryDescriptions?.notifications_marketing?.titleEn || '4. Marketing Cookies'}
              </div>
              <p className="text-slate-600 dark:text-slate-400">
                {ar
                  ? cfg?.categoryDescriptions?.notifications_marketing?.descriptionAr || 'موافقة منفصلة للعروض ولا تفعّل إشعارات المتصفح تلقائياً.'
                  : cfg?.categoryDescriptions?.notifications_marketing?.descriptionEn || 'Independent opt-in consent that never auto-enables push notifications.'}
              </p>
            </div>
            <input
              type="checkbox"
              disabled={saving}
              checked={consentPrefs.notifications_marketing}
              onChange={(e) => toggleConsent('notifications_marketing', e.target.checked)}
              className="mt-1 w-4 h-4 accent-[#0F4C81]"
            />
          </label>
        </div>
      </section>

      {/* Data Subject Rights Request Form (Access / Correction / Deletion) */}
      <section className="p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1323] space-y-5">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-500/10 text-[#0F4C81] dark:text-cyan-400 shrink-0">
            <FileCheck2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              {ar ? 'طلبات حقوق البيانات (وصول / تصحيح / حذف)' : 'Data Subject Rights Requests (Access / Correction / Deletion)'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {ar
                ? 'يمكنك تقديم طلب رسمي للحصول على نسخة من بياناتك، تصحيحها، أو حذفها مع متابعة رقم الطلب.'
                : 'Submit an official request to access, correct, or erase your stored personal records.'}
            </p>
          </div>
        </div>

        {submittedRequestNumber && (
          <div className="p-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 flex items-center gap-3 text-xs">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <div>
              <div className="font-bold">
                {ar ? 'تم استلام طلب الخصوصية بنجاح' : 'Privacy Request Submitted Successfully'}
              </div>
              <div className="font-mono mt-0.5">
                {ar ? 'رقم المتابعة:' : 'Reference:'} {submittedRequestNumber}
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmitDsr} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold mb-1.5">{ar ? 'نوع الطلب' : 'Request Type'} *</label>
              <select
                value={dsrForm.requestType}
                onChange={(e) => setDsrForm((f) => ({ ...f, requestType: e.target.value as PrivacyRequestType }))}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="access">{ar ? 'الوصول إلى بياناتي (Access)' : 'Access My Data'}</option>
                <option value="correction">{ar ? 'تصحيح بيانات (Correction)' : 'Correct My Data'}</option>
                <option value="deletion">{ar ? 'حذف بياناتي (Deletion)' : 'Delete My Data'}</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1.5">{ar ? 'الاسم الكامل' : 'Full Name'} *</label>
              <input
                required
                value={dsrForm.fullName}
                onChange={(e) => setDsrForm((f) => ({ ...f, fullName: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1.5">{ar ? 'البريد الإلكتروني الرسمي' : 'Official Email'} *</label>
              <input
                required
                type="email"
                dir="ltr"
                value={dsrForm.email}
                onChange={(e) => setDsrForm((f) => ({ ...f, email: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1.5">{ar ? 'تفاصيل الطلب' : 'Request Details'} *</label>
            <textarea
              required
              rows={3}
              value={dsrForm.details}
              onChange={(e) => setDsrForm((f) => ({ ...f, details: e.target.value }))}
              placeholder={
                ar
                  ? 'اشرح البيانات المطلوب الوصول إليها أو تصحيحها أو حذفها...'
                  : 'Describe the records or consent records you wish to access, correct, or remove...'
              }
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submittingDsr}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A0F1A] dark:bg-cyan-600 hover:bg-[#0F4C81] text-white font-semibold disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submittingDsr ? '...' : ar ? 'إرسال طلب الخصوصية' : 'Submit Privacy Request'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Push Notifications & Opt-In Location Control */}
      <PushNotificationsOptIn showLocationOptIn />
    </RevealSection>
  );
};

