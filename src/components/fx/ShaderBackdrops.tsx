import React, { useEffect, useRef } from 'react';

/**
 * ABRAZ+ Volumetric Black Hole & Photon Ring Backdrop.
 * Smooth 60fps orbital plasma & gravitational lens canvas paused automatically
 * when scrolled offscreen or tab is hidden, with static fallback under reduced motion.
 */
export const BlackHoleBackdrop: React.FC<{
  className?: string;
  intensity?: 'hero' | 'subtle';
}> = ({ className = '', intensity = 'hero' }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let isVisible = true;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = container.clientWidth || 1200;
    let height = container.clientHeight || 640;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = container.clientWidth || 1200;
      height = container.clientHeight || 640;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    observer.observe(container);

    const orbitNodes = Array.from({ length: intensity === 'hero' ? 68 : 34 }, (_, i) => ({
      angle: (i / (intensity === 'hero' ? 68 : 34)) * Math.PI * 2,
      radiusFactor: 0.78 + Math.random() * 0.85,
      speed: (0.002 + Math.random() * 0.0035) * (i % 2 === 0 ? 1 : 0.72),
      size: 1 + Math.random() * 1.8,
      hue: i % 3 === 0 ? 'rgba(124, 58, 237,' : i % 2 === 0 ? 'rgba(6, 182, 212,' : 'rgba(59, 130, 246,',
    }));

    let t = 0;
    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);

      const cx = width * (width >= 768 ? 0.56 : 0.5);
      const cy = height * 0.52;
      const baseRadius = Math.min(width, height) * (intensity === 'hero' ? 0.24 : 0.2);

      // Ambient outer nebula halo
      const nebula = ctx.createRadialGradient(cx, cy, baseRadius * 0.4, cx, cy, baseRadius * 2.5);
      nebula.addColorStop(0, 'rgba(37, 99, 235, 0.22)');
      nebula.addColorStop(0.38, 'rgba(6, 182, 212, 0.14)');
      nebula.addColorStop(0.7, 'rgba(124, 58, 237, 0.08)');
      nebula.addColorStop(1, 'rgba(7, 11, 20, 0)');
      ctx.fillStyle = nebula;
      ctx.fillRect(0, 0, width, height);

      // Gravitational tilted accretion rings
      const tilts = [-0.22, -0.18, 0.08];
      tilts.forEach((tilt, idx) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(tilt + Math.sin(t * 0.4 + idx) * 0.03);
        ctx.scale(1.55, 0.44 + idx * 0.08);
        const ringR = baseRadius * (1.16 + idx * 0.16);
        const grad = ctx.createRadialGradient(0, 0, ringR * 0.72, 0, 0, ringR * 1.15);
        grad.addColorStop(0, 'rgba(6, 182, 212, 0)');
        grad.addColorStop(0.55, idx === 1 ? 'rgba(124, 58, 237, 0.22)' : 'rgba(6, 182, 212, 0.26)');
        grad.addColorStop(0.85, 'rgba(56, 189, 248, 0.18)');
        grad.addColorStop(1, 'rgba(6, 182, 212, 0)');
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 14 - idx * 3;
        ctx.stroke();
        ctx.restore();
      });

      // Photon sphere & obsidian core singularity
      const photonGlow = ctx.createRadialGradient(cx, cy, baseRadius * 0.62, cx, cy, baseRadius * 0.96);
      photonGlow.addColorStop(0, 'rgba(7, 11, 20, 0.98)');
      photonGlow.addColorStop(0.74, 'rgba(7, 11, 20, 0.96)');
      photonGlow.addColorStop(0.88, 'rgba(56, 189, 248, 0.55)');
      photonGlow.addColorStop(0.94, 'rgba(124, 58, 237, 0.25)');
      photonGlow.addColorStop(1, 'rgba(6, 182, 212, 0)');

      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius * 0.96, 0, Math.PI * 2);
      ctx.fillStyle = photonGlow;
      ctx.fill();

      // Solid abyssal core
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius * 0.66, 0, Math.PI * 2);
      ctx.fillStyle = '#050811';
      ctx.fill();

      // Orbiting luminous micro-nodes
      orbitNodes.forEach((node) => {
        if (!reducedMotion) {
          node.angle += node.speed;
        }
        const rx = Math.cos(node.angle) * baseRadius * node.radiusFactor * 1.48;
        const ry = Math.sin(node.angle) * baseRadius * node.radiusFactor * 0.52;
        const rotatedX = rx * Math.cos(-0.2) - ry * Math.sin(-0.2);
        const rotatedY = rx * Math.sin(-0.2) + ry * Math.cos(-0.2);
        const alpha = 0.28 + 0.35 * ((Math.sin(node.angle * 2 + t) + 1) * 0.5);
        ctx.beginPath();
        ctx.arc(cx + rotatedX, cy + rotatedY, node.size, 0, Math.PI * 2);
        ctx.fillStyle = `${node.hue} ${alpha.toFixed(2)})`;
        ctx.fill();
      });
    };

    let rafId = 0;
    const loop = () => {
      if (isVisible && !document.hidden) {
        t += 0.016;
        drawFrame();
      }
      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    drawFrame();
    if (!reducedMotion) {
      rafId = window.requestAnimationFrame(loop);
    }

    window.addEventListener('resize', resize, { passive: true });
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [intensity]);

  return (
    <div ref={containerRef} aria-hidden="true" className={`pointer-events-none ${className}`}>
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
};

/**
 * Subtle vertical terminal data rain layer for digital sections.
 * Low-opacity ambient glyph columns paused offscreen & disabled under reduced motion.
 */
export const TerminalRainBackdrop: React.FC<{
  className?: string;
  opacity?: number;
}> = ({ className = '', opacity = 0.14 }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    let isVisible = true;
    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    observer.observe(container);

    const glyphs = ['0', '1', 'A', 'B', 'R', 'Z', '+', ':', '|'];
    let width = container.clientWidth || 1000;
    let height = container.clientHeight || 420;
    const colSpacing = 28;
    let drops: number[] = [];

    const resize = () => {
      width = container.clientWidth || 1000;
      height = container.clientHeight || 420;
      canvas.width = width;
      canvas.height = height;
      const cols = Math.max(8, Math.floor(width / colSpacing));
      drops = Array.from({ length: cols }, () => Math.random() * -30);
    };
    resize();

    let lastTick = 0;
    let rafId = 0;
    const render = (now: number) => {
      if (isVisible && !document.hidden && now - lastTick > 75) {
        lastTick = now;
        ctx.fillStyle = 'rgba(7, 11, 20, 0.16)';
        ctx.fillRect(0, 0, width, height);

        ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
        drops.forEach((y, colIdx) => {
          const glyph = glyphs[Math.floor(Math.random() * glyphs.length)];
          ctx.fillStyle = colIdx % 4 === 0 ? 'rgba(124, 58, 237, 0.72)' : 'rgba(6, 182, 212, 0.72)';
          ctx.fillText(glyph, colIdx * colSpacing, y * 16);
          if (y * 16 > height && Math.random() > 0.94) {
            drops[colIdx] = 0;
          } else {
            drops[colIdx] = y + 1;
          }
        });
      }
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    window.addEventListener('resize', resize, { passive: true });
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      style={{ opacity }}
      className={`pointer-events-none overflow-hidden ${className}`}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
};
