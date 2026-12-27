import React, { useMemo } from 'react';
import type { CorporateExperienceConfig } from '../../types/corporateExperience';
import type { TeamMember } from '../../types/platform';
import { selectFoundingTeamMembers } from '../../utils/corporateExperience';
import { TeamMemberCard } from './TeamMember';

interface FoundingTeamProps {
  config: CorporateExperienceConfig;
  team: TeamMember[];
  lang: 'ar' | 'en';
  onNavigate: (path: string) => void;
}

/**
 * STRICT GOVERNANCE: Displays EXACTLY TWO approved leaders ONLY:
 * 1) Muhamad Omar Al-Abraz (Founder)
 * 2) Ahmed Al-Ameen (Operations, Supply Chain, Social Media Marketing & Training)
 */
export const FoundingTeam: React.FC<FoundingTeamProps> = ({
  config,
  team,
  lang,
  onNavigate,
}) => {
  const ar = lang === 'ar';
  const members = useMemo(
    () => selectFoundingTeamMembers(team, config.foundingTeamOverrides),
    [team, config.foundingTeamOverrides]
  );

  return (
    <section
      id="founding-team"
      aria-labelledby="founding-team-heading"
      className="relative bg-white py-20 lg:py-28 border-b border-[#E2E8F0]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Section Header */}
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-semibold tracking-wide text-[#1D4ED8]">
            {ar ? 'القيادة والتنفيذ' : 'Leadership & Execution'}
          </p>
          <h2
            id="founding-team-heading"
            className="font-display text-3xl sm:text-4xl font-bold text-[#0B192C] leading-tight text-balance"
          >
            {ar ? config.foundingTeamHeadlineAr : config.foundingTeamHeadlineEn}
          </h2>
          <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
            {ar ? config.foundingTeamSubtitleAr : config.foundingTeamSubtitleEn}
          </p>
        </div>

        {/* Balanced 2-Column Editorial Layout — Strictly 2 People */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 items-stretch">
          {members.map((member, idx) => (
            <TeamMemberCard
              key={member.id}
              member={member}
              lang={lang}
              index={idx}
              onViewProfile={(slug) => onNavigate(`/team/${slug}`)}
            />
          ))}
        </div>
      </div>
    </section>
  );
};
