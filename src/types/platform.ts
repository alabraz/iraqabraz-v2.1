import type { CorporateExperienceConfig } from './corporateExperience';
import type { ContentSocialLinkRecord } from '../utils/contentSocialLinks';
import type {
  ServiceRequestSourceType,
  ServiceRequestIntent,
} from '../utils/serviceRequestRouting';

export type {
  ContentSocialEntityType,
  ContentSocialPlatform,
  ContentSocialLinkKind,
  ContentSocialLinkRecord,
} from '../utils/contentSocialLinks';
export type { ServiceRequestSourceType, ServiceRequestIntent } from '../utils/serviceRequestRouting';

export type Language = 'ar' | 'en';
export type Currency = 'IQD' | 'USD';

export interface BilingualText {
  ar: string;
  en: string;
}

export type AdminRole =
  | 'super_admin'
  | 'editor'
  | 'team_manager'
  | 'library_manager'
  | 'recruitment_manager'
  | 'requests_manager';

export type SocialLinkDisplayLocation = 'header' | 'footer' | 'contact' | 'hero' | 'about';

export type SocialPlatformIconKind = 'builtin' | 'lucide' | 'custom_svg';

export interface SocialPlatformDefinition {
  id: string;
  key: string;
  nameAr: string;
  nameEn: string;
  iconKind: SocialPlatformIconKind;
  iconValue: string;
  customSvg?: string;
  baseUrlPrefix?: string;
  placeholder?: string;
  defaultLinkType: 'social' | 'professional' | 'website' | 'contact' | 'custom';
  isBuiltIn: boolean;
  isActive: boolean;
  order: number;
}

export interface SocialLinkItem {
  id: string;
  platform: string;
  platformKey?: string;
  icon: string;
  customSvg?: string;
  username?: string;
  url: string;
  label?: string;
  linkType?: 'social' | 'professional' | 'website' | 'contact' | 'custom';
  displayLocations?: SocialLinkDisplayLocation[];
  isVisible: boolean;
  order: number;
}

export interface PageSeoMeta {
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
}

export interface CompanyInfo {
  nameAr: string;
  nameEn: string;
  taglineAr: string;
  taglineEn: string;
  introAr: string;
  introEn: string;
  visionAr: string;
  visionEn: string;
  missionAr: string;
  missionEn: string;
  philosophyAr: string;
  philosophyEn: string;
  strategicApproachAr: string;
  strategicApproachEn: string;
  methodologyAr: string;
  methodologyEn: string;
  values: Array<{ id: string; titleAr: string; titleEn: string; descAr: string; descEn: string }>;
  whyChooseAr: Array<{ id: string; title: string; desc: string }>;
  whyChooseEn: Array<{ id: string; title: string; desc: string }>;
  email: string;
  phone: string;
  whatsappIntl: string;
  instagramHandle: string;
  websiteUrl: string;
  locationAr: string;
  locationEn: string;
  businessHoursAr: string;
  businessHoursEn: string;
  socialLinks: SocialLinkItem[];
  brandAccentHex: string;
  logoLightUrl: string;
  logoDarkUrl: string;
  defaultLanguage: Language;
  defaultCurrency: Currency;
  teamTerminologyMode: 'team' | 'network';
  seoByPage: Record<string, PageSeoMeta>;
}

export interface HomepageContent {
  heroHeadlineAr: string;
  heroHeadlineEn: string;
  heroSubtitleAr: string;
  heroSubtitleEn: string;
  heroImageUrl: string;
  aboutHeadingAr: string;
  aboutHeadingEn: string;
  aboutBodyAr: string;
  aboutBodyEn: string;
  capabilities: Array<{
    id: string;
    index: string;
    titleAr: string;
    titleEn: string;
    descAr: string;
    descEn: string;
  }>;
  solutions: Array<{
    id: string;
    titleAr: string;
    titleEn: string;
    summaryAr: string;
    summaryEn: string;
    targetAudienceAr: string;
    targetAudienceEn: string;
  }>;
  ctaHeadingAr: string;
  ctaHeadingEn: string;
  ctaBodyAr: string;
  ctaBodyEn: string;
  footerNoticeAr: string;
  footerNoticeEn: string;
  sectionOrder?: string[];
  visibleSections: {
    about: boolean;
    capabilities: boolean;
    services: boolean;
    systems: boolean;
    portfolio: boolean;
    team: boolean;
    library: boolean;
    solutions: boolean;
    whyAbraz: boolean;
    testimonials: boolean;
    cta: boolean;
    contact: boolean;
  };
}

export type ServiceCategoryId =
  | 'administrative'
  | 'financial'
  | 'digital'
  | 'business_dev'
  | 'design_branding'
  | 'training';

export type PricingModelType =
  | 'custom_quote'
  | 'starting_at'
  | 'range'
  | 'fixed'
  | 'monthly'
  | 'annual'
  | 'per_user'
  | 'per_project'
  | 'free_consultation';

export type StrategicServiceCategorySlug =
  | 'business_systems_erp'
  | 'crm_customer_management'
  | 'workflow_automation'
  | 'web_app_development'
  | 'digital_transformation'
  | 'financial_admin_consulting'
  | 'business_analysis_reporting'
  | 'training_digital_products';

export interface StrategicServiceCategory {
  id: string;
  slug: StrategicServiceCategorySlug | string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  icon: string;
  displayOrder: number;
  isActive: boolean;
}

export interface ServiceFaqItem {
  id: string;
  questionAr: string;
  questionEn: string;
  answerAr: string;
  answerEn: string;
}

export type PublicationStatus = 'draft' | 'published' | 'archived';

export interface MethodologyDeliverable {
  id: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
}

export interface MethodologyLinkedDoc {
  id: string;
  titleAr: string;
  titleEn: string;
  url: string;
}

