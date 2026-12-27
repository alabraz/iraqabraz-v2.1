import React, { useEffect, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { adminFetch } from './adminTypes';
import type { CorporateExperienceConfig } from '../../types/corporateExperience';
import { createDefaultCorporateExperience } from '../../utils/corporateExperience';

interface CorporateExperienceAdminPanelProps {
  lang: 'ar' | 'en';
  token: string;
  initialConfig?: CorporateExperienceConfig;
  onRefresh: () => Promise<void>;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

type EditorTab = 'services' | 'journey' | 'methodology' | 'team' | 'cta';

export const CorporateExperienceAdminPanel: React.FC<CorporateExperienceAdminPanelProps> = ({
  lang,
  token,
  initialConfig,
  onRefresh,
  showToast,
}) => {
  const ar = lang === 'ar';
  const [subTab, setSubTab] = useState<EditorTab>('services');
  const [draft, setDraft] = useState<CorporateExperienceConfig>(
    () => initialConfig || createDefaultCorporateExperience()
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initialConfig) {
      setDraft(structuredClone(initialConfig));
    }
  }, [initialConfig]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await adminFetch<{ corporateExperience: CorporateExperienceConfig }>(
        '/api/admin/corporate-experience',
        token,
        {
          method: 'PUT',
          body: JSON.stringify(draft),
        }
      );
      setDraft(res.corporateExperience);
      await onRefresh();
      showToast(
        ar
          ? 'تم حفظ إعدادات التجربة المؤسسية وتحديث الصفحة الرئيسية.'
          : 'Corporate experience settings saved and published.',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    try {
      const res = await adminFetch<{ corporateExperience: CorporateExperienceConfig }>(
        '/api/admin/corporate-experience/reset',
        token,
        { method: 'POST' }
      );
      setDraft(res.corporateExperience);
      await onRefresh();
      showToast(
        ar ? 'تمت استعادة الإعدادات الافتراضية.' : 'Corporate experience reset to defaults.',
        'info'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Reset failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const tabs: Array<{ id: EditorTab; ar: string; en: string }> = [
    { id: 'services', ar: 'الخدمات (4)', en: 'Services (4)' },
    { id: 'journey', ar: 'رحلة العميل (4)', en: 'Client Journey (4)' },
    { id: 'methodology', ar: 'المنهجية (6)', en: 'Methodology (6)' },
    { id: 'team', ar: 'القيادة (2)', en: 'Founding Team (2)' },
    { id: 'cta', ar: 'الدعوة للإجراء', en: 'Final CTA' },
  ];

  const linesToArr = (v: string) =>
    v
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

  return (
    <div className="space-y-5 text-xs">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 bg-white">
        <div>
          <h3 className="text-sm font-bold text-[#0B192C]">
            {ar
              ? 'إدارة محتوى الصفحة الرئيسية المؤسسية'
              : 'Homepage Corporate Experience CMS'}
          </h3>
          <p className="text-slate-500 mt-0.5">
            {ar
              ? 'تحرير الخدمات الأربع المعتمدة، مراحل رحلة العميل، المنهجية السداسية، والفريق المؤسس (شخصان فقط).'
              : 'Edit the 4 core services, 4 client journey stages, 6 methodology layers, and strictly 2 founding leaders.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{ar ? 'استعادة الافتراضي' : 'Reset'}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B192C] hover:bg-[#1D4ED8] text-white font-semibold cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? (ar ? 'جارٍ الحفظ...' : 'Saving...') : ar ? 'حفظ ونشر' : 'Save & Publish'}</span>
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-fit">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-3.5 py-2 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              subTab === t.id
                ? 'bg-white text-[#0B192C] shadow-xs'
                : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            {ar ? t.ar : t.en}
          </button>
        ))}
      </div>

      {/* SERVICES (4) */}
      {subTab === 'services' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 rounded-xl border border-slate-200 bg-white">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">{ar ? 'عنوان القسم (عربي)' : 'Section Title (AR)'}</span>
              <input
                value={draft.servicesHeadlineAr}
                onChange={(e) => setDraft({ ...draft, servicesHeadlineAr: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">{ar ? 'عنوان القسم (إنجليزي)' : 'Section Title (EN)'}</span>
              <input
                value={draft.servicesHeadlineEn}
                onChange={(e) => setDraft({ ...draft, servicesHeadlineEn: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </label>
          </div>

          {draft.services.map((srv, idx) => (
            <div key={srv.id} className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
              <div className="font-bold text-[#1D4ED8] tabular-nums">
                {srv.number} · {ar ? srv.titleAr : srv.titleEn}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-slate-600">{ar ? 'العنوان (عربي)' : 'Title (AR)'}</span>
                  <input
                    value={srv.titleAr}
                    onChange={(e) => {
                      const next = [...draft.services];
                      next[idx] = { ...next[idx], titleAr: e.target.value };
                      setDraft({ ...draft, services: next });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600">{ar ? 'العنوان (إنجليزي)' : 'Title (EN)'}</span>
                  <input
                    value={srv.titleEn}
                    onChange={(e) => {
                      const next = [...draft.services];
                      next[idx] = { ...next[idx], titleEn: e.target.value };
                      setDraft({ ...draft, services: next });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600">{ar ? 'الوصف (عربي)' : 'Summary (AR)'}</span>
                  <textarea
                    rows={3}
                    value={srv.summaryAr}
                    onChange={(e) => {
                      const next = [...draft.services];
                      next[idx] = { ...next[idx], summaryAr: e.target.value };
                      setDraft({ ...draft, services: next });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600">{ar ? 'الوصف (إنجليزي)' : 'Summary (EN)'}</span>
                  <textarea
                    rows={3}
                    value={srv.summaryEn}
                    onChange={(e) => {
                      const next = [...draft.services];
                      next[idx] = { ...next[idx], summaryEn: e.target.value };
                      setDraft({ ...draft, services: next });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600">
                    {ar ? 'المخرجات (سطر لكل عنصر - عربي)' : 'Deliverables (one per line - AR)'}
                  </span>
                  <textarea
                    rows={3}
                    value={srv.deliverablesAr.join('\n')}
                    onChange={(e) => {
                      const next = [...draft.services];
                      next[idx] = { ...next[idx], deliverablesAr: linesToArr(e.target.value) };
                      setDraft({ ...draft, services: next });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600">
                    {ar ? 'المخرجات (سطر لكل عنصر - إنجليزي)' : 'Deliverables (one per line - EN)'}
                  </span>
                  <textarea
                    rows={3}
                    value={srv.deliverablesEn.join('\n')}
                    onChange={(e) => {
                      const next = [...draft.services];
                      next[idx] = { ...next[idx], deliverablesEn: linesToArr(e.target.value) };
                      setDraft({ ...draft, services: next });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </label>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CLIENT JOURNEY (4) */}
      {subTab === 'journey' && (
        <div className="space-y-4">
          {draft.journeyStages.map((stg, idx) => (
            <div key={stg.id} className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
              <div className="font-bold text-[#1D4ED8] tabular-nums">
                {stg.number} · {ar ? stg.titleAr : stg.titleEn}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-slate-600">{ar ? 'عنوان المحطة (عربي)' : 'Stage Title (AR)'}</span>
                  <input
                    value={stg.titleAr}
                    onChange={(e) => {
                      const next = [...draft.journeyStages];
                      next[idx] = { ...next[idx], titleAr: e.target.value };
                      setDraft({ ...draft, journeyStages: next });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600">{ar ? 'عنوان المحطة (إنجليزي)' : 'Stage Title (EN)'}</span>
                  <input
                    value={stg.titleEn}
                    onChange={(e) => {
                      const next = [...draft.journeyStages];
                      next[idx] = { ...next[idx], titleEn: e.target.value };
                      setDraft({ ...draft, journeyStages: next });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600">{ar ? 'الوصف (عربي)' : 'Summary (AR)'}</span>
                  <textarea
                    rows={2}
                    value={stg.summaryAr}
                    onChange={(e) => {
                      const next = [...draft.journeyStages];
                      next[idx] = { ...next[idx], summaryAr: e.target.value };
                      setDraft({ ...draft, journeyStages: next });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600">{ar ? 'الوصف (إنجليزي)' : 'Summary (EN)'}</span>
                  <textarea
                    rows={2}
                    value={stg.summaryEn}
                    onChange={(e) => {
                      const next = [...draft.journeyStages];
                      next[idx] = { ...next[idx], summaryEn: e.target.value };
                      setDraft({ ...draft, journeyStages: next });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </label>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* METHODOLOGY (6) */}
      {subTab === 'methodology' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 rounded-xl border border-slate-200 bg-white">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">{ar ? 'العنوان الرئيسي (عربي)' : 'Headline (AR)'}</span>
              <input
                value={draft.methodologyHeadlineAr}
                onChange={(e) => setDraft({ ...draft, methodologyHeadlineAr: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">{ar ? 'العنوان الرئيسي (إنجليزي)' : 'Headline (EN)'}</span>
              <input
                value={draft.methodologyHeadlineEn}
                onChange={(e) => setDraft({ ...draft, methodologyHeadlineEn: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </label>
          </div>

          {draft.methodologyStages.map((stg, idx) => (
            <div key={stg.id} className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0B192C] tabular-nums">
                  {stg.number} · {ar ? stg.labelAr : stg.labelEn}
                </span>
                <span className="text-[11px] font-semibold text-[#1D4ED8]">{stg.track}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-slate-600">{ar ? 'العنوان (عربي)' : 'Title (AR)'}</span>
                  <input
                    value={stg.titleAr}
                    onChange={(e) => {
                      const next = [...draft.methodologyStages];
                      next[idx] = { ...next[idx], titleAr: e.target.value };
                      setDraft({ ...draft, methodologyStages: next });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600">{ar ? 'العنوان (إنجليزي)' : 'Title (EN)'}</span>
                  <input
                    value={stg.titleEn}
                    onChange={(e) => {
                      const next = [...draft.methodologyStages];
                      next[idx] = { ...next[idx], titleEn: e.target.value };
                      setDraft({ ...draft, methodologyStages: next });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600">{ar ? 'الوصف (عربي)' : 'Description (AR)'}</span>
                  <textarea
                    rows={2}
                    value={stg.descriptionAr}
                    onChange={(e) => {
                      const next = [...draft.methodologyStages];
                      next[idx] = { ...next[idx], descriptionAr: e.target.value };
                      setDraft({ ...draft, methodologyStages: next });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600">{ar ? 'الوصف (إنجليزي)' : 'Description (EN)'}</span>
                  <textarea
                    rows={2}
                    value={stg.descriptionEn}
                    onChange={(e) => {
                      const next = [...draft.methodologyStages];
                      next[idx] = { ...next[idx], descriptionEn: e.target.value };
                      setDraft({ ...draft, methodologyStages: next });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </label>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* FOUNDING TEAM (STRICTLY 2) */}
      {subTab === 'team' && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl border border-blue-200 bg-blue-50/60 text-[#1E3A5F]">
            {ar
              ? 'سياسة ثابتة: يعرض قسم القيادة في الصفحة الرئيسية شخصين فقط (محمد عمر الأبرز وأحمد الأمين).'
              : 'Governance rule: the homepage Founding Team section strictly renders only Muhamad Omar Al-Abraz and Ahmed Al-Ameen.'}
          </div>
          {draft.foundingTeamOverrides.map((member, idx) => (
            <div key={member.memberId} className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
              <div className="font-bold text-[#0B192C]">
                {member.memberId === 'tm-muhamad-alabraz'
                  ? ar
                    ? 'محمد عمر الأبرز (المؤسس)'
                    : 'Muhamad Omar Al-Abraz (Founder)'
                  : ar
                  ? 'أحمد الأمين'
                  : 'Ahmed Al-Ameen'}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-slate-600">{ar ? 'المسمى الوظيفي (عربي)' : 'Role Label (AR)'}</span>
                  <input
                    value={member.roleLabelAr}
                    onChange={(e) => {
                      const next = [...draft.foundingTeamOverrides];
                      next[idx] = { ...next[idx], roleLabelAr: e.target.value };
                      setDraft({ ...draft, foundingTeamOverrides: next });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600">{ar ? 'المسمى الوظيفي (إنجليزي)' : 'Role Label (EN)'}</span>
                  <input
                    value={member.roleLabelEn}
                    onChange={(e) => {
                      const next = [...draft.foundingTeamOverrides];
                      next[idx] = { ...next[idx], roleLabelEn: e.target.value };
                      setDraft({ ...draft, foundingTeamOverrides: next });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600">{ar ? 'النبذة (عربي)' : 'Bio (AR)'}</span>
                  <textarea
                    rows={3}
                    value={member.bioAr}
                    onChange={(e) => {
                      const next = [...draft.foundingTeamOverrides];
                      next[idx] = { ...next[idx], bioAr: e.target.value };
                      setDraft({ ...draft, foundingTeamOverrides: next });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600">{ar ? 'النبذة (إنجليزي)' : 'Bio (EN)'}</span>
                  <textarea
                    rows={3}
                    value={member.bioEn}
                    onChange={(e) => {
                      const next = [...draft.foundingTeamOverrides];
                      next[idx] = { ...next[idx], bioEn: e.target.value };
                      setDraft({ ...draft, foundingTeamOverrides: next });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </label>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* FINAL CTA */}
      {subTab === 'cta' && (
        <div className="p-4 rounded-xl border border-slate-200 bg-white grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-slate-600">{ar ? 'العنوان الرئيسي (عربي)' : 'Headline (AR)'}</span>
            <input
              value={draft.finalCta.headlineAr}
              onChange={(e) =>
                setDraft({ ...draft, finalCta: { ...draft.finalCta, headlineAr: e.target.value } })
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-600">{ar ? 'العنوان الرئيسي (إنجليزي)' : 'Headline (EN)'}</span>
            <input
              value={draft.finalCta.headlineEn}
              onChange={(e) =>
                setDraft({ ...draft, finalCta: { ...draft.finalCta, headlineEn: e.target.value } })
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-600">{ar ? 'الوصف الفرعي (عربي)' : 'Subtitle (AR)'}</span>
            <input
              value={draft.finalCta.subtitleAr}
              onChange={(e) =>
                setDraft({ ...draft, finalCta: { ...draft.finalCta, subtitleAr: e.target.value } })
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-600">{ar ? 'الوصف الفرعي (إنجليزي)' : 'Subtitle (EN)'}</span>
            <input
              value={draft.finalCta.subtitleEn}
              onChange={(e) =>
                setDraft({ ...draft, finalCta: { ...draft.finalCta, subtitleEn: e.target.value } })
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />
          </label>
        </div>
      )}
    </div>
  );
};
