import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  QrCode,
  Upload,
  X,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import type { Currency, PaymentMethodCode } from '../types/platform';
import { MediaImage } from './MediaImage';
import { uploadFile } from '../utils/fileUpload';

interface PaymentCheckoutModalProps {
  requestNumber: string;
  proofUploadToken: string;
  title: string;
  amount?: number | null;
  currency?: Currency;
  onClose: () => void;
  onProofSubmitted?: (method: PaymentMethodCode) => void;
}

export const PaymentCheckoutModal: React.FC<PaymentCheckoutModalProps> = ({
  requestNumber,
  proofUploadToken,
  title,
  amount,
  currency = 'USD',
  onClose,
  onProofSubmitted,
}) => {
  const { lang, data, showToast } = usePlatform();
  const ar = lang === 'ar';

  const enabledMethods = useMemo(
    () =>
      (data?.paymentMethods || [])
        .filter((pm) => pm.isEnabled)
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [data?.paymentMethods]
  );

  const [selectedCode, setSelectedCode] = useState<PaymentMethodCode>(
    enabledMethods[0]?.code || 'zaincash'
  );
  const [receiptUrl, setReceiptUrl] = useState('');
  const [receiptFileName, setReceiptFileName] = useState('');
  const [senderReference, setSenderReference] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [copiedWallet, setCopiedWallet] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const activeMethod =
    enabledMethods.find((m) => m.code === selectedCode) || enabledMethods[0] || null;

  const handleCopyWallet = () => {
    if (!activeMethod?.walletNumber) return;
    navigator.clipboard?.writeText(activeMethod.walletNumber).catch(() => {});
    setCopiedWallet(true);
    setTimeout(() => setCopiedWallet(false), 1800);
  };

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const saved = await uploadFile(file, {
        endpoint: '/api/public/upload-submission',
        isPrivate: true,
      });
      setReceiptUrl(saved.fileUrl);
      setReceiptFileName(file.name);
      showToast(ar ? 'تم رفع إثبات التحويل بأمان.' : 'Transfer receipt uploaded securely.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMethod || !receiptUrl) {
      showToast(
        ar ? 'يرجى رفع صورة أو ملف إثبات التحويل أولاً.' : 'Please upload transfer receipt first.',
        'error'
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/public/requests/${encodeURIComponent(requestNumber)}/payment-proof`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            proofUploadToken,
            paymentMethod: activeMethod.code,
            receiptUrl,
            receiptFileName,
            senderReference: senderReference.trim() || undefined,
          }),
        }
      );
      const payload = await res.json();
      if (!res.ok) throw new Error(payload?.error || 'Could not submit payment proof.');
      setSubmitted(true);
      onProofSubmitted?.(activeMethod.code);
      showToast(
        ar
          ? 'تم إرسال إثبات التحويل للإدارة للتحقق اليدوي وتأكيد الطلب.'
          : 'Transfer receipt sent to Admin for manual verification.',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission error.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const formattedAmount =
    amount && amount > 0
      ? currency === 'IQD'
        ? `${amount.toLocaleString()} ${ar ? 'د.ع' : 'IQD'}`
        : `$${amount.toLocaleString()}`
      : ar
      ? 'يُحدد حسب الفاتورة'
      : 'Per Invoice';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <div className="text-xs font-mono font-bold text-[#0F4C81] dark:text-blue-400">
              {requestNumber}
            </div>
            <h3 className="font-bold text-base text-slate-950 dark:text-white">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submitted ? (
          <div className="p-8 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h4 className="text-lg font-bold text-slate-950 dark:text-white">
              {ar ? 'تم استلام إشعار الدفع بنجاح' : 'Payment Proof Received'}
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-md mx-auto">
              {ar
                ? `رقم الطلب (${requestNumber}) أصبح بحالة "بانتظار التحقق اليدوي". سيقوم المشرف بمراجعة إثبات التحويل وتأكيد التفعيل.`
                : `Order (${requestNumber}) is now marked as "Pending Verification". An administrator will manually verify your transfer receipt.`}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-xs font-semibold"
            >
              {ar ? 'حسناً' : 'Done'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleConfirmPayment} className="p-6 space-y-5 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300 font-medium">
                {ar ? 'المبلغ المستحق للتحويل:' : 'Amount to Transfer:'}
              </span>
              <span className="text-base font-bold text-slate-950 dark:text-white tabular-nums">
                {formattedAmount}
              </span>
            </div>

            {enabledMethods.length === 0 ? (
              <div className="p-5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 leading-relaxed">
                {ar
                  ? 'وسائل الدفع عبر QR غير مفعلة حالياً من الإدارة. تم تسجيل طلبك بنجاح وسيتواصل معك فريق الأبرز لإتمام الدفع.'
                  : 'QR payment wallets are not currently enabled. Your request has been logged and our team will coordinate payment directly.'}
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <label className="block font-semibold text-slate-800 dark:text-slate-200">
                    {ar ? 'اختر محفظة الدفع الإلكتروني:' : 'Select QR Payment Wallet:'}
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    {enabledMethods.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedCode(m.code)}
                        className={`p-3 rounded-xl border text-start transition-colors ${
                          activeMethod?.code === m.code
                            ? 'border-[#0F4C81] dark:border-blue-500 bg-[#0F4C81]/5 dark:bg-blue-500/10'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="font-bold text-sm text-slate-950 dark:text-white">
                          {ar ? m.titleAr : m.titleEn}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                          {m.walletNumber || m.code}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {activeMethod && (
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                    <div className="sm:col-span-5 flex flex-col items-center justify-center">
                      {activeMethod.qrImageUrl ? (
                        <div className="w-40 h-40 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white p-1.5">
                          <MediaImage
                            src={activeMethod.qrImageUrl}
                            alt={ar ? activeMethod.titleAr : activeMethod.titleEn}
                            className="w-full h-full object-contain"
                          />
                        </div>
                      ) : (
                        <div className="w-40 h-40 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex flex-col items-center justify-center text-slate-400 gap-2 p-3 text-center">
                          <QrCode className="w-8 h-8" />
                          <span>{ar ? 'امسح عبر الرقم' : 'Use Wallet Number'}</span>
                        </div>
                      )}
                    </div>

                    <div className="sm:col-span-7 space-y-2.5">
                      {activeMethod.accountHolderName && (
                        <div>
                          <div className="text-[11px] text-slate-400">
                            {ar ? 'اسم صاحب المحفظة' : 'Account Holder'}
                          </div>
                          <div className="font-bold text-slate-900 dark:text-white">
                            {activeMethod.accountHolderName}
                          </div>
                        </div>
                      )}
                      {activeMethod.walletNumber && (
                        <div>
                          <div className="text-[11px] text-slate-400">
                            {ar ? 'رقم المحفظة للتحويل' : 'Wallet Number'}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span
                              dir="ltr"
                              className="font-mono font-bold text-sm text-slate-950 dark:text-white"
                            >
                              {activeMethod.walletNumber}
                            </span>
                            <button
                              type="button"
                              onClick={handleCopyWallet}
                              className="p-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800"
                              aria-label="Copy wallet number"
                            >
                              {copiedWallet ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                      )}
                      <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                        {ar ? activeMethod.instructionsAr : activeMethod.instructionsEn}
                      </p>
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  <div>
                    <label className="block font-medium mb-1">
                      {ar ? 'رقم أو مرجع عملية التحويل (اختياري)' : 'Transfer Reference / Transaction ID (Optional)'}
                    </label>
                    <input
                      type="text"
                      value={senderReference}
                      onChange={(e) => setSenderReference(e.target.value)}
                      placeholder={ar ? 'مثال: 948271 أو آخر 4 أرقام من رقم المرسل' : 'e.g. TXN-948271 or sender phone'}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>

                  <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-2.5">
                    <Upload className="w-5 h-5 mx-auto text-slate-400" />
                    <div className="font-semibold text-slate-800 dark:text-slate-200">
                      {ar
                        ? 'ارفع صورة وصل / إثبات التحويل *'
                        : 'Upload Transfer Receipt / Screenshot *'}
                    </div>
                    <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer font-semibold">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {uploading
                          ? ar
                            ? 'جاري الرفع...'
                            : 'Uploading...'
                          : ar
                          ? 'اختيار ملف الوصل'
                          : 'Select Receipt Image / PDF'}
                      </span>
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        onChange={handleReceiptUpload}
                        className="hidden"
                      />
                    </label>
                    {receiptFileName && (
                      <div className="text-emerald-600 font-semibold">✓ {receiptFileName}</div>
                    )}
                  </div>
                </div>
              </>
            )}

            <div className="pt-2 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
              >
                {ar ? 'إكمال لاحقاً' : 'Pay Later'}
              </button>
              {enabledMethods.length > 0 && (
                <button
                  type="submit"
                  disabled={submitting || !receiptUrl}
                  className="px-5 py-2.5 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 hover:bg-[#0F4C81] text-white font-semibold disabled:opacity-50"
                >
                  {submitting
                    ? '...'
                    : ar
                    ? 'إرسال إثبات الدفع للمراجعة'
                    : 'Submit Payment Proof'}
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
