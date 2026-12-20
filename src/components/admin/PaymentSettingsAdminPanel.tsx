import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, QrCode, Save, Trash2, Upload, XCircle } from 'lucide-react';
import type {
  Language,
  PaymentMethodCode,
  PaymentMethodConfig,
  PaymentStatus,
  SiteRequestRecord,
} from '../../types/platform';
import { uploadFile } from '../../utils/fileUpload';
import { adminFetch, downloadProtectedFile } from './adminTypes';

interface PaymentSettingsAdminPanelProps {
  lang: Language;
  token: string;
  initialMethods: PaymentMethodConfig[];
  siteRequests: SiteRequestRecord[];
  onMethodsSaved: (methods: PaymentMethodConfig[]) => void;
  onRequestPaymentUpdated: (updated: SiteRequestRecord) => void;
  showToast: (m: string, t?: 'success' | 'error' | 'info') => void;
}

const DEFAULT_METHODS: PaymentMethodConfig[] = [
  {
    id: 'pm-zaincash',
    code: 'zaincash',
    titleAr: 'زين كاش (ZainCash)',
    titleEn: 'ZainCash QR',
    isEnabled: true,
    qrImageUrl: '',
    accountHolderName: '',
    walletNumber: '',
    instructionsAr: 'يرجى مسح رمز QR أو التحويل إلى رقم المحفظة وإرفاق صورة الإيصال.',
    instructionsEn: 'Scan the QR code or transfer to the wallet number, then upload your receipt.',
    displayOrder: 1,
    updatedAt: '',
  },
  {
    id: 'pm-superqi',
    code: 'superqi',
    titleAr: 'سوبر كي (SuperQi)',
    titleEn: 'SuperQi QR',
    isEnabled: true,
    qrImageUrl: '',
    accountHolderName: '',
    walletNumber: '',
    instructionsAr: 'امسح رمز سوبر كي وقم برفع صورة إشعار التحويل للمطابقة اليدوية.',
    instructionsEn: 'Scan the SuperQi QR code and upload your transfer receipt for manual review.',
    displayOrder: 2,
    updatedAt: '',
  },
];

