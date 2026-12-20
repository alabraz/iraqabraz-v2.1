import React, { useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';

export const APPLE_EASE = [0.22, 1, 0.36, 1] as const;

export const SAFE_VIEWPORT = {
  once: true,
  amount: 0.06,
  margin: '0px 0px -24px 0px',
} as const;

/**
 * Tracks pointer capabilities, viewport breakpoint, and reduced-motion preference
 * with clean listener teardown on unmount.
 */
export function useMotionCapabilities() {
  const prefersReduced = Boolean(useReducedMotion());
  const [canHover, setCanHover] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  });
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return true;
    return window.matchMedia('(min-width: 1024px)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const hoverMq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const desktopMq = window.matchMedia('(min-width: 1024px)');

    const onHoverChange = (e: MediaQueryListEvent) => setCanHover(e.matches);
    const onDesktopChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);

    setCanHover(hoverMq.matches);
    setIsDesktop(desktopMq.matches);

    hoverMq.addEventListener('change', onHoverChange);
    desktopMq.addEventListener('change', onDesktopChange);
    return () => {
      hoverMq.removeEventListener('change', onHoverChange);
      desktopMq.removeEventListener('change', onDesktopChange);
    };
  }, []);

  return {
    prefersReduced,
    canHover: canHover && !prefersReduced,
    isDesktop,
  };
}

/**
 * Initializes Lenis smooth scrolling globally and tears down RAF & listeners cleanly.
 */
export function useLenisSmoothScroll(routeKey: string) {
  const prefersReduced = Boolean(useReducedMotion());
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    if (prefersReduced || typeof window === 'undefined') {
      lenisRef.current = null;
      return;
    }
    const isFinePointer = window.matchMedia?.('(pointer: fine)').matches;
    if (!isFinePointer) {
      lenisRef.current = null;
      return;
    }

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.15,
    });

    lenisRef.current = lenis;
    let rafId = 0;

    const raf = (time: number) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);

    return () => {
      window.cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [prefersReduced]);

  useEffect(() => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true });
    }
  }, [routeKey]);
}

/**
 * Kinetic phrase switcher used in the Hero eyebrow.
 */
interface AnimatedWordCycleProps {
  words: string[];
  intervalMs?: number;
  className?: string;
}

export const AnimatedWordCycle: React.FC<AnimatedWordCycleProps> = ({
  words,
  intervalMs = 3000,
  className = '',
}) => {
  const prefersReduced = useReducedMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (prefersReduced || words.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % words.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [words, intervalMs, prefersReduced]);

  if (!words.length) return null;
  const activeWord = words[index % words.length];

  if (prefersReduced) {
    return <span className={className}>{activeWord}</span>;
  }

  return (
    <span className={`inline-grid align-baseline overflow-hidden ${className}`}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={activeWord}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.36, ease: APPLE_EASE }}
          className="inline-block"
        >
          {activeWord}
        </motion.span>
      </AnimatePresence>
    </span>
  );
};

/**
 * Hero cinematic word-by-word reveal with subtle fading blur.
 * Splits strictly on whitespace so Arabic connected script & RTL order remain untouched.
 */
interface CinematicWordRevealProps {
  text: string;
  className?: string;
  baseDelay?: number;
  wordDelay?: number;
}

export const CinematicWordReveal: React.FC<CinematicWordRevealProps> = ({
  text,
  className = '',
  baseDelay = 0.08,
  wordDelay = 0.055,
}) => {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <span className={className}>{text}</span>;
  }

  const tokens = text.trim().split(/\s+/).filter(Boolean);

  return (
    <span className={className}>
      {tokens.map((word, idx) => (
        <React.Fragment key={`${word}-${idx}`}>
          <motion.span
            initial={{ opacity: 0, y: 20, filter: 'blur(7px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{
              duration: 0.72,
              delay: baseDelay + idx * wordDelay,
              ease: APPLE_EASE,
            }}
            style={{ willChange: 'transform, opacity' }}
            className="inline-block"
          >
            {word}
          </motion.span>
          {idx < tokens.length - 1 ? ' ' : ''}
        </React.Fragment>
      ))}
    </span>
  );
};

