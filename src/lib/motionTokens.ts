/**
 * Centralized ABRAZ Motion System Tokens
 * Smooth executive physics tuned for Apple / Linear / Stripe clarity.
 * Always pair with Framer Motion's `useReducedMotion()` / `<MotionConfig reducedMotion="user">`.
 */

export const ABRAZ_EASE = [0.22, 1, 0.36, 1] as const;

export const ABRAZ_EASE_OUT = [0.16, 1, 0.3, 1] as const;

export const ABRAZ_SPRING_PILL = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
  mass: 0.72,
};

export const ABRAZ_SPRING_MODAL = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 30,
  mass: 0.85,
};

export const ABRAZ_SPRING_LAYOUT = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 34,
  mass: 0.8,
};

export const ABRAZ_DURATIONS = {
  instant: 0.12,
  fast: 0.18,
  base: 0.28,
  page: 0.34,
  reveal: 0.6,
} as const;

export const ABRAZ_STAGGER = {
  tight: 0.035,
  normal: 0.055,
  relaxed: 0.08,
} as const;