export const PaymentSettingsAdminPanel: React.FC<PaymentSettingsAdminPanelProps> = ({
  lang,
  token,
  initialMethods,
  siteRequests,
  onMethodsSaved,
  onRequestPaymentUpdated,
  showToast,
}) => {
  const ar = lang === 'ar';
  const mergeWithDefaults = (incoming: PaymentMethodConfig[]) =>
    DEFAULT_METHODS.map((def) => incoming.find((m) => m.code === def.code) || def);

  const [methods, setMethods] = useState<PaymentMethodConfig[]>(mergeWithDefaults(initialMethods));
  const [saving, setSaving] = useState(false);
  const [uploadingCode, setUploadingCode] = useState<PaymentMethodCode | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  useEffect(() => {
    setMethods(mergeWithDefaults(initialMethods));
  }, [initialMethods]);

  const updateMethod = (code: PaymentMethodCode, patch: Partial<PaymentMethodConfig>) => {
    setMethods((prev) => prev.map((m) => (m.code === code ? { ...m, ...patch } : m)));
  };

  const handleQrUpload = async (code: PaymentMethodCode, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCode(code);
    try {
      // QR codes must be publicly readable so checkout customers can scan them
      const res = await uploadFile(file, { endpoint: '/api/admin/upload', token, isPrivate: false });
      updateMethod(code, { qrImageUrl: res.fileUrl });
      showToast(ar ? 'تم رفع صورة رمز QR. اضغط حفظ لتأكيد التغييرات.' : 'QR image uploaded. Click Save.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploadingCode(null);
    }
  };

  const handleSaveMethods = async () => {
    setSaving(true);
    try {
      const saved = await adminFetch<PaymentMethodConfig[]>('/api/admin/payment-methods', token, {
        method: 'PUT',
        body: JSON.stringify(methods),
      });
      setMethods(mergeWithDefaults(saved));
      onMethodsSaved(saved);
      showToast(ar ? 'تم حفظ إعدادات بوابات الدفع ورموز QR.' : 'QR payment settings saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickReview = async (reqId: string, paymentStatus: PaymentStatus) => {
    setReviewingId(reqId);
    try {
      const updated = await adminFetch<SiteRequestRecord>(`/api/admin/requests/${reqId}/payment`, token, {
        method: 'PATCH',
        body: JSON.stringify({ paymentStatus }),
      });
      onRequestPaymentUpdated(updated);
      showToast(ar ? 'تم تحديث حالة الدفع.' : 'Payment status updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setReviewingId(null);
    }
  };

  const pendingReceipts = siteRequests.filter(
    (r) => r.paymentStatus === 'pending_verification' || (r.paymentRequired && r.paymentReceiptUrl)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-950 dark:text-white">
            {ar ? 'إعدادات الدفع اليدوي عبر QR (زين كاش وسوبر كي)' : 'Manual QR Payments (ZainCash & SuperQi)'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {ar
              ? 'ارفع أو حدّث رموز QR ومعلومات المحفظة لكل طريقة دفع، وراجع إيصالات التحويل المرسلة من العملاء.'
              : 'Upload or replace QR images and wallet details, and manually confirm uploaded transfer receipts.'}
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveMethods}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-xs font-semibold disabled:opacity-60"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? '...' : ar ? 'حفظ إعدادات الدفع' : 'Save Payment Settings'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {methods.map((pm) => (
          <div
            key={pm.code}
            className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-950 dark:text-white">
                <QrCode className="w-4 h-4 text-[#0F4C81]" />
                <span>{ar ? pm.titleAr : pm.titleEn}</span>
              </div>
              <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={pm.isEnabled}
                  onChange={(e) => updateMethod(pm.code, { isEnabled: e.target.checked })}
                />
                <span>{pm.isEnabled ? (ar ? 'مفعل' : 'Enabled') : ar ? 'معطل' : 'Disabled'}</span>
              </label>
            </div>

            {/* QR Image Preview & Upload */}
            <div className="flex flex-wrap items-center gap-4">
              <div className="w-28 h-28 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 flex items-center justify-center overflow-hidden shrink-0">
                {pm.qrImageUrl ? (
                  <img src={pm.qrImageUrl} alt={pm.titleEn} className="w-full h-full object-contain p-1" />
                ) : (
                  <span className="text-[11px] text-slate-400 text-center px-2">
                    {ar ? 'لم يتم رفع QR' : 'No QR'}
                  </span>
                )}
              </div>
              <div className="space-y-2 flex-1 min-w-[180px]">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {uploadingCode === pm.code
                      ? '...'
                      : pm.qrImageUrl
                      ? ar
                        ? 'استبدال صورة QR'
                        : 'Replace QR Image'
                      : ar
                      ? 'رفع صورة QR'
                      : 'Upload QR Image'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleQrUpload(pm.code, e)}
                    className="hidden"
                  />
                </label>
                {pm.qrImageUrl && (
                  <div>
                    <button
                      type="button"
                      onClick={() => updateMethod(pm.code, { qrImageUrl: '' })}
                      className="inline-flex items-center gap-1 text-rose-600 font-semibold hover:underline"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{ar ? 'إزالة الصورة' : 'Remove QR'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">{ar ? 'الاسم بالعربية' : 'Title (AR)'}</label>
                <input
                  value={pm.titleAr}
                  onChange={(e) => updateMethod(pm.code, { titleAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{ar ? 'الاسم بالإنجليزية' : 'Title (EN)'}</label>
                <input
                  value={pm.titleEn}
                  onChange={(e) => updateMethod(pm.code, { titleEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{ar ? 'اسم صاحب المحفظة' : 'Account Holder Name'}</label>
                <input
                  value={pm.accountHolderName}
                  onChange={(e) => updateMethod(pm.code, { accountHolderName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{ar ? 'رقم المحفظة / الحساب' : 'Wallet Number'}</label>
                <input
                  dir="ltr"
                  value={pm.walletNumber}
                  onChange={(e) => updateMethod(pm.code, { walletNumber: e.target.value })}
                  placeholder="07xxxxxxxxx"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">{ar ? 'تعليمات التحويل (عربي)' : 'Instructions (AR)'}</label>
                <textarea
                  rows={2}
                  value={pm.instructionsAr}
                  onChange={(e) => updateMethod(pm.code, { instructionsAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{ar ? 'تعليمات التحويل (إنجليزي)' : 'Instructions (EN)'}</label>
                <textarea
                  rows={2}
                  value={pm.instructionsEn}
                  onChange={(e) => updateMethod(pm.code, { instructionsEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Pending / Uploaded Payment Receipts Queue */}
      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-sm text-slate-950 dark:text-white">
            {ar ? `إيصالات التحويل المرفوعة (${pendingReceipts.length})` : `Uploaded Payment Receipts (${pendingReceipts.length})`}
          </h3>
        </div>
        {pendingReceipts.length === 0 ? (
          <div className="text-slate-500 py-4 text-center">
            {ar ? 'لا توجد إيصالات دفع مرفوعة حتى الآن.' : 'No payment receipts uploaded yet.'}
          </div>
        ) : (
          <div className="space-y-2.5">
            {pendingReceipts.map((r) => (
              <div
                key={r.id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="font-mono text-[11px] text-[#0F4C81] dark:text-blue-400">
                    {r.requestNumber} · {r.paymentMethod || '—'} · {r.paymentAmount ?? '—'} {r.paymentCurrency || ''}
                  </div>
                  <div className="font-bold text-slate-950 dark:text-white">
                    {r.requesterName} — {r.title}
                  </div>
                  <div className="text-slate-500">
                    {r.contactInfo?.email || r.contactInfo?.phone} · Status: <strong>{r.paymentStatus}</strong>
                    {r.paymentSenderReference ? ` · Ref: ${r.paymentSenderReference}` : ''}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {r.paymentReceiptUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        downloadProtectedFile(
                          r.paymentReceiptUrl!,
                          token,
                          r.paymentReceiptFileName || `${r.requestNumber}-receipt`
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{ar ? 'تنزيل الإيصال' : 'Receipt'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={reviewingId === r.id}
                    onClick={() => handleQuickReview(r.id, 'paid')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{ar ? 'تأكيد الدفع' : 'Confirm Paid'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={reviewingId === r.id}
                    onClick={() => handleQuickReview(r.id, 'rejected')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 text-white font-semibold"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>{ar ? 'رفض' : 'Reject'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
