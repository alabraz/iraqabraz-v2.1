import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
  History,
  Database,
} from 'lucide-react';
import { adminFetch, type AdminTabId } from './adminTypes';
import type { DataAuditLogRecord } from '../../types/platform';
import type { DataQualityAuditReport, DataQualityIssueKind, DataQualitySeverity } from '../../utils/dataGovernance';

interface DataQualityResponse {
  report: DataQualityAuditReport;
  auditLogs: DataAuditLogRecord[];
}

interface DataQualityAdminPanelProps {
  lang: 'ar' | 'en';
  token: string;
  onNavigateTab: (tab: AdminTabId) => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const SEVERITY_STYLES: Record<DataQualitySeverity, string> = {
  critical: 'bg-red-50 text-[#DC2626] border-red-200',
  high: 'bg-orange-50 text-orange-700 border-orange-200',
  medium: 'bg-amber-50 text-amber-700 border-amber-200',
  low: 'bg-slate-100 text-slate-600 border-slate-200',
};

const ENTITY_TO_TAB: Record<string, AdminTabId> = {
  service: 'services',
  methodology: 'methodology',
  project: 'portfolio',
  client: 'portfolio',
  brand: 'portfolio',
  asset: 'portfolio',
  article: 'insights',
  product: 'insights',
  team: 'team',
};

export const DataQualityAdminPanel: React.FC<DataQualityAdminPanelProps> = ({
  lang,
  token,
  onNavigateTab,
  showToast,
}) => {
  const ar = lang === 'ar';
  const [data, setData] = useState<DataQualityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [kindFilter, setKindFilter] = useState<'all' | DataQualityIssueKind>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | DataQualitySeverity>('all');

  const fetchAudit = useCallback(async () => {
    setLoading(true);
    try {
      const payload = await adminFetch<DataQualityResponse>('/api/admin/data-quality', token);
      setData(payload);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load audit report.', 'error');
    } finally {
      setLoading(false);
    }
  }, [token, showToast]);

  useEffect(() => {
    void fetchAudit();
  }, [fetchAudit]);

  const filteredIssues = useMemo(() => {
    const issues = data?.report.issues || [];
    return issues.filter((i) => {
      if (kindFilter !== 'all' && i.kind !== kindFilter) return false;
      if (severityFilter !== 'all' && i.severity !== severityFilter) return false;
      return true;
    });
  }, [data, kindFilter, severityFilter]);

  const report = data?.report;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-[#0F294A] flex items-center gap-2">
            <Database className="w-5 h-5 text-[#2563EB]" />
            <span>{ar ? 'حوكمة وجودة البيانات' : 'Data Quality & Governance'}</span>
          </h2>
          <p className="text-xs text-slate-500">
            {ar
              ? 'فحص لحظي لسلامة السجلات، الروابط المكسورة، المراجع غير المرتبطة، والتكرار عبر كامل قاعدة البيانات.'
              : 'Real-time integrity audit detecting missing fields, duplicate slugs, invalid URLs, and broken references.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchAudit()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{ar ? 'إعادة الفحص' : 'Run Audit'}</span>
        </button>
      </div>

      {loading && !report ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          {ar ? 'جاري فحص جودة البيانات...' : 'Running governance checks...'}
        </div>
      ) : report ? (
        <>
          {/* KPI Summary Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-1">
              <div className="text-xs text-slate-500">{ar ? 'مؤشر اكتمال البيانات' : 'Completeness Score'}</div>
              <div className="text-3xl font-bold tabular-nums text-[#0F294A] flex items-center gap-2">
                <span>{report.completenessScore}%</span>
                <CheckCircle2
                  className={`w-5 h-5 ${report.completenessScore >= 85 ? 'text-emerald-600' : 'text-amber-500'}`}
                />
              </div>
              <div className="text-[11px] text-slate-400">
                {report.completeRecords} / {report.totalRecords} {ar ? 'سجل مكتمل' : 'complete'}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-1">
              <div className="text-xs text-slate-500">{ar ? 'مراجع مكسورة / مكررة' : 'Broken / Duplicates'}</div>
              <div className="text-3xl font-bold tabular-nums text-[#DC2626]">
                {report.brokenReferenceCount + report.duplicateCount}
              </div>
              <div className="text-[11px] text-slate-400">
                {report.brokenReferenceCount} {ar ? 'مكسور' : 'broken'} · {report.duplicateCount} {ar ? 'مكرر' : 'duplicate'}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-1">
              <div className="text-xs text-slate-500">{ar ? 'روابط غير صالحة / وسائط ناقصة' : 'Invalid URLs / Media'}</div>
              <div className="text-3xl font-bold tabular-nums text-amber-600">
                {report.invalidUrlCount + report.missingMediaCount}
              </div>
              <div className="text-[11px] text-slate-400">
                {report.invalidUrlCount} {ar ? 'رابط' : 'URLs'} · {report.missingMediaCount} {ar ? 'وسائط' : 'media'}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-1">
              <div className="text-xs text-slate-500">{ar ? 'غير مرتبط / مسودات' : 'Unlinked / Drafts'}</div>
              <div className="text-3xl font-bold tabular-nums text-[#0F4C81]">
                {report.unlinkedCount + report.unpublishedCount}
              </div>
              <div className="text-[11px] text-slate-400">
                {report.unlinkedCount} {ar ? 'غير مرتبط' : 'unlinked'} · {report.unpublishedCount} {ar ? 'غير منشور' : 'draft'}
              </div>
            </div>
          </div>

          {/* Issue Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'broken_reference', 'duplicate', 'invalid_url', 'incomplete', 'missing_media', 'unlinked', 'unpublished'] as const).map(
              (k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKindFilter(k)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    kindFilter === k
                      ? 'bg-[#0F294A] text-white border-[#0F294A]'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {k === 'all' ? (ar ? 'الكل' : 'All') : k.replace('_', ' ')}
                </button>
              )
            )}
            <span className="mx-1 text-slate-300">|</span>
            {(['all', 'critical', 'high', 'medium', 'low'] as const).map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
                  severityFilter === sev
                    ? 'bg-[#2563EB] text-white border-[#2563EB]'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {sev === 'all' ? (ar ? 'كل الأولويات' : 'All Severity') : sev}
              </button>
            ))}
          </div>

          {/* Issues List */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            {filteredIssues.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <p className="text-sm font-semibold text-[#0F294A]">
                  {ar ? 'لا توجد ملاحظات ضمن الفلتر الحالي.' : 'Zero issues match the current filter.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredIssues.map((issue) => (
                  <div
                    key={issue.id}
                    className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className={`px-2 py-0.5 rounded-md border font-semibold ${SEVERITY_STYLES[issue.severity]}`}>
                          {issue.severity}
                        </span>
                        <span className="font-mono text-slate-500 uppercase">{issue.entityType}</span>
                        <span className="font-bold text-[#0F294A] truncate">{issue.entityLabel}</span>
                      </div>
                      <div className="text-sm text-slate-700 flex items-start gap-1.5">
                        {issue.severity === 'critical' ? (
                          <ShieldAlert className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        )}
                        <span>{ar ? issue.messageAr : issue.messageEn}</span>
                      </div>
                      <div className="text-xs text-slate-500">
                        {ar ? issue.suggestedActionAr : issue.suggestedActionEn}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onNavigateTab(ENTITY_TO_TAB[issue.entityType] || 'overview')}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-[#FAFBFD] hover:bg-slate-100 text-xs font-semibold text-[#0F4C81] shrink-0"
                    >
                      {ar ? 'انتقال للتصحيح' : 'Fix Record'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Audit Logs */}
          {(data?.auditLogs || []).length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0F294A]">
                <History className="w-4 h-4 text-[#0F4C81]" />
                <span>{ar ? 'سجل التعديلات والحوكمة الأخير' : 'Recent Governance Audit Log'}</span>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {data!.auditLogs.slice(0, 15).map((log) => (
                  <div key={log.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[#2563EB]">{log.action}</span>
                      <span className="text-slate-700">{log.summary}</span>
                    </div>
                    <div className="text-slate-400 tabular-nums">
                      {log.actor} · {log.createdAt.slice(0, 16).replace('T', ' ')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
};
