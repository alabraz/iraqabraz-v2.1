import React from 'react';
import { WifiOff, RefreshCw } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { usePlatform } from '../../context/PlatformContext';

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { lang } = usePlatform();
  const ar = lang === 'ar';

  if (isOnline) return null;

  return (
    <div
      role="status"
      data-testid="offline-banner"
      className="fixed top-16 inset-x-3 sm:inset-x-auto sm:top-20 sm:end-5 z-50 max-w-md rounded-2xl border border-amber-400/40 bg-[#1A1508]/95 text-amber-50 shadow-2xl backdrop-blur-md p-3.5 flex items-center gap-3"
    >
      <span className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
        <WifiOff className="w-4 h-4" />
      </span>
      <div className="min-w-0 flex-1 text-xs leading-relaxed">
        <div className="font-bold text-amber-200">
          {ar ? 'أنت غير متصل بالإنترنت' : 'You are offline'}
        </div>
        <div className="text-amber-100/80">
          {ar
            ? 'تحقق من اتصالك وحاول مرة أخرى. لن يتم إرسال الطلبات حتى يعود الاتصال.'
            : 'Check your connection and try again. Requests will not be submitted while offline.'}
        </div>
      </div>
      <button
        type="button"
        onClick={() => window.location.reload()}
        aria-label={ar ? 'إعادة المحاولة' : 'Retry'}
        className="p-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 shrink-0 transition-colors"
      >
        <RefreshCw className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
