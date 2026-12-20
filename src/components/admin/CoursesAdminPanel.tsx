import React, { useState } from 'react';
import { Check, Plus, Save, ShoppingBag, Trash2 } from 'lucide-react';
import type {
  CourseApprovalStatus,
  CourseCategory,
  CourseEnrollmentRecord,
  CourseEnrollmentStatus,
  CourseFormat,
  CourseItem,
  Language,
  TeamMember,
} from '../../types/platform';
import { adminFetch } from './adminTypes';

interface CoursesAdminPanelProps {
  lang: Language;
  token: string;
  initialCourses: CourseItem[];
  initialEnrollments: CourseEnrollmentRecord[];
  team: TeamMember[];
  onSaved: (courses: CourseItem[], enrollments: CourseEnrollmentRecord[]) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const CoursesAdminPanel: React.FC<CoursesAdminPanelProps> = ({
  lang,
  token,
  initialCourses,
  initialEnrollments,
  team,
  onSaved,
  showToast,
}) => {
  const [courses, setCourses] = useState<CourseItem[]>(initialCourses);
  const [enrollments, setEnrollments] = useState<CourseEnrollmentRecord[]>(initialEnrollments);
  const [selectedId, setSelectedId] = useState<string>(initialCourses[0]?.id || '');
  const [saving, setSaving] = useState(false);

  const selected = courses.find((c) => c.id === selectedId) || courses[0];

  const updateCourse = (id: string, patch: Partial<CourseItem>) => {
    setCourses((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const persistCourses = async (nextCourses: CourseItem[] = courses) => {
    setSaving(true);
    try {
      const saved = await adminFetch<CourseItem[]>('/api/admin/courses', token, {
        method: 'PUT',
        body: JSON.stringify(nextCourses),
      });
      setCourses(saved);
      onSaved(saved, enrollments);
      showToast(lang === 'ar' ? 'تم حفظ الدورات بنجاح.' : 'Courses saved successfully.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save courses.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateBlankCourse = () => {
    const id = `crs-${Date.now()}`;
    const newCourse: CourseItem = {
      id,
      slug: `course-${Date.now().toString(36)}`,
      category: 'excel',
      titleAr: 'دورة تدريبية جديدة',
      titleEn: 'New Training Course',
      shortDescAr: '',
      shortDescEn: '',
      descriptionAr: '',
      descriptionEn: '',
      instructorMemberId: team[0]?.id,
      instructorNameAr: team[0]?.nameAr || 'الأبرز',
      instructorNameEn: team[0]?.nameEn || 'ABRAZ',
      levelAr: 'تطبيقي متكامل',
      levelEn: 'Applied Level',
      durationAr: '16 ساعة',
      durationEn: '16 Hours',
      format: 'live_online',
      curriculumAr: [],
      curriculumEn: [],
      outcomesAr: [],
      outcomesEn: [],
      priceUSD: 95,
      priceIQD: 125000,
      showPrice: true,
      allowDirectPurchase: true,
      coverImageUrl: '/assets/systems-erp.jpg',
      certificateIncluded: true,
      approvalStatus: 'approved',
      isVisible: true,
      isFeatured: true,
      order: courses.length + 1,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setCourses((prev) => [newCourse, ...prev]);
    setSelectedId(id);
  };

  const patchEnrollmentStatus = async (id: string, status: CourseEnrollmentStatus) => {
    try {
      const updated = await adminFetch<CourseEnrollmentRecord>(`/api/admin/course-enrollments/${id}`, token, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const next = enrollments.map((e) => (e.id === id ? updated : e));
      setEnrollments(next);
      onSaved(courses, next);
      showToast(lang === 'ar' ? 'تم تحديث حالة الطلب.' : 'Enrollment updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  const deleteEnrollment = async (id: string) => {
    try {
      await adminFetch(`/api/admin/course-enrollments/${id}`, token, { method: 'DELETE' });
      const next = enrollments.filter((e) => e.id !== id);
      setEnrollments(next);
      onSaved(courses, next);
      showToast(lang === 'ar' ? 'تم حذف سجل التسجيل.' : 'Enrollment deleted.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  const pendingProposalsCount = courses.filter((c) => c.approvalStatus === 'pending_review').length;

  return (
    <div className="space-y-8 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-950 dark:text-white">
            {lang === 'ar' ? 'إدارة الدورات التدريبية ومقترحات الموقع' : 'Courses & Site Proposals Management'}
          </h2>
          <p className="text-slate-500">
            {lang === 'ar'
              ? `إجمالي الدورات: ${courses.length} · بانتظار المراجعة من الموقع: ${pendingProposalsCount}`
              : `Total courses: ${courses.length} · Pending site proposals: ${pendingProposalsCount}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCreateBlankCourse}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'إضافة دورة جديدة' : 'New Course'}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => persistCourses()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white font-semibold"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? '...' : lang === 'ar' ? 'حفظ التغييرات' : 'Save Courses'}</span>
          </button>
        </div>
      </div>

      {/* Course Selector + Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-2 max-h-[540px] overflow-y-auto">
          {courses.map((c) => (
            <div
              key={c.id}
              onClick={() => setSelectedId(c.id)}
              className={`p-3.5 rounded-xl border cursor-pointer space-y-1 ${
                selected?.id === c.id
                  ? 'border-[#0F4C81] bg-[#0F4C81]/5 dark:bg-blue-500/10'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900 dark:text-white truncate">
                  {lang === 'ar' ? c.titleAr : c.titleEn}
                </span>
              </div>
              <div className="text-[11px] font-mono flex items-center justify-between text-slate-500">
                <span>{c.category}</span>
                <span
                  className={
                    c.approvalStatus === 'pending_review'
                      ? 'text-amber-600 font-bold'
                      : c.approvalStatus === 'approved'
                      ? 'text-emerald-600'
                      : 'text-rose-600'
                  }
                >
                  {c.approvalStatus}
                </span>
              </div>
            </div>
          ))}
        </div>

        {selected && (
          <div className="lg:col-span-8 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={selected.approvalStatus}
                  onChange={(e) =>
                    updateCourse(selected.id, { approvalStatus: e.target.value as CourseApprovalStatus })
                  }
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                >
                  <option value="approved">Approved</option>
                  <option value="pending_review">Pending Review</option>
                  <option value="rejected">Rejected</option>
                  <option value="archived">Archived</option>
                </select>
                {selected.approvalStatus === 'pending_review' && (
                  <button
                    type="button"
                    onClick={() =>
                      updateCourse(selected.id, { approvalStatus: 'approved', isVisible: true })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-emerald-600 text-white font-semibold"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'موافقة ونشر فوري' : 'Approve & Publish'}</span>
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  const remaining = courses.filter((c) => c.id !== selected.id);
                  setCourses(remaining);
                  setSelectedId(remaining[0]?.id || '');
                }}
                className="p-2 rounded border border-rose-200 text-rose-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Title (AR)</label>
                <input
                  value={selected.titleAr}
                  onChange={(e) => updateCourse(selected.id, { titleAr: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Title (EN)</label>
                <input
                  value={selected.titleEn}
                  onChange={(e) => updateCourse(selected.id, { titleEn: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Instructor (AR)</label>
                <input
                  value={selected.instructorNameAr}
                  onChange={(e) => updateCourse(selected.id, { instructorNameAr: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Instructor (EN)</label>
                <input
                  value={selected.instructorNameEn}
                  onChange={(e) => updateCourse(selected.id, { instructorNameEn: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Category</label>
                <select
                  value={selected.category}
                  onChange={(e) => updateCourse(selected.id, { category: e.target.value as CourseCategory })}
                  className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="excel">Excel</option>
                  <option value="management">Management</option>
                  <option value="accounting">Accounting</option>
                  <option value="supply_chain">Supply Chain</option>
                  <option value="digital_skills">Digital Skills</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Format</label>
                <select
                  value={selected.format}
                  onChange={(e) => updateCourse(selected.id, { format: e.target.value as CourseFormat })}
                  className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="live_online">Live Online</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="onsite_baghdad">Onsite Baghdad</option>
                  <option value="recorded">Recorded</option>
                  <option value="corporate_workshop">Corporate Workshop</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Price (USD)</label>
                <input
                  type="number"
                  value={selected.priceUSD ?? ''}
                  onChange={(e) =>
                    updateCourse(selected.id, { priceUSD: e.target.value ? Number(e.target.value) : null })
                  }
                  className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent tabular-nums"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Price (IQD)</label>
                <input
                  type="number"
                  value={selected.priceIQD ?? ''}
                  onChange={(e) =>
                    updateCourse(selected.id, { priceIQD: e.target.value ? Number(e.target.value) : null })
                  }
                  className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent tabular-nums"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Duration (AR)</label>
                <input
                  value={selected.durationAr}
                  onChange={(e) => updateCourse(selected.id, { durationAr: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Duration (EN)</label>
                <input
                  value={selected.durationEn}
                  onChange={(e) => updateCourse(selected.id, { durationEn: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={selected.isVisible}
                  onChange={(e) => updateCourse(selected.id, { isVisible: e.target.checked })}
                />
                <span>Visible on Site</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={selected.showPrice}
                  onChange={(e) => updateCourse(selected.id, { showPrice: e.target.checked })}
                />
                <span>Show Price Publicly</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={selected.isFeatured}
                  onChange={(e) => updateCourse(selected.id, { isFeatured: e.target.checked })}
                />
                <span>Featured on Home</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Description (AR)</label>
                <textarea
                  rows={3}
                  value={selected.descriptionAr}
                  onChange={(e) => updateCourse(selected.id, { descriptionAr: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Description (EN)</label>
                <textarea
                  rows={3}
                  value={selected.descriptionEn}
                  onChange={(e) => updateCourse(selected.id, { descriptionEn: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Course Purchases / Enrollments Table */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-4">
        <div className="flex items-center gap-2 font-bold text-base text-slate-950 dark:text-white">
          <ShoppingBag className="w-4 h-4 text-[#0F4C81]" />
          <span>
            {lang === 'ar'
              ? `طلبات شراء وتسجيل الدورات (${enrollments.length})`
              : `Course Purchases & Enrollments (${enrollments.length})`}
          </span>
        </div>

        {enrollments.length === 0 ? (
          <div className="py-6 text-center text-slate-400">
            {lang === 'ar' ? 'لا توجد طلبات شراء دورات حتى الآن.' : 'No course purchase requests yet.'}
          </div>
        ) : (
          <div className="space-y-3">
            {enrollments.map((enr) => (
              <div
                key={enr.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="font-bold text-slate-900 dark:text-white">
                    {enr.buyerName} · <span className="text-[#0F4C81] dark:text-blue-400">{enr.courseTitle}</span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {enr.email} · {enr.phone} · {enr.city} · {enr.paymentMethod} ·{' '}
                    {enr.amountQuoted ? `${enr.amountQuoted.toLocaleString()} ${enr.currency}` : enr.currency}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={enr.status}
                    onChange={(e) => patchEnrollmentStatus(enr.id, e.target.value as CourseEnrollmentStatus)}
                    className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                  >
                    <option value="pending_payment">Pending Payment</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => deleteEnrollment(enr.id)}
                    className="p-1.5 rounded border border-rose-200 text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