/**
 * Scroll-triggered section reveal: 30px vertical slide + opacity fade over 0.75s.
 */
interface RevealSectionProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  immediate?: boolean;
}

export const RevealSection: React.FC<RevealSectionProps> = ({
  children,
  className = '',
  delay = 0,
  immediate = false,
}) => {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      {...(immediate
        ? { animate: { opacity: 1, y: 0 } }
        : { whileInView: { opacity: 1, y: 0 }, viewport: SAFE_VIEWPORT })}
      transition={{ duration: 0.75, delay, ease: APPLE_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

/**
 * Staggered container for grids & card lists.
 */
interface StaggerGridProps {
  children: React.ReactNode;
  className?: string;
  immediate?: boolean;
  staggerSec?: number;
}

export const StaggerGrid: React.FC<StaggerGridProps> = ({
  children,
  className = '',
  immediate = false,
  staggerSec = 0.08,
}) => {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial="hidden"
      {...(immediate
        ? { animate: 'visible' }
        : { whileInView: 'visible', viewport: SAFE_VIEWPORT })}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: staggerSec,
            delayChildren: 0.04,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

/**
 * Interactive card with scroll-stagger entrance, hover lift, and desktop pointer-tracking glow.
 */
interface StaggerCardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

export const StaggerCard: React.FC<StaggerCardProps> = ({
  children,
  className = '',
  onClick,
}) => {
  const { prefersReduced, canHover } = useMotionCapabilities();
  const mouseX = useMotionValue(-999);
  const mouseY = useMotionValue(-999);
  const [hovered, setHovered] = useState(false);

  const spotlightLight = useMotionTemplate`radial-gradient(320px circle at ${mouseX}px ${mouseY}px, rgba(15, 76, 129, 0.10), transparent 70%)`;
  const spotlightDark = useMotionTemplate`radial-gradient(320px circle at ${mouseX}px ${mouseY}px, rgba(59, 130, 246, 0.16), transparent 70%)`;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canHover) return;
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  if (prefersReduced) {
    return (
      <div onClick={onClick} className={className}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => canHover && setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      variants={{
        hidden: { opacity: 0, y: 30 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.7, ease: APPLE_EASE },
        },
      }}
      whileHover={canHover ? { y: -4 } : undefined}
      transition={{ duration: 0.28, ease: APPLE_EASE }}
      className={`relative overflow-hidden ${className}`}
    >
      {canHover && (
        <>
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 dark:hidden"
            style={{ background: spotlightLight }}
            animate={{ opacity: hovered ? 1 : 0 }}
            transition={{ duration: 0.24, ease: APPLE_EASE }}
          />
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 hidden dark:block"
            style={{ background: spotlightDark }}
            animate={{ opacity: hovered ? 1 : 0 }}
            transition={{ duration: 0.24, ease: APPLE_EASE }}
          />
        </>
      )}
      {children}
    </motion.div>
  );
};

/**
 * Standalone interactive spotlight card for cards outside StaggerGrid.
 */
interface SpotlightCardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  delay?: number;
  immediate?: boolean;
}

export const SpotlightCard: React.FC<SpotlightCardProps> = ({
  children,
  className = '',
  onClick,
  delay = 0,
  immediate = false,
}) => {
  const { prefersReduced, canHover } = useMotionCapabilities();
  const mouseX = useMotionValue(-999);
  const mouseY = useMotionValue(-999);
  const [hovered, setHovered] = useState(false);

  const spotlightLight = useMotionTemplate`radial-gradient(340px circle at ${mouseX}px ${mouseY}px, rgba(15, 76, 129, 0.10), transparent 70%)`;
  const spotlightDark = useMotionTemplate`radial-gradient(340px circle at ${mouseX}px ${mouseY}px, rgba(59, 130, 246, 0.16), transparent 70%)`;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canHover) return;
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  if (prefersReduced) {
    return (
      <div onClick={onClick} className={className}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => canHover && setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      initial={{ opacity: 0, y: 30 }}
      {...(immediate
        ? { animate: { opacity: 1, y: 0 } }
        : { whileInView: { opacity: 1, y: 0 }, viewport: SAFE_VIEWPORT })}
      whileHover={canHover ? { y: -4 } : undefined}
      transition={{ duration: 0.65, delay, ease: APPLE_EASE }}
      className={`relative overflow-hidden ${className}`}
    >
      {canHover && (
        <>
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 dark:hidden"
            style={{ background: spotlightLight }}
            animate={{ opacity: hovered ? 1 : 0 }}
            transition={{ duration: 0.24, ease: APPLE_EASE }}
          />
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 hidden dark:block"
            style={{ background: spotlightDark }}
            animate={{ opacity: hovered ? 1 : 0 }}
            transition={{ duration: 0.24, ease: APPLE_EASE }}
          />
        </>
      )}
      {children}
    </motion.div>
  );
};

/**
 * Calm vertical parallax + gradual scale-in from 0.92 -> 1 for visual media containers.
 * Softens parallax amplitude automatically on mobile and disables under reduced motion.
 */
interface ParallaxMediaFrameProps {
  children: React.ReactNode;
  className?: string;
  immediate?: boolean;
  parallaxDistance?: number;
}

export const ParallaxMediaFrame: React.FC<ParallaxMediaFrameProps> = ({
  children,
  className = '',
  immediate = false,
  parallaxDistance = 18,
}) => {
  const { prefersReduced, isDesktop } = useMotionCapabilities();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end start'],
  });

  const effectiveDist = prefersReduced
    ? 0
    : isDesktop
    ? Math.min(parallaxDistance, 16)
    : Math.min(Math.round(parallaxDistance * 0.35), 6);
  const y = useTransform(scrollYProgress, [0, 1], [-effectiveDist, effectiveDist]);

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div ref={containerRef} className={`overflow-hidden ${className}`}>
      <motion.div
        initial={{ scale: 0.92, opacity: 0.85 }}
        {...(immediate
          ? { animate: { scale: 1, opacity: 1 } }
          : { whileInView: { scale: 1, opacity: 1 }, viewport: SAFE_VIEWPORT })}
        transition={{ duration: 0.85, ease: APPLE_EASE }}
        className="w-full h-full will-change-transform"
      >
        <motion.div
          style={{
            y,
            scale: effectiveDist > 0 ? 1.06 : 1,
          }}
          className="w-full h-full will-change-transform"
        >
          {children}
        </motion.div>
      </motion.div>
    </div>
  );
};

