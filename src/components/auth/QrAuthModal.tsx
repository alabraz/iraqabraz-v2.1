import React, { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  X,
  XCircle,
} from 'lucide-react';
import { GlassModal } from '../MotionPrimitives';
import { BrandMark } from '../BrandMark';
import { usePlatform } from '../../context/PlatformContext';
import type { AdminUserSession, TeamUserSession } from '../../context/PlatformContext';

type QrStatus =
  | 'waiting'
  | 'scanned'
  | 'authenticating'
  | 'approved'
  | 'expired'
  | 'rejected'
  | 'error'
  | 'consumed';

interface QrAuthModalProps {
  open: boolean;
  onClose: () => void;
  lang?: 'ar' | 'en';
  onAuthenticated?: (result: {
    role: 'super_admin' | 'team_member';
    redirectTo: string;
  }) => void;
}

const STATUS_COPY: Record<QrStatus, { ar: string; en: string; tone: string }> = {
  waiting: {
    ar: 'بانتظار مسح الرمز...',
    en: 'Waiting for scan...',
    tone: 'text-slate-600 bg-slate-100 border-slate-200',
  },
  scanned: {
    ar: 'تم مسح الرمز بنجاح — أكمل من هاتفك',
    en: 'QR scanned — continue on your phone',
    tone: 'text-[#0F4C81] bg-blue-50 border-blue-200',
  },
  authenticating: {
    ar: 'جارٍ التحقق عبر Google...',
    en: 'Authenticating with Google...',
    tone: 'text-[#2563EB] bg-blue-50 border-blue-200',
  },
  approved: {
    ar: 'تمت الموافقة! جارٍ فتح الحساب...',
    en: 'Approved! Opening your workspace...',
    tone: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  },
  expired: {
    ar: 'انتهت صلاحية الرمز — جارٍ التجديد',
    en: 'QR expired — refreshing',
    tone: 'text-amber-700 bg-amber-50 border-amber-200',
  },
  rejected: {
    ar: 'تم رفض أو إلغاء تسجيل الدخول',
    en: 'Sign-in was rejected or cancelled',
    tone: 'text-[#DC2626] bg-red-50 border-red-200',
  },
  error: {
    ar: 'حدث خطأ أثناء التحقق',
    en: 'Verification error occurred',
    tone: 'text-[#DC2626] bg-red-50 border-red-200',
  },
  consumed: {
    ar: 'تم إكمال تسجيل الدخول',
    en: 'Sign-in completed',
    tone: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  },
};

