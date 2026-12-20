import React, { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Check, ChevronDown, ChevronRight, ArrowLeftRight } from 'lucide-react';
import type { Language } from '../../types/platform';

/**
 * Arabic-safe GhostType reveal: animates whole blocks or whitespace-delimited words
 * (NEVER splitting Arabic cursive letters into isolated character spans).
 */
export const GhostType: React.FC<{
  text: string;
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span' | 'div';
  className?: string;
  mode?: 'clip' | 'words';
  delay?: number;
}> = ({ text, as = 'div', className = '', mode = 'clip', delay = 0 }) => {
  const prefersReduced = useReducedMotion();
  const Tag = as;

  if (prefersReduced) {
    return <Tag className={className}>{text}</Tag>;
  }

  if (mode === 'words') {
    const words = text.split(/\s+/).filter(Boolean);
    return (
      <Tag className={className}>
        {words.map((word, idx) => (
          <motion.span
            key={`${word}-${idx}`}
            initial={{ opacity: 0, filter: 'blur(6px)', y: 8 }}
            whileInView={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.42, delay: delay + Math.min(idx * 0.04, 0.45), ease: [0.22, 1, 0.36, 1] }}
            className="inline-block me-[0.28em]"
          >
            {word}
          </motion.span>
        ))}
      </Tag>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, filter: 'blur(8px)', y: 12 }}
      whileInView={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      <Tag className={className}>{text}</Tag>
    </motion.div>
  );
};

/**
 * Scroll-triggered architectural entrance container.
 */
export const AnimatedContent: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
  distance?: number;
}> = ({ children, className = '', delay = 0, distance = 18 }) => {
  const prefersReduced = useReducedMotion();
  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: distance }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.48, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

/**
 * MagicTransform: Interactive Legacy Workflow vs ABRAZ+ Architecture comparison panel.
 */
export const MagicTransform: React.FC<{
  lang: Language;
  beforeTitle: string;
  beforeItems: string[];
  afterTitle: string;
  afterItems: string[];
}> = ({ lang, beforeTitle, beforeItems, afterTitle, afterItems }) => {
  const ar = lang === 'ar';
  const [splitPercent, setSplitPercent] = useState(52);
  const [activeSide, setActiveSide] = useState<'both' | 'before' | 'after'>('both');

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-cyan-500/20 bg-white/80 dark:bg-[#0D1323]/90 p-5 sm:p-7 space-y-5 shadow-xl shadow-slate-900/5 dark:shadow-cyan-950/20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
          <ArrowLeftRight className="w-4 h-4" />
          <span>{ar ? 'مقارنة التحول المؤسسي' : 'Enterprise Architecture Transform'}</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs">
          {(['before', 'both', 'after'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => {
                setActiveSide(mode);
                if (mode === 'before') setSplitPercent(85);
                else if (mode === 'after') setSplitPercent(15);
                else setSplitPercent(50);
              }}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                activeSide === mode
                  ? 'bg-cyan-600 text-white'
                  : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-cyan-500/40'
              }`}
            >
              {mode === 'before'
                ? ar
                  ? 'الوضع التقليدي'
                  : 'Legacy'
                : mode === 'after'
                ? ar
                  ? 'بنية الأبرز+'
                  : 'ABRAZ+ System'
                : ar
                ? 'عرض متوازن'
                : 'Balanced'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div
          className="rounded-xl p-5 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D18] transition-all duration-300"
          style={{ opacity: splitPercent < 25 ? 0.55 : 1 }}
        >
          <div className="text-xs font-mono uppercase text-slate-500 mb-1">01 // LEGACY WORKFLOW</div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-3">{beforeTitle}</h3>
          <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
            {beforeItems.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div
          className="rounded-xl p-5 border border-cyan-500/35 bg-gradient-to-br from-cyan-500/10 via-blue-600/5 to-violet-600/10 transition-all duration-300"
          style={{ opacity: splitPercent > 75 ? 0.55 : 1 }}
        >
          <div className="text-xs font-mono uppercase text-cyan-600 dark:text-cyan-400 mb-1">02 // ABRAZ+ DIGITAL ENGINE</div>
          <h3 className="text-base font-bold text-slate-950 dark:text-white mb-3">{afterTitle}</h3>
          <ul className="space-y-2 text-xs text-slate-800 dark:text-slate-200">
            {afterItems.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-cyan-500 mt-0.5 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] text-slate-500">
          <span>{beforeTitle}</span>
          <span>{afterTitle}</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={splitPercent}
          onChange={(e) => {
            setSplitPercent(Number(e.target.value));
            setActiveSide('both');
          }}
          aria-label={ar ? 'شريط مقارنة التحول' : 'Transformation comparison slider'}
          className="w-full accent-cyan-500 cursor-pointer"
        />
      </div>
    </div>
  );
};

/**
 * CardSpread: Tactile perspective hover deck / grid switcher.
 */
export const CardSpread: React.FC<{
  children: React.ReactNode[];
  className?: string;
}> = ({ children, className = '' }) => {
  const prefersReduced = useReducedMotion();
  return (
    <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 ${className}`}>
      {React.Children.map(children, (child, idx) => (
        <motion.div
          key={idx}
          initial={prefersReduced ? false : { opacity: 0, y: 18, rotate: idx % 2 === 0 ? -0.6 : 0.6 }}
          whileInView={prefersReduced ? undefined : { opacity: 1, y: 0, rotate: 0 }}
          whileHover={prefersReduced ? undefined : { y: -4 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.36, delay: Math.min(idx * 0.06, 0.3) }}
        >
          {child}
        </motion.div>
      ))}
    </div>
  );
};

