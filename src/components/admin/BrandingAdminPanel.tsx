import React, { useState } from 'react';
import {
  CheckCircle2,
  History,
  Image as ImageIcon,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { BrandAssetVersion, BrandLogoSlot, BrandSettings } from '../../types/platform';
import { adminFetch } from './adminTypes';

interface BrandingAdminPanelProps {
  lang: 'ar' | 'en';
  token: string;
  initialBrand?: BrandSettings;
  onUpdated: (brand: BrandSettings) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const SLOTS: Array<{
  id: BrandLogoSlot;
  ar: string;
  en: string;
  descAr: string;
  descEn: string;
  previewBg: 'dark' | 'light' | 'checker';
}> = [
  {
    id: 'primary',
    ar: 'الشعار الأساسي',
    en: 'Primary Logo',
    descAr: 'الشعار الافتراضي للمنصة والمستندات عند عدم تخصيص نسخة منفصلة.',
    descEn: 'Default mark used across the platform and documents.',
    previewBg: 'dark',
  },
  {
    id: 'dark',
    ar: 'شعار الخلفيات الداكنة',
    en: 'Dark Surface Logo',
    descAr: 'يظهر في الوضع الليلي، الترويسة الداكنة، وشاشة الترحيب.',
    descEn: 'Displayed on dark headers, night theme, and splash screen.',
    previewBg: 'dark',
  },
  {
    id: 'light',
    ar: 'شعار الخلفيات الفاتحة',
    en: 'Light Surface Logo',
    descAr: 'يظهر في الوضع النهاري، الطباعة، وترويسات ملفات PDF.',
    descEn: 'Displayed on light backgrounds, print, and PDF headers.',
    previewBg: 'light',
  },
  {
    id: 'favicon',
    ar: 'أيقونة المتصفح (Favicon)',
    en: 'Browser Favicon',
    descAr: 'تظهر في تبويب المتصفح وعلامات الإشارة (يُنصح بمقاس 64×64 فأعلى).',
    descEn: 'Displayed in browser tabs and bookmarks (square PNG/SVG recommended).',
    previewBg: 'light',
  },
  {
    id: 'pwa',
    ar: 'أيقونة تطبيق الهاتف (PWA)',
    en: 'PWA App Icon',
    descAr: 'تستخدم في manifest.webmanifest عند تثبيت التطبيق (يُنصح بـ 512×512).',
    descEn: 'Used in the Web App Manifest when installed (512x512 recommended).',
    previewBg: 'dark',
  },
];

export const BrandingAdminPanel: React.FC<BrandingAdminPanelProps> = ({
  lang,
  token,
  initialBrand,
  onUpdated,
  showToast,
}) => {
  const ar = lang === 'ar';
  const [brand, setBrand] = useState<BrandSettings>(
    initialBrand || {
      version: 2,
      primaryLogoUrl: '/assets/brand/abraz-mark-dark-v2.png',
      darkLogoUrl: '/assets/brand/abraz-mark-dark-v2.png',
      lightLogoUrl: '/assets/brand/abraz-mark-light-v2.png',
      faviconUrl: '/favicon-v2.png',
      pwaIconUrl: '/pwa-512x512-v2.png',
      ogImageUrl: '/assets/brand/og-abraz-v2.png',
      updatedAt: new Date().toISOString(),
      updatedBy: 'system',
      history: [],
    }
  );
  const [activeSlot, setActiveSlot] = useState<BrandLogoSlot>('dark');
  const [uploading, setUploading] = useState(false);
  const [approving, setApproving] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [staged, setStaged] = useState<BrandAssetVersion | null>(null);
  const [note, setNote] = useState('');

  const getSlotUrl = (slot: BrandLogoSlot) =>
    slot === 'primary'
      ? brand.primaryLogoUrl
      : slot === 'dark'
      ? brand.darkLogoUrl
      : slot === 'light'
      ? brand.lightLogoUrl
      : slot === 'favicon'
      ? brand.faviconUrl
      : brand.pwaIconUrl;

  const handleFileSelect = async (slot: BrandLogoSlot, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['png', 'svg', 'webp'].includes(ext)) {
      showToast(
        ar ? 'الملفات المدعومة للشعار فقط: PNG، SVG، WebP.' : 'Only PNG, SVG, and WebP logo files are allowed.',
        'error'
      );
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast(
        ar ? 'الحد الأقصى لحجم الشعار هو 2 ميجابايت.' : 'Logo file must be 2 MB or smaller.',
        'error'
      );
      return;
    }

    setActiveSlot(slot);
    setUploading(true);
    setStaged(null);

    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read selected file.'));
        reader.readAsDataURL(file);
      });

      const resp = await adminFetch<{ staged: BrandAssetVersion }>('/api/admin/branding/upload', token, {
        method: 'POST',
        body: JSON.stringify({
          slot,
          fileName: file.name,
          mimeType: file.type || (ext === 'svg' ? 'image/svg+xml' : `image/${ext}`),
          base64Data,
        }),
      });
      setStaged(resp.staged);
      showToast(
        ar
          ? 'تم التحقق من الشعار بنجاح — راجع المعاينة ثم اضغط «اعتماد الشعار».'
          : 'Logo validated successfully — inspect the preview then click Approve.',
        'info'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : ar ? 'فشل رفع الشعار.' : 'Logo upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleApprove = async () => {
    if (!staged) return;
    setApproving(true);
    try {
      const resp = await adminFetch<{ brandSettings: BrandSettings }>('/api/admin/branding', token, {
        method: 'PUT',
        body: JSON.stringify({
          slot: staged.slot,
          asset: staged,
          note: note.trim(),
        }),
      });
      setBrand(resp.brandSettings);
      onUpdated(resp.brandSettings);
      setStaged(null);
      setNote('');
      showToast(
        ar
          ? `تم اعتماد الشعار الجديد (v${resp.brandSettings.version}) وتحديث الموقع والمستندات فوراً.`
          : `New logo approved (v${resp.brandSettings.version}). Site, favicon, and manifest updated live.`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : ar ? 'تعذر اعتماد الشعار.' : 'Approval failed.', 'error');
    } finally {
      setApproving(false);
    }
  };

  const handleRestore = async (historyId: string) => {
    setRestoringId(historyId);
    try {
      const resp = await adminFetch<{ brandSettings: BrandSettings }>('/api/admin/branding/restore', token, {
        method: 'POST',
        body: JSON.stringify({ historyId }),
      });
      setBrand(resp.brandSettings);
      onUpdated(resp.brandSettings);
      showToast(
        ar ? 'تمت استعادة الشعار السابق وتفعيله فوراً.' : 'Previous logo restored and activated.',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Restore failed.', 'error');
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Header Summary Card */}
      <div className="p-5 sm:p-6 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/90 dark:bg-[#111726]/85 backdrop-blur-xl shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#0F4C81]/10 dark:bg-blue-500/15 text-[#0F4C81] dark:text-blue-400 flex items-center justify-center shrink-0">
            <ImageIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-950 dark:text-white">
              {ar ? 'الهوية البصرية وإدارة الشعار (Branding & Identity)' : 'Branding & Identity'}
            </h2>
            <p className="text-slate-500 dark:text-slate-400 mt-0.5 max-w-2xl">
              {ar
                ? 'تحكم مركزي في جميع نسخ شعار الأبرز مع فحص أمني للأبعاد والمحتوى، معاينة قبل الاعتماد، وإمكانية الاستعادة دون تعديل الكود أو إعادة البناء.'
                : 'Manage every official ABRAZ logo slot with server-side validation, preview-before-approval, cache-versioning, and rollback history.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-mono px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
          <span>{ar ? `الإصدار النشط: v${brand.version}` : `Active Version: v${brand.version}`}</span>
        </div>
      </div>

      {/* Preview & Approve Staged Logo Modal Card */}
      {staged && (
        <div className="p-5 rounded-2xl border-2 border-blue-500/50 bg-blue-50/70 dark:bg-blue-950/25 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-950 dark:text-white">
              {ar
                ? `معاينة الشعار الجديد قبل الاعتماد (${SLOTS.find((s) => s.id === staged.slot)?.ar})`
                : `Preview New Logo Before Approval (${SLOTS.find((s) => s.id === staged.slot)?.en})`}
            </h3>
            <button
              type="button"
              onClick={() => setStaged(null)}
              className="text-xs text-slate-500 hover:text-rose-500 font-semibold"
            >
              {ar ? 'إلغاء' : 'Cancel'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl p-6 bg-[#070B14] border border-white/10 flex flex-col items-center justify-center gap-2">
              <img src={staged.url} alt="Dark preview" className="h-20 w-auto object-contain" />
              <span className="text-[10px] text-slate-400">{ar ? 'على خلفية داكنة' : 'On dark surface'}</span>
            </div>
            <div className="rounded-xl p-6 bg-white border border-slate-200 flex flex-col items-center justify-center gap-2">
              <img src={staged.url} alt="Light preview" className="h-20 w-auto object-contain" />
              <span className="text-[10px] text-slate-500">{ar ? 'على خلفية فاتحة / PDF' : 'On light surface / PDF'}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-slate-300 font-mono">
            <span>{staged.fileName}</span>
            <span>·</span>
            <span>{(staged.sizeBytes / 1024).toFixed(1)} KB</span>
            {staged.width && staged.height && (
              <>
                <span>·</span>
                <span>{staged.width}×{staged.height} px</span>
              </>
            )}
            {staged.aspectRatio && (
              <>
                <span>·</span>
                <span>Ratio {staged.aspectRatio}:1</span>
              </>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={ar ? 'ملاحظة اختيارية للإصدار (مثلاً: شعار 2026 المعتمد)' : 'Optional release note'}
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322]"
            />
            <button
              type="button"
              disabled={approving}
              onClick={handleApprove}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{approving ? '...' : ar ? 'اعتماد الشعار وتفعيله الآن' : 'Approve & Activate'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Logo Slots Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {SLOTS.map((slot) => {
          const url = getSlotUrl(slot.id);
          const versionedUrl = `${url}${url.includes('?') ? '&' : '?'}v=${brand.version}`;
          return (
            <div
              key={slot.id}
              className={`p-4 rounded-2xl border transition-all bg-white dark:bg-[#111726] flex flex-col gap-3 ${
                activeSlot === slot.id
                  ? 'border-[#0F4C81]/50 dark:border-blue-500/40'
                  : 'border-slate-200/80 dark:border-white/10'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-slate-950 dark:text-white text-sm">
                    {ar ? slot.ar : slot.en}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    {ar ? slot.descAr : slot.descEn}
                  </p>
                </div>
              </div>

              <div
                className={`h-28 rounded-xl border flex items-center justify-center p-4 ${
                  slot.previewBg === 'dark'
                    ? 'bg-[#070B14] border-white/10'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <img
                  src={versionedUrl}
                  alt={slot.en}
                  className="max-h-20 max-w-full object-contain"
                />
              </div>

              <div className="flex items-center justify-between gap-2 mt-auto pt-1">
                <span className="font-mono text-[10px] text-slate-400 truncate max-w-[170px]" dir="ltr">
                  {url}
                </span>
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 hover:bg-[#0F4C81] text-white text-[11px] font-semibold shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploading && activeSlot === slot.id ? '...' : ar ? 'رفع جديد' : 'Upload'}</span>
                  <input
                    type="file"
                    accept="image/png,image/svg+xml,image/webp"
                    className="sr-only"
                    disabled={uploading}
                    onChange={(e) => handleFileSelect(slot.id, e)}
                  />
                </label>
              </div>
            </div>
          );
        })}
      </div>

      {/* Rollback History */}
      <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111726] space-y-3">
        <div className="flex items-center gap-2 font-bold text-sm text-slate-950 dark:text-white">
          <History className="w-4 h-4 text-[#0F4C81] dark:text-blue-400" />
          <span>{ar ? 'سجل إصدارات الشعار وإمكانية الاستعادة' : 'Logo Version History & Rollback'}</span>
        </div>

        {(brand.history || []).length === 0 ? (
          <p className="text-slate-500 text-xs">
            {ar ? 'لا توجد نسخ سابقة مسجلة بعد.' : 'No previous logo versions recorded yet.'}
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-white/5">
            {brand.history.slice(0, 12).map((item) => (
              <div key={item.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10 flex items-center justify-center p-1 shrink-0">
                    <img src={item.url} alt={item.fileName} className="w-full h-full object-contain" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-white truncate">
                      {item.fileName}{' '}
                      <span className="font-mono text-[10px] text-blue-500 ms-1">[{item.slot}]</span>
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {item.note || ''} · {item.uploadedBy} · {item.uploadedAt.slice(0, 16).replace('T', ' ')}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={restoringId === item.id}
                  onClick={() => handleRestore(item.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{restoringId === item.id ? '...' : ar ? 'استعادة' : 'Restore'}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
