import React, { useEffect, useRef, useState } from 'react';
import {
  Compass,
  BarChart3,
  Map,
  Boxes,
  Rocket,
  TrendingUp,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import { getHowWeWorkScrollState } from '../../utils/motionTimeline';
import { HowWeWork3DScene } from './HowWeWork3DScene';

const SCROLL_STAGES = [
  {
    id: 'discover',
    num: '01',
    icon: Compass,
    titleAr: 'Discover · الاكتشاف',
    titleEn: '01 – Discover',
    textAr: 'نبدأ بفهم احتياجاتك.',
    textEn: 'We start by understanding your goals and business reality.',
    modulesAr: ['فهم الرؤية والأهداف', 'تحديد التحديات الحالية'],
    modulesEn: ['Goals & Vision', 'Challenge Mapping'],
  },
  {
    id: 'analyze',
    num: '02',
    icon: BarChart3,
    titleAr: 'Analyze · التحليل',
    titleEn: '02 – Analyze',
    textAr: 'نحلل احتياجات مشروعك ونحدد فرص التطوير.',
    textEn: 'We analyze project needs and pinpoint high-impact growth opportunities.',
    modulesAr: ['مؤشرات الأداء والبيانات', 'فرص التحسين التشغيلي'],
    modulesEn: ['Data & KPI Analysis', 'Operational Opportunities'],
  },
  {
    id: 'plan',
    num: '03',
    icon: Map,
    titleAr: 'Plan · التخطيط',
    titleEn: '03 – Plan',
    textAr: 'نضع خطة واضحة قابلة للتنفيذ.',
    textEn: 'We craft a clear, actionable strategic roadmap.',
    modulesAr: ['خارطة طريق مرحلية', 'مؤشرات تنفيذ واضحة'],
    modulesEn: ['Phased Roadmap', 'Clear Deliverables'],
  },
  {
    id: 'build',
    num: '04',
    icon: Boxes,
    titleAr: 'Build · البناء',
    titleEn: '04 – Build',
    textAr: 'نحوّل الخطط إلى حلول عملية.',
    textEn: 'We turn strategy into reliable, scalable digital solutions.',
    modulesAr: [
      'ERP & CRM',
      'أنظمة الأعمال',
      'المواقع والتطبيقات',
      'الأتمتة',
      'الحلول الرقمية',
    ],
    modulesEn: [
      'ERP & CRM',
      'Business Systems',
      'Websites & Applications',
      'Automation',
      'Digital Solutions',
    ],
  },
  {
    id: 'launch',
    num: '05',
    icon: Rocket,
    titleAr: 'Launch · الإطلاق',
    titleEn: '05 – Launch',
    textAr: 'نطلق الحل ونبدأ مرحلة التشغيل.',
    textEn: 'We launch the unified solution and begin smooth operations.',
    modulesAr: ['تشغيل متكامل', 'توثيق وتدريب الفريق'],
    modulesEn: ['Unified Go-Live', 'Onboarding & Docs'],
  },
  {
    id: 'grow',
    num: '06',
    icon: TrendingUp,
    titleAr: 'Grow · النمو',
    titleEn: '06 – Grow',
    textAr: 'نستمر معك في التحسين والنمو.',
    textEn: 'We stay beside you to continuously optimize and scale.',
    modulesAr: ['تطوير مستمر', 'توسّع رقمي مستدام'],
    modulesEn: ['Continuous Optimization', 'Connected Ecosystem'],
  },
];

export const HowWeWorkShowcase: React.FC = () => {
  const { lang } = usePlatform();
  const ar = lang === 'ar';

  const trackRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<number>(0);

  const [progress, setProgress] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReducedMotion(mq.matches);
    apply();
    mq.addEventListener?.('change', apply);
    return () => mq.removeEventListener?.('change', apply);
  }, []);

  // Forward & backward scroll synchronization
  useEffect(() => {
    if (reducedMotion) return;
    let ticking = false;

    const updateFromScroll = () => {
      ticking = false;
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const scrollable = Math.max(1, track.offsetHeight - window.innerHeight);
      const raw = Math.max(0, Math.min(1, -rect.top / scrollable));
      progressRef.current = raw;
      setProgress(raw);
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateFromScroll);
      }
    };

    updateFromScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [reducedMotion]);

  const jumpToStage = (idx: number) => {
    const targetProgress = (idx + 0.35) / SCROLL_STAGES.length;
    progressRef.current = targetProgress;
    setProgress(targetProgress);

    const track = trackRef.current;
    if (track && !reducedMotion) {
      const scrollable = Math.max(1, track.offsetHeight - window.innerHeight);
      const top = track.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({
        top: top + scrollable * targetProgress,
        behavior: 'smooth',
      });
    }
  };

  const state = getHowWeWorkScrollState(progress);
  const activeStage = SCROLL_STAGES[state.stageIndex];
  const ActiveIcon = activeStage.icon;

  return (
    <section
      data-testid="how-we-work-section"
      className="relative bg-[#070B14] border-y border-white/10"
    >
      {/* Scroll-Driven Sticky Container (desktop & mobile) */}
      <div
        ref={trackRef}
        className={reducedMotion ? 'py-16 px-4' : 'relative h-[260vh] lg:h-[310vh]'}
      >
        <div
          className={
            reducedMotion
              ? 'max-w-6xl mx-auto rounded-3xl overflow-hidden border border-white/10 bg-[#070B14]'
              : 'sticky top-14 lg:top-16 h-[calc(100svh-3.5rem)] lg:h-[calc(100vh-4rem)] w-full overflow-hidden flex flex-col'
          }
        >
          {/* Minimal Top Title Bar (solid subtle gradient, no backdrop-filter over WebGL) */}
          <div className="relative z-10 px-4 sm:px-6 lg:px-10 pt-5 pb-3 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-b from-[#070B14] via-[#070B14]/88 to-transparent">
            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-blue-400">
                {ar ? 'تجربة ثلاثية الأبعاد تفاعلية' : 'Interactive 3D Scroll Journey'}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                {ar ? 'طريقة عملنا | How We Work' : 'How We Work | طريقة عملنا'}
              </h2>
            </div>

            <div dir="ltr" className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-300">
              <span>{activeStage.num} / 06</span>
              <span className="w-20 sm:w-28 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <span
                  className="block h-full rounded-full bg-blue-500 transition-all duration-150"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </span>
            </div>
          </div>

          {/* Unobstructed 3D Center Viewport */}
          <div className="relative flex-1 min-h-[260px] w-full">
            {reducedMotion ? (
              <div className="w-full h-72 flex items-center justify-center bg-gradient-to-b from-[#0B1221] to-[#070B14]">
                <img
                  src="/assets/brand/abraz-mark-dark-v2.png"
                  alt="ABRAZ"
                  className="w-28 h-28 object-contain"
                />
              </div>
            ) : (
              <HowWeWork3DScene progressRef={progressRef} />
            )}
          </div>

          {/* Collapsible Bottom Control Dock (Zero backdrop-filter over WebGL, keeps center 100% open & clears mobile bottom nav) */}
          <div className="relative z-10 px-3 sm:px-6 pb-[calc(5.1rem+env(safe-area-inset-bottom,0px))] lg:pb-5 pt-2 bg-gradient-to-t from-[#070B14] via-[#070B14]/92 to-transparent">
            <div className="max-w-5xl mx-auto">
              <div className="flex justify-center mb-2">
                <button
                  type="button"
                  onClick={() => setDockOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111827] border border-white/15 text-[11px] font-medium text-slate-200 hover:bg-[#1E293B] transition-colors"
                >
                  {dockOpen ? (
                    <>
                      <ChevronDown className="w-3.5 h-3.5" />
                      <span>{ar ? 'إخفاء المراحل' : 'Hide Stages'}</span>
                    </>
                  ) : (
                    <>
                      <ChevronUp className="w-3.5 h-3.5" />
                      <span>{ar ? 'إظهار المراحل' : 'Show Stages'}</span>
                    </>
                  )}
                </button>
              </div>

              {dockOpen && (
                <div className="rounded-2xl sm:rounded-3xl border border-white/12 bg-[#0D1322] p-4 sm:p-5 shadow-2xl space-y-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                      <span className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                        <ActiveIcon className="w-5 h-5" />
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-mono text-blue-400">
                          {ar ? activeStage.titleAr : activeStage.titleEn}
                        </div>
                        <p className="text-sm sm:text-base font-semibold text-white">
                          {ar ? activeStage.textAr : activeStage.textEn}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                      {(ar ? activeStage.modulesAr : activeStage.modulesEn).map((mod) => (
                        <span
                          key={mod}
                          className="px-2.5 py-1 rounded-lg bg-white/8 border border-white/10 text-[11px] font-medium text-slate-200 whitespace-nowrap"
                        >
                          {mod}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Stage Jump Pills */}
                  <div dir="ltr" className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                    {SCROLL_STAGES.map((stage, idx) => {
                      const active = idx === state.stageIndex;
                      return (
                        <button
                          key={stage.id}
                          type="button"
                          onClick={() => jumpToStage(idx)}
                          data-testid={`how-stage-${idx + 1}`}
                          className={`inline-flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl text-center text-[11px] font-semibold transition-all border ${
                            active
                              ? 'bg-blue-600 border-blue-400/50 text-white'
                              : 'bg-white/5 border-white/8 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <span className="font-mono opacity-80">{stage.num}</span>
                          <span className="hidden sm:inline">
                            {stage.id.charAt(0).toUpperCase() + stage.id.slice(1)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
