import React, { useEffect, useRef, useState } from 'react';
import { usePlatform } from '../../context/PlatformContext';

function isInteractiveTarget(target: EventTarget | null): {
  interactive: boolean;
  kind: 'default' | 'button' | 'link' | 'input';
  rect: DOMRect | null;
} {
  if (!(target instanceof Element)) {
    return { interactive: false, kind: 'default', rect: null };
  }
  const inputEl = target.closest('input, textarea, select, [contenteditable="true"]');
  if (inputEl) {
    return { interactive: false, kind: 'input', rect: null };
  }
  const buttonEl = target.closest('button, [role="button"]');
  if (buttonEl) {
    return { interactive: true, kind: 'button', rect: buttonEl.getBoundingClientRect() };
  }
  const linkEl = target.closest('a[href]');
  if (linkEl) {
    return { interactive: true, kind: 'link', rect: linkEl.getBoundingClientRect() };
  }
  return { interactive: false, kind: 'default', rect: null };
}

export interface InteractiveCursorsProps {
  enabled?: boolean;
}

export const CrosshairZone: React.FC<{
  children: React.ReactNode;
  className?: string;
  label?: string;
}> = ({ children, className = '', label }) => (
  <div data-cursor-zone="crosshair" data-cursor-label={label} className={className}>
    {children}
  </div>
);

export const InteractiveCursors: React.FC<InteractiveCursorsProps> = ({
  enabled: enabledProp = true,
}) => {
  const { theme, data } = usePlatform();
  const [deviceOk, setDeviceOk] = useState(false);
  const enabled = enabledProp && deviceOk;

  const ringRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<HTMLDivElement | null>(null);
  const emblemRef = useRef<HTMLImageElement | null>(null);

  const brand = data?.brandSettings;
  const logoSrc =
    theme === 'dark'
      ? brand?.darkLogoUrl || data?.company?.logoDarkUrl || brand?.primaryLogoUrl || '/assets/brand/abraz-mark-dark-v2.png'
      : brand?.lightLogoUrl || data?.company?.logoLightUrl || brand?.primaryLogoUrl || '/assets/brand/abraz-mark-light-v2.png';

  useEffect(() => {
    const check = () => {
      if (typeof window === 'undefined') return false;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const finePointer = window.matchMedia('(pointer: fine)').matches;
      return !reduced && finePointer && window.innerWidth >= 768;
    };
    const update = () => setDeviceOk(check());
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  useEffect(() => {
    if (!enabled) {
      document.documentElement.classList.remove('abraz-custom-cursor');
      return;
    }

    document.documentElement.classList.add('abraz-custom-cursor');

    let rafId = 0;
    let pointerX = window.innerWidth / 2;
    let pointerY = window.innerHeight / 2;
    let ringX = pointerX;
    let ringY = pointerY;
    let dotX = pointerX;
    let dotY = pointerY;
    let targetRingX = pointerX;
    let targetRingY = pointerY;
    let visible = false;
    let pressed = false;
    let hoverKind: 'default' | 'button' | 'link' | 'input' = 'default';

    const updateVisibility = (show: boolean) => {
      visible = show;
      const opacity = show ? '1' : '0';
      if (ringRef.current) ringRef.current.style.opacity = hoverKind === 'input' ? '0' : opacity;
      if (dotRef.current) dotRef.current.style.opacity = hoverKind === 'input' ? '0' : opacity;
    };

    const onMouseMove = (e: MouseEvent) => {
      pointerX = e.clientX;
      pointerY = e.clientY;
      dotX = pointerX;
      dotY = pointerY;

      const info = isInteractiveTarget(e.target);
      hoverKind = info.kind;

      // Subtle magnetic bias toward the center of small buttons/links
      if (info.interactive && info.rect && info.rect.width < 260 && info.rect.height < 80) {
        const cx = info.rect.left + info.rect.width / 2;
        const cy = info.rect.top + info.rect.height / 2;
        targetRingX = pointerX + (cx - pointerX) * 0.16;
        targetRingY = pointerY + (cy - pointerY) * 0.16;
      } else {
        targetRingX = pointerX;
        targetRingY = pointerY;
      }

      if (!visible) updateVisibility(true);
      if (ringRef.current) {
        ringRef.current.style.opacity = hoverKind === 'input' ? '0' : '1';
      }
      if (dotRef.current) {
        dotRef.current.style.opacity = hoverKind === 'input' ? '0' : '1';
      }
    };

    const onMouseDown = () => {
      pressed = true;
    };
    const onMouseUp = () => {
      pressed = false;
    };
    const onMouseLeave = () => updateVisibility(false);
    const onMouseEnter = () => updateVisibility(true);

    const tick = () => {
      ringX += (targetRingX - ringX) * 0.22;
      ringY += (targetRingY - ringY) * 0.22;

      const isHovering = hoverKind === 'button' || hoverKind === 'link';
      const ringScale = pressed ? 0.84 : isHovering ? (hoverKind === 'button' ? 1.42 : 1.24) : 1;
      const dotScale = pressed ? 1.4 : isHovering ? 0.3 : 1;

      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%) scale(${ringScale})`;
        ringRef.current.dataset.state = hoverKind;
      }
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${dotX}px, ${dotY}px, 0) translate(-50%, -50%) scale(${dotScale})`;
      }
      if (emblemRef.current) {
        emblemRef.current.style.opacity = isHovering && !pressed ? '0.92' : '0';
        emblemRef.current.style.transform = isHovering ? 'scale(1)' : 'scale(0.6)';
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('mousedown', onMouseDown, { passive: true });
    window.addEventListener('mouseup', onMouseUp, { passive: true });
    document.addEventListener('mouseleave', onMouseLeave);
    document.addEventListener('mouseenter', onMouseEnter);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      document.documentElement.classList.remove('abraz-custom-cursor');
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      document.removeEventListener('mouseleave', onMouseLeave);
      document.removeEventListener('mouseenter', onMouseEnter);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className="print:hidden pointer-events-none fixed inset-0 z-[9999] overflow-hidden"
    >
      {/* ABRAZ precision outer ring */}
      <div
        ref={ringRef}
        data-testid="abraz-cursor-ring"
        className="fixed top-0 left-0 opacity-0 w-9 h-9 rounded-full border border-slate-900/35 dark:border-white/40 bg-white/10 dark:bg-slate-950/20 backdrop-blur-[2px] flex items-center justify-center transition-[opacity,border-color,background-color] duration-150 will-change-transform"
        style={{
          boxShadow:
            theme === 'dark'
              ? '0 4px 18px rgba(59, 130, 246, 0.22)'
              : '0 4px 14px rgba(15, 76, 129, 0.16)',
        }}
      >
        <img
          ref={emblemRef}
          src={logoSrc}
          alt=""
          className="w-4 h-4 object-contain opacity-0 transition-[opacity,transform] duration-150 select-none"
          referrerPolicy="no-referrer"
        />
      </div>

      {/* Center geometric dot */}
      <div
        ref={dotRef}
        data-testid="abraz-cursor-dot"
        className="fixed top-0 left-0 opacity-0 w-2 h-2 rounded-full bg-[#0F4C81] dark:bg-blue-400 transition-opacity duration-150 will-change-transform"
      />
    </div>
  );
};
