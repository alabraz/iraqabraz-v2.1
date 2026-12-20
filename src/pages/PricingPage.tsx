import React, { useState } from 'react';
import { Check, ArrowRight, ArrowLeft, X, CheckCircle2, ShoppingBag } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT, t } from '../i18n/translations';
import {
  MagneticButton,
  RevealSection,
  StaggerCard,
  StaggerGrid,
} from '../components/MotionPrimitives';
import type { PricingPackage } from '../types/platform';
import { PaymentCheckoutModal } from '../components/PaymentCheckoutModal';

export const PricingPage: React.FC = () => {
  const {
    lang,
    data,
    currency,
    setCurrency,
    navigate,
    visitorId,
    consentPrefs,
    trafficSource,
    approxLocation,
    showToast,
  } = usePlatform();

  const [selectedPkg, setSelectedPkg] = useState<PricingPackage | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [orderForm, setOrderForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    companyName: '',
    city: 'Baghdad',
    notes: '',
  });
  const [paymentOrder, setPaymentOrder] = useState<{
    requestNumber: string;
    proofUploadToken: string;
    title: string;
    amount?: number | null;
    currency: 'USD' | 'IQD';
  } | null>(null);
  const [quoteCreatedNumber, setQuoteCreatedNumber] = useState<string | null>(null);

  if (!data) return null;
  const { pricingPackages, pricingSettings } = data;
  const ar = lang === 'ar';
  const ArrowIcon = ar ? ArrowLeft : ArrowRight;

  const getActivePackageAmount = (pkg: PricingPackage): number | null => {
    if (!pricingSettings.showPricesGlobally || !pkg.showPrice) return null;
    const promo = currency === 'IQD' ? pkg.promoPriceIQD : pkg.promoPriceUSD;
    const base = currency === 'IQD' ? pkg.priceIQD : pkg.priceUSD;
    return promo && promo > 0 ? promo : base || null;
  };

  const formatPackagePrice = (pkg: PricingPackage) => {
    if (!pricingSettings.showPricesGlobally || !pkg.showPrice) {
      return ar
        ? pricingSettings.customMessageAr || t(UI_TEXT.pricing.quoteFallback, lang)
        : pricingSettings.customMessageEn || t(UI_TEXT.pricing.quoteFallback, lang);
    }

    const base = currency === 'IQD' ? pkg.priceIQD : pkg.priceUSD;
    const promo = currency === 'IQD' ? pkg.promoPriceIQD : pkg.promoPriceUSD;
    const maxP = currency === 'IQD' ? pkg.priceMaxIQD : pkg.priceMaxUSD;

    if (!base) {
      return ar ? pricingSettings.customMessageAr : pricingSettings.customMessageEn;
    }

    const fmt = (n: number) =>
      currency === 'IQD' ? `${n.toLocaleString()} IQD` : `$${n.toLocaleString()}`;

    if (promo && promo > 0) {
      return (
        <div className="space-y-0.5 tabular-nums">
          <div className="text-xs line-through text-slate-400">{fmt(base)}</div>
          <div className="text-2xl font-bold text-[#0F4C81] dark:text-blue-400">{fmt(promo)}</div>
        </div>
      );
    }

    if (maxP && maxP > base) {
      return <div className="text-2xl font-bold tabular-nums">{fmt(base)} – {fmt(maxP)}</div>;
    }

    return <div className="text-2xl font-bold tabular-nums">{fmt(base)}</div>;
  };

  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPkg) return;
    const amount = getActivePackageAmount(selectedPkg);
    setSubmitting(true);
    try {
      const res = await fetch('/api/public/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestType: amount ? 'paid_service' : 'quote_request',
          requesterName: orderForm.fullName,
          email: orderForm.email,
          phone: orderForm.phone,
          companyName: orderForm.companyName,
          city: orderForm.city,
          title: `${ar ? selectedPkg.nameAr : selectedPkg.nameEn}`,
          packageName: selectedPkg.nameEn,
          paymentRequired: Boolean(amount),
          paymentAmount: amount,
          paymentCurrency: currency,
          visitorId,
          analyticsConsent: consentPrefs.analytics,
          trafficSource,
          approxLocation,
          details: {
            packageId: selectedPkg.id,
            pricingModel: selectedPkg.pricingModel,
            notes: orderForm.notes,
          },
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload?.error || 'Could not submit request.');
      const pkgTitle = ar ? selectedPkg.nameAr : selectedPkg.nameEn;
      setSelectedPkg(null);
      if (amount && payload.proofUploadToken) {
        setPaymentOrder({
          requestNumber: payload.requestNumber,
          proofUploadToken: payload.proofUploadToken,
          title: pkgTitle,
          amount,
          currency,
        });
      } else {
        setQuoteCreatedNumber(payload.requestNumber);
      }
      showToast(
        ar ? `تم تسجيل الطلب (${payload.requestNumber}) بنجاح.` : `Order (${payload.requestNumber}) logged.`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Order error.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
      <RevealSection immediate className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
        <div className="max-w-2xl space-y-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81] dark:text-blue-400">
            {t(UI_TEXT.nav.pricing, lang)}
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-950 dark:text-white">
            {ar ? 'باقات العمل والتسعير المرن' : 'Transparent & Configurable Packages'}
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300">
            {ar
              ? 'ندعم التسعير بالدينار العراقي (IQD) والدولار الأمريكي (USD)، مع إمكانية الدفع عبر ZainCash أو SuperQi QR أو طلب عرض سعر مخصص.'
              : 'Supports Iraqi Dinar (IQD) and USD, with direct ZainCash/SuperQi QR checkout or scoped custom quotations.'}
          </p>
        </div>

        {/* Currency Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#111726] border border-slate-200 dark:border-slate-800 w-fit">
          {(['USD', 'IQD'] as const).map((curr) => (
            <button
              key={curr}
              type="button"
              onClick={() => setCurrency(curr)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                currency === curr
                  ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {curr}
            </button>
          ))}
        </div>
      </RevealSection>

      {quoteCreatedNumber && (
        <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-emerald-900 dark:text-emerald-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>
              {ar
                ? `تم تسجيل طلب عرض السعر بنجاح (${quoteCreatedNumber}). سيتواصل معك فريقنا قريباً.`
                : `Quotation request (${quoteCreatedNumber}) logged. Our team will follow up shortly.`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setQuoteCreatedNumber(null)}
            className="text-slate-500 hover:text-slate-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Package Cards */}
      <StaggerGrid immediate className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {pricingPackages.map((pkg) => {
          const activeAmt = getActivePackageAmount(pkg);
          return (
            <StaggerCard
              key={pkg.id}
              className={`p-7 rounded-2xl border flex flex-col justify-between gap-6 ${
                pkg.isHighlighted
                  ? 'border-[#0F4C81] dark:border-blue-500 bg-white dark:bg-[#111726]'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]'
              }`}
            >
              <div className="space-y-4">
                <div className="text-xs font-medium text-[#0F4C81] dark:text-blue-400">
                  {ar ? pkg.targetAudienceAr : pkg.targetAudienceEn}
                </div>
                <h2 className="text-xl font-bold text-slate-950 dark:text-white">
                  {ar ? pkg.nameAr : pkg.nameEn}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {ar ? pkg.descriptionAr : pkg.descriptionEn}
                </p>

                <div className="py-4 border-y border-slate-100 dark:border-slate-800 text-sm font-semibold text-slate-900 dark:text-white">
                  {formatPackagePrice(pkg)}
                </div>

                <ul className="space-y-2.5">
                  {(ar ? pkg.featuresAr : pkg.featuresEn).map((feat, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                      <Check className="w-4 h-4 text-[#0F4C81] dark:text-blue-400 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <MagneticButton
                  type="button"
                  onClick={() => {
                    setOrderForm({
                      fullName: '',
                      email: '',
                      phone: '',
                      companyName: '',
                      city: 'Baghdad',
                      notes: '',
                    });
                    setSelectedPkg(pkg);
                  }}
                  className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold transition-colors ${
                    pkg.isHighlighted
                      ? 'bg-[#0A0F1A] dark:bg-blue-600 hover:bg-[#0F4C81] text-white'
                      : 'border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    {activeAmt
                      ? ar
                        ? 'طلب وشراء الباقة الآن'
                        : 'Order & Pay via QR'
                      : ar
                      ? 'طلب عرض سعر للباقة'
                      : 'Request Package Quote'}
                  </span>
                  <ArrowIcon className="w-4 h-4" />
                </MagneticButton>
                <button
                  type="button"
                  onClick={() => navigate('/request-service')}
                  className="w-full text-center text-[11px] font-medium text-slate-500 hover:text-[#0F4C81] dark:hover:text-blue-400 py-1"
                >
                  {ar ? 'أو افتح نموذج طلب الخدمة التفصيلي' : 'Or open detailed Service Request wizard'}
                </button>
              </div>
            </StaggerCard>
          );
        })}
      </StaggerGrid>

      {/* Comparison Matrix */}
      <RevealSection className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] overflow-hidden">
        <div className="p-6 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-lg font-bold text-slate-950 dark:text-white">
            {ar ? 'جدول مقارنة النطاقات' : 'Scope & Deliverable Comparison'}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-3.5 px-6 text-start">{ar ? 'الباقة' : 'Package'}</th>
                <th className="py-3.5 px-6 text-start">{ar ? 'نموذج التسعير' : 'Pricing Model'}</th>
                <th className="py-3.5 px-6 text-start">{ar ? 'نطاق التسليم' : 'Deliverable Scope'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {pricingPackages.map((pkg) => (
                <tr key={pkg.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-4 px-6 font-semibold text-slate-950 dark:text-white">
                    {ar ? pkg.nameAr : pkg.nameEn}
                  </td>
                  <td className="py-4 px-6 text-slate-600 dark:text-slate-300">
                    {pkg.pricingModel.replace('_', ' ')}
                  </td>
                  <td className="py-4 px-6 text-slate-600 dark:text-slate-300">
                    {pkg.limits?.[0]
                      ? ar
                        ? pkg.limits[0].valueAr
                        : pkg.limits[0].valueEn
                      : t(UI_TEXT.pricing.quoteFallback, lang)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </RevealSection>

      {/* Quick Package Order Modal */}
      {selectedPkg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-[#0F4C81] dark:text-blue-400">
                  {ar ? 'تأكيد طلب الباقة' : 'Package Order Form'}
                </div>
                <h3 className="font-bold text-base text-slate-950 dark:text-white">
                  {ar ? selectedPkg.nameAr : selectedPkg.nameEn}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPkg(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleOrderSubmit} className="p-6 space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">{ar ? 'الاسم الكامل *' : 'Full Name *'}</label>
                  <input
                    required
                    value={orderForm.fullName}
                    onChange={(e) => setOrderForm((f) => ({ ...f, fullName: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">{ar ? 'البريد الإلكتروني الرسمي *' : 'Official Email *'}</label>
                  <input
                    required
                    type="email"
                    value={orderForm.email}
                    onChange={(e) => setOrderForm((f) => ({ ...f, email: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">{ar ? 'رقم الهاتف / واتساب *' : 'Phone / WhatsApp *'}</label>
                  <input
                    required
                    value={orderForm.phone}
                    onChange={(e) => setOrderForm((f) => ({ ...f, phone: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">{ar ? 'الشركة / المدينة' : 'Company / City'}</label>
                  <input
                    value={orderForm.companyName}
                    onChange={(e) => setOrderForm((f) => ({ ...f, companyName: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">{ar ? 'ملاحظات إضافية (اختياري)' : 'Additional Notes'}</label>
                <textarea
                  rows={2}
                  value={orderForm.notes}
                  onChange={(e) => setOrderForm((f) => ({ ...f, notes: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedPkg(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
                >
                  {t(UI_TEXT.actions.cancel, lang)}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 hover:bg-[#0F4C81] text-white font-semibold"
                >
                  {submitting ? '...' : ar ? 'تأكيد وإرسال الطلب' : 'Confirm Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment QR Checkout Modal */}
      {paymentOrder && (
        <PaymentCheckoutModal
          requestNumber={paymentOrder.requestNumber}
          proofUploadToken={paymentOrder.proofUploadToken}
          title={paymentOrder.title}
          amount={paymentOrder.amount}
          currency={paymentOrder.currency}
          onClose={() => setPaymentOrder(null)}
        />
      )}
    </div>
  );
};
