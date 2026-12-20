import React, { useState } from 'react';
import { Download, FileSpreadsheet, Plus, Printer, Save, Search, Trash2 } from 'lucide-react';
import type {
  ContactMessageRecord,
  Language,
  PricingPackage,
  PricingSettings,
  RecruitmentApplication,
  RecruitmentStatus,
  ServiceRequestRecord,
  ServiceRequestStatus,
} from '../../types/platform';
import { adminFetch, downloadProtectedFile, type AdminPrintTarget } from './adminTypes';
import {
  exportFilteredRecruitmentToExcel,
  exportFilteredServiceRequestsToExcel,
} from '../../utils/adminExport';
import { normalizeSubmissionData } from '../../utils/requestFormatter';
import { StructuredSubmissionView } from '../StructuredSubmissionView';

export const RecruitmentAdminPanel: React.FC<{
  lang: Language;
  token: string;
  initialApps: RecruitmentApplication[];
  onUpdated: (apps: RecruitmentApplication[]) => void;
  showToast: (m: string, t?: 'success' | 'error' | 'info') => void;
  onPrint?: (target: AdminPrintTarget) => void;
}> = ({ lang, token, initialApps, onUpdated, showToast, onPrint }) => {
  const [apps, setApps] = useState<RecruitmentApplication[]>(initialApps);
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(initialApps[0]?.id || '');
  const [noteInput, setNoteInput] = useState('');

  const filtered = apps.filter((a) => {
    if (statusFilter !== 'all' && a.status !== statusFilter) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return (
        a.fullNameEn.toLowerCase().includes(q) ||
        a.fullNameAr.toLowerCase().includes(q) ||
        a.mainSpecialization.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const selected = apps.find((a) => a.id === selectedId) || filtered[0];

  const patchApplicant = async (id: string, patch: Partial<RecruitmentApplication>) => {
    try {
      const updated = await adminFetch<RecruitmentApplication>(`/api/admin/recruitment/${id}`, token, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      const next = apps.map((a) => (a.id === id ? updated : a));
      setApps(next);
      onUpdated(next);
      showToast(lang === 'ar' ? 'تم تحديث حالة المتقدم.' : 'Applicant updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const deleteApplicant = async (id: string) => {
    try {
      await adminFetch(`/api/admin/recruitment/${id}`, token, { method: 'DELETE' });
      const next = apps.filter((a) => a.id !== id);
      setApps(next);
      onUpdated(next);
      setSelectedId(next[0]?.id || '');
      showToast(lang === 'ar' ? 'تم حذف الطلب.' : 'Application deleted.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const handleExportExcel = async () => {
    try {
      await exportFilteredRecruitmentToExcel(filtered, lang);
      showToast(lang === 'ar' ? 'تم تحميل ملف الإكسل بنجاح.' : 'Excel file downloaded.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-950 dark:text-white">
            {lang === 'ar' ? 'إدارة طلبات الانضمام والتوظيف' : 'Recruitment & Collaboration Pipeline'}
          </h2>
          <p className="text-xs text-slate-500">
            {lang === 'ar' ? `عدد المتقدمين: ${apps.length}` : `Total Applicants: ${apps.length}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'تحميل إكسل' : 'Download Excel'}</span>
          </button>
          {onPrint && (
            <button
              type="button"
              onClick={() =>
                onPrint({
                  kind: 'filtered_recruitment',
                  apps: filtered,
                  filterLabel: statusFilter === 'all' ? (lang === 'ar' ? 'الكل' : 'All') : statusFilter,
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'طباعة القائمة' : 'Print List'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={lang === 'ar' ? 'ابحث باسم المتقدم أو التخصص...' : 'Search applicant or specialization...'}
            className="w-full ps-9 pe-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] text-xs"
        >
          <option value="all">{lang === 'ar' ? 'كافة الحالات' : 'All Statuses'}</option>
          {['new', 'under_review', 'shortlisted', 'interview', 'accepted', 'rejected', 'talent_pool', 'archived'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 text-center rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500">
          {lang === 'ar' ? 'لا توجد طلبات توظيف مسجلة حتى الآن.' : 'No recruitment applications found.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-2 max-h-[540px] overflow-y-auto">
            {filtered.map((a) => (
              <div
                key={a.id}
                onClick={() => setSelectedId(a.id)}
                className={`p-3.5 rounded-xl border cursor-pointer space-y-1 ${
                  selected?.id === a.id
                    ? 'border-[#0F4C81] bg-[#0F4C81]/5 dark:bg-blue-500/10'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]'
                }`}
              >
                <div className="text-xs font-bold text-slate-900 dark:text-white">{a.fullNameEn}</div>
                <div className="text-[11px] text-slate-500">{a.mainSpecialization}</div>
                <div className="text-[11px] font-mono text-[#0F4C81] dark:text-blue-400">
                  {a.status} · {a.createdAt.slice(0, 10)}
                </div>
              </div>
            ))}
          </div>

          {selected && (
            <div className="lg:col-span-8 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h3 className="text-base font-bold text-slate-950 dark:text-white">
                    {selected.fullNameAr} / {selected.fullNameEn}
                  </h3>
                  <div className="text-slate-500">
                    {selected.email} · {selected.phone} · {selected.city}, {selected.country}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {onPrint && (
                    <button
                      type="button"
                      onClick={() => onPrint({ kind: 'applicant', applicant: selected })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                      title={lang === 'ar' ? 'طباعة ملف المتقدم' : 'Print Applicant Dossier'}
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>{lang === 'ar' ? 'طباعة الملف' : 'Print'}</span>
                    </button>
                  )}
                  <select
                    value={selected.status}
                    onChange={(e) => patchApplicant(selected.id, { status: e.target.value as RecruitmentStatus })}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                  >
                    {['new', 'under_review', 'shortlisted', 'interview', 'accepted', 'rejected', 'talent_pool', 'archived'].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => deleteApplicant(selected.id)}
                    className="p-2 rounded-lg border border-rose-200 text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl">
                <div>
                  <span className="text-slate-400 block">Role / Spec</span>
                  <span className="font-semibold">{selected.mainSpecialization}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Level / Exp</span>
                  <span className="font-semibold">
                    {selected.professionalLevel} ({selected.yearsOfExperience}y)
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Work Mode</span>
                  <span className="font-semibold">{selected.workLocationPreference}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Marital Status</span>
                  <span className="font-semibold">{selected.maritalStatus || '—'}</span>
                </div>
              </div>

              {selected.previousWorkSummary && (
                <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 space-y-1">
                  <div className="font-bold text-slate-700 dark:text-slate-200">
                    {lang === 'ar' ? 'الأعمال والمشاريع السابقة:' : 'Previous Work & Experience:'}
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {selected.previousWorkSummary}
                  </p>
                </div>
              )}

              {(selected.answers?.toolsAndSoftware ||
                selected.answers?.languagesProficiency ||
                selected.answers?.weeklyHoursAvailable ||
                selected.answers?.referralSource ||
                selected.answers?.whyJoin ||
                selected.answers?.valueContribution ||
                selected.answers?.desiredProjects ||
                selected.answers?.differentiator ||
                selected.answers?.professionalGoals ||
                selected.answers?.proudestAchievement ||
                selected.answers?.problemSolvingExample ||
                selected.answers?.teamworkStyle) && (
                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-2.5">
                  <div className="font-bold text-slate-800 dark:text-slate-100">
                    {lang === 'ar' ? 'إجابات التقييم والمقابلة المبدئية:' : 'Candidate Assessment & Interview Responses:'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {[
                      { label: lang === 'ar' ? 'الأدوات والبرامج' : 'Tools & Software', val: selected.answers?.toolsAndSoftware },
                      { label: lang === 'ar' ? 'اللغات' : 'Languages', val: selected.answers?.languagesProficiency },
                      { label: lang === 'ar' ? 'الساعات الأسبوعية' : 'Weekly Hours', val: selected.answers?.weeklyHoursAvailable },
                      { label: lang === 'ar' ? 'مصدر المعرفة' : 'Referral Source', val: selected.answers?.referralSource },
                      { label: lang === 'ar' ? 'لماذا الأبرز؟' : 'Why Join ABRAZ', val: selected.answers?.whyJoin },
                      { label: lang === 'ar' ? 'القيمة المضافة' : 'Value Contribution', val: selected.answers?.valueContribution },
                      { label: lang === 'ar' ? 'المشاريع المفضلة' : 'Desired Projects', val: selected.answers?.desiredProjects },
                      { label: lang === 'ar' ? 'ما يميز المتقدم' : 'Key Differentiator', val: selected.answers?.differentiator },
                      { label: lang === 'ar' ? 'أهداف السنتين' : '2-Year Goals', val: selected.answers?.professionalGoals },
                      { label: lang === 'ar' ? 'أبرز إنجاز' : 'Proudest Achievement', val: selected.answers?.proudestAchievement },
                      { label: lang === 'ar' ? 'حل المشكلات' : 'Problem Solving Example', val: selected.answers?.problemSolvingExample },
                      { label: lang === 'ar' ? 'العمل الجماعي' : 'Collaboration Style', val: selected.answers?.teamworkStyle },
                    ]
                      .filter((item) => Boolean(item.val && item.val.trim()))
                      .map((item) => (
                        <div key={item.label} className="p-2.5 rounded-lg bg-white dark:bg-[#111726] border border-slate-200/70 dark:border-slate-800">
                          <div className="text-[11px] font-semibold text-[#0F4C81] dark:text-blue-400 mb-0.5">{item.label}</div>
                          <div className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">{item.val}</div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {(selected.links?.linkedin || selected.links?.instagram || selected.links?.github || selected.links?.portfolio || selected.links?.website || selected.links?.x) && (
                <div className="flex flex-wrap gap-2">
                  {selected.links.linkedin && (
                    <a href={selected.links.linkedin} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-[#0F4C81] dark:text-blue-400 font-semibold">
                      LinkedIn
                    </a>
                  )}
                  {selected.links.instagram && (
                    <a href={selected.links.instagram.startsWith('http') ? selected.links.instagram : `https://instagram.com/${selected.links.instagram.replace(/^@/, '')}`} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-pink-600 font-semibold">
                      Instagram
                    </a>
                  )}
                  {selected.links.github && (
                    <a href={selected.links.github} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold">
                      GitHub
                    </a>
                  )}
                  {selected.links.portfolio && (
                    <a href={selected.links.portfolio} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 font-semibold">
                      Portfolio
                    </a>
                  )}
                  {selected.links.website && (
                    <a href={selected.links.website} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 font-semibold">
                      Website
                    </a>
                  )}
                  {selected.links.x && (
                    <a href={selected.links.x} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 font-semibold">
                      X
                    </a>
                  )}
                </div>
              )}

              {selected.attachments?.cvUrl && (
                <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-700">
                  <span>CV: {selected.attachments.cvFileName || 'Attached Resume'}</span>
                  <button
                    type="button"
                    onClick={() =>
                      downloadProtectedFile(
                        selected.attachments.cvUrl!,
                        token,
                        selected.attachments.cvFileName || 'applicant-cv.pdf'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0A0F1A] dark:bg-blue-600 text-white font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'تنزيل السيرة الذاتية' : 'Download Private CV'}</span>
                  </button>
                </div>
              )}

              {((selected.attachments?.certificatesUrls?.length || 0) > 0 ||
                (selected.attachments?.workSampleUrls?.length || 0) > 0 ||
                (selected.voiceMessages?.length || 0) > 0) && (
                <StructuredSubmissionView
                  report={{
                    ...normalizeSubmissionData(selected, 'recruitment', lang, {
                      includeInternalNotes: true,
                    }),
                    sections: [],
                  }}
                  lang={lang}
                  token={token}
                  showCopyActions={false}
                />
              )}

              <div className="space-y-1.5">
                <div className="font-bold">Interview Date & Internal Notes</div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="datetime-local"
                    value={selected.interviewScheduledAt || ''}
                    onChange={(e) => patchApplicant(selected.id, { interviewScheduledAt: e.target.value })}
                    className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                </div>
                <div className="flex gap-2 pt-2">
                  <input
                    type="text"
                    placeholder="Add internal review note..."
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    className="flex-1 px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!noteInput.trim()) return;
                      const nextNotes = [
                        ...(selected.internalNotes || []),
                        {
                          id: `note-${Date.now()}`,
                          author: 'Admin',
                          text: noteInput.trim(),
                          createdAt: new Date().toISOString(),
                        },
                      ];
                      patchApplicant(selected.id, { internalNotes: nextNotes });
                      setNoteInput('');
                    }}
                    className="px-3 py-1.5 rounded bg-slate-900 dark:bg-blue-600 text-white font-semibold"
                  >
                    Add Note
                  </button>
                </div>
                {(selected.internalNotes || []).map((n) => (
                  <div key={n.id} className="p-2 rounded bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300">
                    {n.text} <span className="text-[10px] text-slate-400">({n.createdAt.slice(0, 10)})</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const ServiceRequestsAdminPanel: React.FC<{
  lang: Language;
  token: string;
  initialRequests: ServiceRequestRecord[];
  onUpdated: (reqs: ServiceRequestRecord[]) => void;
  showToast: (m: string, t?: 'success' | 'error' | 'info') => void;
  onPrint?: (target: AdminPrintTarget) => void;
}> = ({ lang, token, initialRequests, onUpdated, showToast, onPrint }) => {
  const [requests, setRequests] = useState<ServiceRequestRecord[]>(initialRequests);
  const [statusFilter, setStatusFilter] = useState('all');

  const filtered = requests.filter((r) => statusFilter === 'all' || r.status === statusFilter);

  const handleExportExcel = async () => {
    try {
      await exportFilteredServiceRequestsToExcel(filtered, lang);
      showToast(lang === 'ar' ? 'تم تحميل ملف الإكسل بنجاح.' : 'Excel file downloaded.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed.', 'error');
    }
  };

  const patchRequest = async (id: string, patch: Partial<ServiceRequestRecord>) => {
    try {
      const updated = await adminFetch<ServiceRequestRecord>(`/api/admin/service-requests/${id}`, token, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      const next = requests.map((r) => (r.id === id ? updated : r));
      setRequests(next);
      onUpdated(next);
      showToast(lang === 'ar' ? 'تم تحديث الطلب.' : 'Service request updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-slate-950 dark:text-white">
          {lang === 'ar' ? 'إدارة طلبات الخدمات والاستشارات' : 'Service Requests Pipeline'}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'تحميل إكسل' : 'Download Excel'}</span>
          </button>
          {onPrint && (
            <button
              type="button"
              onClick={() =>
                onPrint({
                  kind: 'filtered_requests',
                  requests: filtered,
                  filterLabel: statusFilter === 'all' ? (lang === 'ar' ? 'الكل' : 'All') : statusFilter,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'طباعة' : 'Print'}</span>
            </button>
          )}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] text-xs"
          >
            <option value="all">{lang === 'ar' ? 'كافة الحالات' : 'All Statuses'}</option>
            {['new', 'in_review', 'quoted', 'in_progress', 'completed', 'archived'].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 text-center rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500">
          {lang === 'ar' ? 'لا توجد طلبات خدمات مسجلة.' : 'No service requests submitted yet.'}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((req) => (
            <div
              key={req.id}
              className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="font-bold text-sm text-slate-950 dark:text-white">{req.customer.fullName}</span>
                  {req.customer.companyName && <span className="text-slate-500"> · {req.customer.companyName}</span>}
                  <div className="text-slate-500 mt-0.5">
                    {req.serviceCategory} · {req.customer.phone} · {req.customer.email} · {req.submittedVia}
                  </div>
                  {(req.customer.address || req.customer.gender || req.customer.dateOfBirth || req.clientId) && (
                    <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap gap-2">
                      {req.customer.address && <span>{req.customer.address}</span>}
                      {req.customer.gender && (
                        <span>
                          · {req.customer.gender === 'female' ? (lang === 'ar' ? 'أنثى' : 'Female') : lang === 'ar' ? 'ذكر' : 'Male'}
                        </span>
                      )}
                      {req.customer.dateOfBirth && <span dir="ltr">· {req.customer.dateOfBirth}</span>}
                      {req.clientId && (
                        <span className="text-[#0F4C81] dark:text-blue-400 font-semibold">
                          · {lang === 'ar' ? 'مرتبط بحساب عميل' : 'Client Account Linked'}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {onPrint && (
                    <button
                      type="button"
                      onClick={() => onPrint({ kind: 'service_request', request: req })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                      title={lang === 'ar' ? 'طباعة الطلب' : 'Print Request'}
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>{lang === 'ar' ? 'طباعة' : 'Print'}</span>
                    </button>
                  )}
                  <select
                    value={req.status}
                    onChange={(e) => patchRequest(req.id, { status: e.target.value as ServiceRequestStatus })}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                  >
                    {['new', 'in_review', 'quoted', 'in_progress', 'completed', 'archived'].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <StructuredSubmissionView
                report={normalizeSubmissionData(req, 'service_request', lang, {
                  includeInternalNotes: true,
                })}
                lang={lang}
                token={token}
                includeInternalNotesInCopy={true}
                showToast={showToast}
              />

              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Internal notes / assignee..."
                  defaultValue={req.internalNotes}
                  onBlur={(e) => {
                    if (e.target.value !== req.internalNotes) {
                      patchRequest(req.id, { internalNotes: e.target.value });
                    }
                  }}
                  className="flex-1 px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const ContactMessagesAdminPanel: React.FC<{
  lang: Language;
  token: string;
  initialMessages: ContactMessageRecord[];
  onUpdated: (msgs: ContactMessageRecord[]) => void;
  showToast: (m: string, t?: 'success' | 'error' | 'info') => void;
}> = ({ lang, token, initialMessages, onUpdated, showToast }) => {
  const [messages, setMessages] = useState<ContactMessageRecord[]>(initialMessages);

  const patchMsg = async (id: string, patch: Partial<ContactMessageRecord>) => {
    try {
      const updated = await adminFetch<ContactMessageRecord>(`/api/admin/contact/${id}`, token, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      const next = messages.map((m) => (m.id === id ? updated : m));
      setMessages(next);
      onUpdated(next);
      showToast(lang === 'ar' ? 'تم التحديث.' : 'Message updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error.', 'error');
    }
  };

  const deleteMsg = async (id: string) => {
    await adminFetch(`/api/admin/contact/${id}`, token, { method: 'DELETE' });
    const next = messages.filter((m) => m.id !== id);
    setMessages(next);
    onUpdated(next);
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-slate-950 dark:text-white">
        {lang === 'ar' ? 'رسائل صفحة تواصل معنا' : 'Contact Form Messages'}
      </h2>
      {messages.length === 0 ? (
        <div className="p-10 text-center rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500">
          {lang === 'ar' ? 'لا توجد رسائل تواصل بعد.' : 'No contact messages yet.'}
        </div>
      ) : (
        <div className="space-y-3">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-2 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-sm">{msg.subject}</span>
                  <div className="text-slate-500">
                    {msg.fullName} · {msg.email} {msg.phone ? `· ${msg.phone}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={msg.status}
                    onChange={(e) => patchMsg(msg.id, { status: e.target.value as ContactMessageRecord['status'] })}
                    className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="unread">Unread</option>
                    <option value="read">Read</option>
                    <option value="replied">Replied</option>
                    <option value="archived">Archived</option>
                  </select>
                  <button type="button" onClick={() => deleteMsg(msg.id)} className="text-rose-600 p-1">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <StructuredSubmissionView
                report={normalizeSubmissionData(msg, 'contact_message', lang, {
                  includeInternalNotes: true,
                })}
                lang={lang}
                token={token}
                includeInternalNotesInCopy={true}
                showToast={showToast}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const PricingAdminPanel: React.FC<{
  lang: Language;
  token: string;
  initialPackages: PricingPackage[];
  initialSettings: PricingSettings;
  onSaved: (pkgs: PricingPackage[], settings: PricingSettings) => void;
  showToast: (m: string, t?: 'success' | 'error' | 'info') => void;
}> = ({ lang, token, initialPackages, initialSettings, onSaved, showToast }) => {
  const [packages, setPackages] = useState<PricingPackage[]>(initialPackages);
  const [settings, setSettings] = useState<PricingSettings>(initialSettings);
  const [saving, setSaving] = useState(false);

  const saveAll = async () => {
    setSaving(true);
    try {
      const saved = await adminFetch<{ pricingPackages: PricingPackage[]; pricingSettings: PricingSettings }>(
        '/api/admin/pricing',
        token,
        {
          method: 'PUT',
          body: JSON.stringify({ pricingPackages: packages, pricingSettings: settings }),
        }
      );
      onSaved(saved.pricingPackages, saved.pricingSettings);
      showToast(lang === 'ar' ? 'تم حفظ إعدادات الأسعار والباقات.' : 'Pricing & currency settings saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-slate-950 dark:text-white">
          {lang === 'ar' ? 'إدارة التسعير والعملات' : 'Pricing & Currency Controls'}
        </h2>
        <button
          type="button"
          disabled={saving}
          onClick={saveAll}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-xs font-semibold"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? '...' : lang === 'ar' ? 'حفظ الأسعار' : 'Save Pricing'}</span>
        </button>
      </div>

      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div>
          <label className="block font-medium mb-1">Active Default Currency</label>
          <select
            value={settings.activeCurrency}
            onChange={(e) => setSettings((s) => ({ ...s, activeCurrency: e.target.value as 'USD' | 'IQD' }))}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="USD">USD ($)</option>
            <option value="IQD">IQD (د.ع)</option>
          </select>
        </div>
        <div className="flex items-center gap-2 pt-5">
          <input
            type="checkbox"
            checked={settings.showPricesGlobally}
            onChange={(e) => setSettings((s) => ({ ...s, showPricesGlobally: e.target.checked }))}
          />
          <span className="font-semibold">
            {lang === 'ar' ? 'عرض الأسعار الرقمية للعامة (Show Prices Globally)' : 'Show Numeric Prices Globally'}
          </span>
        </div>
        <div>
          <label className="block font-medium mb-1">Fallback Message (AR)</label>
          <input
            type="text"
            value={settings.customMessageAr}
            onChange={(e) => setSettings((s) => ({ ...s, customMessageAr: e.target.value }))}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
          />
        </div>
        <div>
          <label className="block font-medium mb-1">Fallback Message (EN)</label>
          <input
            type="text"
            value={settings.customMessageEn}
            onChange={(e) => setSettings((s) => ({ ...s, customMessageEn: e.target.value }))}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() =>
            setPackages((p) => [
              ...p,
              {
                id: `pkg-${Date.now()}`,
                nameAr: 'باقة جديدة',
                nameEn: 'New Package',
                targetAudienceAr: '',
                targetAudienceEn: '',
                descriptionAr: '',
                descriptionEn: '',
                pricingModel: 'custom_quote',
                priceUSD: null,
                priceIQD: null,
                showPrice: false,
                featuresAr: [],
                featuresEn: [],
                limits: [],
                isHighlighted: false,
                isVisible: true,
                order: p.length + 1,
              },
            ])
          }
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{lang === 'ar' ? 'إضافة باقة' : 'Add Package'}</span>
        </button>
      </div>

      <div className="space-y-4">
        {packages.map((pkg, idx) => (
          <div key={pkg.id} className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                placeholder="Name AR"
                value={pkg.nameAr}
                onChange={(e) => {
                  const next = [...packages];
                  next[idx] = { ...pkg, nameAr: e.target.value };
                  setPackages(next);
                }}
                className="px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
              />
              <input
                placeholder="Name EN"
                value={pkg.nameEn}
                onChange={(e) => {
                  const next = [...packages];
                  next[idx] = { ...pkg, nameEn: e.target.value };
                  setPackages(next);
                }}
                className="px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
              />
              <select
                value={pkg.pricingModel}
                onChange={(e) => {
                  const next = [...packages];
                  next[idx] = { ...pkg, pricingModel: e.target.value as PricingPackage['pricingModel'] };
                  setPackages(next);
                }}
                className="px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="custom_quote">Custom Quote</option>
                <option value="starting_at">Starting At</option>
                <option value="fixed">Fixed Price</option>
                <option value="monthly">Monthly</option>
                <option value="annual">Annual</option>
              </select>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <input
                type="number"
                placeholder="Price USD"
                value={pkg.priceUSD ?? ''}
                onChange={(e) => {
                  const next = [...packages];
                  next[idx] = { ...pkg, priceUSD: e.target.value ? Number(e.target.value) : null };
                  setPackages(next);
                }}
                className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
              />
              <input
                type="number"
                placeholder="Price IQD"
                value={pkg.priceIQD ?? ''}
                onChange={(e) => {
                  const next = [...packages];
                  next[idx] = { ...pkg, priceIQD: e.target.value ? Number(e.target.value) : null };
                  setPackages(next);
                }}
                className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
              />
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={pkg.showPrice}
                  onChange={(e) => {
                    const next = [...packages];
                    next[idx] = { ...pkg, showPrice: e.target.checked };
                    setPackages(next);
                  }}
                />
                <span>Show Price</span>
              </label>
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={pkg.isHighlighted}
                    onChange={(e) => {
                      const next = [...packages];
                      next[idx] = { ...pkg, isHighlighted: e.target.checked };
                      setPackages(next);
                    }}
                  />
                  <span>Featured</span>
                </label>
                <button
                  type="button"
                  onClick={() => setPackages((p) => p.filter((x) => x.id !== pkg.id))}
                  className="text-rose-600"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
