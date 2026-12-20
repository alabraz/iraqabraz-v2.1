import React, { useState } from 'react';
import { Download, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { usePlatform } from '../../context/PlatformContext';
import { BrandMark } from '../BrandMark';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { lang } = usePlatform();
  const ar = lang === 'ar';
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Never show install CTA if already running in standalone mode
  if (isInstalled) return null;

  // Chromium / Android / Desktop native install prompt
  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        data-testid="pwa-install-btn"
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F4C81] dark:bg-blue-600 hover:bg-[#0C3D68] dark:hover:bg-blue-700 text-white font-semibold whitespace-nowrap shrink-0 transition-all active:scale-95 ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
        } ${className}`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{ar ? 'تثبيت التطبيق' : 'Install App'}</span>
      </button>
    );
  }

  // iOS Safari guided Add to Home Screen flow (WebKit does not fire beforeinstallprompt)
  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          data-testid="pwa-ios-install-btn"
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 text-slate-900 dark:text-white font-semibold whitespace-nowrap shrink-0 transition-all active:scale-95 ${
            compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
          } ${className}`}
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>{ar ? 'تثبيت على iOS' : 'Add to Home'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-3xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#111726] p-6 shadow-2xl space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <BrandMark size="md" framed />
                  <div>
                    <h3 className="text-base font-bold text-slate-950 dark:text-white">
                      {ar ? 'تثبيت تطبيق الأبرز' : 'Install ABRAZ App'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {ar ? 'على iPhone و iPad عبر Safari' : 'On iPhone & iPad via Safari'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={ar ? 'إغلاق' : 'Close'}
                  className="p-1.5 rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <ol className="space-y-3 text-sm text-slate-700 dark:text-slate-200">
                <li className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/70 dark:border-white/10">
                  <span className="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <Share className="w-4 h-4" />
                  </span>
                  <span>
                    {ar
                      ? 'اضغط على زر المشاركة (Share) أسفل متصفح Safari.'
                      : 'Tap the Share button in the Safari toolbar.'}
                  </span>
                </li>
                <li className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/70 dark:border-white/10">
                  <span className="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <PlusSquare className="w-4 h-4" />
                  </span>
                  <span>
                    {ar
                      ? 'اختر "إضافة إلى الشاشة الرئيسية" (Add to Home Screen).'
                      : 'Scroll down and tap "Add to Home Screen".'}
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-xl bg-[#0F4C81] dark:bg-blue-600 text-white text-sm font-semibold"
              >
                {ar ? 'فهمت' : 'Got it'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  // Unsupported browsers: render nothing rather than falsely claiming installability
  return null;
};
