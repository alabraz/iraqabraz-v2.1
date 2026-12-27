import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, ChevronDown } from 'lucide-react';
import { ABRAZ_EASE, ABRAZ_SPRING_PILL } from '../../lib/motionTokens';

export interface GlassPillOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  disabled?: boolean;
  icon?: React.ReactNode;
}

export interface GlassPillSelectProps<T extends string = string> {
  options: GlassPillOption<T>[];
  value: T;
  onChange: (value: T) => void;
  placeholder?: string;
  ariaLabel?: string;
  prefixLabel?: string;
  size?: 'sm' | 'md';
  align?: 'start' | 'end';
  disabled?: boolean;
  className?: string;
  testId?: string;
}

/**
 * ABRAZ GlassPillSelect
 * Frosted-glass pill trigger opening an anchored dropdown where a red selection
 * indicator (#DC2626) animates smoothly toward the chosen option before closing.
 */
export function GlassPillSelect<T extends string = string>({
  options,
  value,
  onChange,
  placeholder = 'Select...',
  ariaLabel,
  prefixLabel,
  size = 'md',
  align = 'start',
  disabled = false,
  className = '',
  testId,
}: GlassPillSelectProps<T>) {
  const prefersReduced = Boolean(useReducedMotion());
  const uid = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const [open, setOpen] = useState(false);
  // Tracks the visual position of the red indicator so it visibly glides to the newly picked option before closing.
  const [indicatorValue, setIndicatorValue] = useState<T>(value);
  const [focusedIndex, setFocusedIndex] = useState<number>(() =>
    Math.max(
      0,
      options.findIndex((o) => o.value === value && !o.disabled)
    )
  );

  useEffect(() => {
    setIndicatorValue(value);
  }, [value]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value]
  );

  const enabledIndices = useMemo(
    () =>
      options
        .map((opt, idx) => (opt.disabled ? -1 : idx))
        .filter((idx) => idx >= 0),
    [options]
  );

  const handleOpenToggle = () => {
    if (disabled) return;
    if (!open) {
      const idx = options.findIndex((o) => o.value === value && !o.disabled);
      setFocusedIndex(idx >= 0 ? idx : enabledIndices[0] ?? 0);
      setIndicatorValue(value);
    }
    setOpen((prev) => !prev);
  };

  const handlePick = (opt: GlassPillOption<T>) => {
    if (opt.disabled) return;
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
    }
    setIndicatorValue(opt.value);
    onChange(opt.value);

    // Keep dropdown open momentarily so the user visibly sees the red indicator slide onto the choice.
    const delay = prefersReduced ? 0 : 210;
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
      triggerRef.current?.focus();
    }, delay);
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        handleOpenToggle();
        return;
      }
      if (!enabledIndices.length) return;
      const curPos = enabledIndices.indexOf(focusedIndex);
      const nextPos =
        e.key === 'ArrowDown'
          ? (curPos + 1) % enabledIndices.length
          : (curPos - 1 + enabledIndices.length) % enabledIndices.length;
      setFocusedIndex(enabledIndices[nextPos]);
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (open && focusedIndex >= 0 && options[focusedIndex]) {
        e.preventDefault();
        handlePick(options[focusedIndex]);
      }
    } else if (e.key === 'Home' && open && enabledIndices.length) {
      e.preventDefault();
      setFocusedIndex(enabledIndices[0]);
    } else if (e.key === 'End' && open && enabledIndices.length) {
      e.preventDefault();
      setFocusedIndex(enabledIndices[enabledIndices.length - 1]);
    }
  };

  const sizeClasses =
    size === 'sm' ? 'px-3 py-1.5 text-xs gap-2' : 'px-4 py-2 text-sm gap-2.5';

  return (
    <div ref={rootRef} className={`relative inline-block ${className}`} data-testid={testId}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel || prefixLabel || placeholder}
        onClick={handleOpenToggle}
        onKeyDown={handleTriggerKeyDown}
        className={`abraz-glass-pill inline-flex items-center justify-between w-full rounded-full font-medium text-[#0F294A] transition-all hover:border-[#0F4C81]/35 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/40 disabled:opacity-55 disabled:cursor-not-allowed ${sizeClasses}`}
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          <span
            aria-hidden="true"
            className="w-2 h-2 rounded-full bg-[#DC2626] shrink-0 shadow-[0_0_0_3px_rgba(220,38,38,0.14)]"
          />
          {prefixLabel && (
            <span className="text-xs font-normal text-slate-500 shrink-0">{prefixLabel}</span>
          )}
          {selectedOption?.icon && <span className="shrink-0">{selectedOption.icon}</span>}
          <span className="truncate">{selectedOption?.label ?? placeholder}</span>
        </span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: prefersReduced ? 0.01 : 0.2, ease: ABRAZ_EASE }}
          className="text-slate-400 shrink-0"
        >
          <ChevronDown className={size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        </motion.span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            role="listbox"
            aria-label={ariaLabel || prefixLabel || placeholder}
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }}
            animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: prefersReduced ? 0.01 : 0.2, ease: ABRAZ_EASE }}
            style={{ transformOrigin: align === 'end' ? 'top right' : 'top left' }}
            className={`abraz-glass-dropdown absolute z-50 mt-2 min-w-[220px] max-w-[320px] w-max rounded-2xl p-1.5 max-h-72 overflow-y-auto ${
              align === 'end' ? 'end-0' : 'start-0'
            }`}
          >
            {options.map((opt, idx) => {
              const isSelected = indicatorValue === opt.value;
              const isFocused = focusedIndex === idx;
              return (
                <motion.li
                  key={opt.value}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={opt.disabled || undefined}
                  initial={prefersReduced ? undefined : { opacity: 0, x: -4 }}
                  animate={prefersReduced ? undefined : { opacity: 1, x: 0 }}
                  transition={
                    prefersReduced
                      ? undefined
                      : { duration: 0.16, delay: Math.min(idx * 0.025, 0.15), ease: ABRAZ_EASE }
                  }
                  className="list-none"
                >
                  <button
                    type="button"
                    disabled={opt.disabled}
                    onMouseEnter={() => !opt.disabled && setFocusedIndex(idx)}
                    onClick={() => handlePick(opt)}
                    className={`relative w-full text-start rounded-xl px-3 py-2 flex items-center justify-between gap-3 transition-colors outline-none ${
                      opt.disabled
                        ? 'opacity-45 cursor-not-allowed text-slate-400'
                        : isSelected
                        ? 'text-[#0F294A] font-semibold'
                        : isFocused
                        ? 'bg-slate-100/80 text-[#0F294A]'
                        : 'text-slate-700 hover:bg-slate-100/70'
                    }`}
                  >
                    {/* Animated red selection indicator pill/bar */}
                    {isSelected && (
                      <motion.span
                        layoutId={`glass-pill-active-${uid}`}
                        transition={prefersReduced ? { duration: 0.01 } : ABRAZ_SPRING_PILL}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-xl bg-red-50/90 border border-red-200/80 -z-0"
                      />
                    )}
                    {isSelected && (
                      <motion.span
                        layoutId={`glass-pill-bar-${uid}`}
                        transition={prefersReduced ? { duration: 0.01 } : ABRAZ_SPRING_PILL}
                        aria-hidden="true"
                        className="absolute start-1.5 top-2 bottom-2 w-1 rounded-full bg-[#DC2626] z-10"
                      />
                    )}

                    <span className={`relative z-10 flex items-center gap-2 min-w-0 ${isSelected ? 'ps-2' : ''}`}>
                      {opt.icon && <span className="shrink-0 text-slate-500">{opt.icon}</span>}
                      <span className="flex flex-col min-w-0">
                        <span className="text-xs sm:text-sm truncate">{opt.label}</span>
                        {opt.description && (
                          <span className="text-[11px] font-normal text-slate-500 truncate">
                            {opt.description}
                          </span>
                        )}
                      </span>
                    </span>

                    {isSelected && (
                      <Check
                        className="relative z-10 w-3.5 h-3.5 text-[#DC2626] shrink-0"
                        strokeWidth={2.5}
                      />
                    )}
                  </button>
                </motion.li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