/**
 * Magnetic button with subtle cursor pull (desktop fine-pointer) and 0.97 press compression.
 */
interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  strength?: number;
}

export const MagneticButton: React.FC<MagneticButtonProps> = ({
  children,
  className = '',
  strength = 4,
  disabled,
  onClick,
  type = 'button',
  ...rest
}) => {
  const { prefersReduced, canHover } = useMotionCapabilities();
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 260, damping: 22, mass: 0.5 });
  const y = useSpring(rawY, { stiffness: 260, damping: 22, mass: 0.5 });

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!canHover || disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const dy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    rawX.set(dx * strength);
    rawY.set(dy * strength);
  };

  const handleMouseLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  if (prefersReduced) {
    return (
      <button type={type} disabled={disabled} onClick={onClick} className={className} {...rest}>
        {children}
      </button>
    );
  }

  return (
    <motion.button
      type={type}
      disabled={disabled}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={canHover ? { x, y } : undefined}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      transition={{ duration: 0.22, ease: APPLE_EASE }}
      className={className}
      {...(rest as Record<string, unknown>)}
    >
      {children}
    </motion.button>
  );
};

/**
 * Magnetic anchor CTA with subtle cursor pull and 0.97 press compression.
 */
interface MagneticLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  children: React.ReactNode;
  strength?: number;
}

