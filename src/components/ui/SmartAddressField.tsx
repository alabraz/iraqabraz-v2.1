import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertCircle, CheckCircle2, Loader2, MapPin, X } from 'lucide-react';
import {
  applyAddressSelection,
  applyManualAddressEdit,
  clearAddressState,
  createInitialAddressState,
  shouldTriggerAddressSearch,
  type SmartAddressState,
  type StructuredAddress,
} from '../../utils/addressState';
import { ABRAZ_EASE } from '../../lib/motionTokens';

export type { StructuredAddress } from '../../utils/addressState';

export interface SmartAddressFieldProps {
  value: string;
  selectedAddress: StructuredAddress | null;
  onChange: (nextText: string, nextAddress: StructuredAddress | null) => void;
  lang?: 'ar' | 'en';
  label?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  testId?: string;
}

/**
 * ABRAZ SmartAddressField
 * Queries the backend geocoding proxy (/api/public/geocode) with debounce and AbortController.
 * Manual edits after choosing a suggestion IMMEDIATELY clear stale coordinates and prompt re-selection.
 */
export const SmartAddressField: React.FC<SmartAddressFieldProps> = ({
  value,
  selectedAddress,
  onChange,
  lang = 'ar',
  label,
  placeholder,
  required = false,
  disabled = false,
  className = '',
  testId,
}) => {
  const ar = lang === 'ar';
  const prefersReduced = Boolean(useReducedMotion());
  const inputId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<number | null>(null);

  const [state, setState] = useState<SmartAddressState>(() =>
    createInitialAddressState(value, selectedAddress)
  );
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<StructuredAddress[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [focusedIdx, setFocusedIdx] = useState(-1);

  // Sync external controlled reset
  useEffect(() => {
    setState((prev) => {
      if (prev.text === value && prev.selected === selectedAddress) return prev;
      return {
        text: value,
        selected: selectedAddress,
        requiresReselection: prev.requiresReselection && !selectedAddress && value.trim().length > 0,
      };
    });
  }, [value, selectedAddress]);

  // Close dropdown on click outside
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  // Cleanup pending timers & requests on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      abortRef.current?.abort();
    };
  }, []);

  const fetchSuggestions = async (query: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setErrorMsg(null);
    setHasSearched(false);

    try {
      const params = new URLSearchParams({ q: query.trim(), lang: ar ? 'ar' : 'en' });
      const res = await fetch(`/api/public/geocode?${params.toString()}`, {
        signal: controller.signal,
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(
          typeof payload?.error === 'string' && payload.error.trim()
            ? payload.error
            : ar
            ? 'تعذر البحث عن العنوان حالياً. يرجى المحاولة لاحقاً.'
            : 'Address search is temporarily unavailable.'
        );
      }
      const data = (await res.json()) as { results?: StructuredAddress[] };
      const results = Array.isArray(data?.results) ? data.results : [];
      setSuggestions(results);
      setHasSearched(true);
      setFocusedIdx(results.length > 0 ? 0 : -1);
      setOpen(true);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      setSuggestions([]);
      setHasSearched(true);
      setErrorMsg(
        ar
          ? 'تعذر جلب اقتراحات العناوين. تأكد من الاتصال ثم أعد المحاولة.'
          : 'Could not load address suggestions. Please retry.'
      );
      setOpen(true);
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  };

  const handleInputChange = (nextText: string) => {
    const nextState = applyManualAddressEdit(state, nextText);
    setState(nextState);
    onChange(nextState.text, nextState.selected);

    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    if (!shouldTriggerAddressSearch(nextText, 3)) {
      abortRef.current?.abort();
      setSuggestions([]);
      setErrorMsg(null);
      setHasSearched(false);
      setLoading(false);
      setOpen(false);
      return;
    }

    setOpen(true);
    setLoading(true);
    debounceRef.current = window.setTimeout(() => {
      void fetchSuggestions(nextText);
    }, 350);
  };

  const handleSelectSuggestion = (addr: StructuredAddress) => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    abortRef.current?.abort();
    const nextState = applyAddressSelection(addr);
    setState(nextState);
    onChange(nextState.text, nextState.selected);
    setSuggestions([]);
    setErrorMsg(null);
    setOpen(false);
    setLoading(false);
  };

  const handleClear = () => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    abortRef.current?.abort();
    const cleared = clearAddressState();
    setState(cleared);
    onChange('', null);
    setSuggestions([]);
    setErrorMsg(null);
    setHasSearched(false);
    setOpen(false);
    setLoading(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || !suggestions.length) {
      if (e.key === 'Escape') setOpen(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setFocusedIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setFocusedIdx((prev) => (prev - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === 'Enter' && focusedIdx >= 0 && suggestions[focusedIdx]) {
      e.preventDefault();
      handleSelectSuggestion(suggestions[focusedIdx]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className={`relative space-y-1.5 ${className}`} data-testid={testId}>
      {label && (
        <label htmlFor={inputId} className="block text-xs font-medium text-[#0F294A]">
          {label} {required ? <span className="text-[#DC2626]">*</span> : null}
        </label>
      )}

      <div className="relative flex items-center">
        <MapPin
          className={`w-4 h-4 absolute start-3.5 pointer-events-none transition-colors ${
            state.selected
              ? 'text-emerald-600'
              : state.requiresReselection
              ? 'text-amber-600'
              : 'text-slate-400'
          }`}
        />

        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          aria-invalid={state.requiresReselection || undefined}
          required={required}
          disabled={disabled}
          value={state.text}
          onChange={(e) => handleInputChange(e.target.value)}
          onFocus={() => {
            if (suggestions.length > 0 || errorMsg) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={
            placeholder ||
            (ar
              ? 'ابحث عن المدينة أو الحي أو الشارع (3 أحرف على الأقل)...'
              : 'Search city, district, or street (min 3 characters)...')
          }
          className={`abraz-glass-pill w-full ps-10 pe-16 py-2.5 rounded-xl text-sm text-[#0F294A] placeholder:text-slate-400 focus-visible:border-[#2563EB] ${
            state.selected
              ? 'border-emerald-300 bg-emerald-50/30'
              : state.requiresReselection
              ? 'border-amber-400 bg-amber-50/30'
              : ''
          }`}
        />

        <div className="absolute end-3 flex items-center gap-1.5">
          {loading && <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />}
          {!loading && state.selected && (
            <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-label={ar ? 'تم تأكيد العنوان' : 'Verified address'} />
          )}
          {state.text && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              aria-label={ar ? 'مسح العنوان' : 'Clear address'}
              className="p-0.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Status caption */}
      {state.selected && (
        <p className="text-[11px] text-emerald-700 flex items-center gap-1.5 tabular-nums">
          <span>
            {ar ? 'تم اختيار الموقع:' : 'Verified location:'}{' '}
            {[state.selected.city, state.selected.country].filter(Boolean).join(', ') ||
              state.selected.displayName}
          </span>
          <span aria-hidden="true">·</span>
          <span dir="ltr">
            {state.selected.latitude.toFixed(4)}, {state.selected.longitude.toFixed(4)}
          </span>
        </p>
      )}
      {!state.selected && state.requiresReselection && (
        <p className="text-[11px] text-amber-700 flex items-center gap-1.5" role="alert">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>
            {ar
              ? 'تم تعديل النص يدوياً — يرجى اختيار عنوان جديد من القائمة لتحديث الإحداثيات.'
              : 'Address text changed manually — please select a new suggestion to confirm coordinates.'}
          </span>
        </p>
      )}
      {!state.selected && !state.requiresReselection && state.text.trim().length > 0 && state.text.trim().length < 3 && (
        <p className="text-[11px] text-slate-500">
          {ar ? 'اكتب 3 أحرف على الأقل لعرض الاقتراحات.' : 'Type at least 3 characters to search.'}
        </p>
      )}

      {/* Suggestions dropdown */}
      <AnimatePresence>
        {open && (loading || errorMsg || hasSearched) && (
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
            animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: ABRAZ_EASE }}
            className="abraz-glass-dropdown absolute z-40 start-0 end-0 mt-1 rounded-2xl overflow-hidden max-h-72 overflow-y-auto"
            role="listbox"
          >
            {loading && (
              <div className="px-4 py-3 text-xs text-slate-500 flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
                <span>{ar ? 'جاري البحث عن العنوان...' : 'Searching addresses...'}</span>
              </div>
            )}

            {!loading && errorMsg && (
              <div className="px-4 py-3 text-xs text-[#DC2626] flex items-center gap-2">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {!loading && !errorMsg && hasSearched && suggestions.length === 0 && (
              <div className="px-4 py-3 text-xs text-slate-500">
                {ar ? 'لم يتم العثور على عناوين مطابقة.' : 'No matching addresses found.'}
              </div>
            )}

            {!loading &&
              !errorMsg &&
              suggestions.map((addr, idx) => (
                <button
                  key={`${addr.provider}-${addr.latitude}-${addr.longitude}-${idx}`}
                  type="button"
                  role="option"
                  aria-selected={focusedIdx === idx}
                  onMouseEnter={() => setFocusedIdx(idx)}
                  onClick={() => handleSelectSuggestion(addr)}
                  className={`w-full text-start px-4 py-2.5 flex items-start gap-2.5 transition-colors border-b last:border-b-0 border-slate-100 ${
                    focusedIdx === idx ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <MapPin className="w-4 h-4 text-[#0F4C81] shrink-0 mt-0.5" />
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className="block text-xs sm:text-sm font-medium text-[#0F294A] line-clamp-2">
                      {addr.displayName}
                    </span>
                    <span className="block text-[11px] text-slate-500 tabular-nums">
                      {[addr.district, addr.city, addr.country].filter(Boolean).join(' · ') || addr.provider}
                    </span>
                  </span>
                </button>
              ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
