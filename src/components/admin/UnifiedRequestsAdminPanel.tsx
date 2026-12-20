import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  Printer,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  Language,
  PaymentStatus,
  SiteRequestRecord,
  SiteRequestStatus,
  SiteRequestType,
  TeamMember,
} from '../../types/platform';
import {
  adminFetch,
  downloadProtectedFile,
  fetchProtectedBlobUrl,
  type AdminPrintTarget,
} from './adminTypes';
import {
  exportFilteredUnifiedRequestsToCsv,
  exportFilteredUnifiedRequestsToExcel,
} from '../../utils/adminExport';
import { normalizeSubmissionData } from '../../utils/requestFormatter';
import { StructuredSubmissionView } from '../StructuredSubmissionView';

interface UnifiedRequestsAdminPanelProps {
  lang: Language;
  token: string;
  initialRequests: SiteRequestRecord[];
  team: TeamMember[];
  onUpdated: (requests: SiteRequestRecord[]) => void;
  showToast: (m: string, t?: 'success' | 'error' | 'info') => void;
  onPrint?: (target: AdminPrintTarget) => void;
}

const REQUEST_TYPE_LABELS: Record<SiteRequestType, { ar: string; en: string }> = {
  service_request: { ar: 'طلب خدمة', en: 'Service Request' },
  paid_service: { ar: 'خدمة / باقة مدفوعة', en: 'Paid Service / Package' },
  course_purchase: { ar: 'شراء / تسجيل دورة', en: 'Course Purchase' },
  quote_request: { ar: 'طلب عرض سعر', en: 'Quote Request' },
  recruitment: { ar: 'طلب توظيف / انضمام', en: 'Recruitment' },
  contact_message: { ar: 'رسالة تواصل', en: 'Contact Message' },
  partnership: { ar: 'طلب تعاون / شراكة', en: 'Partnership' },
  other: { ar: 'طلب آخر', en: 'Other' },
};

const REQUEST_STATUS_LABELS: Record<SiteRequestStatus, { ar: string; en: string }> = {
  new: { ar: 'جديد', en: 'New' },
  under_review: { ar: 'قيد المراجعة', en: 'Under Review' },
  in_progress: { ar: 'قيد التنفيذ', en: 'In Progress' },
  awaiting_client: { ar: 'بانتظار العميل', en: 'Awaiting Client' },
  completed: { ar: 'مكتمل', en: 'Completed' },
  rejected: { ar: 'مرفوض', en: 'Rejected' },
  cancelled: { ar: 'ملغي', en: 'Cancelled' },
};

