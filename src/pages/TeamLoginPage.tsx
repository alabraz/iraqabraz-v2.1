import React, { useEffect, useState } from 'react';
import { Loader2, Mail, Lock, QrCode, ArrowLeft, ArrowRight } from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { GoogleSignInButton } from '../components/auth/GoogleSignInButton';
import { QrAuthModal } from '../components/auth/QrAuthModal';
import { usePlatform, type TeamUserSession } from '../context/PlatformContext';
import { getSupabaseBrowserClient, isSupabaseBrowserConfigured } from '../lib/supabase';
import { RevealSection } from '../components/MotionPrimitives';

export const TeamLoginPage: React.FC = () => {
  const { lang, setTeamSession, navigate, showToast, teamToken } = usePlatform();
  const ar = lang === 'ar';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [forgotMode, setForgotMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  useEffect(() => {
    if (teamToken) navigate('/team/dashboard');
  }, [teamToken, navigate]);

  // Complete Google OAuth callback if returning to /team/login
  useEffect(() => {
    if (!isSupabaseBrowserConfigured()) return;
    let active = true;
    const checkOAuth = async () => {
      try {
        const supabase = getSupabaseBrowserClient();
        const { data } = await supabase.auth.getSession();
        const accessToken = data?.session?.access_token;
        if (!accessToken) return;
        const res = await fetch('/api/team/auth/google', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accessToken }),
        });
        const payload = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok) {
          setErrorMsg(payload?.error || (ar ? 'حساب Google غير مصرح له.' : 'Google account is not authorized.'));
          return;
        }
        setTeamSession(payload.token, payload.user as TeamUserSession, payload.expiresAt);
        navigate('/team/dashboard');
      } catch {
        // ignore passive callback errors
      }
    };
    void checkOAuth();
    return () => {
      active = false;
    };
  }, [ar, navigate, setTeamSession]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setBusy(true);
    try {
      if (forgotMode) {
        const res = await fetch('/api/team/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });
        if (!res.ok) {
          const p = await res.json().catch(() => ({}));
          throw new Error(p?.error || 'Could not send reset email.');
        }
        setResetSent(true);
        showToast(
          ar ? 'إن كان البريد مسجلاً، فقد أُرسل رابط إعادة التعيين.' : 'If registered, a reset link has been sent.',
          'success'
        );
      } else {
        const res = await fetch('/api/team/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            payload?.error || (ar ? 'بيانات الدخول غير صحيحة.' : 'Invalid email or password.')
          );
        }
        setTeamSession(payload.token, payload.user as TeamUserSession, payload.expiresAt);
        showToast(ar ? 'مرحباً بعودتك إلى بوابة الفريق.' : 'Welcome back.', 'success');
        navigate('/team/dashboard');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const ArrowIcon = ar ? ArrowLeft : ArrowRight;

  return (
    <div className="min-h-[82vh] bg-[#F8FAFC] flex items-center justify-center px-4 py-12">
      <RevealSection immediate className="w-full max-w-md">
        <div className="abraz-glass-panel rounded-3xl p-7 sm:p-8 space-y-6">
          <div className="text-center space-y-2.5">
            <div className="flex justify-center">
              <BrandMark size="lg" framed />
            </div>
            <h1 className="font-display text-2xl font-bold text-[#0F294A]">
              {ar ? 'بوابة حسابات الفريق' : 'Team Member Portal'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              {ar
                ? 'سجّل الدخول لإدارة ملفك الشخصي وبياناتك المصرّح بها.'
                : 'Sign in to manage your personal ABRAZ team profile.'}
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-[#DC2626]"
            >
              {errorMsg}
            </div>
          )}

          {forgotMode && resetSent && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700">
              {ar
                ? 'تم استلام الطلب. تحقق من بريدك الإلكتروني لمتابعة إعادة تعيين كلمة المرور.'
                : 'Check your email inbox for password reset instructions.'}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#0F294A]">
                {ar ? 'البريد الإلكتروني' : 'Email Address'}
              </label>
              <div className="relative flex items-center">
                <Mail className="w-4 h-4 text-slate-400 absolute start-3.5 pointer-events-none" />
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@iraqabraz.com"
                  className="w-full ps-10 pe-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#0F294A]"
                />
              </div>
            </div>

            {!forgotMode && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#0F294A]">
                  {ar ? 'كلمة المرور' : 'Password'}
                </label>
                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 text-slate-400 absolute start-3.5 pointer-events-none" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full ps-10 pe-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#0F294A]"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#0F4C81] text-white text-sm font-semibold transition-colors disabled:opacity-55"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              <span>
                {forgotMode
                  ? ar
                    ? 'إرسال رابط إعادة التعيين'
                    : 'Send Reset Link'
                  : ar
                  ? 'تسجيل الدخول'
                  : 'Sign In'}
              </span>
              {!busy && <ArrowIcon className="w-4 h-4" />}
            </button>
          </form>

          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                setForgotMode((v) => !v);
                setResetSent(false);
                setErrorMsg('');
              }}
              className="text-[#0F4C81] hover:underline font-medium"
            >
              {forgotMode
                ? ar
                  ? 'العودة لتسجيل الدخول'
                  : 'Back to sign in'
                : ar
                ? 'نسيت كلمة المرور؟'
                : 'Forgot password?'}
            </button>
          </div>

          {!forgotMode && (
            <>
              <div className="relative flex items-center justify-center">
                <span className="w-full border-t border-slate-200" />
                <span className="absolute bg-white px-3 text-[11px] text-slate-400">
                  {ar ? 'أو' : 'OR'}
                </span>
              </div>

              <div className="space-y-2.5">
                <GoogleSignInButton
                  label={ar ? 'المتابعة باستخدام Google' : 'Continue with Google'}
                  redirectTo={typeof window !== 'undefined' ? `${window.location.origin}/team/login` : undefined}
                  lang={lang}
                  onError={(m) => setErrorMsg(m)}
                  testId="team-google-login-btn"
                />

                <button
                  type="button"
                  onClick={() => setQrOpen(true)}
                  data-testid="team-qr-login-btn"
                  className="abraz-glass-pill w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-[#0F294A] hover:bg-white hover:border-[#0F4C81]/35 transition-all"
                >
                  <QrCode className="w-4 h-4 text-[#0F4C81]" />
                  <span>{ar ? 'تسجيل الدخول عبر QR من هاتفك' : 'Scan QR with your phone'}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </RevealSection>

      <QrAuthModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        lang={lang}
        onAuthenticated={({ redirectTo }) => {
          setQrOpen(false);
          navigate(redirectTo);
        }}
      />
    </div>
  );
};
