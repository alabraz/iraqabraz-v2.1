import React, { useEffect, useRef, useState } from 'react';
import { Bell, Pause, Play, RotateCcw, Send, CornerDownLeft } from 'lucide-react';
import {
  CONTACT_SEQUENCE_DURATION,
  getContactSequenceState,
} from '../../utils/motionTimeline';
import { usePlatform } from '../../context/PlatformContext';

const KEY_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];

interface ContactMotionSceneProps {
  className?: string;
}

export const ContactMotionScene: React.FC<ContactMotionSceneProps> = ({
  className = '',
}) => {
  const { lang } = usePlatform();
  const ar = lang === 'ar';

  const [playing, setPlaying] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  const lastTimeRef = useRef<number | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      setReducedMotion(mq.matches);
      if (mq.matches) {
        setPlaying(false);
        setElapsed(5.0);
      }
    };
    apply();
    mq.addEventListener?.('change', apply);
    return () => mq.removeEventListener?.('change', apply);
  }, []);

  useEffect(() => {
    if (!playing || reducedMotion) {
      lastTimeRef.current = null;
      return;
    }

    let rafId = 0;
    const step = (now: number) => {
      if (lastTimeRef.current !== null) {
        const dt = Math.min(0.08, (now - lastTimeRef.current) / 1000);
        setElapsed((prev) => (prev + dt) % CONTACT_SEQUENCE_DURATION);
      }
      lastTimeRef.current = now;
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [playing, reducedMotion]);

  const s = getContactSequenceState(elapsed);

  const phaseLabel = (() => {
    switch (s.phase) {
      case 'toggle':
        return ar ? '١ · تحرير الكرة' : '1 · Toggle Release';
      case 'slider':
        return ar ? '٢ · سحب المؤشر إلى 100' : '2 · Slider to 100';
      case 'notifications':
        return ar ? '٣ · التنبيهات الذكية' : '3 · Smart Notifications';
      case 'expand_reply':
        return ar ? '٤ · فتح خانة الرد' : '4 · Expand Reply';
      case 'typing':
        return ar ? '٥ · كتابة "retry"' : '5 · Typing "retry"';
      case 'send':
        return ar ? '٦ · إرسال الرسالة' : '6 · Send Action';
      case 'pullback':
        return ar ? '٧ · عرض الواجهة الكاملة' : '7 · Full Interface View';
    }
  })();

  return (
    <div
      data-testid="contact-motion-scene"
      className={`rounded-3xl overflow-hidden border border-slate-200/80 dark:border-white/10 bg-[#080B12] shadow-2xl ${className}`}
    >
      {/* 16:9 Stage */}
      <div
        dir="ltr"
        className="relative aspect-video w-full overflow-hidden select-none"
        style={{
          backgroundColor: '#080B12',
          backgroundImage:
            'radial-gradient(rgba(148, 163, 184, 0.16) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      >
        {/* Subtle top ambient radial sheen */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 60% 45% at 50% 10%, rgba(59,130,246,0.14), transparent 70%)',
          }}
        />

        {/* Animated Camera Rig */}
        <div
          className="relative w-full h-full will-change-transform"
          style={{
            transform: `translate3d(${s.cameraX}%, ${s.cameraY}%, 0) scale(${s.cameraScale})`,
            opacity: s.loopFade,
            transformOrigin: '50% 50%',
          }}
        >
          {/* Toggle Control */}
          <div className="absolute left-[14%] top-[16%] flex items-center gap-3">
            <div
              className="relative w-24 h-12 rounded-full border border-white/12 p-1 transition-colors duration-200"
              style={{
                backgroundColor: s.toggleOn ? 'rgba(59,130,246,0.28)' : '#171B26',
                boxShadow: s.toggleOn
                  ? '0 0 28px rgba(59,130,246,0.35)'
                  : 'inset 0 2px 8px rgba(0,0,0,0.45)',
              }}
            >
              <span className="sr-only">Gravity toggle</span>
            </div>
            <div className="text-left">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                Gravity
              </div>
              <div className="text-xs sm:text-sm font-semibold text-white">
                {s.toggleOn ? 'Active' : 'Locked'}
              </div>
            </div>
          </div>

          {/* Slider Label (kept well above ball path at y=0.44 and clear of top-right notifications) */}
          <div className="absolute left-[20%] top-[32%] flex items-center gap-2.5 text-xs font-medium text-slate-300 pointer-events-none">
            <span>Signal Slider</span>
            <span className="font-mono tabular-nums text-white font-semibold px-1.5 py-0.5 rounded bg-white/10">
              {s.sliderValue}
            </span>
          </div>

          {/* Slider Track centered along y=0.44 to align with ball */}
          <div className="absolute left-[20%] right-[20%] top-[44%] -translate-y-1/2">
            <div className="relative h-3 rounded-full bg-[#191E29] border border-white/10 overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-blue-500 to-cyan-400"
                style={{ width: `${s.sliderValue}%` }}
              />
            </div>
          </div>

          {/* Animated White Physics Ball */}
          <div
            aria-hidden="true"
            className="absolute w-9 h-9 rounded-full bg-white shadow-[0_6px_26px_rgba(255,255,255,0.45)] border border-white/80 pointer-events-none will-change-transform"
            style={{
              left: `${s.ballX * 100}%`,
              top: `${s.ballY * 100}%`,
              transform: `translate(-50%, -50%) scale(${s.ballScale})`,
            }}
          />

          {/* Three Staggered Notifications */}
          <div className="absolute right-[5%] sm:right-[7%] top-[12%] flex flex-col gap-2 w-[42%] sm:w-[34%] max-w-[260px]">
            {s.notifications.map((notif) => (
              <div
                key={notif.id}
                data-testid={`contact-notif-${notif.id}`}
                className="flex items-start gap-2.5 px-3 py-2 rounded-2xl border border-white/12 bg-[#161B26]/95 shadow-lg will-change-transform"
                style={{
                  opacity: notif.progress,
                  transform: `translate3d(${(1 - notif.progress) * 18}px, ${(1 - notif.progress) * 6}px, 0) scale(${0.94 + notif.progress * 0.06})`,
                }}
              >
                <span className="mt-0.5 w-6 h-6 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                  <Bell className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0 leading-tight">
                  <div className="text-[11px] font-semibold text-white">
                    {notif.title}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-300 truncate">
                    {notif.body}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Reply Pill */}
          <div
            className="absolute left-1/2 top-[64%] -translate-x-1/2 -translate-y-1/2 flex items-center justify-between gap-2 px-3 rounded-full border border-white/15 bg-[#151A25]/95 shadow-xl overflow-hidden transition-[border-color]"
            style={{
              width: `${28 + s.replyExpanded * 34}%`,
              maxWidth: '460px',
              height: '44px',
              borderColor: s.sendActive
                ? 'rgba(59,130,246,0.9)'
                : 'rgba(255,255,255,0.14)',
              boxShadow: s.sentFlash > 0
                ? `0 0 ${24 + s.sentFlash * 20}px rgba(59,130,246,0.55)`
                : '0 14px 36px rgba(0,0,0,0.45)',
            }}
          >
            <div className="flex items-center gap-2 min-w-0 pl-1">
              <span className="text-xs font-medium text-slate-400 shrink-0">
                {s.replyExpanded > 0.3 ? 'Reply' : 'Reply…'}
              </span>
              {s.typedText && (
                <span
                  data-testid="contact-typed-text"
                  className="font-mono text-xs sm:text-sm font-semibold text-white tracking-wide"
                >
                  {s.typedText}
                  <span className="inline-block w-1.5 h-3.5 bg-blue-400 ml-0.5 align-middle opacity-80" />
                </span>
              )}
            </div>
            <div
              data-testid="contact-send-btn"
              className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors duration-150"
              style={{
                backgroundColor: s.sendActive ? '#3B82F6' : '#262E3F',
                color: '#FFFFFF',
                transform: s.sendActive ? 'scale(1.08)' : 'scale(1)',
              }}
            >
              <Send className="w-3.5 h-3.5" />
            </div>
          </div>

          {/* Minimal Charcoal Keyboard */}
          <div
            className="hidden sm:flex absolute left-1/2 bottom-[3.5%] flex-col items-center gap-1 px-3 py-2 rounded-2xl border border-white/10 bg-[#121620]/95 shadow-2xl will-change-transform"
            style={{
              opacity: Math.max(0.18, s.replyExpanded),
              transform: `translate(-50%, ${(1 - s.replyExpanded) * 26}px)`,
            }}
          >
            {KEY_ROWS.map((row, rowIdx) => (
              <div key={rowIdx} className="flex items-center gap-1">
                {row.map((key) => {
                  const active = s.activeKey === key;
                  return (
                    <span
                      key={key}
                      className="w-5 h-5 md:w-6 md:h-6 rounded-md flex items-center justify-center text-[10px] font-mono uppercase transition-all duration-75"
                      style={{
                        backgroundColor: active ? '#3B82F6' : '#1E2433',
                        color: active ? '#FFFFFF' : '#CBD5E1',
                        transform: active ? 'translateY(1px) scale(0.95)' : 'none',
                      }}
                    >
                      {key}
                    </span>
                  );
                })}
                {rowIdx === 2 && (
                  <span
                    className="h-5 md:h-6 px-2 rounded-md flex items-center justify-center text-[10px] font-medium transition-all duration-75"
                    style={{
                      backgroundColor: s.returnPressed ? '#3B82F6' : '#252C3D',
                      color: '#FFFFFF',
                      transform: s.returnPressed ? 'translateY(1px) scale(0.96)' : 'none',
                    }}
                  >
                    <CornerDownLeft className="w-3 h-3" />
                  </span>
                )}
              </div>
            ))}
          </div>

          {/* Animated Cursor Pointer */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute will-change-transform"
            style={{
              left: `${s.cursorX * 100}%`,
              top: `${s.cursorY * 100}%`,
              transform: `translate(-4px, -4px) scale(${s.cursorPressed ? 0.85 : 1})`,
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M4 3L19 12L11.5 13.8L8.2 21L4 3Z"
                fill="#FFFFFF"
                stroke="#0F172A"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      </div>

      {/* Clean Minimal Scrubber Bar */}
      <div className="px-4 py-3 bg-[#0C101A] border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? (ar ? 'إيقاف العرض' : 'Pause') : (ar ? 'تشغيل العرض' : 'Play')}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 transition-colors"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setElapsed(0)}
            aria-label={ar ? 'إعادة التشغيل' : 'Restart'}
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white flex items-center justify-center shrink-0 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <span className="font-medium text-white truncate">{phaseLabel}</span>
        </div>

        <div className="flex items-center gap-3 flex-1 min-w-[160px] max-w-xs">
          <input
            type="range"
            min={0}
            max={CONTACT_SEQUENCE_DURATION}
            step={0.05}
            value={elapsed}
            aria-label={ar ? 'الجدول الزمني للعرض التفاعلي' : 'Motion timeline scrubber'}
            onChange={(e) => {
              setPlaying(false);
              setElapsed(Number(e.target.value));
            }}
            className="w-full accent-blue-500 cursor-pointer"
          />
          <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
            {elapsed.toFixed(1)}s / {CONTACT_SEQUENCE_DURATION}s
          </span>
        </div>
      </div>
    </div>
  );
};