/**
 * FolderFloat: Interactive layered document/category card.
 */
export const FolderFloat: React.FC<{
  title: string;
  subtitle?: string;
  countLabel?: string;
  active?: boolean;
  onClick?: () => void;
}> = ({ title, subtitle, countLabel, active = false, onClick }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative w-full text-start rounded-2xl p-4 border transition-all duration-200 ${
        active
          ? 'border-cyan-500 bg-cyan-500/12 shadow-[0_8px_24px_-8px_rgba(6,182,212,0.45)]'
          : 'border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-[#0D1323] hover:-translate-y-1 hover:border-cyan-500/40'
      }`}
    >
      <div className="w-10 h-2.5 rounded-t-md bg-cyan-500/35 dark:bg-cyan-400/35 mb-2 group-hover:w-14 transition-all" />
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-bold text-sm text-slate-950 dark:text-white truncate">{title}</div>
          {subtitle && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">{subtitle}</div>
          )}
        </div>
        {countLabel && (
          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-300">
            {countLabel}
          </span>
        )}
      </div>
    </button>
  );
};

/**
 * BranchedMenu: Collapsible hierarchical admin & explorer navigation rail.
 */
export interface BranchedMenuGroup<T extends string> {
  id: string;
  label: string;
  items: Array<{
    id: T;
    label: string;
    icon?: React.ReactNode;
    badge?: number | string;
  }>;
}

export function BranchedMenu<T extends string>({
  groups,
  activeId,
  onSelect,
}: {
  groups: Array<BranchedMenuGroup<T>>;
  activeId: T;
  onSelect: (id: T) => void;
}) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  return (
    <div className="space-y-3">
      {groups.map((group) => {
        if (group.items.length === 0) return null;
        const isClosed = Boolean(collapsed[group.id]);
        return (
          <div
            key={group.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white/80 dark:bg-[#0D1323]/80 overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setCollapsed((c) => ({ ...c, [group.id]: !isClosed }))}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400"
            >
              <span>{group.label}</span>
              {isClosed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            {!isClosed && (
              <div className="px-2 pb-2 space-y-1">
                {group.items.map((item) => {
                  const active = item.id === activeId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelect(item.id)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
                        active
                          ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-sm shadow-cyan-500/25'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 min-w-0 truncate">
                        {item.icon}
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge !== undefined && Number(item.badge) > 0 && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums ${
                            active ? 'bg-white/20 text-white' : 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/**
 * SlideCommit (ElasticSlider): Intentional drag/tap confirmation control for critical consent/submissions.
 */
export const SlideCommit: React.FC<{
  label: string;
  confirmedLabel: string;
  confirmed: boolean;
  onConfirmChange: (confirmed: boolean) => void;
  disabled?: boolean;
}> = ({ label, confirmedLabel, confirmed, onConfirmChange, disabled = false }) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(confirmed ? 100 : 0);

  const updateFromClientX = (clientX: number, commitOnEnd = false) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || disabled) return;
    const raw = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
    const clamped = Math.max(0, Math.min(100, raw));
    setProgress(clamped);
    if (commitOnEnd) {
      if (clamped >= 78) {
        setProgress(100);
        onConfirmChange(true);
      } else {
        setProgress(0);
        onConfirmChange(false);
      }
    }
  };

  return (
    <div
      ref={trackRef}
      dir="ltr"
      onPointerDown={(e) => {
        if (disabled) return;
        if (confirmed) {
          setProgress(0);
          onConfirmChange(false);
          return;
        }
        setDragging(true);
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        updateFromClientX(e.clientX, false);
      }}
      onPointerMove={(e) => {
        if (!dragging || disabled) return;
        updateFromClientX(e.clientX, false);
      }}
      onPointerUp={(e) => {
        if (!dragging) return;
        setDragging(false);
        updateFromClientX(e.clientX, true);
      }}
      role="switch"
      aria-checked={confirmed}
      tabIndex={0}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const next = !confirmed;
          setProgress(next ? 100 : 0);
          onConfirmChange(next);
        }
      }}
      className={`relative h-11 rounded-xl border select-none overflow-hidden cursor-pointer flex items-center px-3 transition-colors ${
        confirmed
          ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
          : 'border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-900/80 text-slate-700 dark:text-slate-300'
      }`}
    >
      <div
        className={`absolute inset-y-0 left-0 transition-all ${
          confirmed ? 'bg-emerald-500/20' : 'bg-cyan-500/20'
        }`}
        style={{ width: `${confirmed ? 100 : progress}%` }}
      />
      <div className="relative z-10 w-full flex items-center justify-between text-xs font-semibold gap-2">
        <span className="inline-flex items-center gap-2">
          <span
            className={`w-6 h-6 rounded-lg flex items-center justify-center text-white ${
              confirmed ? 'bg-emerald-500' : 'bg-cyan-600'
            }`}
          >
            {confirmed ? <Check className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </span>
          <span>{confirmed ? confirmedLabel : label}</span>
        </span>
        <span className="text-[10px] font-mono opacity-75">
          {confirmed ? 'READY' : 'SLIDE / TAP'}
        </span>
      </div>
    </div>
  );
};
