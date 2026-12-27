import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Layers,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { adminFetch } from './adminTypes';
import { GlassPillSelect } from '../ui/GlassPillSelect';
import type { MethodologyDeliverable, MethodologyLinkedDoc, MethodologyStage, PublicationStatus } from '../../types/platform';

interface MethodologyAdminPanelProps {
  lang: 'ar' | 'en';
  token: string;
  stages: MethodologyStage[];
  onRefresh: () => Promise<void>;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const EMPTY_STAGE: Omit<MethodologyStage, 'id' | 'updatedAt'> = {
  stageNumber: '09',
  slug: '',
  titleAr: '',
  titleEn: '',
  descriptionAr: '',
  descriptionEn: '',
  goalAr: '',
  goalEn: '',
  activitiesAr: [],
  activitiesEn: [],
  inputsAr: [],
  inputsEn: [],
  deliverables: [],
  linkedDocuments: [],
  estimatedDurationAr: '',
  estimatedDurationEn: '',
  previousStageId: null,
  nextStageId: null,
  icon: 'compass',
  imageUrl: '',
  displayOrder: 9,
  status: 'draft',
};

const ICON_OPTIONS = [
  { value: 'compass', label: 'Compass (Discovery)' },
  { value: 'bar-chart', label: 'Bar Chart (Analysis)' },
  { value: 'map', label: 'Map (Planning)' },
  { value: 'layers', label: 'Layers (Architecture)' },
  { value: 'code', label: 'Code (Development)' },
  { value: 'shield-check', label: 'Shield Check (QA)' },
  { value: 'rocket', label: 'Rocket (Launch)' },
  { value: 'trending-up', label: 'Trending Up (Growth)' },
];

export const MethodologyAdminPanel: React.FC<MethodologyAdminPanelProps> = ({
  lang,
  token,
  stages,
  onRefresh,
  showToast,
}) => {
  const ar = lang === 'ar';
  const sorted = useMemo(
    () => [...stages].sort((a, b) => a.displayOrder - b.displayOrder),
    [stages]
  );

  const [editing, setEditing] = useState<Partial<MethodologyStage> | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const openCreate = () => {
    const nextNum = String(sorted.length + 1).padStart(2, '0');
    setEditing({
      ...EMPTY_STAGE,
      stageNumber: nextNum,
      displayOrder: sorted.length + 1,
    });
  };

  const openEdit = (stage: MethodologyStage) => {
    setEditing({
      ...stage,
      activitiesAr: [...(stage.activitiesAr || [])],
      activitiesEn: [...(stage.activitiesEn || [])],
      inputsAr: [...(stage.inputsAr || [])],
      inputsEn: [...(stage.inputsEn || [])],
      deliverables: (stage.deliverables || []).map((d) => ({ ...d })),
      linkedDocuments: (stage.linkedDocuments || []).map((d) => ({ ...d })),
    });
  };

  const linesToArr = (txt: string) =>
    txt
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSave = async () => {
    if (!editing?.titleAr?.trim()) {
      showToast(ar ? 'يرجى إدخال عنوان المرحلة بالعربية.' : 'Arabic stage title is required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        stageNumber: editing.stageNumber || '01',
        slug: editing.slug || undefined,
        titleAr: editing.titleAr.trim(),
        titleEn: editing.titleEn?.trim() || '',
        descriptionAr: editing.descriptionAr?.trim() || '',
        descriptionEn: editing.descriptionEn?.trim() || '',
        goalAr: editing.goalAr?.trim() || '',
        goalEn: editing.goalEn?.trim() || '',
        activitiesAr: editing.activitiesAr || [],
        activitiesEn: editing.activitiesEn || [],
        inputsAr: editing.inputsAr || [],
        inputsEn: editing.inputsEn || [],
        deliverables: editing.deliverables || [],
        linkedDocuments: editing.linkedDocuments || [],
        estimatedDurationAr: editing.estimatedDurationAr?.trim() || '',
        estimatedDurationEn: editing.estimatedDurationEn?.trim() || '',
        previousStageId: editing.previousStageId || null,
        nextStageId: editing.nextStageId || null,
        icon: editing.icon || 'compass',
        imageUrl: editing.imageUrl?.trim() || '',
        displayOrder: Number(editing.displayOrder || 0),
        status: (editing.status || 'published') as PublicationStatus,
      };

      const isUpdate = Boolean(editing.id);
      const url = isUpdate ? `/api/admin/methodology/${editing.id}` : '/api/admin/methodology';
      await adminFetch(url, token, {
        method: isUpdate ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      });
      showToast(ar ? 'تم حفظ المرحلة بنجاح.' : 'Methodology stage saved.', 'success');
      setEditing(null);
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save stage.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (stage: MethodologyStage, dir: -1 | 1) => {
    const idx = sorted.findIndex((s) => s.id === stage.id);
    const swap = sorted[idx + dir];
    if (!swap) return;
    try {
      await Promise.all([
        adminFetch(`/api/admin/methodology/${stage.id}`, token, {
          method: 'PATCH',
          body: JSON.stringify({ displayOrder: swap.displayOrder }),
        }),
        adminFetch(`/api/admin/methodology/${swap.id}`, token, {
          method: 'PATCH',
          body: JSON.stringify({ displayOrder: stage.displayOrder }),
        }),
      ]);
      await onRefresh();
      showToast(ar ? 'تم تحديث ترتيب المراحل.' : 'Stage order updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Reorder failed.', 'error');
    }
  };

  const handleStatusChange = async (stage: MethodologyStage, status: PublicationStatus) => {
    try {
      await adminFetch(`/api/admin/methodology/${stage.id}`, token, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await onRefresh();
      showToast(ar ? 'تم تحديث حالة النشر.' : 'Publication status updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await adminFetch(`/api/admin/methodology/${id}`, token, { method: 'DELETE' });
      setConfirmDeleteId(null);
      await onRefresh();
      showToast(ar ? 'تم حذف المرحلة.' : 'Stage deleted.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const addDeliverable = () => {
    if (!editing) return;
    const item: MethodologyDeliverable = {
      id: `del-${Date.now()}`,
      titleAr: '',
      titleEn: '',
      descriptionAr: '',
      descriptionEn: '',
    };
    setEditing({ ...editing, deliverables: [...(editing.deliverables || []), item] });
  };

  const addLinkedDoc = () => {
    if (!editing) return;
    const item: MethodologyLinkedDoc = {
      id: `doc-${Date.now()}`,
      titleAr: '',
      titleEn: '',
      url: '',
    };
    setEditing({ ...editing, linkedDocuments: [...(editing.linkedDocuments || []), item] });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-[#0F294A] flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#2563EB]" />
            <span>{ar ? 'إدارة منهجية العمل' : 'Methodology CMS'}</span>
          </h2>
          <p className="text-xs text-slate-500">
            {ar
              ? 'أضف، عدّل، رتّب، وانشر مراحل منهجية التنفيذ المعروضة في الصفحة الرئيسية وصفحة /methodology.'
              : 'Manage, reorder, and publish dynamic execution stages shown on the homepage and /methodology.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="/methodology"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{ar ? 'معاينة عامة' : 'Live Preview'}</span>
          </a>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F294A] hover:bg-[#0F4C81] text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>{ar ? 'إضافة مرحلة' : 'Add Stage'}</span>
          </button>
        </div>
      </div>

      {/* Stages List */}
      <div className="space-y-3">
        {sorted.map((stage, idx) => (
          <div
            key={stage.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono font-bold text-[#2563EB]">{stage.stageNumber}</span>
                <span
                  className={`px-2 py-0.5 rounded-md font-semibold ${
                    stage.status === 'published'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : stage.status === 'archived'
                      ? 'bg-slate-100 text-slate-600 border border-slate-200'
                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}
                >
                  {stage.status}
                </span>
                <span className="text-slate-400">
                  {stage.deliverables.length} {ar ? 'مخرجات' : 'deliverables'}
                </span>
                {(stage.estimatedDurationAr || stage.estimatedDurationEn) && (
                  <span className="text-slate-500">
                    · {ar ? stage.estimatedDurationAr : stage.estimatedDurationEn}
                  </span>
                )}
              </div>
              <div className="text-base font-bold text-[#0F294A] truncate">
                {ar ? stage.titleAr : stage.titleEn || stage.titleAr}
              </div>
              <p className="text-xs text-slate-500 line-clamp-1">
                {ar ? stage.goalAr || stage.descriptionAr : stage.goalEn || stage.descriptionEn}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => handleMove(stage, -1)}
                className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-30"
                title={ar ? 'نقل لأعلى' : 'Move up'}
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === sorted.length - 1}
                onClick={() => handleMove(stage, 1)}
                className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-30"
                title={ar ? 'نقل لأسفل' : 'Move down'}
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleStatusChange(stage, stage.status === 'published' ? 'draft' : 'published')}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {stage.status === 'published'
                  ? ar
                    ? 'إرجاع لمسودة'
                    : 'Unpublish'
                  : ar
                  ? 'نشر'
                  : 'Publish'}
              </button>
              <button
                type="button"
                onClick={() => openEdit(stage)}
                className="px-3 py-1.5 rounded-lg bg-[#EEF4FF] text-[#0F4C81] text-xs font-semibold hover:bg-[#DCE8FF]"
              >
                {ar ? 'تعديل' : 'Edit'}
              </button>
              {confirmDeleteId === stage.id ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleDelete(stage.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#DC2626] text-white text-xs font-semibold"
                  >
                    {ar ? 'تأكيد' : 'Confirm'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="px-2 py-1.5 rounded-lg border border-slate-200 text-xs"
                  >
                    {ar ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(stage.id)}
                  className="p-2 rounded-lg border border-slate-200 text-[#DC2626] hover:bg-red-50"
                  title={ar ? 'حذف' : 'Delete'}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Editor Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-lg font-bold text-[#0F294A]">
                {editing.id
                  ? ar
                    ? 'تعديل مرحلة المنهجية'
                    : 'Edit Methodology Stage'
                  : ar
                  ? 'إضافة مرحلة جديدة'
                  : 'Create Methodology Stage'}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-2 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'رقم المرحلة' : 'Stage Number'}</span>
                <input
                  value={editing.stageNumber || ''}
                  onChange={(e) => setEditing({ ...editing, stageNumber: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'الرمز (Icon)' : 'Icon'}</span>
                <GlassPillSelect
                  value={editing.icon || 'compass'}
                  onChange={(v) => setEditing({ ...editing, icon: v })}
                  options={ICON_OPTIONS}
                  className="w-full"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'حالة النشر' : 'Status'}</span>
                <GlassPillSelect
                  value={editing.status || 'published'}
                  onChange={(v) => setEditing({ ...editing, status: v as PublicationStatus })}
                  options={[
                    { value: 'published', label: ar ? 'منشورة' : 'Published' },
                    { value: 'draft', label: ar ? 'مسودة' : 'Draft' },
                    { value: 'archived', label: ar ? 'مؤرشفة' : 'Archived' },
                  ]}
                  className="w-full"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'العنوان (عربي) *' : 'Title (Arabic) *'}</span>
                <input
                  value={editing.titleAr || ''}
                  onChange={(e) => setEditing({ ...editing, titleAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'العنوان (إنجليزي)' : 'Title (English)'}</span>
                <input
                  value={editing.titleEn || ''}
                  onChange={(e) => setEditing({ ...editing, titleEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'الوصف (عربي)' : 'Description (Arabic)'}</span>
                <textarea
                  rows={2}
                  value={editing.descriptionAr || ''}
                  onChange={(e) => setEditing({ ...editing, descriptionAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'الوصف (إنجليزي)' : 'Description (English)'}</span>
                <textarea
                  rows={2}
                  value={editing.descriptionEn || ''}
                  onChange={(e) => setEditing({ ...editing, descriptionEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'الهدف (عربي)' : 'Goal (Arabic)'}</span>
                <input
                  value={editing.goalAr || ''}
                  onChange={(e) => setEditing({ ...editing, goalAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'الهدف (إنجليزي)' : 'Goal (English)'}</span>
                <input
                  value={editing.goalEn || ''}
                  onChange={(e) => setEditing({ ...editing, goalEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'المدة التقديرية (عربي)' : 'Duration (Arabic)'}</span>
                <input
                  value={editing.estimatedDurationAr || ''}
                  onChange={(e) => setEditing({ ...editing, estimatedDurationAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'المدة التقديرية (إنجليزي)' : 'Duration (English)'}</span>
                <input
                  value={editing.estimatedDurationEn || ''}
                  onChange={(e) => setEditing({ ...editing, estimatedDurationEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'الأنشطة (عربي - سطر لكل نشاط)' : 'Activities AR (one per line)'}</span>
                <textarea
                  rows={3}
                  value={(editing.activitiesAr || []).join('\n')}
                  onChange={(e) => setEditing({ ...editing, activitiesAr: linesToArr(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'الأنشطة (إنجليزي - سطر لكل نشاط)' : 'Activities EN (one per line)'}</span>
                <textarea
                  rows={3}
                  value={(editing.activitiesEn || []).join('\n')}
                  onChange={(e) => setEditing({ ...editing, activitiesEn: linesToArr(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'المدخلات (عربي - سطر لكل مدخل)' : 'Inputs AR (one per line)'}</span>
                <textarea
                  rows={2}
                  value={(editing.inputsAr || []).join('\n')}
                  onChange={(e) => setEditing({ ...editing, inputsAr: linesToArr(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'المدخلات (إنجليزي - سطر لكل مدخل)' : 'Inputs EN (one per line)'}</span>
                <textarea
                  rows={2}
                  value={(editing.inputsEn || []).join('\n')}
                  onChange={(e) => setEditing({ ...editing, inputsEn: linesToArr(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </label>
            </div>

            {/* Deliverables Editor */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0F294A]">
                  {ar ? 'المخرجات' : 'Deliverables'}
                </span>
                <button
                  type="button"
                  onClick={addDeliverable}
                  className="text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  + {ar ? 'إضافة مخرج' : 'Add Deliverable'}
                </button>
              </div>
              {(editing.deliverables || []).map((del, i) => (
                <div key={del.id} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-[#FAFBFD] p-3 rounded-xl border border-slate-100">
                  <input
                    placeholder={ar ? 'عنوان عربي' : 'Arabic title'}
                    value={del.titleAr}
                    onChange={(e) => {
                      const next = [...(editing.deliverables || [])];
                      next[i] = { ...del, titleAr: e.target.value };
                      setEditing({ ...editing, deliverables: next });
                    }}
                    className="md:col-span-5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                  />
                  <input
                    placeholder={ar ? 'عنوان إنجليزي' : 'English title'}
                    value={del.titleEn}
                    onChange={(e) => {
                      const next = [...(editing.deliverables || [])];
                      next[i] = { ...del, titleEn: e.target.value };
                      setEditing({ ...editing, deliverables: next });
                    }}
                    className="md:col-span-6 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = (editing.deliverables || []).filter((x) => x.id !== del.id);
                      setEditing({ ...editing, deliverables: next });
                    }}
                    className="md:col-span-1 text-[#DC2626] flex justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {/* Linked Docs Editor */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0F294A]">
                  {ar ? 'مستندات وروابط مرتبطة' : 'Linked Documents'}
                </span>
                <button
                  type="button"
                  onClick={addLinkedDoc}
                  className="text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  + {ar ? 'إضافة رابط' : 'Add Link'}
                </button>
              </div>
              {(editing.linkedDocuments || []).map((doc, i) => (
                <div key={doc.id} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-[#FAFBFD] p-3 rounded-xl border border-slate-100">
                  <input
                    placeholder={ar ? 'العنوان' : 'Title'}
                    value={doc.titleAr}
                    onChange={(e) => {
                      const next = [...(editing.linkedDocuments || [])];
                      next[i] = { ...doc, titleAr: e.target.value, titleEn: e.target.value };
                      setEditing({ ...editing, linkedDocuments: next });
                    }}
                    className="md:col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                  />
                  <input
                    placeholder="/library/... or https://..."
                    value={doc.url}
                    onChange={(e) => {
                      const next = [...(editing.linkedDocuments || [])];
                      next[i] = { ...doc, url: e.target.value };
                      setEditing({ ...editing, linkedDocuments: next });
                    }}
                    className="md:col-span-7 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = (editing.linkedDocuments || []).filter((x) => x.id !== doc.id);
                      setEditing({ ...editing, linkedDocuments: next });
                    }}
                    className="md:col-span-1 text-[#DC2626] flex justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
              >
                {ar ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#0F294A] hover:bg-[#0F4C81] text-white text-xs font-semibold disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? (ar ? 'جاري الحفظ...' : 'Saving...') : ar ? 'حفظ المرحلة' : 'Save Stage'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