export interface MethodologyStage {
  id: string;
  stageNumber: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  goalAr: string;
  goalEn: string;
  activitiesAr: string[];
  activitiesEn: string[];
  inputsAr: string[];
  inputsEn: string[];
  deliverables: MethodologyDeliverable[];
  linkedDocuments: MethodologyLinkedDoc[];
  estimatedDurationAr?: string;
  estimatedDurationEn?: string;
  previousStageId?: string | null;
  nextStageId?: string | null;
  icon: string;
  imageUrl?: string;
  displayOrder: number;
  status: PublicationStatus;
  updatedAt: string;
}

export interface ContentCategoryRecord {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  displayOrder: number;
  isActive: boolean;
}

export interface ArticleRevisionEntry {
  id: string;
  actor: string;
  summary: string;
  savedAt: string;
}

export interface ArticleRecord {
  id: string;
  slug: string;
  categorySlug: string;
  authorMemberId?: string;
  titleAr: string;
  titleEn: string;
  excerptAr: string;
  excerptEn: string;
  contentAr: string;
  contentEn: string;
  coverImageUrl?: string;
  tags: string[];
  readingTimeMinutes: number;
  status: PublicationStatus;
  scheduledPublishAt?: string | null;
  publishedAt?: string | null;
  seoTitleAr?: string;
  seoTitleEn?: string;
  seoDescriptionAr?: string;
  seoDescriptionEn?: string;
  ogImageUrl?: string;
  revisions?: ArticleRevisionEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface DigitalProductRecord {
  id: string;
  slug: string;
  category: string;
  titleAr: string;
  titleEn: string;
  shortDescAr: string;
  shortDescEn: string;
  descriptionAr: string;
  descriptionEn: string;
  featuresAr: string[];
  featuresEn: string[];
  format: string;
  priceUSD?: number | null;
  priceIQD?: number | null;
  coverImageUrl?: string;
  downloadUrl?: string;
  isPublicDownload: boolean;
  status: PublicationStatus;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface DataAuditLogRecord {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  actor: string;
  summary: string;
  createdAt: string;
}

export interface ServiceItem {
  id: string;
  slug: string;
  category: ServiceCategoryId;
  strategicCategoryId?: string;
  titleAr: string;
  titleEn: string;
  shortDescAr: string;
  shortDescEn: string;
  descriptionAr: string;
  descriptionEn: string;
  icon: string;
  coverImageUrl?: string;
  galleryUrls?: string[];
  businessProblemsAr?: string[];
  businessProblemsEn?: string[];
  proposedSolutionsAr?: string[];
  proposedSolutionsEn?: string[];
  benefitsAr: string[];
  benefitsEn: string[];
  deliverablesAr: string[];
  deliverablesEn: string[];
  processAr: string[];
  processEn: string[];
  targetAudienceAr?: string[];
  targetAudienceEn?: string[];
  requirementsAr?: string[];
  requirementsEn?: string[];
  technologies?: string[];
  faqs?: ServiceFaqItem[];
  estimatedDurationAr: string;
  estimatedDurationEn: string;
  pricingModel: PricingModelType;
  startingPriceUSD?: number | null;
  startingPriceIQD?: number | null;
  priceMaxUSD?: number | null;
  priceMaxIQD?: number | null;
  customQuoteAvailable: boolean;
  relatedServiceIds: string[];
  relatedProjectIds?: string[];
  implementationStageIds?: string[];
  ctaLabelAr: string;
  ctaLabelEn: string;
  seoTitleAr?: string;
  seoTitleEn?: string;
  seoDescriptionAr?: string;
  seoDescriptionEn?: string;
  ogImageUrl?: string;
  publicationStatus?: PublicationStatus;
  isVisible: boolean;
  isFeatured: boolean;
  order: number;
  updatedAt?: string;
}

export type SystemKind = 'ready_made' | 'custom';
export type SystemStatus = 'available' | 'pilot' | 'custom_only' | 'in_development';

export interface SystemProduct {
  id: string;
  slug: string;
  kind: SystemKind;
  category: string;
  nameAr: string;
  nameEn: string;
  shortDescAr: string;
  shortDescEn: string;
  descriptionAr: string;
  descriptionEn: string;
  featuresAr: string[];
  featuresEn: string[];
  screenshots: string[];
  demoUrl?: string;
  deploymentOptionsAr: string[];
  deploymentOptionsEn: string[];
  pricingModel: PricingModelType;
  subscriptionOptionsAr?: string;
  subscriptionOptionsEn?: string;
  customImplementationAr?: string;
  customImplementationEn?: string;
  startingPriceUSD?: number | null;
  startingPriceIQD?: number | null;
  status: SystemStatus;
  ctaLabelAr: string;
  ctaLabelEn: string;
  relatedSystemIds: string[];
  isVisible: boolean;
  isFeatured: boolean;
  order: number;
}

export type PortfolioCategory =
  | 'websites'
  | 'web_applications'
  | 'applications'
  | 'erp_systems'
  | 'crm_systems'
  | 'business_systems'
  | 'business_automation'
  | 'automation'
  | 'digital_transformation'
  | 'branding_identity'
  | 'design'
  | 'financial_admin_systems'
  | 'financial_projects'
  | 'administrative_solutions'
  | 'consulting'
  | 'data_analysis'
  | 'other_digital_solutions'
  | 'other';

export type ProjectLifecycleStatus = 'completed' | 'in_development' | 'under_maintenance';

export interface ProjectWorkStage {
  id: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
}

export type ClientRelationshipType =
  | 'permanent_client'
  | 'business_partner'
  | 'strategic_partner'
  | 'service_client'
  | 'previous_client';

export type ClientRelationshipStatus = 'active' | 'paused' | 'previous';

export interface PortfolioClientRecord {
  id: string;
  nameAr: string;
  nameEn: string;
  slug: string;
  logoUrl: string;
  businessActivityAr: string;
  businessActivityEn: string;
  industry: string;
  descriptionAr: string;
  descriptionEn: string;
  websiteUrl?: string;
  relationshipType: ClientRelationshipType;
  relationshipStatus: ClientRelationshipStatus;
  cooperationStartDate?: string;
  servicesDelivered: string[];
  displayOrder: number;
  isPublic: boolean;
  isArchived?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BrandColorToken {
  id: string;
  name: string;
  hex: string;
  role: 'primary' | 'secondary' | 'accent' | 'neutral';
  usage?: string;
}

export interface BrandTypographyToken {
  id: string;
  family: string;
  weights: string;
  role: string;
  sampleText?: string;
}

export interface BrandLogoVariation {
  id: string;
  labelAr: string;
  labelEn: string;
  url: string;
  tone: 'light' | 'dark' | 'mono';
  format?: string;
}

export interface BrandIdentityRecord {
  id: string;
  clientId?: string;
  projectId?: string;
  brandNameAr: string;
  brandNameEn: string;
  slug: string;
  primaryLogoUrl: string;
  logoVariations: BrandLogoVariation[];
  colorPalette: BrandColorToken[];
  typography: BrandTypographyToken[];
  usagePatternsAr: string;
  usagePatternsEn: string;
  guidelinesPdfUrl?: string;
  mockupUrls: string[];
  designDate?: string;
  descriptionAr: string;
  descriptionEn: string;
  displayOrder: number;
  isPublic: boolean;
  isArchived?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type PortfolioAssetCategory =
  | 'logo'
  | 'guideline'
  | 'mockup'
  | 'screenshot'
  | 'source'
  | 'archive'
  | 'document';

export interface PortfolioAssetRecord {
  id: string;
  clientId?: string;
  projectId?: string;
  brandIdentityId?: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  mimeType: string;
  fileSizeBytes: number;
  fileCategory: PortfolioAssetCategory;
  visibility: 'public' | 'internal';
  displayOrder: number;
  createdAt: string;
}

export type PortfolioEntityType =
  | 'individual'
  | 'company'
  | 'organization'
  | 'office'
  | 'team'
  | 'institution'
  | 'government'
  | 'other';

export interface PortfolioPdfAttachment {
  id: string;
  title: string;
  fileUrl: string;
  fileName: string;
  fileSizeBytes?: number;
}

export interface PortfolioContributorRole {
  memberId: string;
  roleAr: string;
  roleEn: string;
}

export interface PortfolioProject {
  id: string;
  slug: string;
  category: PortfolioCategory;
  entityType?: PortfolioEntityType;
  clientId?: string;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  descriptionAr: string;
  descriptionEn: string;
  problemAr: string;
  problemEn: string;
  solutionAr: string;
  solutionEn: string;
  resultsAr?: string;
  resultsEn?: string;
  clientName?: string;
  clientLogoUrl?: string;
  showClientName?: boolean;
  showClientLogo?: boolean;
  clientPermitted: boolean;
  projectDate: string;
  status: 'completed' | 'ongoing' | 'internal_flagship';
  servicesProvided?: string[];
  technologies: string[];
  contributorIds: string[];
  contributorRoles?: PortfolioContributorRole[];
  coverImageUrl: string;
  galleryUrls: string[];
  pdfs?: PortfolioPdfAttachment[];
  externalUrl?: string;
  entityLinks?: Array<{ label: string; url: string }>;
  relatedProjectIds: string[];
  isVisible: boolean;
  isFeatured: boolean;
  order: number;
  // Extended Portfolio CMS fields (Migration 015)
  partnerClientId?: string;
  brandIdentityId?: string;
  projectLifecycleStatus?: ProjectLifecycleStatus;
  businessActivityAr?: string;
  businessActivityEn?: string;
  previewUrl?: string;
  liveUrl?: string;
  workStages?: ProjectWorkStage[];
  isArchived?: boolean;
  seoTitleAr?: string;
  seoTitleEn?: string;
  seoDescriptionAr?: string;
  seoDescriptionEn?: string;
  ogImageUrl?: string;
}

export type TeamWorkKind = 'achievement' | 'post' | 'project';

export interface TeamWorkItem {
  id: string;
  memberId: string;
  kind: TeamWorkKind;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  roleAr?: string;
  roleEn?: string;
  date: string;
  images: string[];
  pdfs: PortfolioPdfAttachment[];
  linkedProjectId?: string;
  isVisible: boolean;
  order: number;
  createdAt: string;
}

export interface PricingPackage {
  id: string;
  nameAr: string;
  nameEn: string;
  targetAudienceAr: string;
  targetAudienceEn: string;
  descriptionAr: string;
  descriptionEn: string;
  pricingModel: PricingModelType;
  priceUSD?: number | null;
  priceIQD?: number | null;
  priceMaxUSD?: number | null;
  priceMaxIQD?: number | null;
  promoPriceUSD?: number | null;
  promoPriceIQD?: number | null;
  discountUntil?: string;
  showPrice: boolean;
  featuresAr: string[];
  featuresEn: string[];
  limits: Array<{ labelAr: string; labelEn: string; valueAr: string; valueEn: string }>;
  isHighlighted: boolean;
  isVisible: boolean;
  order: number;
}

export interface PricingSettings {
  activeCurrency: Currency;
  showPricesGlobally: boolean;
  customMessageAr: string;
  customMessageEn: string;
}

export interface TeamExperience {
  id: string;
  jobTitleAr: string;
  jobTitleEn: string;
  organizationName: string;
  organizationLogo?: string;
  employmentType: string;
  location: string;
  startDate: string;
  endDate?: string;
  isCurrent: boolean;
  descriptionAr: string;
  descriptionEn: string;
  responsibilities: string[];
  achievements: string[];
  skillsAcquired: string[];
  relatedProjectIds: string[];
  externalUrl?: string;
  order: number;
}

export interface TeamEducation {
  id: string;
  degreeAr: string;
  degreeEn: string;
  fieldAr: string;
  fieldEn: string;
  institution: string;
  institutionLogo?: string;
  country: string;
  startDate: string;
  graduationDate?: string;
  grade?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  achievements: string[];
  relevantCourses: string[];
  order: number;
}

export interface TeamCertification {
  id: string;
  name: string;
  issuingOrganization: string;
  certificateImageUrl?: string;
  certificateId?: string;
  issueDate: string;
  expirationDate?: string;
  verificationUrl?: string;
  description?: string;
}

export type SkillCategory =
  | 'technical'
  | 'financial'
  | 'administrative'
  | 'management'
  | 'communication'
  | 'creative'
  | 'business'
  | 'other';

export interface TeamSkill {
  id: string;
  nameAr: string;
  nameEn: string;
  category: SkillCategory;
  level: 'foundational' | 'intermediate' | 'advanced' | 'expert';
  proficiencyPercent?: number;
  relatedExperienceId?: string;
  priority: number;
}

export interface TeamDocument {
  id: string;
  title: string;
  type: 'cv' | 'portfolio' | 'certificate' | 'document' | 'other';
  fileUrl: string;
  fileName: string;
  fileSizeBytes: number;
  visibility: 'public' | 'private' | 'admin_only';
  allowDownload: boolean;
}

export interface TeamMember {
  id: string;
  slug: string;
  isFounder: boolean;
  displayOrder: number;
  status: 'published' | 'hidden' | 'archived' | 'draft';
  isFeatured: boolean;
  // A. Personal
  nameAr: string;
  nameEn: string;
  displayName?: string;
  photoUrl: string;
  additionalPhotos: string[];
  coverImageUrl?: string;
  dateOfBirth?: string; // Private by default
  gender?: string; // Private by default
  nationality?: string; // Private by default
  country: string;
  city: string;
  preferredLanguage: Language;
  personalBioAr?: string;
  personalBioEn?: string;
  professionalBioAr: string;
  professionalBioEn: string;
  shortDescAr: string;
  shortDescEn: string;
  longDescAr?: string;
  longDescEn?: string;
  // B. Professional
  titleAr: string;
  titleEn: string;
  category: string;
  department: string;
  specializationAr: string;
  specializationEn: string;
  secondarySpecializationsAr: string[];
  secondarySpecializationsEn: string[];
  professionalLevel: string;
  currentPositionAr: string;
  currentPositionEn: string;
  collaborationType: 'founder' | 'core_team' | 'independent_collaborator' | 'consultant' | 'partner';
  joiningDate?: string;
  yearsOfExperience?: number | null;
  availability: string;
  workMode: 'remote' | 'onsite' | 'hybrid';
  // C-F
  experiences: TeamExperience[];
  education: TeamEducation[];
  certifications: TeamCertification[];
  skills: TeamSkill[];
  // G. Contributions toggle
  showContributionsPublicly: boolean;
  customAchievementsAr: string[];
  customAchievementsEn: string[];
  // H-J. Social & Contact
  socialLinks: SocialLinkItem[];
  contact: {
    workEmail?: string;
    personalEmail?: string;
    workPhone?: string;
    personalPhone?: string;
    whatsapp?: string;
    altPhone?: string;
    preferredContact?: string;
    showContactPublicly: boolean;
    showEmailPublicly: boolean;
    showPhonePublicly: boolean;
  };
  // K. Documents
  documents: TeamDocument[];
  viewsCount: number;
}

export type LibraryFileType =
  | 'pdf'
  | 'doc'
  | 'docx'
  | 'xls'
  | 'xlsx'
  | 'ppt'
  | 'pptx'
  | 'txt'
  | 'csv'
  | 'jpg'
  | 'jpeg'
  | 'png'
  | 'webp'
  | 'svg'
  | 'zip'
  | 'rar'
  | '7z'
  | 'other';

export type LibraryAccessLevel = 'public' | 'members' | 'team_only' | 'private' | 'admin_only';
export type LibraryApprovalStatus = 'approved' | 'pending_review' | 'rejected' | 'archived';

export interface LibraryCategory {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  order: number;
}

export interface LibraryItem {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  shortDescAr: string;
  shortDescEn: string;
  detailedDescAr: string;
  detailedDescEn: string;
  thumbnailUrl?: string;
  coverUrl?: string;
  fileUrl: string;
  fileName: string;
  fileType: LibraryFileType;
  mimeType: string;
  fileSizeBytes: number;
  categoryId: string;
  tags: string[];
  authorNameAr: string;
  authorNameEn: string;
  contributorMemberId?: string;
  publicationDate: string;
  updatedAt: string;
  version: string;
  accessLevel: LibraryAccessLevel;
  approvalStatus: LibraryApprovalStatus;
  allowDownload: boolean;
  allowPreview: boolean;
  isFeatured: boolean;
  views: number;
  downloads: number;
  relatedProjectIds: string[];
  relatedMemberIds: string[];
  relatedPublicationIds: string[];
  archiveContentsSummary?: string;
  contentType: 'project' | 'report' | 'document' | 'research' | 'article' | 'training' | 'template' | 'other';
  submittedByExternal?: boolean;
}

export type RecruitmentStatus =
  | 'new'
  | 'under_review'
  | 'shortlisted'
  | 'interview'
  | 'accepted'
  | 'rejected'
  | 'talent_pool'
  | 'archived';

export interface RecruitmentApplication {
  id: string;
  fullNameAr: string;
  fullNameEn: string;
  email: string;
  phone: string;
  whatsapp: string;
  country: string;
  city: string;
  dateOfBirth?: string;
  gender?: string;
  maritalStatus?: string;
  currentJobTitle: string;
  mainSpecialization: string;
  additionalSpecializations: string[];
  professionalLevel: string;
  yearsOfExperience: number;
  educationSummary: string;
  previousWorkSummary?: string;
  skills: string[];
  certificationsSummary: string;
  bio: string;
  careerGoals: string;
  specializationsSelected: string[];
  workTypes: string[];
  workLocationPreference: 'remote' | 'onsite' | 'hybrid';
  availability: string;
  expectedCompensation?: string;
  links: {
    linkedin?: string;
    x?: string;
    instagram?: string;
    github?: string;
    behance?: string;
    portfolio?: string;
    website?: string;
    other?: string;
  };
  answers: {
    whyJoin: string;
    valueContribution: string;
    desiredProjects: string;
    differentiator: string;
    professionalGoals: string;
    proudestAchievement?: string;
    problemSolvingExample?: string;
    teamworkStyle?: string;
    toolsAndSoftware?: string;
    languagesProficiency?: string;
    weeklyHoursAvailable?: string;
    referralSource?: string;
  };
  attachments: {
    cvUrl?: string;
    cvFileName?: string;
    portfolioUrl?: string;
    certificatesUrls: string[];
    workSampleUrls: string[];
  };
  voiceMessages?: VoiceMessageAttachment[];
  status: RecruitmentStatus;
  internalNotes: Array<{ id: string; author: string; text: string; createdAt: string }>;
  interviewScheduledAt?: string;
  createdAt: string;
}

export type CourseCategory = 'excel' | 'management' | 'accounting' | 'supply_chain' | 'hr' | 'digital_skills' | 'other';
export type CourseFormat = 'live_online' | 'recorded' | 'onsite_baghdad' | 'hybrid' | 'corporate_workshop';
export type CourseApprovalStatus = 'approved' | 'pending_review' | 'rejected' | 'archived';

export interface CourseItem {
  id: string;
  slug: string;
  category: CourseCategory;
  titleAr: string;
  titleEn: string;
  shortDescAr: string;
  shortDescEn: string;
  descriptionAr: string;
  descriptionEn: string;
  instructorMemberId?: string;
  instructorNameAr: string;
  instructorNameEn: string;
  levelAr: string;
  levelEn: string;
  durationAr: string;
  durationEn: string;
  format: CourseFormat;
  curriculumAr: string[];
  curriculumEn: string[];
  outcomesAr: string[];
  outcomesEn: string[];
  priceUSD?: number | null;
  priceIQD?: number | null;
  showPrice: boolean;
  allowDirectPurchase: boolean;
  coverImageUrl: string;
  certificateIncluded: boolean;
  approvalStatus: CourseApprovalStatus;
  isVisible: boolean;
  isFeatured: boolean;
  submittedByExternal?: boolean;
  order: number;
  createdAt: string;
}

export type CourseEnrollmentStatus = 'pending_payment' | 'confirmed' | 'completed' | 'cancelled';

export interface CourseEnrollmentRecord {
  id: string;
  courseId: string;
  courseTitle: string;
  buyerName: string;
  email: string;
  phone: string;
  whatsapp: string;
  city: string;
  organization?: string;
  paymentMethod: 'zaincash' | 'qicard' | 'bank_transfer' | 'cash_baghdad' | 'corporate_invoice';
  currency: Currency;
  amountQuoted?: number | null;
  notes?: string;
  status: CourseEnrollmentStatus;
  createdAt: string;
}

export type TeamPermission =
  | 'manage_requests'
  | 'manage_content'
  | 'manage_payments'
  | 'manage_accounts'
  | 'view_audit_logs';

export interface TeamAccountPublic {
  id: string;
  memberId: string;
  username: string;
  email?: string;
  permissions: TeamPermission[];
  isActive: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export type ClientGender = 'male' | 'female';
export type CrmSegment = 'lead' | 'active' | 'vip' | 'repeat' | 'archived';

export interface ApproxLocation {
  lat?: number;
  lng?: number;
  label?: string;
  country?: string;
  city?: string;
  capturedAt: string;
  consentGranted: boolean;
}

export type CookieConsentCategory =
  | 'necessary'
  | 'analytics'
  | 'preferences'
  | 'notifications_marketing';

export type ConsentStatus =
  | 'accepted_all'
  | 'rejected_non_essential'
  | 'customized'
  | 'withdrawn';

export interface CookieConsentPreferences {
  visitorId: string;
  necessary: true;
  analytics: boolean;
  preferences: boolean;
  notifications_marketing: boolean;
  geolocationOptIn: boolean;
  consentStatus: ConsentStatus;
  consentedAt: string;
  policyVersion: string;
  email?: string;
  customerId?: string;
  updatedAt: string;
}

export interface VisitorProfileSummary {
  visitorId: string;
  customerId?: string;
  email?: string;
  firstVisitAt: string;
  lastVisitAt: string;
  visitCount: number;
  deviceType: string;
  osName: string;
  browserName: string;
  country?: string;
  city?: string;
  trafficSource: string;
  approxLocation?: ApproxLocation | null;
  consentStatus: ConsentStatus;
  consentedAt?: string;
  updatedAt: string;
}

export interface VisitorLogRecord {
  id: string;
  visitorId: string;
  clientId?: string;
  pagePath: string;
  trafficSource: string;
  deviceType: string;
  osName: string;
  browserName: string;
  country?: string;
  city?: string;
  consentGranted: true;
  visitedAt: string;
}

export interface PushNotificationPreferences {
  orderStatus: boolean;
  bookingConfirmations: boolean;
  serviceUpdates: boolean;
  orderCompletion: boolean;
  offersAndUpdates: boolean;
}

export interface PushSubscriptionRecord {
  id: string;
  subscriptionId: string;
  visitorId?: string;
  clientId?: string;
  email?: string;
  endpoint?: string;
  deviceType: string;
  browserName: string;
  osName: string;
  status: 'active' | 'unsubscribed';
  preferences: PushNotificationPreferences;
  subscribedAt: string;
  unsubscribedAt?: string;
  updatedAt: string;
}

export interface ClientNotificationItem {
  id: string;
  clientId?: string;
  clientEmail: string;
  requestId?: string;
  requestNumber?: string;
  kind:
    | 'order_status'
    | 'booking_confirmation'
    | 'service_update'
    | 'order_completion'
    | 'payment_update'
    | 'offer';
  titleAr: string;
  titleEn: string;
  messageAr: string;
  messageEn: string;
  isRead: boolean;
  createdAt: string;
}

export interface ClientAccountPublic {
  id: string;
  supabaseUserId?: string;
  fullName: string;
  companyName?: string;
  phone: string;
  email: string;
  gender: ClientGender;
  dateOfBirth: string;
  address: string;
  country?: string;
  city?: string;
  approximateLocation?: ApproxLocation | null;
  deviceType?: string;
  osName?: string;
  browserName?: string;
  trafficSource?: string;
  firstVisitAt?: string;
  lastVisitAt?: string;
  ageRange?: string;
  requestTypes?: SiteRequestType[];
  segment?: CrmSegment;
  tags?: string[];
  emailVerified: boolean;
  verificationSentAt?: string;
  verifiedAt?: string;
  source: 'client_portal' | 'service_request' | 'website_crm';
  isActive: boolean;
  adminNotes?: string;
  pushSubscribed?: boolean;
  createdAt: string;
  updatedAt?: string;
  lastLoginAt?: string;
}

export interface VoiceMessageAttachment {
  id: string;
  name: string;
  url: string;
  shareToken?: string;
  shareUrl?: string;
  mimeType: string;
  size: number;
  durationSeconds: number;
  createdAt: string;
}

export interface FileAttachmentMeta {
  name: string;
  url: string;
  size?: number;
  mimeType?: string;
  shareToken?: string;
  shareUrl?: string;
}

export type ServiceRequestStatus = 'new' | 'in_review' | 'quoted' | 'in_progress' | 'completed' | 'archived';

export interface ServiceRequestRecord {
  id: string;
  requestNumber?: string;
  clientId?: string;
  customer: {
    fullName: string;
    companyName?: string;
    phone: string;
    whatsapp: string;
    email?: string;
    country: string;
    city: string;
    address?: string;
    gender?: ClientGender;
    dateOfBirth?: string;
    preferredContact: 'whatsapp' | 'email' | 'phone';
    businessActivity?: string;
    websiteUrl?: string;
    instagramUrl?: string;
    xUrl?: string;
    facebookUrl?: string;
    whatsappChannelUrl?: string;
    tiktokUrl?: string;
    linkedinUrl?: string;
  };
  serviceCategory: string;
  serviceId?: string;
  serviceNameSnapshot?: string;
  projectId?: string;
  projectNameSnapshot?: string;
  partnerId?: string;
  partnerNameSnapshot?: string;
  sourceType?: ServiceRequestSourceType;
  sourceId?: string;
  sourceLabelSnapshot?: string;
  requestIntent?: ServiceRequestIntent;
  businessActivity?: string;
  expectedBudget?: string;
  additionalNotes?: string;
  idempotencyKey?: string;
  dynamicDetails: Record<string, string | string[] | boolean>;
  attachmentUrls: string[];
  voiceMessages?: VoiceMessageAttachment[];
  submittedVia: 'whatsapp' | 'email' | 'platform';
  generatedMessage: string;
  status: ServiceRequestStatus;
  assignedTo?: string;
  internalNotes: string;
  createdAt: string;
}

export interface ContactMessageRecord {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  attachments?: FileAttachmentMeta[];
  voiceMessages?: VoiceMessageAttachment[];
  status: 'unread' | 'read' | 'replied' | 'archived';
  adminReplyNote?: string;
  createdAt: string;
}

export interface TestimonialItem {
  id: string;
  authorName: string;
  role: string;
  organization: string;
  quoteAr: string;
  quoteEn: string;
  isVerified: boolean;
  isVisible: boolean;
}

export interface AdminUserPublic {
  id: string;
  username: string;
  email?: string;
  displayName: string;
  role: AdminRole;
  isActive: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export interface ActivityLogItem {
  id: string;
  actorUsername?: string;
  actorEmail: string;
  actorRole: AdminRole | 'team_member' | 'client' | 'visitor' | 'system';
  action: string;
  entityType: string;
  entityId?: string;
  details: string;
  timestamp: string;
}

export type SiteRequestType =
  | 'service_request'
  | 'recruitment'
  | 'course_purchase'
  | 'paid_service'
  | 'quote_request'
  | 'contact_message'
  | 'partnership'
  | 'other';

export type SiteRequestStatus =
  | 'new'
  | 'under_review'
  | 'in_progress'
  | 'awaiting_client'
  | 'completed'
  | 'rejected'
  | 'cancelled';

export type PaymentMethodCode = 'zaincash' | 'superqi';

export type PaymentStatus =
  | 'unpaid'
  | 'pending_verification'
  | 'paid'
  | 'rejected'
  | 'refunded';

export interface PaymentMethodConfig {
  id: string;
  code: PaymentMethodCode;
  titleAr: string;
  titleEn: string;
  isEnabled: boolean;
  qrImageUrl: string;
  accountHolderName: string;
  walletNumber: string;
  instructionsAr: string;
  instructionsEn: string;
  displayOrder: number;
  updatedAt: string;
}

export interface SiteRequestHistoryItem {
  id: string;
  actorUsername: string;
  actorRole: string;
  action: string;
  fromStatus?: string;
  toStatus?: string;
  note: string;
  timestamp: string;
}

export interface SiteRequestRecord {
  id: string;
  requestNumber: string;
  clientId?: string;
  requestType: SiteRequestType;
  requesterName: string;
  contactInfo: {
    email?: string;
    phone?: string;
    whatsapp?: string;
    city?: string;
    country?: string;
    companyName?: string;
    preferredContact?: string;
  };
  title: string;
  details: Record<string, unknown>;
  attachments: FileAttachmentMeta[];
  voiceMessages?: VoiceMessageAttachment[];
  schemaVersion?: number;
  formSchemaSnapshot?: FormFieldSchemaItem[];
  status: SiteRequestStatus;
  assignedMemberId?: string;
  assignedMemberName?: string;
  adminNotes: string;
  isArchived: boolean;
  paymentRequired: boolean;
  paymentAmount?: number | null;
  paymentCurrency?: Currency;
  paymentMethod?: PaymentMethodCode | string;
  paymentStatus: PaymentStatus;
  paymentReceiptUrl?: string;
  paymentReceiptFileName?: string;
  paymentSenderReference?: string;
  paymentReviewedBy?: string;
  paymentReviewedAt?: string;
  paymentNotes?: string;
  linkedEntityType?: string;
  linkedEntityId?: string;
  approxLocation?: ApproxLocation | null;
  deviceInfo?: {
    deviceType?: string;
    osName?: string;
    browserName?: string;
    trafficSource?: string;
  };
  consentSnapshot?: Partial<CookieConsentPreferences>;
  history: SiteRequestHistoryItem[];
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  type:
    | 'service_request'
    | 'client_registered'
    | 'recruitment'
    | 'library_submission'
    | 'course_enrollment'
    | 'course_proposal'
    | 'contact_message'
    | 'payment_receipt'
    | 'unified_request'
    | 'partnership'
    | 'crm_client'
    | 'system';
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  isRead: boolean;
  targetTab?: string;
  createdAt: string;
}

export interface AnalyticsSummary {
  pageViews: Record<string, number>;
  totalSiteViews: number;
  serviceRequestCountByCategory: Record<string, number>;
  trackingStartedAt: string;
}

export type DynamicFormId = 'service_request' | 'contact' | 'join_us';

export type DynamicFormFieldType =
  | 'text'
  | 'textarea'
  | 'select'
  | 'number'
  | 'email'
  | 'phone'
  | 'url'
  | 'checkbox'
  | 'multi_select'
  | 'date';

export interface FormFieldSchemaItem {
  id: string;
  key: string;
  labelAr: string;
  labelEn: string;
  placeholderAr?: string;
  placeholderEn?: string;
  sectionAr?: string;
  sectionEn?: string;
  fieldType: DynamicFormFieldType;
  required: boolean;
  isVisible: boolean;
  options?: Array<{ value: string; labelAr: string; labelEn: string }>;
  order: number;
}

export interface DynamicFormConfig {
  formId: DynamicFormId;
  titleAr: string;
  titleEn: string;
  schemaVersion: number;
  fields: FormFieldSchemaItem[];
  updatedAt: string;
}

export interface DocumentPrintTemplateConfig {
  id: string;
  headerTitleAr: string;
  headerTitleEn: string;
  headerSubtitleAr: string;
  headerSubtitleEn: string;
  accentColorHex: string;
  showLogo: boolean;
  showContactMeta: boolean;
  showAttachmentsList: boolean;
  showVoiceTranscriptMeta: boolean;
  showSignatureBlock: boolean;
  signatureLabelAr: string;
  signatureLabelEn: string;
  footerNoticeAr: string;
  footerNoticeEn: string;
  showInternalNotesInAdminPrint: boolean;
  pageSize: 'A4';
  defaultDensity: 'standard' | 'compact';
  updatedAt: string;
}

export interface RbacRoleDefinition {
  id: string;
  code: AdminRole;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  permissions: string[];
  isSystem: boolean;
}

export interface CookieBannerCategoryCopy {
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
}

export interface CookieBannerConfig {
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  acceptAllLabelAr: string;
  acceptAllLabelEn: string;
  rejectLabelAr: string;
  rejectLabelEn: string;
  customizeLabelAr: string;
  customizeLabelEn: string;
  saveLabelAr: string;
  saveLabelEn: string;
  categoryDescriptions: {
    necessary: CookieBannerCategoryCopy;
    analytics: CookieBannerCategoryCopy;
    preferences: CookieBannerCategoryCopy;
    notifications_marketing: CookieBannerCategoryCopy;
  };
  policyVersion: string;
  expirationDays: number;
  showFloatingTrigger: boolean;
  updatedAt: string;
}

export interface ConsentHistoryItem {
  id: string;
  visitorId: string;
  previousStatus?: ConsentStatus | null;
  newStatus: ConsentStatus;
  categories: {
    necessary: true;
    analytics: boolean;
    preferences: boolean;
    notifications_marketing: boolean;
    geolocationOptIn: boolean;
  };
  policyVersion: string;
  timestamp: string;
}

export type PrivacyRequestType = 'access' | 'correction' | 'deletion';
export type PrivacyRequestStatus = 'pending' | 'in_review' | 'fulfilled' | 'rejected';

export interface PrivacyDataRequest {
  id: string;
  requestNumber: string;
  requestType: PrivacyRequestType;
  fullName: string;
  email: string;
  visitorId?: string;
  details: string;
  status: PrivacyRequestStatus;
  adminNotes: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
}

export interface PlatformPublicBootstrap {
  company: CompanyInfo;
  homepage: HomepageContent;
  services: ServiceItem[];
  systems: SystemProduct[];
  portfolio: PortfolioProject[];
  portfolioClients?: PortfolioClientRecord[];
  brandIdentities?: BrandIdentityRecord[];
  portfolioAssets?: PortfolioAssetRecord[]; // Sanitized: visibility === 'public' only
  pricingPackages: PricingPackage[];
  pricingSettings: PricingSettings;
  team: TeamMember[]; // Sanitized: zero private PII or private docs
  teamWorks: TeamWorkItem[]; // Admin-managed visible works/achievements/posts
  courses: CourseItem[]; // Approved & visible training courses
  libraryCategories: LibraryCategory[];
  libraryItems: LibraryItem[]; // Sanitized: only approved + public items
  testimonials: TestimonialItem[];
  paymentMethods: PaymentMethodConfig[]; // Enabled QR payment methods only
  socialPlatforms: SocialPlatformDefinition[]; // Expandable global social platform registry
  contentSocialLinks?: ContentSocialLinkRecord[]; // Active-only centralized content social/external links
  dynamicForms: Partial<Record<DynamicFormId, DynamicFormConfig>>;
  cookieBannerConfig?: CookieBannerConfig;
  brandSettings?: BrandSettings;
  serviceCategories?: StrategicServiceCategory[];
  methodologyStages?: MethodologyStage[];
  contentCategories?: ContentCategoryRecord[];
  articles?: ArticleRecord[];
  digitalProducts?: DigitalProductRecord[];
  corporateExperience?: CorporateExperienceConfig;
  stats: {
    publishedProjectsCount: number;
    publishedLibraryCount: number;
    publishedTeamCount: number;
    activeServicesCount: number;
    publishedCoursesCount: number;
    activeClientsCount?: number;
    sectorsServedCount?: number;
    systemsAndWebsitesCount?: number;
    brandIdentitiesCount?: number;
    publishedMethodologyCount?: number;
    publishedArticlesCount?: number;
    publishedProductsCount?: number;
  };
}

// ---------------------------------------------------------------------------
// BRANDING & IDENTITY MANAGEMENT
// ---------------------------------------------------------------------------

export type BrandLogoSlot = 'primary' | 'dark' | 'light' | 'favicon' | 'pwa';

export interface BrandAssetVersion {
  id: string;
  slot: BrandLogoSlot;
  url: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  aspectRatio?: number;
  uploadedAt: string;
  uploadedBy: string;
  note?: string;
}

export interface BrandSettings {
  version: number;
  primaryLogoUrl: string;
  darkLogoUrl: string;
  lightLogoUrl: string;
  faviconUrl: string;
  pwaIconUrl: string;
  ogImageUrl: string;
  updatedAt: string;
  updatedBy: string;
  history: BrandAssetVersion[];
}

// ---------------------------------------------------------------------------
// DOCUMENT MANAGEMENT & DOCUMENT BUILDER
// ---------------------------------------------------------------------------

export type DocumentTypeId =
  | 'official_letter'
  | 'quotation'
  | 'invoice'
  | 'receipt_voucher'
  | 'payment_voucher'
  | 'purchase_order'
  | 'service_request'
  | 'admin_report'
  | 'financial_report'
  | 'meeting_minutes'
  | 'internal_memo'
  | 'custom_blank';

export type DocumentStatus = 'draft' | 'review' | 'approved' | 'issued' | 'archived';
export type DocumentDirection = 'rtl' | 'ltr';
export type DocumentOrientation = 'portrait' | 'landscape';
export type DocumentCurrency = 'IQD' | 'USD' | 'EUR';

export interface DocumentParagraph {
  id: string;
  heading?: string;
  body: string;
}

export interface DocumentListBlock {
  id: string;
  title?: string;
  style: 'bullet' | 'numbered';
  items: string[];
}

export interface DocumentTableColumn {
  id: string;
  label: string;
  type: 'text' | 'number' | 'currency';
  align?: 'start' | 'center' | 'end';
  widthPct?: number;
}

export interface DocumentTableRow {
  id: string;
  cells: Record<string, string | number>;
}

export interface DocumentCustomTable {
  id: string;
  title?: string;
  columns: DocumentTableColumn[];
  rows: DocumentTableRow[];
}

export interface DocumentFinancialConfig {
  enabled: boolean;
  currency: DocumentCurrency;
  itemLabel: string;
  detailLabel: string;
  qtyLabel: string;
  unitPriceLabel: string;
  totalLabel: string;
  extraColumns: Array<{ id: string; label: string }>;
  rows: Array<{
    id: string;
    item: string;
    details: string;
    quantity: number;
    unitPrice: number;
    extras?: Record<string, string>;
  }>;
  discountType: 'none' | 'percent' | 'fixed';
  discountValue: number;
  taxEnabled: boolean;
  taxRatePercent: number;
  notes?: string;
}

export interface DocumentAttachmentMeta {
  id: string;
  fileName: string;
  fileUrl: string;
  mimeType: string;
  sizeBytes: number;
  includeInPdf: boolean;
  uploadedAt: string;
}

export interface DocumentPageSettings {
  pageSize: 'A4';
  orientation: DocumentOrientation;
  direction: DocumentDirection;
  marginTopMm: number;
  marginRightMm: number;
  marginBottomMm: number;
  marginLeftMm: number;
  fontSizePt: number;
  fontFamily: 'NotoSansArabic' | 'NotoSans';
  accentColor: string;
  showLogo: boolean;
  showHeader: boolean;
  showFooter: boolean;
  showPageNumbers: boolean;
  headerTitle: string;
  headerSubtitle: string;
  footerText: string;
}

export interface DocumentRecord {
  id: string;
  documentNumber: string;
  documentType: DocumentTypeId;
  templateId?: string;
  status: DocumentStatus;
  issueDate: string;
  issuerName: string;
  issuerDetails: string;
  recipientName: string;
  recipientDetails: string;
  subject: string;
  title: string;
  introText: string;
  paragraphs: DocumentParagraph[];
  lists: DocumentListBlock[];
  customTables: DocumentCustomTable[];
  financial: DocumentFinancialConfig;
  notesTerms: string;
  signatoryName: string;
  signatoryRole: string;
  signatureImageUrl?: string;
  attachments: DocumentAttachmentMeta[];
  pageSettings: DocumentPageSettings;
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
  approvedBy?: string;
  approvedAt?: string;
}

export interface DocumentTemplateRecord {
  id: string;
  nameAr: string;
  nameEn: string;
  documentType: DocumentTypeId;
  descriptionAr: string;
  descriptionEn: string;
  isDefault: boolean;
  pageSettings: DocumentPageSettings;
  issuerName: string;
  issuerDetails: string;
  defaultIntroText: string;
  defaultNotesTerms: string;
  defaultSignatoryName: string;
  defaultSignatoryRole: string;
  enableFinancialByDefault: boolean;
  defaultCurrency: DocumentCurrency;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentRevisionRecord {
  id: string;
  documentId: string;
  documentNumber: string;
  action: 'created' | 'updated' | 'approved' | 'approved_edit' | 'duplicated' | 'status_changed' | 'deleted' | 'pdf_exported';
  summary: string;
  previousStatus?: DocumentStatus;
  newStatus?: DocumentStatus;
  actor: string;
  timestamp: string;
}

export interface DocumentSettings {
  numberPrefix: string;
  defaultCurrency: DocumentCurrency;
  defaultIssuerName: string;
  defaultIssuerDetails: string;
  defaultFooterText: string;
  defaultAccentColor: string;
  defaultPageSettings: DocumentPageSettings;
}

