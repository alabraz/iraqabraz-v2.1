import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Linkedin } from 'lucide-react';
import type { ResolvedFoundingMember } from '../../types/corporateExperience';
import { ABRAZ_EASE } from '../../lib/motionTokens';

interface TeamMemberCardProps {
  member: ResolvedFoundingMember;
  lang: 'ar' | 'en';
  index: number;
  onViewProfile: (slug: string) => void;
}

export const TeamMemberCard: React.FC<TeamMemberCardProps> = ({
  member,
  lang,
  index,
  onViewProfile,
}) => {
  const ar = lang === 'ar';
  const ArrowIcon = ar ? ArrowLeft : ArrowRight;
  const [imgFailed, setImgFailed] = useState(false);

  const displayName = ar ? member.nameAr : member.nameEn;
  const secondaryName = ar ? member.nameEn : member.nameAr;
  const roleLabel = ar ? member.roleLabelAr : member.roleLabelEn;
  const bio = ar ? member.bioAr : member.bioEn;
  const focusAreas = ar ? member.focusAreasAr : member.focusAreasEn;

  return (
    <motion.article
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.55, delay: index * 0.1, ease: ABRAZ_EASE }}
      data-testid="founding-team-card"
      data-member-id={member.id}
      className="group rounded-2xl border border-[#E2E8F0] bg-white hover:border-[#2563EB]/40 hover:shadow-[0_20px_44px_-24px_rgba(11,25,44,0.2)] transition-[border-color,box-shadow] duration-300 overflow-hidden flex flex-col h-full"
    >
      {/* Clean Editorial Portrait Frame (Uses verified official photo only, monogram fallback on error) */}
      <div className="relative aspect-[16/10] bg-[#F7F9FC] overflow-hidden border-b border-[#E2E8F0]">
        {!imgFailed && member.photoUrl ? (
          <img
            src={member.photoUrl}
            alt={displayName}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-[50%_20%] transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#F7F9FC] to-[#EFF6FF] text-[#0B192C]">
            <span className="font-display text-5xl font-bold tracking-tight text-[#1E3A5F]">
              {ar ? member.monogramAr : member.monogramEn}
            </span>
          </div>
        )}
      </div>

      {/* Editorial Bio & Focus Areas */}
      <div className="flex-1 p-6 sm:p-8 flex flex-col justify-between gap-6">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#1D4ED8]">{roleLabel}</p>
            <h3 className="font-display text-2xl sm:text-[26px] font-bold text-[#0B192C] leading-snug">
              {displayName}
            </h3>
            <p className="text-xs font-medium text-[#64748B] text-start">
              <span dir={ar ? 'ltr' : 'rtl'} className="inline-block">
                {secondaryName}
              </span>
            </p>
          </div>

          <p className="text-sm sm:text-[15px] text-[#475569] leading-relaxed">{bio}</p>

          {focusAreas.length > 0 && (
            <div className="pt-4 border-t border-[#E2E8F0]/80">
              <p className="text-[11px] font-semibold text-[#1E3A5F] mb-2">
                {ar ? 'مجالات التركيز:' : 'Core Focus:'}
              </p>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-[13px] text-[#475569]">
                {focusAreas.map((area, i) => (
                  <React.Fragment key={i}>
                    {i > 0 && (
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                    )}
                    <span>{area}</span>
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-[#E2E8F0] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onViewProfile(member.slug)}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0B192C] hover:text-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg py-1 cursor-pointer transition-colors whitespace-nowrap"
          >
            <span>{ar ? 'عرض الملف المهني' : 'View Profile'}</span>
            <ArrowIcon className="w-4 h-4" />
          </button>

          {member.linkedInUrl && (
            <a
              href={member.linkedInUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${member.nameEn} LinkedIn`}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8F0] text-[#475569] hover:text-[#1D4ED8] hover:border-[#2563EB]/45 transition-colors shrink-0"
            >
              <Linkedin className="w-4 h-4" />
            </a>
          )}
        </div>
      </div>
    </motion.article>
  );
};
