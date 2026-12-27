import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Database,
  FileSpreadsheet,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { CoreServicePillar } from '../../types/corporateExperience';
import { ABRAZ_EASE } from '../../lib/motionTokens';

interface ServiceCardProps {
  service: CoreServicePillar;
  lang: 'ar' | 'en';
  spanClass: string;
  featured?: boolean;
  index: number;
  onExplore: (service: CoreServicePillar) => void;
  onRequest: (service: CoreServicePillar) => void;
}

const SERVICE_ICONS: Record<CoreServicePillar['icon'], React.FC<{ className?: string }>> = {
  building: Building2,
  'shield-check': ShieldCheck,
  database: Database,
  'file-spreadsheet': FileSpreadsheet,
};

export const ServiceCard: React.FC<ServiceCardProps> = ({
  service,
  lang,
  spanClass,
  featured = false,
  index,
  onExplore,
  onRequest,
}) => {
  const ar = lang === 'ar';
  const ArrowIcon = ar ? ArrowLeft : ArrowRight;
  const Icon = SERVICE_ICONS[service.icon] || Building2;
  const cardRef = useRef<HTMLElement | null>(null);
  const [spot, setSpot] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setSpot({ x, y, active: true });
  };

  const handlePointerLeave = () => {
    setSpot((prev) => ({ ...prev, active: false }));
  };

  const title = ar ? service.titleAr : service.titleEn;
  const subtitle = ar ? service.subtitleAr : service.subtitleEn;
  const summary = ar ? service.summaryAr : service.summaryEn;
  const deliverables = ar ? service.deliverablesAr : service.deliverablesEn;

  return (
    <motion.article
      ref={cardRef}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.55, delay: index * 0.06, ease: ABRAZ_EASE }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      data-testid={`corporate-service-card-${service.number}`}
      className={`${spanClass} group relative rounded-2xl border border-[#E2E8F0] bg-white hover:border-[#2563EB]/45 hover:-translate-y-0.5 hover:shadow-[0_18px_42px_-22px_rgba(11,25,44,0.22)] transition-[transform,border-color,box-shadow] duration-300 overflow-hidden flex flex-col justify-between`}
    >
      {/* Subtle GPU-friendly spotlight overlay driven by pointer coordinates */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: spot.active ? 1 : 0,
          background: `radial-gradient(460px circle at ${spot.x}% ${spot.y}%, rgba(37, 99, 235, 0.075), rgba(29, 78, 216, 0.02) 42%, transparent 72%)`,
        }}
      />

      {/* Quiet architectural corner highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-[#1D4ED8]/0 to-transparent group-hover:via-[#2563EB]/60 transition-all duration-300"
      />

      <div className={`relative z-10 flex flex-col flex-1 justify-between gap-7 ${featured ? 'p-7 sm:p-9' : 'p-6 sm:p-8'}`}>
        <div className="space-y-5">
          {/* Top header row: icon + quiet subtitle + large structural numeral */}
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-3">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F7F9FC] text-[#1D4ED8] group-hover:bg-[#1D4ED8] group-hover:text-white group-hover:border-[#1D4ED8] transition-colors duration-200">
                <Icon className="h-5 w-5" />
              </div>
              <p className="text-xs font-medium text-[#475569]">{subtitle}</p>
            </div>
            <span
              className={`font-display tabular-nums font-bold leading-none select-none transition-colors duration-300 ${
                featured
                  ? 'text-5xl sm:text-6xl text-[#0B192C]/[0.11] group-hover:text-[#1D4ED8]/24'
                  : 'text-4xl sm:text-5xl text-[#0B192C]/[0.11] group-hover:text-[#1D4ED8]/24'
              }`}
              aria-hidden="true"
            >
              {service.number}
            </span>
          </div>

          <div className="space-y-3">
            <h3
              className={`font-display font-bold text-[#0B192C] leading-snug text-balance ${
                featured ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl'
              }`}
            >
              {title}
            </h3>
            <p className="text-sm sm:text-[15px] text-[#475569] leading-relaxed max-w-2xl">
              {summary}
            </p>
          </div>

          {/* Quiet hairline-separated deliverables preview */}
          {deliverables.length > 0 && (
            <div className="pt-4 border-t border-[#E2E8F0]/80 space-y-2">
              <div className="text-[11px] font-semibold text-[#1E3A5F]">
                {ar ? 'أبرز المخرجات:' : 'Key deliverables:'}
              </div>
              <ul className="space-y-1.5 text-xs sm:text-[13px] text-[#475569]">
                {deliverables.slice(0, featured ? 3 : 2).map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2 leading-relaxed">
                    <span className="mt-2 h-1 w-1 rounded-full bg-[#1D4ED8] shrink-0" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Single-line balanced action footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-[#E2E8F0]">
          <button
            type="button"
            onClick={() => onExplore(service)}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0B192C] hover:text-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 rounded-lg py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{ar ? 'استكشف نطاق الخدمة' : 'Explore Scope'}</span>
            <ArrowIcon className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
          </button>

          <button
            type="button"
            onClick={() => onRequest(service)}
            className="inline-flex items-center justify-center px-4 py-2.5 min-h-[40px] rounded-xl bg-[#0B192C] hover:bg-[#1D4ED8] text-white text-xs sm:text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {ar ? 'اطلب هذه الخدمة' : 'Request Service'}
          </button>
        </div>
      </div>
    </motion.article>
  );
};
