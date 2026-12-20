import React, { useState } from 'react';
import { Bell, BellOff, CheckCircle2, MapPin, Trash2 } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import type { PushNotificationPreferences } from '../types/platform';

interface PushNotificationsOptInProps {
  email?: string;
  showLocationOptIn?: boolean;
}

export const PushNotificationsOptIn: React.FC<PushNotificationsOptInProps> = ({
  email,
  showLocationOptIn = true,
}) => {
  const {
    lang,
    pushSub,
    subscribePushNotifications,
    updatePushPreferences,
    unsubscribePushNotifications,
    approxLocation,
    requestApproxLocation,
    clearApproxLocation,
    showToast,
  } = usePlatform();

  const ar = lang === 'ar';
  const [saving, setSaving] = useState(false);
  const [locLoading, setLocLoading] = useState(false);

  const [prefs, setPrefs] = useState<PushNotificationPreferences>(() => ({
    orderStatus: pushSub?.preferences?.orderStatus ?? true,
    bookingConfirmations: pushSub?.preferences?.bookingConfirmations ?? true,
    serviceUpdates: pushSub?.preferences?.serviceUpdates ?? true,
    orderCompletion: pushSub?.preferences?.orderCompletion ?? true,
    offersAndUpdates: pushSub?.preferences?.offersAndUpdates ?? false,
  }));

  const isSubscribed = pushSub?.status === 'active';

  const handleTogglePreference = async (key: keyof PushNotificationPreferences, val: boolean) => {
    const next = { ...prefs, [key]: val };
    setPrefs(next);
    if (isSubscribed) {
      setSaving(true);
      await updatePushPreferences(next);
      setSaving(false);
      showToast(ar ? 'تم تحديث تفضيلات الإشعارات.' : 'Notification preferences saved.', 'success');
    }
  };

  const handleSubscribe = async () => {
    setSaving(true);
    const created = await subscribePushNotifications(prefs, email);
    setSaving(false);
    if (created) {
      showToast(
        ar
          ? 'تم تفعيل اشتراك الإشعارات بنجاح لمتابعة حالة طلباتك.'
          : 'Notifications enabled for tracking your requests.',
        'success'
      );
    }
  };

  const handleRequestLocation = async () => {
    setLocLoading(true);
    const res = await requestApproxLocation(email);
    setLocLoading(false);
    if (res) {
      showToast(
        ar ? 'تم حفظ الموقع الجغرافي التقريبي بموافقتك.' : 'Approximate location saved with consent.',
        'success'
      );
    }
  };

  return (
    <div className="space-y-4">
      {/* Push Notification Controls */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`p-2.5 rounded-xl shrink-0 ${
                isSubscribed
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400'
                  : 'bg-[#0F4C81]/10 text-[#0F4C81] dark:text-blue-400'
              }`}
            >
              {isSubscribed ? <CheckCircle2 className="w-5 h-5" /> : <Bell className="w-5 h-5" />}
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                {ar ? 'إشعارات حالة الطلبات والتنبيهات الفورية' : 'Push & Status Notifications'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {ar
                  ? 'فعّل الإشعارات لاستلام تنبيهات تغيّر حالة الطلب وتأكيدات الدفع والاكتمال. الموافقة على العروض مستقلة تماماً.'
                  : 'Receive real-time alerts for request progress, payment verification, and completion. Promotional offers stay opt-in.'}
              </p>
              {pushSub && (
                <div className="text-[11px] font-mono text-slate-400 pt-0.5">
                  ID: {pushSub.subscriptionId} · {pushSub.deviceType} · {pushSub.browserName} ·{' '}
                  {isSubscribed ? (ar ? 'نشط' : 'Active') : ar ? 'متوقف' : 'Unsubscribed'}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isSubscribed ? (
              <button
                type="button"
                disabled={saving}
                onClick={unsubscribePushNotifications}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                <BellOff className="w-3.5 h-3.5" />
                <span>{ar ? 'إيقاف الإشعارات' : 'Unsubscribe'}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={handleSubscribe}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 hover:bg-[#0F4C81] text-white text-xs font-semibold disabled:opacity-60"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>{saving ? '...' : ar ? 'تفعيل الإشعارات' : 'Enable Notifications'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
          {[
            {
              key: 'orderStatus' as const,
              ar: 'تحديثات حالة الطلب',
              en: 'Order status updates',
            },
            {
              key: 'bookingConfirmations' as const,
              ar: 'تأكيد استلام الطلب والحجز',
              en: 'Booking & request confirmations',
            },
            {
              key: 'serviceUpdates' as const,
              ar: 'تحديثات الدفع والخدمة',
              en: 'Service & payment updates',
            },
            {
              key: 'orderCompletion' as const,
              ar: 'إشعار اكتمال التنفيذ',
              en: 'Completion alerts',
            },
            {
              key: 'offersAndUpdates' as const,
              ar: 'العروض والمستجدات (اختياري مستقل)',
              en: 'Offers & announcements (Opt-in)',
            },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer hover:border-[#0F4C81]/40"
            >
              <span className="text-slate-700 dark:text-slate-200 font-medium">
                {ar ? item.ar : item.en}
              </span>
              <input
                type="checkbox"
                checked={prefs[item.key]}
                onChange={(e) => handleTogglePreference(item.key, e.target.checked)}
                className="w-4 h-4 accent-[#0F4C81]"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Explicit Opt-In Approximate Geolocation */}
      {showLocationOptIn && (
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div className="space-y-1 text-xs">
              <h4 className="font-bold text-slate-950 dark:text-white">
                {ar ? 'الموقع الجغرافي التقريبي (اختياري وبموافقة صريحة)' : 'Opt-In Approximate Location'}
              </h4>
              <p className="text-slate-500 dark:text-slate-400">
                {approxLocation
                  ? ar
                    ? `محفوظ حالياً: ${approxLocation.label || `${approxLocation.lat}, ${approxLocation.lng}`}`
                    : `Stored: ${approxLocation.label || `${approxLocation.lat}, ${approxLocation.lng}`}`
                  : ar
                  ? 'لا يتم طلب موقعك تلقائياً مطلقاً. يمكنك مشاركة الموقع التقريبي عند رغبتك أو حذفه بأي وقت.'
                  : 'Location is never requested automatically. Share approximate coordinates optionally or wipe anytime.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {approxLocation && (
              <button
                type="button"
                onClick={clearApproxLocation}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 text-xs font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{ar ? 'حذف الموقع' : 'Delete Location'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={locLoading}
              onClick={handleRequestLocation}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>
                {locLoading
                  ? '...'
                  : approxLocation
                  ? ar
                    ? 'تحديث الموقع'
                    : 'Update Location'
                  : ar
                  ? 'مشاركة الموقع التقريبي'
                  : 'Share Approximate Location'}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
