export type ServicePillarIntakeCategory =
  | 'administrative'
  | 'financial'
  | 'digital'
  | 'consulting'
  | 'erp_systems';

export interface CoreServicePillar {
  id: string;
  number: string; // '01' .. '04'
  slug: string; // matches existing /services/:slug when available
  intakeCategory: ServicePillarIntakeCategory;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  summaryAr: string;
  summaryEn: string;
  problemsSolvedAr: string[];
  problemsSolvedEn: string[];
  deliverablesAr: string[];
  deliverablesEn: string[];
  executionMethodAr: string;
  executionMethodEn: string;
  relatedServiceSlugs: string[];
  icon: 'building' | 'shield-check' | 'database' | 'file-spreadsheet';
  featured: boolean;
  displayOrder: number;
}

export interface ClientJourneyStage {
  id: string;
  number: string; // '01' .. '04'
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  focusAr: string;
  focusEn: string;
  outputsAr: string[];
  outputsEn: string[];
  side: 'right' | 'left';
  displayOrder: number;
}

export type MethodologyTrack = 'understand' | 'design' | 'execute' | 'review' | 'improve';

export interface CorporateMethodologyStage {
  id: string;
  number: string; // '01' .. '06'
  key: 'analysis' | 'planning' | 'design' | 'execution' | 'review' | 'improvement';
  track: MethodologyTrack;
  labelAr: string;
  labelEn: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  keyActionAr: string;
  keyActionEn: string;
  outputAr: string;
  outputEn: string;
  layerDepth: number; // 0 .. 5 visual stack ordering
  displayOrder: number;
}

export interface FoundingMemberOverride {
  memberId: 'tm-muhamad-alabraz' | 'tm-ahmed-alameen';
  roleLabelAr: string;
  roleLabelEn: string;
  focusAreasAr: string[];
  focusAreasEn: string[];
  bioAr: string;
  bioEn: string;
  officialPhotoUrl?: string;
}

export interface FinalCtaConfig {
  headlineAr: string;
  headlineEn: string;
  subtitleAr: string;
  subtitleEn: string;
  primaryButtonAr: string;
  primaryButtonEn: string;
  secondaryButtonAr: string;
  secondaryButtonEn: string;
}

export interface CorporateExperienceConfig {
  servicesHeadlineAr: string;
  servicesHeadlineEn: string;
  servicesSubtitleAr: string;
  servicesSubtitleEn: string;
  services: CoreServicePillar[]; // strictly 4 approved core services
  journeyHeadlineAr: string;
  journeyHeadlineEn: string;
  journeySubtitleAr: string;
  journeySubtitleEn: string;
  journeyStages: ClientJourneyStage[]; // strictly 4 stages
  methodologyHeadlineAr: string;
  methodologyHeadlineEn: string;
  methodologyHeadlineHighlightAr: string;
  methodologyHeadlineHighlightEn: string;
  methodologySubtitleAr: string;
  methodologySubtitleEn: string;
  methodologyStages: CorporateMethodologyStage[]; // strictly 6 stages
  foundingTeamHeadlineAr: string;
  foundingTeamHeadlineEn: string;
  foundingTeamSubtitleAr: string;
  foundingTeamSubtitleEn: string;
  foundingTeamOverrides: FoundingMemberOverride[]; // strictly 2 members
  finalCta: FinalCtaConfig;
  updatedAt: string;
}

export interface ResolvedFoundingMember {
  id: 'tm-muhamad-alabraz' | 'tm-ahmed-alameen';
  slug: string;
  isFounder: boolean;
  nameAr: string;
  nameEn: string;
  roleLabelAr: string;
  roleLabelEn: string;
  bioAr: string;
  bioEn: string;
  focusAreasAr: string[];
  focusAreasEn: string[];
  photoUrl: string;
  monogramAr: string;
  monogramEn: string;
  linkedInUrl?: string;
}