export const QrAuthModal: React.FC<QrAuthModalProps> = ({
  open,
  onClose,
  lang = 'ar',
  onAuthenticated,
}) => {
  const ar = lang === 'ar';
  const { setAuthSession, setTeamSession, navigate, showToast } = usePlatform();

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [desktopSecret, setDesktopSecret] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [status, setStatus] = useState<QrStatus>('waiting');
  const [remainingSeconds, setRemainingSeconds] = useState<number>(120);
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const exchangingRef = useRef(false);
  const activeSessionRef = useRef<{ id: string; secret: string } | null>(null);

  const cancelActiveSession = useCallback(async () => {
    const cur = activeSessionRef.current;
    if (!cur) return;
    activeSessionRef.current = null;
    try {
      await fetch('/api/auth/qr/cancel', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-qr-secret': cur.secret,
        },
        body: JSON.stringify({ sessionId: cur.id }),
      });
    } catch {
      // ignore network error on cleanup
    }
  }, []);

  const createNewQrSession = useCallback(async () => {
    setCreating(true);
    setErrorMsg(null);
    exchangingRef.current = false;

    try {
      await cancelActiveSession();
      const res = await fetch('/api/auth/qr/create', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.sessionId || !data?.qrUrl || !data?.desktopSecret) {
        throw new Error(data?.error || 'Could not initialize QR sign-in session.');
      }

      const dataUrl = await QRCode.toDataURL(data.qrUrl, {
        width: 248,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#0F294A',
          light: '#FFFFFF',
        },
      });

      activeSessionRef.current = { id: data.sessionId, secret: data.desktopSecret };
      setSessionId(data.sessionId);
      setDesktopSecret(data.desktopSecret);
      setQrDataUrl(dataUrl);
      setStatus('waiting');
      setRemainingSeconds(Number(data.ttlSeconds) || 120);
    } catch (err) {
      setStatus('error');
      setErrorMsg(
        err instanceof Error
          ? err.message
          : ar
          ? 'تعذر إنشاء رمز QR حالياً.'
          : 'Unable to create QR code right now.'
      );
    } finally {
      setCreating(false);
    }
  }, [ar, cancelActiveSession]);

  // Create session when modal opens; cancel when modal closes
  useEffect(() => {
    if (!open) {
      void cancelActiveSession();
      setSessionId(null);
      setDesktopSecret(null);
      setQrDataUrl('');
      setStatus('waiting');
      setErrorMsg(null);
      return;
    }
    void createNewQrSession();
    return () => {
      void cancelActiveSession();
    };
  }, [open, createNewQrSession, cancelActiveSession]);

  // Local 1s countdown clock
  useEffect(() => {
    if (!open || !sessionId || status === 'approved' || status === 'consumed' || status === 'rejected') {
      return;
    }
    const tick = window.setInterval(() => {
      setRemainingSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(tick);
  }, [open, sessionId, status]);

  // Poll session status every 1.6s
  useEffect(() => {
    if (!open || !sessionId || !desktopSecret) return;
    if (status === 'consumed' || status === 'rejected' || status === 'error') return;

    const timer = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/auth/qr/status?sid=${encodeURIComponent(sessionId)}`, {
          headers: { 'x-qr-secret': desktopSecret },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (res.status === 404) {
            setStatus('expired');
          }
          return;
        }
        const nextStatus = (data.status || 'waiting') as QrStatus;
        setStatus(nextStatus);
        if (typeof data.remainingSeconds === 'number') {
          setRemainingSeconds(data.remainingSeconds);
        }
        if (data.errorMessage) {
          setErrorMsg(data.errorMessage);
        }

        // Auto-refresh seamlessly when expired
        if (nextStatus === 'expired') {
          window.setTimeout(() => {
            void createNewQrSession();
          }, 900);
          return;
        }

        // Atomic single-use exchange once approved on phone
        if (nextStatus === 'approved' && data.exchangeReady && !exchangingRef.current) {
          exchangingRef.current = true;
          const exRes = await fetch('/api/auth/qr/exchange', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-qr-secret': desktopSecret,
            },
            body: JSON.stringify({ sessionId, desktopSecret }),
          });
          const exData = await exRes.json().catch(() => ({}));
          if (!exRes.ok) {
            exchangingRef.current = false;
            setStatus('error');
            setErrorMsg(exData?.error || 'Could not complete QR sign-in.');
            return;
          }

          activeSessionRef.current = null;
          setStatus('consumed');

          if (exData.role === 'super_admin') {
            setAuthSession(exData.token, exData.user as AdminUserSession, exData.expiresAt);
          } else {
            setTeamSession(exData.token, exData.user as TeamUserSession, exData.expiresAt);
          }

          showToast(
            ar ? 'تم تسجيل الدخول بنجاح عبر رمز QR.' : 'Signed in successfully via QR code.',
            'success'
          );

          const redirectTo = typeof exData.redirectTo === 'string' ? exData.redirectTo : '/';
          if (onAuthenticated) {
            onAuthenticated({ role: exData.role, redirectTo });
          } else {
            onClose();
            navigate(redirectTo);
          }
        }
      } catch {
        // transient network hiccup; keep polling
      }
    }, 1600);

    return () => window.clearInterval(timer);
  }, [
    open,
    sessionId,
    desktopSecret,
    status,
    ar,
    createNewQrSession,
    setAuthSession,
    setTeamSession,
    showToast,
    navigate,
    onAuthenticated,
    onClose,
  ]);

  const handleCancel = async () => {
    await cancelActiveSession();
    onClose();
  };

  const statusMeta = STATUS_COPY[status] || STATUS_COPY.waiting;
  const formattedTime = `${Math.floor(remainingSeconds / 60)}:${String(remainingSeconds % 60).padStart(2, '0')}`;

  return (
    <GlassModal
      open={open}
      onClose={handleCancel}
      title={ar ? 'تسجيل الدخول عبر رمز QR' : 'QR Sign-In'}
      maxWidthClass="max-w-sm"
      testId="qr-auth-modal"
    >
      <div className="p-6 space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BrandMark size="sm" framed />
            <div>
              <h2 className="text-base font-bold text-[#0F294A] leading-tight">
                {ar ? 'تسجيل الدخول بالهاتف' : 'Sign in with Phone'}
              </h2>
              <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0F4C81]" />
                <span>{ar ? 'تحقق آمن عبر Google' : 'Verified Google Handoff'}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            aria-label={ar ? 'إغلاق' : 'Close'}
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#0F294A] hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Instruction */}
        <p className="text-sm text-center font-medium text-[#0F294A]">
          {ar
            ? 'امسح الرمز باستخدام هاتفك لإكمال تسجيل الدخول'
            : 'Scan this code with your phone to complete sign-in'}
        </p>

        {/* QR Code Frame */}
        <div className="flex flex-col items-center justify-center">
          <div className="relative p-4 rounded-2xl border border-slate-200 bg-white shadow-sm">
            {creating ? (
              <div className="w-[216px] h-[216px] flex flex-col items-center justify-center gap-2 text-slate-400">
                <Loader2 className="w-7 h-7 animate-spin text-[#2563EB]" />
                <span className="text-xs">{ar ? 'جارٍ إنشاء الرمز...' : 'Generating QR...'}</span>
              </div>
            ) : qrDataUrl ? (
              <motion.img
                key={sessionId}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                src={qrDataUrl}
                alt={ar ? 'رمز QR لتسجيل الدخول' : 'Sign-in QR code'}
                className={`w-[216px] h-[216px] object-contain transition-opacity ${
                  status === 'expired' || status === 'rejected' ? 'opacity-25 blur-[2px]' : 'opacity-100'
                }`}
              />
            ) : (
              <div className="w-[216px] h-[216px] flex flex-col items-center justify-center gap-2 text-slate-400">
                <QrCode className="w-10 h-10" />
                <span className="text-xs text-center px-4">
                  {errorMsg || (ar ? 'تعذر تحميل الرمز' : 'QR unavailable')}
                </span>
              </div>
            )}

            {(status === 'approved' || status === 'consumed') && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/85 rounded-2xl">
                <CheckCircle2 className="w-14 h-14 text-emerald-600" />
              </div>
            )}

            {status === 'rejected' && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/80 rounded-2xl">
                <XCircle className="w-12 h-12 text-[#DC2626]" />
              </div>
            )}
          </div>
        </div>

        {/* Status & Countdown */}
        <div className="flex flex-col items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${statusMeta.tone}`}
          >
            {(status === 'waiting' || status === 'authenticating') && (
              <Loader2 className="w-3 h-3 animate-spin" />
            )}
            {status === 'scanned' && <Smartphone className="w-3 h-3" />}
            <span>{ar ? statusMeta.ar : statusMeta.en}</span>
          </span>

          {errorMsg && status === 'error' && (
            <p className="text-xs text-[#DC2626] text-center">{errorMsg}</p>
          )}

          <div className="text-xs text-slate-500 font-mono tabular-nums">
            {ar ? 'ينتهي خلال' : 'Expires in'}: {formattedTime}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => void createNewQrSession()}
            disabled={creating}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F294A] transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${creating ? 'animate-spin' : ''}`} />
            <span>{ar ? 'تحديث الرمز' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={handleCancel}
            className="flex-1 inline-flex items-center justify-center px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition-colors"
          >
            {ar ? 'إلغاء' : 'Cancel'}
          </button>
        </div>
      </div>
    </GlassModal>
  );
};