export const MagneticLink: React.FC<MagneticLinkProps> = ({
  children,
  className = '',
  strength = 4,
  ...rest
}) => {
  const { prefersReduced, canHover } = useMotionCapabilities();
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 260, damping: 22, mass: 0.5 });
  const y = useSpring(rawY, { stiffness: 260, damping: 22, mass: 0.5 });

  const handleMouseMove = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!canHover) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const dy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    rawX.set(dx * strength);
    rawY.set(dy * strength);
  };

  const handleMouseLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  if (prefersReduced) {
    return (
      <a className={className} {...rest}>
        {children}
      </a>
    );
  }

  return (
    <motion.a
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={canHover ? { x, y } : undefined}
      whileTap={{ scale: 0.97 }}
      transition={{ duration: 0.22, ease: APPLE_EASE }}
      className={className}
      {...(rest as Record<string, unknown>)}
    >
      {children}
    </motion.a>
  );
};

/**
 * Scroll-pinned showcase for featured Portfolio items on desktop.
 * Automatically degrades to standard non-pinned grid on mobile or reduced motion.
 */
export interface PinnedShowcaseItem {
  id: string;
  categoryLabel: string;
  date: string;
  title: string;
  summary: string;
  coverImageUrl: string;
  technologies: string[];
}

interface PinnedPortfolioShowcaseProps {
  items: PinnedShowcaseItem[];
  sectionLabel: string;
  sectionHeading: string;
  exploreLabel: string;
  viewDetailsLabel: string;
  onExplore: () => void;
  arrowIcon: React.ReactNode;
  renderImage: (item: PinnedShowcaseItem) => React.ReactNode;
}

