import React, { useState } from 'react';
import { Mail, Search, ArrowRight, ArrowLeft, UserPlus } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT, t } from '../i18n/translations';
import { MediaImage } from '../components/MediaImage';
import { BrandMark } from '../components/BrandMark';
import { SocialPlatformIcon } from '../components/SocialPlatformIcon';
import {
  MagneticButton,
  ParallaxMediaFrame,
  RevealSection,
  SpotlightCard,
  StaggerCard,
  StaggerGrid,
} from '../components/MotionPrimitives';
import { TeamMotionShowcase } from '../components/motion/TeamMotionShowcase';

export const TeamDirectoryPage: React.FC = () => {
  const { lang, data, navigate } = usePlatform();
  const [query, setQuery] = useState('');
  const [dept, setDept] = useState('all');

  if (!data) return null;
  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;
  const isNetworkMode = data.company.teamTerminologyMode === 'network';

  const departments = Array.from(new Set(data.team.map((m) => m.department).filter(Boolean)));

  const deptLabel = (rawDept: string) => {
    if (lang !== 'ar') return rawDept;
    const lower = rawDept.toLowerCase();
    if (lower.includes('executive')) return 'القيادة والإدارة المالية';
    if (lower.includes('human')) return 'الموارد البشرية';
    if (lower.includes('supply')) return 'سلاسل التوريد والتدريب';
    if (lower.includes('public relations')) return 'العلاقات العامة';
    if (lower.includes('advisory') || lower.includes('consult')) return 'الاستشارات والتحليل';
    if (lower.includes('finance')) return 'المالية والمحاسبة';
    if (lower.includes('tech') || lower.includes('digital')) return 'التقنية والأنظمة';
    return rawDept;
  };

  const filtered = data.team.filter((m) => {
    const matchDept = dept === 'all' || m.department === dept;
    const q = query.trim().toLowerCase();
    const matchQuery =
      !q ||
      m.nameAr.toLowerCase().includes(q) ||
      m.nameEn.toLowerCase().includes(q) ||
      m.titleAr.toLowerCase().includes(q) ||
      m.titleEn.toLowerCase().includes(q) ||
      m.department.toLowerCase().includes(q) ||
      m.specializationAr.toLowerCase().includes(q) ||
      m.specializationEn.toLowerCase().includes(q) ||
      m.secondarySpecializationsAr.some((s) => s.toLowerCase().includes(q)) ||
      m.secondarySpecializationsEn.some((s) => s.toLowerCase().includes(q)) ||
      m.skills.some((sk) => sk.nameAr.toLowerCase().includes(q) || sk.nameEn.toLowerCase().includes(q));
    return matchDept && matchQuery;
  });

  const founder = filtered.find((m) => m.isFounder);
  const members = filtered.filter((m) => !m.isFounder);

  const collaborationLabel = (type: string) => {
    if (type === 'founder') return lang === 'ar' ? 'المؤسس' : 'Founder';
    if (type === 'independent_collaborator') return lang === 'ar' ? 'متعاون متخصص' : 'Independent Collaborator';
    if (type === 'consultant') return lang === 'ar' ? 'مستشار' : 'Consultant';
    if (type === 'partner') return lang === 'ar' ? 'شريك استراتيجي' : 'Strategic Partner';
    return lang === 'ar' ? 'فريق العمل' : 'Core Team';
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
      <RevealSection className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl space-y-3">
          <div className="flex items-center gap-2.5">
            <BrandMark size="sm" framed />
            <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81] dark:text-blue-400">
              {isNetworkMode
                ? lang === 'ar'
                  ? 'فريق الأبرز والشبكة المهنية'
                  : 'Our Team & Professional Network'
                : t(UI_TEXT.nav.team, lang)}
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-950 dark:text-white">
            {lang === 'ar' ? 'القيادة والخبرات التخصصية في الأبرز' : 'Leadership & Specialized Network'}
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300">
            {lang === 'ar'
              ? 'ملفات مهنية متكاملة توثق التخصصات، والخبرات، والمساهمات، والروابط الرسمية لكل عضو.'
              : 'Comprehensive executive profiles documenting domain specializations, contributions, and verified professional links.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(UI_TEXT.actions.searchPlaceholder, lang)}
              className="w-full ps-9 pe-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111726]"
            />
          </div>
          <MagneticButton
            type="button"
            onClick={() => navigate('/join')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-xs font-semibold hover:bg-[#0F4C81] whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            <span>{t(UI_TEXT.nav.join, lang)}</span>
          </MagneticButton>
        </div>
      </RevealSection>

      <TeamMotionShowcase members={data.team} compact />

      {/* Specialization / Department Filter */}
      {departments.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-slate-100 dark:bg-[#111726] border border-slate-200 dark:border-slate-800 w-fit">
          <button
            type="button"
            onClick={() => setDept('all')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              dept === 'all' ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t(UI_TEXT.actions.all, lang)}
          </button>
          {departments.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDept(d)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                dept === d ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {deptLabel(d)}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 && (
        <div className="p-10 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-3">
          <p className="text-sm text-slate-500">
            {lang === 'ar' ? 'لا يوجد أعضاء مطابقون لهذا التخصص أو البحث حالياً.' : 'No team members match this filter.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setDept('all');
              setQuery('');
            }}
            className="px-4 py-2 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-xs font-semibold"
          >
            {lang === 'ar' ? 'عرض جميع أعضاء الفريق' : 'Show All Members'}
          </button>
        </div>
      )}

      {/* Distinguished Founder Profile Card */}
      {founder && (
        <SpotlightCard
          key={`founder-${dept}-${query}`}
          immediate
          className="p-6 sm:p-8 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111726] shadow-xs hover:shadow-md transition-shadow"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div
              onClick={() => navigate(`/team/${founder.slug}`)}
              className="lg:col-span-4 cursor-pointer"
            >
              <ParallaxMediaFrame immediate parallaxDistance={12} className="aspect-square max-w-xs mx-auto lg:mx-0 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900">
                <MediaImage
                  src={founder.photoUrl}
                  alt={lang === 'ar' ? founder.nameAr : founder.nameEn}
                  className="w-full h-full object-cover"
                />
              </ParallaxMediaFrame>
            </div>
            <div className="lg:col-span-8 space-y-4">
              <div className="text-xs font-semibold text-[#0F4C81] dark:text-blue-400 flex items-center gap-2">
                <span>{lang === 'ar' ? founder.titleAr : founder.titleEn}</span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-500 dark:text-slate-400">{deptLabel(founder.department)}</span>
              </div>
              <div
                onClick={() => navigate(`/team/${founder.slug}`)}
                className="cursor-pointer group"
              >
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white group-hover:text-[#0F4C81] dark:group-hover:text-blue-400 transition-colors">
                  {lang === 'ar' ? founder.nameAr : founder.nameEn}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'ar' ? founder.nameEn : founder.nameAr}
                </p>
              </div>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                {lang === 'ar'
                  ? founder.professionalBioAr || founder.shortDescAr
                  : founder.professionalBioEn || founder.shortDescEn}
              </p>

              {/* Clean Unboxed Specializations */}
              <div
                onClick={() => navigate(`/team/${founder.slug}`)}
                className="cursor-pointer text-xs text-slate-500 dark:text-slate-400 hover:text-[#0F4C81] dark:hover:text-blue-400 leading-relaxed transition-colors"
              >
                {(lang === 'ar' ? founder.secondarySpecializationsAr : founder.secondarySpecializationsEn).join(' · ')}
              </div>

              <div className="pt-3 flex flex-wrap items-center gap-4">
                <MagneticButton
                  type="button"
                  onClick={() => navigate(`/team/${founder.slug}`)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 hover:bg-[#0F4C81] text-white text-xs font-semibold transition-colors"
                >
                  <span>{t(UI_TEXT.actions.viewProfile, lang)}</span>
                  <ArrowIcon className="w-4 h-4" />
                </MagneticButton>
                {[...founder.socialLinks]
                  .filter((s) => s.isVisible !== false)
                  .sort((a, b) => (a.order || 0) - (b.order || 0))
                  .map((soc) => (
                  <a
                    key={soc.id}
                    href={soc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#0F4C81]"
                  >
                    <SocialPlatformIcon platform={soc.icon || soc.platform} className="w-4 h-4" />
                    <span>{soc.label || soc.platform}</span>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </SpotlightCard>
      )}

      {/* Team & Collaborators Grid */}
      {members.length > 0 && (
        <StaggerGrid
          key={`members-${dept}-${query}`}
          immediate
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6"
        >
          {members.map((member) => (
            <StaggerCard
              key={member.id}
              onClick={() => navigate(`/team/${member.slug}`)}
              className="cursor-pointer p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] flex flex-col justify-between gap-5 hover:border-[#0F4C81]/60 dark:hover:border-blue-500/50 hover:shadow-md transition-all"
            >
              <div className="flex items-start gap-4">
                <div className="w-20 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100 dark:bg-slate-900">
                  <MediaImage
                    src={member.photoUrl}
                    alt={lang === 'ar' ? member.nameAr : member.nameEn}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {collaborationLabel(member.collaborationType)} · {deptLabel(member.department)}
                  </div>
                  <h3 className="text-xl font-bold text-slate-950 dark:text-white">
                    {lang === 'ar' ? member.nameAr : member.nameEn}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'ar' ? member.nameEn : member.nameAr}
                  </p>
                  <p className="text-sm font-medium text-[#0F4C81] dark:text-blue-400 hover:underline pt-1">
                    {lang === 'ar' ? member.specializationAr : member.specializationEn}
                  </p>
                </div>
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {lang === 'ar'
                  ? member.professionalBioAr || member.shortDescAr
                  : member.professionalBioEn || member.shortDescEn}
              </p>

              {member.skills.length > 0 && (
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {member.skills.map((s) => (lang === 'ar' ? s.nameAr : s.nameEn)).join(' · ')}
                </div>
              )}

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-950 dark:text-white hover:text-[#0F4C81] dark:hover:text-blue-400">
                  <span>{t(UI_TEXT.actions.viewProfile, lang)}</span>
                  <ArrowIcon className="w-4 h-4" />
                </span>

                <div className="flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
                  {member.contact?.showContactPublicly && member.contact?.showEmailPublicly && member.contact.workEmail && (
                    <a
                      href={`mailto:${member.contact.workEmail}`}
                      className="text-slate-500 hover:text-[#0F4C81]"
                      aria-label="Email"
                    >
                      <Mail className="w-4 h-4" />
                    </a>
                  )}
                  {[...member.socialLinks]
                    .filter((s) => s.isVisible !== false)
                    .sort((a, b) => (a.order || 0) - (b.order || 0))
                    .map((soc) => (
                    <a
                      key={soc.id}
                      href={soc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-500 hover:text-[#0F4C81]"
                      aria-label={soc.label || soc.platform}
                      title={soc.label || soc.platform}
                    >
                      <SocialPlatformIcon platform={soc.icon || soc.platform} className="w-4 h-4" />
                    </a>
                  ))}
                </div>
              </div>
            </StaggerCard>
          ))}
        </StaggerGrid>
      )}
    </div>
  );
};