const PAYMENT_STATUS_LABELS: Record<PaymentStatus, { ar: string; en: string; cls: string }> = {
  unpaid: {
    ar: 'غير مدفوع',
    en: 'Unpaid',
    cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
  pending_verification: {
    ar: 'بانتظار التحقق اليدوي',
    en: 'Pending Verification',
    cls: 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  },
  paid: {
    ar: 'مدفوع ومؤكد',
    en: 'Paid & Confirmed',
    cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  },
  rejected: {
    ar: 'إيصال مرفوض',
    en: 'Receipt Rejected',
    cls: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300',
  },
  refunded: {
    ar: 'مسترد',
    en: 'Refunded',
    cls: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300',
  },
};

export const UnifiedRequestsAdminPanel: React.FC<UnifiedRequestsAdminPanelProps> = ({
  lang,
  token,
  initialRequests,
  team,
  onUpdated,
  showToast,
  onPrint,
}) => {
  const ar = lang === 'ar';
  const [requests, setRequests] = useState<SiteRequestRecord[]>(initialRequests);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | SiteRequestType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | SiteRequestStatus>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentStatus>('all');
  const [archiveFilter, setArchiveFilter] = useState<'active' | 'archived' | 'all'>('active');
  const [selectedId, setSelectedId] = useState<string>(initialRequests[0]?.id || '');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const [paymentNoteDraft, setPaymentNoteDraft] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    setRequests(initialRequests);
  }, [initialRequests]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (archiveFilter === 'active' && r.isArchived) return false;
      if (archiveFilter === 'archived' && !r.isArchived) return false;
      if (typeFilter !== 'all' && r.requestType !== typeFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (paymentFilter !== 'all' && r.paymentStatus !== paymentFilter) return false;
      if (!q) return true;
      return (
        r.requestNumber.toLowerCase().includes(q) ||
        r.requesterName.toLowerCase().includes(q) ||
        (r.contactInfo?.email || '').toLowerCase().includes(q) ||
        (r.contactInfo?.phone || '').toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q)
      );
    });
  }, [archiveFilter, paymentFilter, requests, search, statusFilter, typeFilter]);

  const selected = useMemo(
    () => filtered.find((r) => r.id === selectedId) || filtered[0] || null,
    [filtered, selectedId]
  );

  useEffect(() => {
    setPaymentNoteDraft(selected?.paymentNotes || '');
  }, [selected?.id, selected?.paymentNotes]);

  useEffect(() => {
    let revokeUrl: string | null = null;
    let cancelled = false;
    setReceiptPreviewUrl(null);
    if (selected?.paymentReceiptUrl) {
      const url = selected.paymentReceiptUrl;
      const isImg = /\.(png|jpe?g|webp|gif)$/i.test(selected.paymentReceiptFileName || url);
      if (isImg) {
        fetchProtectedBlobUrl(url, token)
          .then((resolved) => {
            if (cancelled) {
              if (resolved.startsWith('blob:')) URL.revokeObjectURL(resolved);
              return;
            }
            if (resolved.startsWith('blob:')) revokeUrl = resolved;
            setReceiptPreviewUrl(resolved);
          })
          .catch(() => {
            if (!cancelled) setReceiptPreviewUrl(null);
          });
      }
    }
    return () => {
      cancelled = true;
      if (revokeUrl) URL.revokeObjectURL(revokeUrl);
    };
  }, [selected?.paymentReceiptUrl, selected?.paymentReceiptFileName, token]);

  const kpis = useMemo(() => {
    const active = requests.filter((r) => !r.isArchived);
    return {
      total: active.length,
      fresh: active.filter((r) => r.status === 'new').length,
      pendingPayment: active.filter((r) => r.paymentStatus === 'pending_verification').length,
      completed: active.filter((r) => r.status === 'completed').length,
    };
  }, [requests]);

  const patchRequest = async (
    id: string,
    patch: {
      status?: SiteRequestStatus;
      assignedMemberId?: string;
      adminNotes?: string;
      isArchived?: boolean;
      note?: string;
    }
  ) => {
    setSavingId(id);
    try {
      const updated = await adminFetch<SiteRequestRecord>(`/api/admin/requests/${id}`, token, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      const next = requests.map((r) => (r.id === id ? updated : r));
      setRequests(next);
      onUpdated(next);
      showToast(ar ? 'تم تحديث بيانات الطلب بنجاح.' : 'Request updated successfully.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const patchPaymentStatus = async (id: string, paymentStatus: PaymentStatus) => {
    setSavingId(id);
    try {
      const updated = await adminFetch<SiteRequestRecord>(`/api/admin/requests/${id}/payment`, token, {
        method: 'PATCH',
        body: JSON.stringify({ paymentStatus, paymentNotes: paymentNoteDraft }),
      });
      const next = requests.map((r) => (r.id === id ? updated : r));
      setRequests(next);
      onUpdated(next);
      showToast(
        paymentStatus === 'paid'
          ? ar
            ? 'تم تأكيد الدفع يدوياً بنجاح.'
            : 'Payment manually confirmed.'
          : ar
          ? 'تم تحديث حالة الدفع.'
          : 'Payment status updated.',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Payment update failed.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const deleteRequest = async (id: string) => {
    try {
      await adminFetch(`/api/admin/requests/${id}`, token, { method: 'DELETE' });
      const next = requests.filter((r) => r.id !== id);
      setRequests(next);
      onUpdated(next);
      setConfirmDeleteId(null);
      if (selectedId === id) setSelectedId(next[0]?.id || '');
      showToast(ar ? 'تم حذف الطلب نهائياً.' : 'Request deleted.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-950 dark:text-white">
            {ar ? 'إدارة الطلبات الموحدة' : 'Unified Requests Center'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {ar
              ? 'جميع طلبات الخدمات والباقات والدورات والتوظيف والتعاون وعروض الأسعار مع سجل التحقق من الإيصالات.'
              : 'All services, packages, courses, recruitment, quotes, and partnerships with manual QR receipt verification.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              exportFilteredUnifiedRequestsToExcel(filtered, lang).catch((e) =>
                showToast(e instanceof Error ? e.message : 'Export failed.', 'error')
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{ar ? 'تصدير إكسل' : 'Excel'}</span>
          </button>
          <button
            type="button"
            onClick={() => exportFilteredUnifiedRequestsToCsv(filtered, lang)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
          {onPrint && (
            <button
              type="button"
              onClick={() =>
                onPrint({
                  kind: 'filtered_unified_requests',
                  requests: filtered,
                  filterLabel: statusFilter === 'all' ? (ar ? 'الكل' : 'All') : statusFilter,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{ar ? 'طباعة' : 'Print'}</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]">
          <div className="text-slate-500">{ar ? 'الطلبات النشطة' : 'Active Requests'}</div>
          <div className="text-xl font-bold mt-0.5 tabular-nums">{kpis.total}</div>
        </div>
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]">
          <div className="text-slate-500">{ar ? 'طلبات جديدة' : 'New Intake'}</div>
          <div className="text-xl font-bold mt-0.5 tabular-nums text-[#0F4C81] dark:text-blue-400">{kpis.fresh}</div>
        </div>
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]">
          <div className="text-slate-500">{ar ? 'إيصالات بانتظار المراجعة' : 'Pending Payment Review'}</div>
          <div className="text-xl font-bold mt-0.5 tabular-nums text-amber-600">{kpis.pendingPayment}</div>
        </div>
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]">
          <div className="text-slate-500">{ar ? 'طلبات مكتملة' : 'Completed'}</div>
          <div className="text-xl font-bold mt-0.5 tabular-nums text-emerald-600">{kpis.completed}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
        <div className="relative lg:col-span-2">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              ar ? 'بحث برقم الطلب، الاسم، البريد، الهاتف...' : 'Search by request #, name, email, phone...'
            }
            className="w-full ps-9 pe-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | SiteRequestType)}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]"
        >
          <option value="all">{ar ? 'جميع الأنواع' : 'All Types'}</option>
          {(Object.keys(REQUEST_TYPE_LABELS) as SiteRequestType[]).map((t) => (
            <option key={t} value={t}>
              {ar ? REQUEST_TYPE_LABELS[t].ar : REQUEST_TYPE_LABELS[t].en}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | SiteRequestStatus)}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]"
        >
          <option value="all">{ar ? 'جميع الحالات' : 'All Statuses'}</option>
          {(Object.keys(REQUEST_STATUS_LABELS) as SiteRequestStatus[]).map((s) => (
            <option key={s} value={s}>
              {ar ? REQUEST_STATUS_LABELS[s].ar : REQUEST_STATUS_LABELS[s].en}
            </option>
          ))}
        </select>
        <div className="grid grid-cols-2 gap-2">
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value as 'all' | PaymentStatus)}
            className="px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]"
          >
            <option value="all">{ar ? 'الدفع: الكل' : 'Pay: All'}</option>
            {(Object.keys(PAYMENT_STATUS_LABELS) as PaymentStatus[]).map((p) => (
              <option key={p} value={p}>
                {ar ? PAYMENT_STATUS_LABELS[p].ar : PAYMENT_STATUS_LABELS[p].en}
              </option>
            ))}
          </select>
          <select
            value={archiveFilter}
            onChange={(e) => setArchiveFilter(e.target.value as typeof archiveFilter)}
            className="px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]"
          >
            <option value="active">{ar ? 'النشطة' : 'Active'}</option>
            <option value="archived">{ar ? 'المؤرشفة' : 'Archived'}</option>
            <option value="all">{ar ? 'الكل' : 'All'}</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 text-center rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500 bg-white dark:bg-[#111726]">
          {ar ? 'لا توجد طلبات مطابقة للتصفية الحالية.' : 'No requests match your current filter.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Request List */}
          <div className="lg:col-span-5 space-y-2.5 max-h-[760px] overflow-y-auto">
            {filtered.map((req) => (
              <button
                key={req.id}
                type="button"
                onClick={() => {
                  setSelectedId(req.id);
                  setConfirmDeleteId(null);
                }}
                className={`w-full text-start p-4 rounded-xl border transition-colors ${
                  selected?.id === req.id
                    ? 'border-[#0F4C81] dark:border-blue-500 bg-[#0F4C81]/5 dark:bg-blue-500/10'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] hover:bg-slate-50 dark:hover:bg-slate-900'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono text-[#0F4C81] dark:text-blue-400">
                      {req.requestNumber} · {ar ? REQUEST_TYPE_LABELS[req.requestType]?.ar : REQUEST_TYPE_LABELS[req.requestType]?.en}
                    </div>
                    <div className="font-bold text-sm text-slate-950 dark:text-white truncate mt-0.5">
                      {req.title}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      {req.requesterName} · {req.contactInfo?.email || req.contactInfo?.phone || ''}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0 text-[10px]">
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold">
                      {ar ? REQUEST_STATUS_LABELS[req.status]?.ar : REQUEST_STATUS_LABELS[req.status]?.en}
                    </span>
                    {req.paymentRequired && (
                      <span className={`px-2 py-0.5 rounded font-semibold ${PAYMENT_STATUS_LABELS[req.paymentStatus]?.cls || ''}`}>
                        {ar ? PAYMENT_STATUS_LABELS[req.paymentStatus]?.ar : PAYMENT_STATUS_LABELS[req.paymentStatus]?.en}
                      </span>
                    )}
                    <span className="text-slate-400 tabular-nums">{req.createdAt.slice(0, 10)}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Selected Request Detail */}
          {selected && (
            <div className="lg:col-span-7 p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-5 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <div className="text-[11px] font-mono text-[#0F4C81] dark:text-blue-400">
                    {selected.requestNumber} · {ar ? REQUEST_TYPE_LABELS[selected.requestType]?.ar : REQUEST_TYPE_LABELS[selected.requestType]?.en}
                  </div>
                  <h3 className="text-lg font-bold text-slate-950 dark:text-white mt-0.5">{selected.title}</h3>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {selected.requesterName}
                    {selected.contactInfo?.companyName ? ` · ${selected.contactInfo.companyName}` : ''}
                    {selected.contactInfo?.email ? ` · ${selected.contactInfo.email}` : ''}
                    {selected.contactInfo?.phone ? ` · ${selected.contactInfo.phone}` : ''}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {onPrint && (
                    <button
                      type="button"
                      onClick={() => onPrint({ kind: 'unified_request', request: selected })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>{ar ? 'طباعة' : 'Print'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={savingId === selected.id}
                    onClick={() => patchRequest(selected.id, { isArchived: !selected.isArchived })}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>{selected.isArchived ? (ar ? 'إلغاء الأرشفة' : 'Unarchive') : ar ? 'أرشفة' : 'Archive'}</span>
                  </button>
                  {confirmDeleteId === selected.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => deleteRequest(selected.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white font-semibold"
                      >
                        {ar ? 'تأكيد الحذف' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700"
                      >
                        {ar ? 'إلغاء' : 'Cancel'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(selected.id)}
                      className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600"
                      title={ar ? 'حذف' : 'Delete'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Status & Assignee Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{ar ? 'حالة الطلب' : 'Request Status'}</label>
                  <select
                    value={selected.status}
                    disabled={savingId === selected.id}
                    onChange={(e) =>
                      patchRequest(selected.id, { status: e.target.value as SiteRequestStatus })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                  >
                    {(Object.keys(REQUEST_STATUS_LABELS) as SiteRequestStatus[]).map((s) => (
                      <option key={s} value={s}>
                        {ar ? REQUEST_STATUS_LABELS[s].ar : REQUEST_STATUS_LABELS[s].en}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1">{ar ? 'تعيين عضو متابع' : 'Assign Team Member'}</label>
                  <select
                    value={selected.assignedMemberId || ''}
                    disabled={savingId === selected.id}
                    onChange={(e) => patchRequest(selected.id, { assignedMemberId: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="">{ar ? '— غير معين —' : '— Unassigned —'}</option>
                    {team.map((m) => (
                      <option key={m.id} value={m.id}>
                        {ar ? m.nameAr : m.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Payment & QR Receipt Manual Review */}
              {(selected.paymentRequired || selected.paymentReceiptUrl) && (
                <div className="p-4 rounded-xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-bold text-slate-950 dark:text-white">
                      {ar ? 'تفاصيل الدفع والتحقق اليدوي' : 'Manual Payment & Receipt Review'}
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded font-semibold ${
                        PAYMENT_STATUS_LABELS[selected.paymentStatus]?.cls || ''
                      }`}
                    >
                      {ar
                        ? PAYMENT_STATUS_LABELS[selected.paymentStatus]?.ar
                        : PAYMENT_STATUS_LABELS[selected.paymentStatus]?.en}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                    <div>
                      <span className="text-slate-500 block">{ar ? 'المبلغ:' : 'Amount:'}</span>
                      <strong className="tabular-nums">
                        {selected.paymentAmount ?? '—'} {selected.paymentCurrency || ''}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">{ar ? 'البوابة:' : 'Method:'}</span>
                      <strong className="uppercase">{selected.paymentMethod || '—'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">{ar ? 'مرجع المرسل:' : 'Sender Ref:'}</span>
                      <strong className="font-mono">{selected.paymentSenderReference || '—'}</strong>
                    </div>
                  </div>

                  {selected.paymentReceiptUrl && (
                    <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold truncate">
                          {selected.paymentReceiptFileName || (ar ? 'إيصال التحويل المرفق' : 'Uploaded Transfer Receipt')}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            downloadProtectedFile(
                              selected.paymentReceiptUrl!,
                              token,
                              selected.paymentReceiptFileName || `${selected.requestNumber}-receipt`
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white font-semibold"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{ar ? 'تنزيل / فتح الإيصال' : 'Download Receipt'}</span>
                        </button>
                      </div>
                      {receiptPreviewUrl && (
                        <img
                          src={receiptPreviewUrl}
                          alt="Payment receipt"
                          className="max-h-64 rounded-lg border border-slate-200 dark:border-slate-700 object-contain bg-slate-50"
                        />
                      )}
                    </div>
                  )}

                  <div className="space-y-2">
                    <input
                      type="text"
                      value={paymentNoteDraft}
                      onChange={(e) => setPaymentNoteDraft(e.target.value)}
                      placeholder={ar ? 'ملاحظات مراجعة التحويل المالي...' : 'Payment verification notes...'}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={savingId === selected.id}
                        onClick={() => patchPaymentStatus(selected.id, 'paid')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{ar ? 'تأكيد استلام الدفع' : 'Confirm Paid'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={savingId === selected.id}
                        onClick={() => patchPaymentStatus(selected.id, 'rejected')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{ar ? 'رفض الإيصال' : 'Reject Receipt'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={savingId === selected.id}
                        onClick={() => patchPaymentStatus(selected.id, 'pending_verification')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold"
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>{ar ? 'قيد التحقق' : 'Pending Review'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={savingId === selected.id}
                        onClick={() => patchPaymentStatus(selected.id, 'refunded')}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold"
                      >
                        {ar ? 'مسترد' : 'Refunded'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Structured Submission Details, Voice Notes & Attachments */}
              <StructuredSubmissionView
                report={normalizeSubmissionData(selected, 'site_request', lang, {
                  includeInternalNotes: true,
                })}
                lang={lang}
                token={token}
                includeInternalNotesInCopy={true}
                showToast={showToast}
              />

              {/* Admin Notes */}
              <div className="space-y-1.5">
                <label className="block font-bold">{ar ? 'ملاحظات الإدارة (تحفظ عند الخروج)' : 'Admin Notes (saves on blur)'}</label>
                <textarea
                  key={selected.id}
                  rows={2}
                  defaultValue={selected.adminNotes || ''}
                  onBlur={(e) => {
                    if (e.target.value !== (selected.adminNotes || '')) {
                      patchRequest(selected.id, { adminNotes: e.target.value });
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>

              {/* Audit History */}
              {selected.history && selected.history.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="font-bold flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-[#0F4C81]" />
                    <span>{ar ? 'سجل التغييرات' : 'Request Audit History'}</span>
                  </div>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto">
                    {selected.history.map((h) => (
                      <div key={h.id} className="p-2 rounded bg-slate-50 dark:bg-slate-900 flex flex-wrap justify-between gap-2 text-[11px]">
                        <span>
                          <strong>{h.action}</strong> · {h.note} ({h.actorUsername})
                        </span>
                        <span className="text-slate-400 font-mono">{h.timestamp.slice(0, 19).replace('T', ' ')}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
