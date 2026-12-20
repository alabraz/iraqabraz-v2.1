import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react';
import type { TeamMember } from '../../types/platform';
import { usePlatform } from '../../context/PlatformContext';
import {
  TEAM_SHOWCASE_DURATION,
  getTeamShowcaseState,
} from '../../utils/motionTimeline';
import { MediaImage } from '../MediaImage';

interface TeamMotionShowcaseProps {
  members: TeamMember[];
  compact?: boolean;
}

export const TeamMotionShowcase: React.FC<TeamMotionShowcaseProps> = ({
  members,
  compact = false,
}) => {
  const { lang, navigate } = usePlatform();
  const ar = lang === 'ar';
  const ArrowIcon = ar ? ArrowLeft : ArrowRight;

  const validMembers = members.filter((m) => m.status === 'published');
  const [playing, setPlaying] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [manualIndex, setManualIndex] = useState<number | null>(null);
  const lastRef = useRef<number | null>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPlaying(false);
    }
  }, []);

  useEffect(() => {
    if (!playing || validMembers.length <= 1) {
      lastRef.current = null;
      return;
    }
    let raf = 0;
    const tick = (now: number) => {
      if (lastRef.current !== null) {
        const dt = Math.min(0.08, (now - lastRef.current) / 1000);
        setElapsed((prev) => (prev + dt) % TEAM_SHOWCASE_DURATION);
      }
      lastRef.current = now;
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [playing, validMembers.length]);

  if (validMembers.length === 0) return null;

  const state = getTeamShowcaseState(elapsed, validMembers.length);
  const activeIdx = manualIndex !== null && manualIndex < validMembers.length ? manualIndex : state.activeIndex;
  const activeMember = validMembers[activeIdx] || validMembers[0];

  const handleSelect = (idx: number) => {
    setManualIndex(idx);
    setPlaying(false);
    setElapsed((idx / validMembers.length) * TEAM_SHOWCASE_DURATION + 0.05);
  };

  return (
    <div
      data-testid="team-motion-showcase"
      className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white/90 dark:bg-[#101624]/95 backdrop-blur-md shadow-sm overflow-hidden"
    >
      <div className={`grid grid-cols-1 lg:grid-cols-12 ${compact ? 'min-h-[290px]' : 'min-h-[340px]'}`}>
        {/* Visual Portrait Panel */}
        <div className="lg:col-span-5 relative bg-gradient-to-br from-[#0A0F1A] via-[#0F2744] to-[#0B1220] p-6 sm:p-8 flex items-center justify-center overflow-hidden">
          <div className="relative w-44 h-44 sm:w-52 sm:h-52 rounded-3xl overflow-hidden border border-white/20 shadow-2xl">
            <MediaImage
              src={activeMember.photoUrl}
              alt={ar ? activeMember.nameAr : activeMember.nameEn}
              className="w-full h-full object-cover object-top transition-transform duration-500"
            />
          </div>
          <div className="absolute bottom-4 inset-x-4 flex items-center justify-between text-[11px] font-mono text-slate-300/90 tabular-nums">
            <span>{String(activeIdx + 1).padStart(2, '0')} / {String(validMembers.length).padStart(2, '0')}</span>
            <button
              type="button"
              onClick={() => {
                setManualIndex(null);
                setPlaying((p) => !p);
              }}
              aria-label={playing ? (ar ? 'إيقاف مؤقت' : 'Pause') : (ar ? 'تشغيل' : 'Play')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/12 hover:bg-white/20 text-white transition-colors"
            >
              {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>{playing ? (ar ? 'إيقاف' : 'Pause') : (ar ? 'تشغيل' : 'Play')}</span>
            </button>
          </div>
        </div>

        {/* Profile Showcase Info */}
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81] dark:text-blue-400">
                {activeMember.department || (ar ? 'فريق الأبرز' : 'ABRAZ Team')}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                {elapsed.toFixed(1)}s / {TEAM_SHOWCASE_DURATION}s
              </span>
            </div>

            <h3 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white">
              {ar ? activeMember.nameAr : activeMember.nameEn}
            </h3>
            <p className="text-sm font-medium text-[#0F4C81] dark:text-blue-300">
              {ar ? activeMember.titleAr : activeMember.titleEn}
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
              {ar ? activeMember.shortDescAr : activeMember.shortDescEn}
            </p>
          </div>

          <div className="space-y-4">
            {/* Progress selector across real members */}
            <div className="flex flex-wrap items-center gap-2">
              {validMembers.map((member, idx) => {
                const isSelected = idx === activeIdx;
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => handleSelect(idx)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                      isSelected
                        ? 'bg-[#0F4C81] dark:bg-blue-600 text-white shadow-sm'
                        : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'
                    }`}
                  >
                    {ar ? member.nameAr.split(' ').slice(0, 2).join(' ') : member.nameEn.split(' ').slice(0, 2).join(' ')}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-4 pt-3 border-t border-slate-100 dark:border-white/10">
              <div className="h-1 flex-1 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#0F4C81] to-blue-500 transition-all duration-150"
                  style={{ width: `${Math.round(state.overallProgress * 100)}%` }}
                />
              </div>
              <button
                type="button"
                onClick={() => navigate(`/team/${activeMember.slug}`)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C81] dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                <span>{ar ? 'عرض الملف الكامل' : 'View Profile'}</span>
                <ArrowIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
