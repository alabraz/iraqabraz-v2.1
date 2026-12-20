import React, { useEffect, useRef, useState } from 'react';
import { Award } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

const GOLD_PALETTE = ['#F5D061', '#E2B44F', '#FFF0B3', '#C9962D'];

export const AbrazBadge3D: React.FC = () => {
  const { lang, theme, data } = usePlatform();
  const ar = lang === 'ar';

  const cardRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sheenRef = useRef<HTMLDivElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const targetTiltRef = useRef({ rx: 0, ry: 0 });
  const currentTiltRef = useRef({ rx: 0, ry: 0 });
  const [celebrations, setCelebrations] = useState(0);

  const brand = data?.brandSettings;
  const logoSrc =
    theme === 'dark'
      ? brand?.darkLogoUrl || data?.company?.logoDarkUrl || brand?.primaryLogoUrl || '/assets/brand/abraz-mark-dark-v2.png'
      : brand?.lightLogoUrl || data?.company?.logoLightUrl || brand?.primaryLogoUrl || '/assets/brand/abraz-mark-dark-v2.png';

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;

    const renderLoop = () => {
      // Smooth non-bouncy exponential damping
      const c = currentTiltRef.current;
      const t = targetTiltRef.current;
      c.rx += (t.rx - c.rx) * 0.14;
      c.ry += (t.ry - c.ry) * 0.14;

      if (cardRef.current && !reduced) {
        cardRef.current.style.transform = `perspective(900px) rotateX(${c.rx.toFixed(2)}deg) rotateY(${c.ry.toFixed(2)}deg)`;
      }
      if (sheenRef.current && !reduced) {
        const sx = 50 + c.ry * 2.8;
        const sy = 50 - c.rx * 2.8;
        sheenRef.current.style.background = `radial-gradient(circle at ${sx}% ${sy}%, rgba(255,244,200,0.28), rgba(255,255,255,0.06) 36%, transparent 66%)`;
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          const next: Particle[] = [];
          for (const p of particlesRef.current) {
            p.life -= 1;
            if (p.life <= 0) continue;
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.14; // restrained gravity
            p.vx *= 0.985;
            const alpha = Math.max(0, p.life / p.maxLife);
            ctx.globalAlpha = alpha;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            next.push(p);
          }
          ctx.globalAlpha = 1;
          particlesRef.current = next;
        }
      }

      raf = window.requestAnimationFrame(renderLoop);
    };

    raf = window.requestAnimationFrame(renderLoop);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const updateTiltFromPointer = (clientX: number, clientY: number) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = (clientX - rect.left) / rect.width - 0.5;
    const ny = (clientY - rect.top) / rect.height - 0.5;
    targetTiltRef.current = {
      rx: Math.max(-14, Math.min(14, -ny * 22)),
      ry: Math.max(-14, Math.min(14, nx * 24)),
    };
  };

  const triggerGoldCelebration = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCelebrations((n) => n + 1);
      return;
    }
    const canvas = canvasRef.current;
    if (canvas) {
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      const burst: Particle[] = [];
      for (let i = 0; i < 28; i++) {
        const angle = (Math.PI * 2 * i) / 28 + (Math.random() - 0.5) * 0.25;
        const speed = 2.1 + Math.random() * 2.8;
        burst.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.6,
          size: 1.8 + Math.random() * 2.6,
          life: 44 + Math.floor(Math.random() * 20),
          maxLife: 64,
          color: GOLD_PALETTE[i % GOLD_PALETTE.length],
        });
      }
      particlesRef.current = [...particlesRef.current.slice(-24), ...burst];
    }
    setCelebrations((n) => n + 1);
  };

  return (
    <div
      data-testid="abraz-badge-3d"
      className="relative flex flex-col items-center justify-center py-4 select-none"
    >
      {/* Gold Celebration Canvas */}
      <canvas
        ref={canvasRef}
        width={340}
        height={340}
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] h-[340px] z-20"
      />

      <div
        ref={cardRef}
        role="button"
        tabIndex={0}
        aria-label={ar ? 'وسام الأبرز ثلاثي الأبعاد - اضغط للتفاعل' : 'ABRAZ 3D Emblem Badge - tap to interact'}
        onPointerMove={(e) => updateTiltFromPointer(e.clientX, e.clientY)}
        onPointerLeave={() => {
          targetTiltRef.current = { rx: 0, ry: 0 };
        }}
        onClick={triggerGoldCelebration}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            triggerGoldCelebration();
          }
        }}
        className="relative z-10 w-64 sm:w-72 aspect-[4/5] rounded-[2rem] p-[1.5px] cursor-pointer will-change-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        style={{
          background:
            'linear-gradient(145deg, rgba(245,208,97,0.72), rgba(15,76,129,0.55) 45%, rgba(255,255,255,0.28))',
          boxShadow: '0 28px 64px rgba(2, 6, 23, 0.42)',
        }}
      >
        <div className="relative w-full h-full rounded-[calc(2rem-1.5px)] overflow-hidden bg-gradient-to-br from-[#0E1525] via-[#0B1220] to-[#060910] flex flex-col items-center justify-between p-7 text-center text-white">
          {/* Dynamic Specular Sheen */}
          <div
            ref={sheenRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
          />

          <div className="relative flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-300/90">
            <Award className="w-3.5 h-3.5" />
            <span>{ar ? 'الهوية الرسمية' : 'Official Emblem'}</span>
          </div>

          <div className="relative flex items-center justify-center w-28 h-28 rounded-[1.75rem] border border-amber-300/35 bg-white/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_16px_40px_rgba(0,0,0,0.45)]">
            <img
              src={logoSrc}
              alt={ar ? 'شعار الأبرز' : 'ABRAZ Official Emblem'}
              className="w-16 h-16 object-contain pointer-events-none"
              referrerPolicy="no-referrer"
            />
          </div>

          <div className="relative space-y-1">
            <div className="font-display text-2xl font-bold tracking-tight text-white">
              {ar ? 'الأبرز' : 'ABRAZ'}
            </div>
            <div className="text-xs text-slate-300/85">
              {ar ? 'التميّز الإداري والرقمي' : 'Executive & Digital Excellence'}
            </div>
            <div className="pt-2 text-[10px] text-amber-200/75 font-mono tabular-nums">
              {celebrations > 0
                ? ar ? 'شكراً لتفاعلك ✨' : 'Interactive Seal Activated ✨'
                : ar ? 'حرّك أو اضغط للتفاعل' : 'Tilt or tap the seal'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
