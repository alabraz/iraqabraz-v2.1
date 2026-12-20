import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Mail,
  Phone,
  MapPin,
  Briefcase,
  GraduationCap,
  Award,
  FileText,
  Download,
  ExternalLink,
  Layers,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT, t } from '../i18n/translations';
import { MediaImage } from '../components/MediaImage';
import { SocialPlatformIcon } from '../components/SocialPlatformIcon';
import { formatBytes } from '../utils/fileUpload';
import { ParallaxMediaFrame, RevealSection } from '../components/MotionPrimitives';

export const TeamProfilePage: React.FC<{ slug: string }> = ({ slug }) => {
  const { lang, data, navigate } = usePlatform();
  if (!data) return null;

  const decodedSlug = (() => {
    try {
      return decodeURIComponent(slug);
    } catch {
      return slug;
    }
  })();

  const member = data.team.find((m) => m.slug === slug || m.slug === decodedSlug);
  if (!member) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-950 dark:text-white">
          {lang === 'ar' ? 'الملف الشخصي غير موجود' : 'Team Profile Not Found'}
        </h1>
        <button
          type="button"
          onClick={() => navigate('/team')}
          className="px-5 py-2.5 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-sm font-semibold"
        >
          {lang === 'ar' ? 'العودة إلى فريق العمل' : 'Return to Team Directory'}
        </button>
      </div>
    );
  }

  const BackArrow = lang === 'ar' ? ArrowRight : ArrowLeft;
  const relatedProjects = data.portfolio.filter((p) => p.contributorIds.includes(member.id));
  const relatedLibrary = data.libraryItems.filter(
    (item) => item.contributorMemberId === member.id || item.relatedMemberIds.includes(member.id)
  );
  const memberWorks = (data.teamWorks || [])
    .filter((w) => w.memberId === member.id && w.isVisible)
    .sort((a, b) => (a.order || 0) - (b.order || 0));
  const orderedSocialLinks = [...(member.socialLinks || [])]
    .filter((s) => s.isVisible !== false && s.url)
    .sort((a, b) => (a.order || 0) - (b.order || 0));
  const relatedMembers = data.team.filter((m) => m.id !== member.id).slice(0, 3);

  const groupedSkills = member.skills.reduce<Record<string, typeof member.skills>>((acc, sk) => {
    if (!acc[sk.category]) acc[sk.category] = [];
    acc[sk.category].push(sk);
    return acc;
  }, {});

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <button
        type="button"
        onClick={() => navigate('/team')}
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white"
      >
        <BackArrow className="w-4 h-4" />
        <span>{t(UI_TEXT.nav.team, lang)}</span>
      </button>

      {/* Profile Hero */}
      <RevealSection immediate className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] overflow-hidden">
        {member.coverImageUrl && (
          <ParallaxMediaFrame immediate parallaxDistance={14} className="h-44 sm:h-56 bg-slate-900">
            <MediaImage src={member.coverImageUrl} alt="" className="w-full h-full object-cover opacity-80" />
          </ParallaxMediaFrame>
        )}
        <div className="p-6 sm:p-10 flex flex-col md:flex-row items-start md:items-end gap-6">
          <ParallaxMediaFrame immediate parallaxDistance={8} className="w-28 h-28 sm:w-36 sm:h-36 rounded-2xl border-4 border-white dark:border-[#111726] bg-slate-200 shadow-sm shrink-0">
            <MediaImage
              src={member.photoUrl}
              alt={lang === 'ar' ? member.nameAr : member.nameEn}
              className="w-full h-full object-cover"
            />
          </ParallaxMediaFrame>

          <div className="flex-1 space-y-2">
            <div className="text-xs font-semibold text-[#0F4C81] dark:text-blue-400 flex flex-wrap items-center gap-2">
              <span>{lang === 'ar' ? member.titleAr : member.titleEn}</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-500 dark:text-slate-400">{member.department}</span>
              {member.country && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                    <MapPin className="w-3.5 h-3.5" />
                    {[member.city, member.country].filter(Boolean).join(', ')}
                  </span>
                </>
              )}
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-950 dark:text-white">
              {lang === 'ar' ? member.nameAr : member.nameEn}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {lang === 'ar' ? member.nameEn : member.nameAr}
            </p>
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200 pt-1">
              {lang === 'ar' ? member.specializationAr : member.specializationEn}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {orderedSocialLinks.map((soc) => (
              <a
                key={soc.id}
                href={soc.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <SocialPlatformIcon platform={soc.icon || soc.platform} className="w-4 h-4 text-[#0F4C81] dark:text-blue-400" />
                <span>{soc.label || soc.platform}</span>
              </a>
            ))}
          </div>
        </div>
      </RevealSection>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left/Main Column */}
        <div className="lg:col-span-8 space-y-8">
          {/* Biography */}
          <RevealSection className="p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-4">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              {lang === 'ar' ? 'الملخص المهني' : 'Executive Profile & Biography'}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {lang === 'ar'
                ? member.professionalBioAr || member.shortDescAr
                : member.professionalBioEn || member.shortDescEn}
            </p>
            {(member.longDescAr || member.longDescEn) && (
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {lang === 'ar' ? member.longDescAr : member.longDescEn}
              </p>
            )}
          </RevealSection>

          {/* Work Experience */}
          {member.experiences.length > 0 && (
            <section className="p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-6">
              <div className="flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-[#0F4C81] dark:text-blue-400" />
                <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                  {lang === 'ar' ? 'الخبرات المهنية' : 'Professional Experience'}
                </h2>
              </div>
              <div className="space-y-6 divide-y divide-slate-100 dark:divide-slate-800">
                {member.experiences.map((exp) => (
                  <div key={exp.id} className="pt-5 first:pt-0 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-slate-950 dark:text-white">
                        {lang === 'ar' ? exp.jobTitleAr : exp.jobTitleEn}
                      </h3>
                      <span className="text-xs text-slate-500 tabular-nums">
                        {exp.startDate} — {exp.isCurrent ? (lang === 'ar' ? 'حتى الآن' : 'Present') : exp.endDate}
                      </span>
                    </div>
                    <div className="text-xs font-medium text-[#0F4C81] dark:text-blue-400">
                      {exp.organizationName} {exp.location ? `· ${exp.location}` : ''}
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {lang === 'ar' ? exp.descriptionAr : exp.descriptionEn}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Education & Certifications */}
          {(member.education.length > 0 || member.certifications.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {member.education.length > 0 && (
                <section className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-4">
                  <div className="flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-[#0F4C81] dark:text-blue-400" />
                    <h2 className="text-base font-bold text-slate-950 dark:text-white">
                      {lang === 'ar' ? 'التعليم' : 'Education'}
                    </h2>
                  </div>
                  <div className="space-y-4">
                    {member.education.map((edu) => (
                      <div key={edu.id} className="space-y-1">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {lang === 'ar' ? edu.degreeAr : edu.degreeEn} — {lang === 'ar' ? edu.fieldAr : edu.fieldEn}
                        </h3>
                        <p className="text-xs text-slate-500">{edu.institution} · {edu.country}</p>
                        <p className="text-xs text-slate-400 tabular-nums">
                          {edu.startDate} – {edu.graduationDate}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {member.certifications.length > 0 && (
                <section className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-4">
                  <div className="flex items-center gap-2">
                    <Award className="w-5 h-5 text-[#0F4C81] dark:text-blue-400" />
                    <h2 className="text-base font-bold text-slate-950 dark:text-white">
                      {lang === 'ar' ? 'الشهادات المهنية' : 'Certifications'}
                    </h2>
                  </div>
                  <div className="space-y-4">
                    {member.certifications.map((cert) => (
                      <div key={cert.id} className="space-y-1">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">{cert.name}</h3>
                        <p className="text-xs text-slate-500">{cert.issuingOrganization} · {cert.issueDate}</p>
                        {cert.verificationUrl && (
                          <a
                            href={cert.verificationUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-[#0F4C81] dark:text-blue-400 hover:underline"
                          >
                            <span>{lang === 'ar' ? 'تحقق من الشهادة' : 'Verify Credential'}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* Admin-Managed Member Works, Achievements & Posts */}
          {memberWorks.length > 0 && (
            <section className="p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-6">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-[#0F4C81] dark:text-blue-400" />
                <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                  {lang === 'ar' ? 'الأعمال والإنجازات والمنشورات المهنية' : 'Professional Works, Achievements & Posts'}
                </h2>
              </div>
              <div className="space-y-5">
                {memberWorks.map((wk) => {
                  const linkedProj = wk.linkedProjectId
                    ? data.portfolio.find((p) => p.id === wk.linkedProjectId)
                    : undefined;
                  return (
                    <article
                      key={wk.id}
                      className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="px-2.5 py-0.5 rounded bg-[#0F4C81]/10 text-[#0F4C81] dark:text-blue-400 font-semibold">
                          {wk.kind === 'achievement'
                            ? lang === 'ar'
                              ? 'إنجاز موثق'
                              : 'Achievement'
                            : wk.kind === 'project'
                            ? lang === 'ar'
                              ? 'مشروع منجز'
                              : 'Project'
                            : lang === 'ar'
                            ? 'منشور مهني'
                            : 'Professional Post'}
                        </span>
                        <span className="text-slate-400 tabular-nums">{wk.date}</span>
                      </div>

                      <div>
                        <h3 className="text-base font-bold text-slate-950 dark:text-white">
                          {lang === 'ar' ? wk.titleAr : wk.titleEn}
                        </h3>
                        {(wk.roleAr || wk.roleEn) && (
                          <div className="text-xs font-medium text-[#0F4C81] dark:text-blue-400 mt-0.5">
                            {lang === 'ar' ? wk.roleAr : wk.roleEn}
                          </div>
                        )}
                      </div>

                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                        {lang === 'ar' ? wk.descriptionAr : wk.descriptionEn}
                      </p>

                      {wk.images && wk.images.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          {wk.images.map((imgUrl, idx) => (
                            <div
                              key={idx}
                              className="aspect-video rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900"
                            >
                              <MediaImage src={imgUrl} alt="" className="w-full h-full object-cover" />
                            </div>
                          ))}
                        </div>
                      )}

                      {(wk.pdfs?.length > 0 || linkedProj) && (
                        <div className="flex flex-wrap items-center gap-2.5 pt-2">
                          {(wk.pdfs || []).map((pdf) => (
                            <a
                              key={pdf.id}
                              href={`${pdf.fileUrl}${pdf.fileUrl.includes('?') ? '&' : '?'}download=1`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:bg-slate-50"
                            >
                              <Download className="w-3.5 h-3.5 text-[#0F4C81]" />
                              <span>{pdf.title || pdf.fileName}</span>
                            </a>
                          ))}
                          {linkedProj && (
                            <button
                              type="button"
                              onClick={() => navigate(`/portfolio/${linkedProj.slug}`)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-xs font-semibold"
                            >
                              <span>{lang === 'ar' ? linkedProj.titleAr : linkedProj.titleEn}</span>
                              <ExternalLink className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* Projects & Library Contributions */}
          {member.showContributionsPublicly && (relatedProjects.length > 0 || relatedLibrary.length > 0) && (
            <section className="p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-6">
              <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                {lang === 'ar' ? 'المشاريع والمساهمات المنشورة' : 'Connected Projects & Library Publications'}
              </h2>

              {relatedProjects.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {lang === 'ar' ? 'المشاريع' : 'Portfolio Projects'}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {relatedProjects.map((proj) => (
                      <button
                        key={proj.id}
                        type="button"
                        onClick={() => navigate(`/portfolio/${proj.slug}`)}
                        className="text-start p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#0F4C81]/60 dark:hover:border-blue-500/60 transition-colors"
                      >
                        <div className="text-xs text-slate-400 tabular-nums mb-1">{proj.projectDate}</div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">
                          {lang === 'ar' ? proj.titleAr : proj.titleEn}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {relatedLibrary.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {lang === 'ar' ? 'مساهمات المكتبة الرقمية' : 'Digital Library Publications'}
                  </h3>
                  <div className="space-y-2.5">
                    {relatedLibrary.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigate(`/library/${item.slug}`)}
                        className="w-full text-start p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 flex items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <FileText className="w-4 h-4 text-[#0F4C81] dark:text-blue-400 shrink-0" />
                          <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
                            {lang === 'ar' ? item.titleAr : item.titleEn}
                          </span>
                        </div>
                        <span className="text-xs uppercase text-slate-400 shrink-0">{item.fileType}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right Sidebar: Skills, Public Contact, Documents */}
        <aside className="lg:col-span-4 space-y-6">
          {/* Skills */}
          {Object.keys(groupedSkills).length > 0 && (
            <RevealSection className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-4">
              <h2 className="text-base font-bold text-slate-950 dark:text-white">
                {lang === 'ar' ? 'المهارات والتخصصات' : 'Skills & Competencies'}
              </h2>
              <div className="space-y-4">
                {Object.entries(groupedSkills).map(([cat, skills]) => (
                  <div key={cat} className="space-y-1.5">
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      {cat}
                    </div>
                    <ul className="space-y-1 text-sm text-slate-700 dark:text-slate-300">
                      {skills.map((s) => (
                        <li key={s.id} className="flex items-center justify-between">
                          <span>{lang === 'ar' ? s.nameAr : s.nameEn}</span>
                          {s.proficiencyPercent ? (
                            <span className="text-xs text-slate-400 tabular-nums">{s.proficiencyPercent}%</span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </RevealSection>
          )}

          {/* Public Contact (Strictly gated by visibility controls) */}
          {member.contact?.showContactPublicly &&
            ((member.contact.showEmailPublicly && member.contact.workEmail) ||
              (member.contact.showPhonePublicly && (member.contact.workPhone || member.contact.whatsapp))) && (
              <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-3">
                <h2 className="text-base font-bold text-slate-950 dark:text-white">
                  {lang === 'ar' ? 'معلومات التواصل المهنية' : 'Public Work Contact'}
                </h2>
                {member.contact.showEmailPublicly && member.contact.workEmail && (
                  <a
                    href={`mailto:${member.contact.workEmail}`}
                    className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 hover:text-[#0F4C81]"
                  >
                    <Mail className="w-4 h-4" />
                    <span>{member.contact.workEmail}</span>
                  </a>
                )}
                {member.contact.showPhonePublicly && member.contact.workPhone && (
                  <a
                    href={`tel:${member.contact.workPhone}`}
                    className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 tabular-nums"
                  >
                    <Phone className="w-4 h-4" />
                    <span dir="ltr">{member.contact.workPhone}</span>
                  </a>
                )}
              </div>
            )}

          {/* Public Documents */}
          {member.documents.length > 0 && (
            <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-3">
              <h2 className="text-base font-bold text-slate-950 dark:text-white">
                {lang === 'ar' ? 'الوثائق والملفات العامة' : 'Public Documents'}
              </h2>
              <div className="space-y-2">
                {member.documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{doc.title}</div>
                      <div className="text-[11px] text-slate-400 tabular-nums">{formatBytes(doc.fileSizeBytes)}</div>
                    </div>
                    {doc.allowDownload && (
                      <a
                        href={`${doc.fileUrl}?download=1`}
                        className="p-1.5 rounded-md text-[#0F4C81] dark:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        aria-label={`Download ${doc.title}`}
                      >
                        <Download className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Related Team Members */}
          {relatedMembers.length > 0 && (
            <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-3">
              <h2 className="text-base font-bold text-slate-950 dark:text-white">
                {lang === 'ar' ? 'أعضاء آخرون في الشبكة' : 'Related Network Members'}
              </h2>
              <div className="space-y-3">
                {relatedMembers.map((rm) => (
                  <button
                    key={rm.id}
                    type="button"
                    onClick={() => navigate(`/team/${rm.slug}`)}
                    className="w-full text-start flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-slate-200">
                      <MediaImage src={rm.photoUrl} alt={rm.nameEn} className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {lang === 'ar' ? rm.nameAr : rm.nameEn}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {lang === 'ar' ? rm.specializationAr : rm.specializationEn}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