export const PinnedPortfolioShowcase: React.FC<PinnedPortfolioShowcaseProps> = ({
  items,
  sectionLabel,
  sectionHeading,
  exploreLabel,
  viewDetailsLabel,
  onExplore,
  arrowIcon,
  renderImage,
}) => {
  const { prefersReduced, isDesktop } = useMotionCapabilities();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start start', 'end end'],
  });

  useMotionValueEvent(scrollYProgress, 'change', (progress) => {
    if (!isDesktop || prefersReduced || items.length <= 1) return;
    const clamped = Math.max(0, Math.min(0.9999, progress));
    const nextIdx = Math.min(items.length - 1, Math.floor(clamped * items.length));
    setActiveIdx((prev) => (prev === nextIdx ? prev : nextIdx));
  });

  if (!items.length) return null;

  // Mobile or reduced motion: non-pinned standard grid
  if (!isDesktop || prefersReduced || items.length <= 1) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <RevealSection className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81] dark:text-blue-400">
              {sectionLabel}
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white mt-1">
              {sectionHeading}
            </h2>
          </div>
          <MagneticButton
            onClick={onExplore}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white hover:text-[#0F4C81]"
          >
            <span>{exploreLabel}</span>
            {arrowIcon}
          </MagneticButton>
        </RevealSection>

        <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {items.map((proj) => (
            <StaggerCard
              key={proj.id}
              onClick={onExplore}
              className="cursor-pointer group rounded-xl border border-slate-200 dark:border-slate-800 bg-[#FAFBFD] dark:bg-[#111726] flex flex-col"
            >
              <ParallaxMediaFrame className="aspect-[4/3] bg-slate-100 dark:bg-slate-900">
                {renderImage(proj)}
              </ParallaxMediaFrame>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-2 tabular-nums">
                    <span>{proj.categoryLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{proj.date}</span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-950 dark:text-white mb-2">
                    {proj.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                    {proj.summary}
                  </p>
                </div>
              </div>
            </StaggerCard>
          ))}
        </StaggerGrid>
      </div>
    );
  }

  const activeItem = items[activeIdx] || items[0];

  return (
    <div ref={trackRef} className="relative" style={{ minHeight: `${items.length * 85}vh` }}>
      <div className="sticky top-16 min-h-[calc(100vh-4rem)] flex items-center py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full space-y-8">
          <RevealSection className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81] dark:text-blue-400">
                {sectionLabel}
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white mt-1">
                {sectionHeading}
              </h2>
            </div>
            <MagneticButton
              onClick={onExplore}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white hover:text-[#0F4C81] dark:hover:text-blue-400"
            >
              <span>{exploreLabel}</span>
              {arrowIcon}
            </MagneticButton>
          </RevealSection>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left/Start: Active Case Text + Scroll Step List */}
            <div className="lg:col-span-5 space-y-6">
              <div className="min-h-[190px] flex flex-col justify-center">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeItem.id}
                    initial={{ opacity: 0, y: 20, filter: 'blur(4px)' }}
                    animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                    exit={{ opacity: 0, y: -16, filter: 'blur(4px)' }}
                    transition={{ duration: 0.42, ease: APPLE_EASE }}
                    className="space-y-3"
                  >
                    <div className="text-xs font-mono text-[#0F4C81] dark:text-blue-400 flex items-center gap-2 tabular-nums">
                      <span>0{activeIdx + 1} / 0{items.length}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeItem.categoryLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeItem.date}</span>
                    </div>
                    <h3 className="font-display text-2xl font-bold text-slate-950 dark:text-white leading-snug">
                      {activeItem.title}
                    </h3>
                    <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                      {activeItem.summary}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Interactive Step Index */}
              <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-5">
                {items.map((item, idx) => {
                  const isCurrent = idx === activeIdx;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveIdx(idx)}
                      className={`w-full text-start px-3.5 py-2.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                        isCurrent
                          ? 'border-[#0F4C81]/40 dark:border-blue-500/40 bg-[#FAFBFD] dark:bg-[#111726] text-slate-950 dark:text-white shadow-xs'
                          : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span className="text-xs font-mono tabular-nums shrink-0">0{idx + 1}</span>
                        <span className="text-sm font-semibold truncate">{item.title}</span>
                      </span>
                      <span className="text-[11px] font-mono tabular-nums shrink-0 opacity-70">{item.date}</span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-1">
                <MagneticButton
                  onClick={onExplore}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 hover:bg-[#0F4C81] text-white text-xs font-semibold transition-colors"
                >
                  <span>{viewDetailsLabel}</span>
                  {arrowIcon}
                </MagneticButton>
              </div>
            </div>

            {/* Right/End: Pinned Active Showcase Visual */}
            <div className="lg:col-span-7">
              <div
                onClick={onExplore}
                className="cursor-pointer group relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#FAFBFD] dark:bg-[#111726] shadow-sm"
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeItem.id}
                      initial={{ opacity: 0.25, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0.25, scale: 1.02 }}
                      transition={{ duration: 0.55, ease: APPLE_EASE }}
                      className="w-full h-full"
                    >
                      {renderImage(activeItem)}
                    </motion.div>
                  </AnimatePresence>
                </div>
                <div className="p-4 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
                  <span className="truncate">{activeItem.technologies.slice(0, 4).join(' · ')}</span>
                  <motion.div
                    className="h-1 w-24 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden shrink-0"
                    aria-hidden="true"
                  >
                    <motion.div
                      className="h-full bg-[#0F4C81] dark:bg-blue-500 origin-left"
                      style={{ scaleX: scrollYProgress }}
                    />
                  </motion.div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Smooth page-to-page transition wrapper using AnimatePresence.
 */
interface PageTransitionProps {
  routeKey: string;
  children: React.ReactNode;
}

export const PageTransition: React.FC<PageTransitionProps> = ({ routeKey, children }) => {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <>{children}</>;
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={routeKey}
        initial={{ opacity: 0, y: 14, filter: 'blur(4px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)', transitionEnd: { filter: 'none' } }}
        exit={{ opacity: 0, y: -10, filter: 'blur(3px)' }}
        transition={{ duration: 0.34, ease: APPLE_EASE }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
};
