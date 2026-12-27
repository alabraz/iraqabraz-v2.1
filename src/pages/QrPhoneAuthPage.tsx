import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, ShieldCheck, Smartphone, XCircle } from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { GoogleSignInButton } from '../components/auth/GoogleSignInButton';
import { getSupabaseBrowserClient, isSupabaseBrowserConfigured } from '../lib/supabase';
import { usePlatform } from '../context/PlatformContext';

/**
 * Mobile-first QR verification landing page (/auth/qr?sid=...&t=...).
 * Never receives or embeds desktop session tokens; verifies Google identity via Supabase Auth
 * and posts ONLY to /api/auth/qr/approve for server-side validation and single-use exchange.
 */
export const QrPhoneAuthPage: React.FC = () => {
  const { lang, navigate } = usePlatform();
  const ar = lang === 'ar';

  const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
  const sid = params.get('sid') || '';
  const scanToken = params.get('t') || '';

  const [state, setState] = useState<'loading' | 'ready' | 'approving' | 'approved' | 'rejected' | 'error'>('loading');
  const [message, setMessage] = useState<string>('');
  const [approvedName, setApprovedName] = useState<string>('');

  // Notify desktop that QR was scanned + detect returning Google OAuth session
  useEffect(() => {
    if (!sid || !scanToken) {
      setState('error');
      setMessage(ar ? 'رابط رمز QR غير مكتمل أو غير صالح.' : 'Invalid or incomplete QR link.');
      return;
    }

    let cancelled = false;

    const run = async () => {
      try {
        const scanRes = await fetch('/api/auth/qr/scan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sid, t: scanToken }),
        });
        const scanData = await scanRes.json().catch(() => ({}));
        if (!scanRes.ok) {
          if (!cancelled) {
            setState('error');
            setMessage(
              scanData?.error || (ar ? 'انتهت صلاحية رمز QR.' : 'QR session expired or invalid.')
            );
          }
          return;
        }

        // If user just returned from Google OAuth, automatically approve with the verified Supabase access token
        if (isSupabaseBrowserConfigured()) {
          const supabase = getSupabaseBrowserClient();
          const { data } = await supabase.auth.getSession();
          const accessToken = data?.session?.access_token;
          if (accessToken) {
            if (!cancelled) setState('approving');
            await fetch('/api/auth/qr/authenticating', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ sid, t: scanToken }),
            }).catch(() => {});

            const appRes = await fetch('/api/auth/qr/approve', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ sid, t: scanToken, accessToken }),
            });
            const appData = await appRes.json().catch(() => ({}));
            if (!appRes.ok) {
              if (!cancelled) {
                setState(appRes.status === 403 ? 'rejected' : 'error');
                setMessage(
                  appData?.error ||
                    (ar ? 'هذا الحساب غير مصرح له بالدخول.' : 'This account is not authorized.')
                );
              }
              return;
            }
            if (!cancelled) {
              setApprovedName(appData.displayName || '');
              setState('approved');
            }
            return;
          }
        }

        if (!cancelled) setState('ready');
      } catch {
        if (!cancelled) {
          setState('error');
          setMessage(ar ? 'تعذر الاتصال بالخادم.' : 'Unable to reach server.');
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [sid, scanToken, ar]);

  const handleReject = async () => {
    setState('rejected');
    try {
      await fetch('/api/auth/qr/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sid, t: scanToken }),
      });
    } catch {
      // ignore
    }
    setMessage(ar ? 'تم رفض طلب تسجيل الدخول.' : 'Sign-in request rejected.');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
      <div className="abraz-glass-panel w-full max-w-sm rounded-3xl p-7 text-center space-y-5">
        <div className="flex flex-col items-center gap-3">
          <BrandMark size="lg" framed />
          <div className="space-y-1">
            <h1 className="font-display text-xl font-bold text-[#0F294A]">
              {ar ? 'تأكيد تسجيل الدخول' : 'Confirm Sign-In'}
            </h1>
            <p className="text-xs text-slate-500 flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0F4C81]" />
              <span>ABRAZ · {ar ? 'مصادقة آمنة عبر QR' : 'Secure QR Auth'}</span>
            </p>
          </div>
        </div>

        {(state === 'loading' || state === 'approving') && (
          <div className="py-6 flex flex-col items-center gap-3 text-slate-600">
            <Loader2 className="w-8 h-8 animate-spin text-[#2563EB]" />
            <p className="text-sm font-medium">
              {state === 'approving'
                ? ar
                  ? 'جارٍ التحقق من حساب Google واعتماد الجلسة...'
                  : 'Verifying Google account & approving session...'
                : ar
                ? 'جارٍ تجهيز الجلسة...'
                : 'Preparing verification...'}
            </p>
          </div>
        )}

        {state === 'ready' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200/80 text-xs text-[#0F294A] flex items-start gap-2.5 text-start">
              <Smartphone className="w-4 h-4 text-[#0F4C81] shrink-0 mt-0.5" />
              <span>
                {ar
                  ? 'أنت توافق على تسجيل الدخول في شاشة الكمبيوتر المرتبطة بهذا الرمز. أكمل باستخدام حساب Google المصرح به.'
                  : 'You are approving sign-in on the desktop browser that displayed this QR code.'}
              </span>
            </div>

            {message && <p className="text-xs text-[#DC2626]">{message}</p>}

            <GoogleSignInButton
              label={ar ? 'المتابعة باستخدام Google' : 'Continue with Google'}
              redirectTo={typeof window !== 'undefined' ? window.location.href : undefined}
              lang={lang}
              onError={(msg) => setMessage(msg)}
              testId="qr-phone-google-btn"
            />

            <button
              type="button"
              onClick={handleReject}
              className="w-full py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-[#DC2626] hover:bg-red-50 transition-colors"
            >
              {ar ? 'رفض وإلغاء الطلب' : 'Reject & Cancel'}
            </button>
          </div>
        )}

        {state === 'approved' && (
          <div className="py-4 space-y-3">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h2 className="text-base font-bold text-[#0F294A]">
              {ar ? 'تم اعتماد تسجيل الدخول بنجاح' : 'Sign-In Approved'}
            </h2>
            <p className="text-xs text-slate-600">
              {approvedName ? `${approvedName} · ` : ''}
              {ar
                ? 'يمكنك الآن العودة إلى شاشة الكمبيوتر والعمل مباشرة.'
                : 'You can now return to your desktop browser.'}
            </p>
          </div>
        )}

        {(state === 'rejected' || state === 'error') && (
          <div className="py-4 space-y-3">
            <XCircle className="w-12 h-12 text-[#DC2626] mx-auto" />
            <p className="text-sm font-medium text-[#0F294A]">{message}</p>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-5 py-2 rounded-xl bg-[#0F294A] text-white text-xs font-semibold"
            >
              {ar ? 'العودة للرئيسية' : 'Back to Home'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
