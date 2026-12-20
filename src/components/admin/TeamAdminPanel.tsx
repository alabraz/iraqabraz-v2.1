import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  Language,
  PortfolioProject,
  SocialPlatformDefinition,
  TeamMember,
  TeamWorkItem,
  TeamWorkKind,
} from '../../types/platform';
import { uploadFile, formatBytes } from '../../utils/fileUpload';
import { adminFetch, downloadProtectedFile } from './adminTypes';
import { MediaImage } from '../MediaImage';
import { SOCIAL_PLATFORM_OPTIONS, SocialPlatformIcon } from '../SocialPlatformIcon';

interface TeamAdminPanelProps {
  lang: Language;
  token: string;
  initialTeam: TeamMember[];
  initialTeamWorks: TeamWorkItem[];
  portfolioProjects: PortfolioProject[];
  socialPlatforms?: SocialPlatformDefinition[];
  onSaved: (updated: TeamMember[]) => void;
  onTeamWorksSaved: (works: TeamWorkItem[]) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

function createBlankMember(order: number): TeamMember {
  const id = `tm-${Date.now()}`;
  return {
    id,
    slug: `member-${Date.now().toString(36)}`,
    isFounder: false,
    displayOrder: order,
    status: 'draft',
    isFeatured: false,
    nameAr: 'عضو جديد',
    nameEn: 'New Member',
    photoUrl: '',
    additionalPhotos: [],
    country: 'Iraq',
    city: 'Baghdad',
    preferredLanguage: 'ar',
    professionalBioAr: '',
    professionalBioEn: '',
    shortDescAr: '',
    shortDescEn: '',
    titleAr: '',
    titleEn: '',
    category: 'Consulting',
    department: 'Advisory',
    specializationAr: '',
    specializationEn: '',
    secondarySpecializationsAr: [],
    secondarySpecializationsEn: [],
    professionalLevel: 'Specialist',
    currentPositionAr: '',
    currentPositionEn: '',
    collaborationType: 'core_team',
    yearsOfExperience: null,
    availability: '',
    workMode: 'hybrid',
    experiences: [],
    education: [],
    certifications: [],
    skills: [],
    showContributionsPublicly: true,
    customAchievementsAr: [],
    customAchievementsEn: [],
    socialLinks: [],
    contact: {
      showContactPublicly: false,
      showEmailPublicly: false,
      showPhonePublicly: false,
    },
    documents: [],
    viewsCount: 0,
  };
}

export const TeamAdminPanel: React.FC<TeamAdminPanelProps> = ({
  lang,
  token,
  initialTeam,
  initialTeamWorks,
  portfolioProjects,
  socialPlatforms,
  onSaved,
  onTeamWorksSaved,
  showToast,
}) => {
  const ar = lang === 'ar';
  const platformOptions =
    socialPlatforms && socialPlatforms.length > 0
      ? socialPlatforms
          .filter((p) => p.isActive)
          .sort((a, b) => a.order - b.order)
          .map((p) => ({ id: p.key, ar: p.nameAr, en: p.nameEn }))
      : SOCIAL_PLATFORM_OPTIONS;
  const [team, setTeam] = useState<TeamMember[]>(initialTeam);
  const [teamWorks, setTeamWorks] = useState<TeamWorkItem[]>(initialTeamWorks);
  const [selectedId, setSelectedId] = useState<string>(initialTeam[0]?.id || '');
  const [subTab, setSubTab] = useState<'personal' | 'career' | 'skills' | 'social_docs' | 'works'>('personal');
  const [saving, setSaving] = useState(false);
  const [savingWorks, setSavingWorks] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    setTeam(initialTeam);
  }, [initialTeam]);

  useEffect(() => {
    setTeamWorks(initialTeamWorks);
  }, [initialTeamWorks]);

  const selected = team.find((m) => m.id === selectedId) || team[0];
  const memberWorks = selected ? teamWorks.filter((w) => w.memberId === selected.id) : [];

  const updateMember = (id: string, patch: Partial<TeamMember>) => {
    setTeam((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const persistTeam = async (nextList: TeamMember[] = team) => {
    setSaving(true);
    try {
      const normalized = nextList.map((m, idx) => ({ ...m, displayOrder: idx + 1 }));
      const saved = await adminFetch<TeamMember[]>('/api/admin/team', token, {
        method: 'PUT',
        body: JSON.stringify(normalized),
      });
      setTeam(saved);
      onSaved(saved);
      showToast(ar ? 'تم حفظ ملفات الفريق بنجاح.' : 'Team profiles saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const persistTeamWorks = async (nextWorks: TeamWorkItem[] = teamWorks) => {
    setSavingWorks(true);
    try {
      const saved = await adminFetch<TeamWorkItem[]>('/api/admin/team-works', token, {
        method: 'PUT',
        body: JSON.stringify(nextWorks),
      });
      setTeamWorks(saved);
      onTeamWorksSaved(saved);
      showToast(ar ? 'تم حفظ أعمال ومنشورات الفريق بنجاح.' : 'Team works & achievements saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save works failed.', 'error');
    } finally {
      setSavingWorks(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selected) return;
    setUploading(true);
    try {
      const res = await uploadFile(file, { endpoint: '/api/admin/upload', token, isPrivate: false });
      updateMember(selected.id, { photoUrl: res.fileUrl });
      showToast(ar ? 'تم رفع الصورة.' : 'Portrait uploaded.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selected) return;
    setUploading(true);
    try {
      const res = await uploadFile(file, { endpoint: '/api/admin/upload', token, isPrivate: true });
      const newDoc = {
        id: `doc-${Date.now()}`,
        title: file.name,
        type: 'cv' as const,
        fileUrl: res.fileUrl,
        fileName: file.name,
        fileSizeBytes: res.fileSizeBytes,
        visibility: 'admin_only' as const,
        allowDownload: true,
      };
      updateMember(selected.id, { documents: [...(selected.documents || []), newDoc] });
      showToast(ar ? 'تم إرفاق المستند.' : 'Document attached.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleWorkAssetUpload = async (
    workId: string,
    kind: 'image' | 'pdf',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadFile(file, { endpoint: '/api/admin/upload', token, isPrivate: false });
      setTeamWorks((prev) =>
        prev.map((w) => {
          if (w.id !== workId) return w;
          if (kind === 'image') {
            return { ...w, images: [...(w.images || []), res.fileUrl] };
          }
          return {
            ...w,
            pdfs: [
              ...(w.pdfs || []),
              {
                id: `wpdf-${Date.now()}`,
                title: file.name.replace(/\.[^.]+$/, ''),
                fileUrl: res.fileUrl,
                fileName: file.name,
                fileSizeBytes: res.fileSizeBytes,
              },
            ],
          };
        })
      );
      showToast(ar ? 'تم رفع المرفق. اضغط حفظ الأعمال للتثبيت.' : 'Asset uploaded. Save works to apply.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const moveOrder = (idx: number, delta: -1 | 1) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= team.length) return;
    const copy = [...team];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    setTeam(copy);
  };

  const moveSocialOrder = (memberId: string, idx: number, delta: -1 | 1) => {
    if (!selected) return;
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= selected.socialLinks.length) return;
    const copy = [...selected.socialLinks];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    updateMember(memberId, {
      socialLinks: copy.map((item, i) => ({ ...item, order: i + 1 })),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-950 dark:text-white">
            {ar ? 'إدارة الفريق وأعمال الأعضاء' : 'Team Directory & Member Works Management'}
          </h2>
          <p className="text-xs text-slate-500">
            {ar
              ? 'إدارة ملفات الأعضاء، المنصات الاجتماعية، الوثائق، وأعمالهم ومنشوراتهم عبر الإدارة فقط.'
              : 'Admin-only management of team profiles, 12-platform social links, documents, and published works.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const created = createBlankMember(team.length + 1);
              setTeam((prev) => [...prev, created]);
              setSelectedId(created.id);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{ar ? 'إضافة عضو' : 'Add Member'}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => persistTeam()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-xs font-semibold"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? '...' : ar ? 'حفظ ملفات الفريق' : 'Save Team Profiles'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left List */}
        <div className="lg:col-span-4 space-y-2">
          {team.map((m, idx) => (
            <div
              key={m.id}
              onClick={() => setSelectedId(m.id)}
              className={`p-3 rounded-xl border cursor-pointer flex items-center justify-between gap-2 transition-colors ${
                selected?.id === m.id
                  ? 'border-[#0F4C81] bg-[#0F4C81]/5 dark:bg-blue-500/10'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800">
                  <MediaImage src={m.photoUrl} alt={m.nameEn} className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {ar ? m.nameAr : m.nameEn}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {m.status} · {m.isFounder ? 'Founder' : m.collaborationType}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => moveOrder(idx, -1)}
                  className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                  aria-label="Move up"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveOrder(idx, 1)}
                  className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                  aria-label="Move down"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Right Detailed Editor */}
        {selected && (
          <div className="lg:col-span-8 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'personal', ar: 'الهوية والملف', en: 'Identity & Bio' },
                  { id: 'career', ar: 'المسار والخبرات', en: 'Role & Experience' },
                  { id: 'skills', ar: 'التعليم والمهارات', en: 'Education & Skills' },
                  { id: 'social_docs', ar: 'الروابط والوثائق', en: 'Links & Docs' },
                  { id: 'works', ar: 'أعمال ومنشورات العضو', en: 'Works & Posts' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSubTab(t.id as typeof subTab)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      subTab === t.id
                        ? 'bg-slate-900 dark:bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {ar ? t.ar : t.en}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const dup: TeamMember = {
                      ...structuredClone(selected),
                      id: `tm-${Date.now()}`,
                      slug: `${selected.slug}-copy-${Date.now().toString(36)}`,
                      isFounder: false,
                      nameEn: `${selected.nameEn} (Copy)`,
                      nameAr: `${selected.nameAr} (نسخة)`,
                    };
                    setTeam((p) => [...p, dup]);
                    setSelectedId(dup.id);
                  }}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
                  title="Duplicate"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const remaining = team.filter((m) => m.id !== selected.id);
                    setTeam(remaining);
                    setSelectedId(remaining[0]?.id || '');
                  }}
                  className="p-2 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 text-xs"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {subTab === 'personal' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <MediaImage src={selected.photoUrl} alt={selected.nameEn} className="w-full h-full object-cover" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploading ? '...' : ar ? 'تغيير الصورة الشخصية' : 'Upload Portrait'}</span>
                      <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                    </label>
                    <div className="flex flex-wrap gap-4 text-xs pt-1">
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={selected.isFounder}
                          onChange={(e) => updateMember(selected.id, { isFounder: e.target.checked })}
                        />
                        <span>{ar ? 'مؤسس' : 'Founder'}</span>
                      </label>
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={selected.isFeatured}
                          onChange={(e) => updateMember(selected.id, { isFeatured: e.target.checked })}
                        />
                        <span>{ar ? 'مميز بالرئيسية' : 'Featured'}</span>
                      </label>
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={selected.showContributionsPublicly}
                          onChange={(e) => updateMember(selected.id, { showContributionsPublicly: e.target.checked })}
                        />
                        <span>{ar ? 'إظهار المساهمات والأعمال' : 'Show Linked Contributions'}</span>
                      </label>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium mb-1">{ar ? 'الاسم بالعربية' : 'Arabic Name'}</label>
                    <input
                      type="text"
                      value={selected.nameAr}
                      onChange={(e) => updateMember(selected.id, { nameAr: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1">{ar ? 'الاسم بالإنجليزية' : 'English Name'}</label>
                    <input
                      type="text"
                      value={selected.nameEn}
                      onChange={(e) => updateMember(selected.id, { nameEn: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1">Slug (URL)</label>
                    <input
                      type="text"
                      value={selected.slug}
                      onChange={(e) => updateMember(selected.id, { slug: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1">{ar ? 'الحالة' : 'Publish Status'}</label>
                    <select
                      value={selected.status}
                      onChange={(e) => updateMember(selected.id, { status: e.target.value as TeamMember['status'] })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    >
                      <option value="published">Published</option>
                      <option value="hidden">Hidden</option>
                      <option value="draft">Draft</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1">{ar ? 'الدولة' : 'Country'}</label>
                    <input
                      type="text"
                      value={selected.country}
                      onChange={(e) => updateMember(selected.id, { country: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1">{ar ? 'المدينة' : 'City'}</label>
                    <input
                      type="text"
                      value={selected.city}
                      onChange={(e) => updateMember(selected.id, { city: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium mb-1">Short Description (AR)</label>
                    <input
                      type="text"
                      value={selected.shortDescAr}
                      onChange={(e) => updateMember(selected.id, { shortDescAr: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1">Short Description (EN)</label>
                    <input
                      type="text"
                      value={selected.shortDescEn}
                      onChange={(e) => updateMember(selected.id, { shortDescEn: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1">Professional Bio (AR)</label>
                    <textarea
                      rows={3}
                      value={selected.professionalBioAr}
                      onChange={(e) => updateMember(selected.id, { professionalBioAr: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1">Professional Bio (EN)</label>
                    <textarea
                      rows={3}
                      value={selected.professionalBioEn}
                      onChange={(e) => updateMember(selected.id, { professionalBioEn: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                    />
                  </div>
                </div>
              </div>
            )}

            {subTab === 'career' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium mb-1">Title / Role (AR)</label>
                    <input
                      type="text"
                      value={selected.titleAr}
                      onChange={(e) => updateMember(selected.id, { titleAr: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1">Title / Role (EN)</label>
                    <input
                      type="text"
                      value={selected.titleEn}
                      onChange={(e) => updateMember(selected.id, { titleEn: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1">Specialization (AR)</label>
                    <input
                      type="text"
                      value={selected.specializationAr}
                      onChange={(e) => updateMember(selected.id, { specializationAr: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1">Specialization (EN)</label>
                    <input
                      type="text"
                      value={selected.specializationEn}
                      onChange={(e) => updateMember(selected.id, { specializationEn: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1">Category</label>
                    <input
                      type="text"
                      value={selected.category}
                      onChange={(e) => updateMember(selected.id, { category: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1">Department</label>
                    <input
                      type="text"
                      value={selected.department}
                      onChange={(e) => updateMember(selected.id, { department: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1">Collaboration Type</label>
                    <select
                      value={selected.collaborationType}
                      onChange={(e) =>
                        updateMember(selected.id, {
                          collaborationType: e.target.value as TeamMember['collaborationType'],
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    >
                      <option value="founder">Founder</option>
                      <option value="core_team">Core Team</option>
                      <option value="independent_collaborator">Independent Collaborator</option>
                      <option value="consultant">Consultant</option>
                      <option value="partner">Partner</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1">Years of Experience</label>
                    <input
                      type="number"
                      min={0}
                      value={selected.yearsOfExperience ?? ''}
                      onChange={(e) =>
                        updateMember(selected.id, {
                          yearsOfExperience: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold">
                      {ar ? 'الخبرات العملية' : 'Work Experience Entries'} ({selected.experiences.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        updateMember(selected.id, {
                          experiences: [
                            ...selected.experiences,
                            {
                              id: `exp-${Date.now()}`,
                              jobTitleAr: '',
                              jobTitleEn: '',
                              organizationName: '',
                              employmentType: 'Full-time',
                              location: 'Baghdad',
                              startDate: '2024-01',
                              isCurrent: false,
                              descriptionAr: '',
                              descriptionEn: '',
                              responsibilities: [],
                              achievements: [],
                              skillsAcquired: [],
                              relatedProjectIds: [],
                              order: selected.experiences.length + 1,
                            },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{ar ? 'إضافة خبرة' : 'Add Experience'}</span>
                    </button>
                  </div>

                  {selected.experiences.map((exp, idx) => (
                    <div key={exp.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          placeholder="Job Title (AR)"
                          value={exp.jobTitleAr}
                          onChange={(e) => {
                            const next = [...selected.experiences];
                            next[idx] = { ...exp, jobTitleAr: e.target.value };
                            updateMember(selected.id, { experiences: next });
                          }}
                          className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                        />
                        <input
                          placeholder="Job Title (EN)"
                          value={exp.jobTitleEn}
                          onChange={(e) => {
                            const next = [...selected.experiences];
                            next[idx] = { ...exp, jobTitleEn: e.target.value };
                            updateMember(selected.id, { experiences: next });
                          }}
                          className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                        />
                        <input
                          placeholder="Organization Name"
                          value={exp.organizationName}
                          onChange={(e) => {
                            const next = [...selected.experiences];
                            next[idx] = { ...exp, organizationName: e.target.value };
                            updateMember(selected.id, { experiences: next });
                          }}
                          className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <input
                            placeholder="Start (YYYY-MM)"
                            value={exp.startDate}
                            onChange={(e) => {
                              const next = [...selected.experiences];
                              next[idx] = { ...exp, startDate: e.target.value };
                              updateMember(selected.id, { experiences: next });
                            }}
                            className="w-28 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                          />
                          <input
                            placeholder="End"
                            value={exp.endDate || ''}
                            onChange={(e) => {
                              const next = [...selected.experiences];
                              next[idx] = { ...exp, endDate: e.target.value };
                              updateMember(selected.id, { experiences: next });
                            }}
                            className="w-28 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                          />
                          <label className="flex items-center gap-1">
                            <input
                              type="checkbox"
                              checked={exp.isCurrent}
                              onChange={(e) => {
                                const next = [...selected.experiences];
                                next[idx] = { ...exp, isCurrent: e.target.checked };
                                updateMember(selected.id, { experiences: next });
                              }}
                            />
                            <span>Current</span>
                          </label>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updateMember(selected.id, {
                              experiences: selected.experiences.filter((x) => x.id !== exp.id),
                            })
                          }
                          className="text-rose-600 text-xs font-semibold"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {subTab === 'skills' && (
              <div className="space-y-5">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold">{ar ? 'المؤهلات الأكاديمية' : 'Education'}</h3>
                    <button
                      type="button"
                      onClick={() =>
                        updateMember(selected.id, {
                          education: [
                            ...selected.education,
                            {
                              id: `edu-${Date.now()}`,
                              degreeAr: '',
                              degreeEn: '',
                              fieldAr: '',
                              fieldEn: '',
                              institution: '',
                              country: 'Iraq',
                              startDate: '2018',
                              graduationDate: '2022',
                              achievements: [],
                              relevantCourses: [],
                              order: selected.education.length + 1,
                            },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{ar ? 'إضافة شهادة أكاديمية' : 'Add Degree'}</span>
                    </button>
                  </div>
                  {selected.education.map((ed, idx) => (
                    <div key={ed.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                      <input
                        placeholder="Degree (EN)"
                        value={ed.degreeEn}
                        onChange={(e) => {
                          const next = [...selected.education];
                          next[idx] = { ...ed, degreeEn: e.target.value };
                          updateMember(selected.id, { education: next });
                        }}
                        className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <input
                        placeholder="Field (EN)"
                        value={ed.fieldEn}
                        onChange={(e) => {
                          const next = [...selected.education];
                          next[idx] = { ...ed, fieldEn: e.target.value };
                          updateMember(selected.id, { education: next });
                        }}
                        className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <input
                        placeholder="Institution"
                        value={ed.institution}
                        onChange={(e) => {
                          const next = [...selected.education];
                          next[idx] = { ...ed, institution: e.target.value };
                          updateMember(selected.id, { education: next });
                        }}
                        className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateMember(selected.id, {
                            education: selected.education.filter((x) => x.id !== ed.id),
                          })
                        }
                        className="text-rose-600 font-semibold text-end"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>

                <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold">{ar ? 'الشهادات المهنية' : 'Certifications'}</h3>
                    <button
                      type="button"
                      onClick={() =>
                        updateMember(selected.id, {
                          certifications: [
                            ...selected.certifications,
                            {
                              id: `cert-${Date.now()}`,
                              name: '',
                              issuingOrganization: '',
                              issueDate: '2025-01',
                            },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{ar ? 'إضافة شهادة مهنية' : 'Add Certificate'}</span>
                    </button>
                  </div>
                  {selected.certifications.map((cert, idx) => (
                    <div key={cert.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                      <input
                        placeholder="Certificate Name"
                        value={cert.name}
                        onChange={(e) => {
                          const next = [...selected.certifications];
                          next[idx] = { ...cert, name: e.target.value };
                          updateMember(selected.id, { certifications: next });
                        }}
                        className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <input
                        placeholder="Issuing Body"
                        value={cert.issuingOrganization}
                        onChange={(e) => {
                          const next = [...selected.certifications];
                          next[idx] = { ...cert, issuingOrganization: e.target.value };
                          updateMember(selected.id, { certifications: next });
                        }}
                        className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <input
                        placeholder="Issue Date"
                        value={cert.issueDate}
                        onChange={(e) => {
                          const next = [...selected.certifications];
                          next[idx] = { ...cert, issueDate: e.target.value };
                          updateMember(selected.id, { certifications: next });
                        }}
                        className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateMember(selected.id, {
                            certifications: selected.certifications.filter((x) => x.id !== cert.id),
                          })
                        }
                        className="text-rose-600 font-semibold text-end"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>

                <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold">{ar ? 'المهارات' : 'Skills'} ({selected.skills.length})</h3>
                    <button
                      type="button"
                      onClick={() =>
                        updateMember(selected.id, {
                          skills: [
                            ...selected.skills,
                            {
                              id: `sk-${Date.now()}`,
                              nameAr: '',
                              nameEn: '',
                              category: 'business',
                              level: 'advanced',
                              priority: selected.skills.length + 1,
                            },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{ar ? 'إضافة مهارة' : 'Add Skill'}</span>
                    </button>
                  </div>
                  {selected.skills.map((sk, idx) => (
                    <div key={sk.id} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                      <input
                        placeholder="Skill (AR)"
                        value={sk.nameAr}
                        onChange={(e) => {
                          const next = [...selected.skills];
                          next[idx] = { ...sk, nameAr: e.target.value };
                          updateMember(selected.id, { skills: next });
                        }}
                        className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <input
                        placeholder="Skill (EN)"
                        value={sk.nameEn}
                        onChange={(e) => {
                          const next = [...selected.skills];
                          next[idx] = { ...sk, nameEn: e.target.value };
                          updateMember(selected.id, { skills: next });
                        }}
                        className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <select
                        value={sk.level}
                        onChange={(e) => {
                          const next = [...selected.skills];
                          next[idx] = { ...sk, level: e.target.value as typeof sk.level };
                          updateMember(selected.id, { skills: next });
                        }}
                        className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        <option value="foundational">Foundational</option>
                        <option value="intermediate">Intermediate</option>
                        <option value="advanced">Advanced</option>
                        <option value="expert">Expert</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          updateMember(selected.id, {
                            skills: selected.skills.filter((x) => x.id !== sk.id),
                          })
                        }
                        className="text-rose-600 font-semibold text-end"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {subTab === 'social_docs' && (
              <div className="space-y-5">
                {/* Strict Contact Privacy Controls */}
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <h3 className="text-xs font-bold">
                    {ar ? 'بيانات التواصل وضوابط الخصوصية الصارمة' : 'Contact Info & Strict Public Visibility'}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <input
                      placeholder="Work Email"
                      value={selected.contact.workEmail || ''}
                      onChange={(e) =>
                        updateMember(selected.id, { contact: { ...selected.contact, workEmail: e.target.value } })
                      }
                      className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                    />
                    <input
                      placeholder="Work Phone / WhatsApp"
                      value={selected.contact.workPhone || ''}
                      onChange={(e) =>
                        updateMember(selected.id, { contact: { ...selected.contact, workPhone: e.target.value } })
                      }
                      className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs pt-1">
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={selected.contact.showContactPublicly}
                        onChange={(e) =>
                          updateMember(selected.id, {
                            contact: { ...selected.contact, showContactPublicly: e.target.checked },
                          })
                        }
                      />
                      <span>{ar ? 'تفعيل قسم التواصل في الملف العام' : 'Show Contact Section Publicly'}</span>
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={selected.contact.showEmailPublicly}
                        onChange={(e) =>
                          updateMember(selected.id, {
                            contact: { ...selected.contact, showEmailPublicly: e.target.checked },
                          })
                        }
                      />
                      <span>{ar ? 'إظهار البريد للعامة' : 'Expose Email Publicly'}</span>
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={selected.contact.showPhonePublicly}
                        onChange={(e) =>
                          updateMember(selected.id, {
                            contact: { ...selected.contact, showPhonePublicly: e.target.checked },
                          })
                        }
                      />
                      <span>{ar ? 'إظهار الهاتف للعامة' : 'Expose Phone Publicly'}</span>
                    </label>
                  </div>
                </div>

                {/* Dynamic Platform Social Links Manager */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold">
                      {ar ? 'الحسابات والمنصات الاجتماعية (مع الترتيب)' : 'Social Platforms & Ordering'}
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        updateMember(selected.id, {
                          socialLinks: [
                            ...selected.socialLinks,
                            {
                              id: `sl-${Date.now()}`,
                              platform: platformOptions[0]?.id || 'linkedin',
                              icon: platformOptions[0]?.id || 'linkedin',
                              url: 'https://',
                              label: platformOptions[0]
                                ? ar
                                  ? platformOptions[0].ar
                                  : platformOptions[0].en
                                : 'LinkedIn',
                              linkType: 'professional',
                              isVisible: true,
                              order: selected.socialLinks.length + 1,
                            },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{ar ? 'إضافة منصة' : 'Add Platform'}</span>
                    </button>
                  </div>
                  {selected.socialLinks.map((sl, idx) => (
                    <div
                      key={sl.id}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center text-xs p-2.5 rounded-lg border border-slate-200 dark:border-slate-800"
                    >
                      <div className="sm:col-span-3 flex items-center gap-2">
                        <SocialPlatformIcon
                          platform={sl.platform}
                          platforms={socialPlatforms}
                          className="w-4 h-4 shrink-0 text-[#0F4C81] dark:text-cyan-400"
                        />
                        <select
                          value={sl.platform.toLowerCase()}
                          onChange={(e) => {
                            const opt = platformOptions.find((o) => o.id.toLowerCase() === e.target.value.toLowerCase());
                            const next = [...selected.socialLinks];
                            next[idx] = {
                              ...sl,
                              platform: e.target.value,
                              icon: e.target.value,
                              label: opt ? (ar ? opt.ar : opt.en) : e.target.value,
                            };
                            updateMember(selected.id, { socialLinks: next });
                          }}
                          className="w-full px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        >
                          {platformOptions.map((opt) => (
                            <option key={opt.id} value={opt.id.toLowerCase()}>
                              {ar ? opt.ar : opt.en}
                            </option>
                          ))}
                        </select>
                      </div>
                      <input
                        dir="ltr"
                        placeholder="https://... / mailto: / tel:"
                        value={sl.url}
                        onChange={(e) => {
                          const next = [...selected.socialLinks];
                          next[idx] = { ...sl, url: e.target.value };
                          updateMember(selected.id, { socialLinks: next });
                        }}
                        className="sm:col-span-5 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent font-mono"
                      />
                      <label className="sm:col-span-2 flex items-center gap-1">
                        <input
                          type="checkbox"
                          checked={sl.isVisible}
                          onChange={(e) => {
                            const next = [...selected.socialLinks];
                            next[idx] = { ...sl, isVisible: e.target.checked };
                            updateMember(selected.id, { socialLinks: next });
                          }}
                        />
                        <span>{ar ? 'إظهار' : 'Visible'}</span>
                      </label>
                      <div className="sm:col-span-2 flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => moveSocialOrder(selected.id, idx, -1)}
                          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSocialOrder(selected.id, idx, 1)}
                          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateMember(selected.id, {
                              socialLinks: selected.socialLinks.filter((x) => x.id !== sl.id),
                            })
                          }
                          className="p-1 text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Documents */}
                <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold">{ar ? 'وثائق العضو (CV / شهادات)' : 'Member Documents'}</h3>
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-xs font-semibold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{ar ? 'رفع وثيقة' : 'Upload Doc'}</span>
                      <input type="file" onChange={handleDocumentUpload} className="hidden" />
                    </label>
                  </div>
                  {selected.documents.map((doc, idx) => (
                    <div key={doc.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{doc.title}</div>
                        <div className="text-slate-500">{formatBytes(doc.fileSizeBytes)}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={doc.visibility}
                          onChange={(e) => {
                            const next = [...selected.documents];
                            next[idx] = { ...doc, visibility: e.target.value as typeof doc.visibility };
                            updateMember(selected.id, { documents: next });
                          }}
                          className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        >
                          <option value="admin_only">Admin Only</option>
                          <option value="private">Private</option>
                          <option value="public">Public</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => downloadProtectedFile(doc.fileUrl, token, doc.fileName)}
                          className="p-1.5 rounded border border-slate-200 dark:border-slate-700"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateMember(selected.id, {
                              documents: selected.documents.filter((d) => d.id !== doc.id),
                            })
                          }
                          className="text-rose-600 font-semibold"
                        >
                          Del
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {subTab === 'works' && (
              <div className="space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-sm flex items-center gap-1.5">
                      <Briefcase className="w-4 h-4 text-[#0F4C81]" />
                      <span>
                        {ar
                          ? `أعمال وإنجازات ومنشورات: ${selected.nameAr}`
                          : `Works, Achievements & Posts: ${selected.nameEn}`}
                      </span>
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {ar
                        ? 'تُنشر وتُعدل عبر الإدارة فقط وتظهر في الملف الشخصي للعضو.'
                        : 'Managed exclusively by Admin and displayed on the member public profile.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const newWork: TeamWorkItem = {
                          id: `tw-${Date.now()}`,
                          memberId: selected.id,
                          kind: 'achievement',
                          titleAr: 'إنجاز أو منشور جديد',
                          titleEn: 'New Work / Achievement',
                          descriptionAr: '',
                          descriptionEn: '',
                          roleAr: '',
                          roleEn: '',
                          date: new Date().toISOString().slice(0, 10),
                          images: [],
                          pdfs: [],
                          isVisible: true,
                          order: memberWorks.length + 1,
                          createdAt: new Date().toISOString(),
                        };
                        setTeamWorks((prev) => [newWork, ...prev]);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{ar ? 'إضافة عمل / منشور' : 'Add Work / Post'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={savingWorks}
                      onClick={() => persistTeamWorks()}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white font-semibold"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{savingWorks ? '...' : ar ? 'حفظ الأعمال' : 'Save Works'}</span>
                    </button>
                  </div>
                </div>

                {memberWorks.length === 0 ? (
                  <div className="p-8 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-slate-500">
                    {ar
                      ? 'لا توجد أعمال أو منشورات مضافة لهذا العضو بعد.'
                      : 'No works or posts added for this member yet.'}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {memberWorks.map((work) => (
                      <div
                        key={work.id}
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40 space-y-3"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <select
                            value={work.kind}
                            onChange={(e) =>
                              setTeamWorks((prev) =>
                                prev.map((w) =>
                                  w.id === work.id ? { ...w, kind: e.target.value as TeamWorkKind } : w
                                )
                              )
                            }
                            className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                          >
                            <option value="achievement">{ar ? 'إنجاز' : 'Achievement'}</option>
                            <option value="post">{ar ? 'منشور / مقال' : 'Post / Article'}</option>
                            <option value="project">{ar ? 'مشروع منجز' : 'Project'}</option>
                          </select>
                          <input
                            type="date"
                            value={work.date}
                            onChange={(e) =>
                              setTeamWorks((prev) =>
                                prev.map((w) => (w.id === work.id ? { ...w, date: e.target.value } : w))
                              )
                            }
                            className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                          <div className="flex items-center justify-between gap-2">
                            <label className="flex items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={work.isVisible}
                                onChange={(e) =>
                                  setTeamWorks((prev) =>
                                    prev.map((w) => (w.id === work.id ? { ...w, isVisible: e.target.checked } : w))
                                  )
                                }
                              />
                              <span>{ar ? 'إظهار عام' : 'Visible'}</span>
                            </label>
                            <button
                              type="button"
                              onClick={() => setTeamWorks((prev) => prev.filter((w) => w.id !== work.id))}
                              className="text-rose-600 p-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            placeholder={ar ? 'العنوان (عربي)' : 'Title (AR)'}
                            value={work.titleAr}
                            onChange={(e) =>
                              setTeamWorks((prev) =>
                                prev.map((w) => (w.id === work.id ? { ...w, titleAr: e.target.value } : w))
                              )
                            }
                            className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                          />
                          <input
                            placeholder={ar ? 'العنوان (إنجليزي)' : 'Title (EN)'}
                            value={work.titleEn}
                            onChange={(e) =>
                              setTeamWorks((prev) =>
                                prev.map((w) => (w.id === work.id ? { ...w, titleEn: e.target.value } : w))
                              )
                            }
                            className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                          />
                          <input
                            placeholder={ar ? 'الدور في العمل (عربي)' : 'Role (AR)'}
                            value={work.roleAr || ''}
                            onChange={(e) =>
                              setTeamWorks((prev) =>
                                prev.map((w) => (w.id === work.id ? { ...w, roleAr: e.target.value } : w))
                              )
                            }
                            className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                          <select
                            value={work.linkedProjectId || ''}
                            onChange={(e) =>
                              setTeamWorks((prev) =>
                                prev.map((w) =>
                                  w.id === work.id ? { ...w, linkedProjectId: e.target.value || undefined } : w
                                )
                              )
                            }
                            className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                          >
                            <option value="">{ar ? '— ربط بمشروع من المعرض (اختياري) —' : '— Link Portfolio Project —'}</option>
                            {portfolioProjects.map((prj) => (
                              <option key={prj.id} value={prj.id}>
                                {ar ? prj.titleAr : prj.titleEn}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <textarea
                            rows={2}
                            placeholder={ar ? 'الوصف (عربي)' : 'Description (AR)'}
                            value={work.descriptionAr}
                            onChange={(e) =>
                              setTeamWorks((prev) =>
                                prev.map((w) => (w.id === work.id ? { ...w, descriptionAr: e.target.value } : w))
                              )
                            }
                            className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                          <textarea
                            rows={2}
                            placeholder={ar ? 'الوصف (إنجليزي)' : 'Description (EN)'}
                            value={work.descriptionEn}
                            onChange={(e) =>
                              setTeamWorks((prev) =>
                                prev.map((w) => (w.id === work.id ? { ...w, descriptionEn: e.target.value } : w))
                              )
                            }
                            className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer font-semibold">
                            <ImageIcon className="w-3.5 h-3.5" />
                            <span>{ar ? 'رفع صورة' : 'Add Image'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleWorkAssetUpload(work.id, 'image', e)}
                              className="hidden"
                            />
                          </label>
                          <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer font-semibold">
                            <FileText className="w-3.5 h-3.5" />
                            <span>{ar ? 'إرفاق PDF' : 'Add PDF'}</span>
                            <input
                              type="file"
                              accept="application/pdf"
                              onChange={(e) => handleWorkAssetUpload(work.id, 'pdf', e)}
                              className="hidden"
                            />
                          </label>
                          {(work.images || []).length > 0 && (
                            <span className="text-slate-500">
                              {work.images.length} {ar ? 'صور' : 'img'}
                            </span>
                          )}
                          {(work.pdfs || []).length > 0 && (
                            <span className="text-slate-500">
                              {work.pdfs.length} PDF
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
