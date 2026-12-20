import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  RefreshCw,
  Server,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import type { Language } from '../../types/platform';
import { adminFetch } from './adminTypes';

interface SupabaseDiagnosticsResponse {
  diagnostics: {
    configured: boolean;
    hasUrl: boolean;
    hasPublishableKey: boolean;
    hasSecretKey: boolean;
    url: string | null;
    authReachable: boolean;
    restReachable: boolean;
    schemaReady: boolean;
    tables: Record<string, number | null>;
    storageBuckets: string[];
    requiredBucketsPresent: boolean;
    error?: string;
  };
  migrationDryRun: {
    mode: 'DRY_RUN' | 'APPLY';
    existingRecordsFound: Record<string, number>;
    relationalLinksToPreserve: {
      courseInstructorLinks: number;
      libraryContributorLinks: number;
    };
    duplicateTeamEmailConflicts: Array<{ email: string; slugs: string[] }>;
    localAssetsInStoragePublic: Array<{
      fileName: string;
      targetBucket: string;
      targetStoragePath: string;
    }>;
  };
}

interface SupabaseAdminPanelProps {
  lang: Language;
  token: string;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const SupabaseAdminPanel: React.FC<SupabaseAdminPanelProps> = ({
  lang,
  token,
  showToast,
}) => {
  const ar = lang === 'ar';
  const [data, setData] = useState<SupabaseDiagnosticsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [migrating, setMigrating] = useState(false);

  const loadDiagnostics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<SupabaseDiagnosticsResponse>('/api/admin/supabase/status', token);
      setData(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to inspect Supabase status.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast, token]);

  useEffect(() => {
    loadDiagnostics();
  }, [loadDiagnostics]);

  const handleApplyMigration = async () => {
    setMigrating(true);
    try {
      const res = await adminFetch<{
        summary: SupabaseDiagnosticsResponse['migrationDryRun'];
        diagnostics: SupabaseDiagnosticsResponse['diagnostics'];
      }>('/api/admin/supabase/migrate', token, { method: 'POST' });
      setData((prev) =>
        prev
          ? {
              diagnostics: res.diagnostics,
              migrationDryRun: res.summary,
            }
          : null
      );
      showToast(
        ar
          ? 'تمت مزامنة وترحيل البيانات بنجاح إلى قاعدة بيانات Supabase.'
          : 'Data synchronized to Supabase successfully.',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Migration failed.', 'error');
    } finally {
      setMigrating(false);
    }
  };

  const d = data?.diagnostics;
  const dry = data?.migrationDryRun;

  const StatusBadge: React.FC<{ ok: boolean; okText: string; noText: string }> = ({
    ok,
    okText,
    noText,
  }) => (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
        ok
          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900'
          : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900'
      }`}
    >
      {ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
      <span>{ok ? okText : noText}</span>
    </span>
  );

  return (
    <div className="space-y-6 text-xs">
      {/* Header */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0F4C81]/10 dark:bg-blue-500/15 text-[#0F4C81] dark:text-blue-400 flex items-center justify-center">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-950 dark:text-white">
              {ar ? 'إعدادات الربط مع Supabase (خادم Node.js)' : 'Supabase Node.js Connection & Setup'}
            </h2>
            <p className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">
              {d?.url || 'https://ljkdcaxrrssjclzowfog.supabase.co'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={loadDiagnostics}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{ar ? 'فحص الاتصال' : 'Test Connection'}</span>
          </button>

          <button
            type="button"
            disabled={migrating || !d?.hasSecretKey || !d?.schemaReady}
            onClick={handleApplyMigration}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 hover:bg-[#0F4C81] text-white font-semibold disabled:opacity-50"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            <span>
              {migrating
                ? ar
                  ? 'جاري الترحيل...'
                  : 'Migrating...'
                : ar
                ? 'ترحيل البيانات إلى Supabase'
                : 'Migrate Data to Supabase'}
            </span>
          </button>
        </div>
      </div>

      {/* Node.js Environment Variables & Reachability */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-3">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-950 dark:text-white">
            <Server className="w-4 h-4 text-[#0F4C81] dark:text-blue-400" />
            <span>{ar ? 'حالة متغيرات بيئة Node.js' : 'Node.js Server Environment Variables'}</span>
          </div>

          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono">SUPABASE_URL</span>
              <StatusBadge
                ok={Boolean(d?.hasUrl)}
                okText={ar ? 'مضبوط' : 'Configured'}
                noText={ar ? 'مفقود' : 'Missing'}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono">SUPABASE_PUBLISHABLE_KEY</span>
              <StatusBadge
                ok={Boolean(d?.hasPublishableKey)}
                okText={ar ? 'مضبوط' : 'Configured'}
                noText={ar ? 'مفقود' : 'Missing'}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono">SUPABASE_SECRET_KEY</span>
              <StatusBadge
                ok={Boolean(d?.hasSecretKey)}
                okText={ar ? 'مضبوط على الخادم' : 'Set on Server'}
                noText={ar ? 'أضفه في الأسرار (Secrets)' : 'Add via Settings -> Secrets'}
              />
            </div>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pt-2 border-t border-slate-100 dark:border-slate-800">
            {ar
              ? 'لأمان المنصة، لا يتم إدخال المفتاح السري من المتصفح أبداً. أضف SUPABASE_SECRET_KEY (أو SUPABASE_SERVICE_ROLE_KEY) في إعدادات الأسرار (Settings -> Secrets) أو ملف .env على الخادم.'
              : 'For security, server secret keys are never entered in browser forms. Configure SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) in Settings -> Secrets or server .env.'}
          </p>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-3">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-950 dark:text-white">
            <Database className="w-4 h-4 text-[#0F4C81] dark:text-blue-400" />
            <span>{ar ? 'حالة الاتصال والجداول والتخزين' : 'Live Connectivity, Schema & Buckets'}</span>
          </div>

          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between gap-2">
              <span>{ar ? 'خدمة المصادقة (Auth API)' : 'Supabase Auth Reachable'}</span>
              <StatusBadge
                ok={Boolean(d?.authReachable)}
                okText={ar ? 'متصل' : 'Connected'}
                noText={ar ? 'غير متاح' : 'Unreachable'}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span>{ar ? 'واجهة الجداول (PostgREST)' : 'PostgREST API Reachable'}</span>
              <StatusBadge
                ok={Boolean(d?.restReachable)}
                okText={ar ? 'متصل' : 'Connected'}
                noText={ar ? 'غير متاح' : 'Unreachable'}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span>{ar ? 'جداول قاعدة البيانات (001–011)' : 'SQL Schema Tables (001–011)'}</span>
              <StatusBadge
                ok={Boolean(d?.schemaReady)}
                okText={ar ? 'جاهزة' : 'Ready'}
                noText={ar ? 'بانتظار تنفيذ SQL' : 'Run SQL Migrations'}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span>{ar ? 'حاويات التخزين (7 Buckets)' : 'Storage Buckets (7/7)'}</span>
              <StatusBadge
                ok={Boolean(d?.requiredBucketsPresent)}
                okText={ar ? 'مكتملة' : 'Ready'}
                noText={
                  d?.hasSecretKey
                    ? ar
                      ? `${d.storageBuckets.length}/7 موجودة`
                      : `${d.storageBuckets.length}/7 found`
                    : ar
                    ? 'يتطلب SUPABASE_SECRET_KEY'
                    : 'Requires Secret Key'
                }
              />
            </div>
          </div>

          {d?.error && (
            <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 font-mono text-[11px]">
              {d.error}
            </div>
          )}
        </div>
      </div>

      {/* Step-by-Step Guide */}
      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-3">
        <h3 className="font-bold text-sm text-slate-950 dark:text-white">
          {ar ? 'خطوات تفعيل الربط الكامل مع Supabase' : 'Step-by-Step Supabase Activation Guide'}
        </h3>
        <ol className="list-decimal list-inside space-y-2 text-slate-600 dark:text-slate-300 leading-relaxed">
          <li>
            {ar
              ? 'في لوحة تحكم Supabase -> SQL Editor، نفّذ ملفات التأسيس بالترتيب من 001 إلى 011_single_super_admin_auth_lockdown.sql.'
              : 'In Supabase Dashboard -> SQL Editor, run migrations 001 through 011_single_super_admin_auth_lockdown.sql in order.'}
          </li>
          <li>
            {ar
              ? 'انسخ Project URL و Publishable Key و Secret Key (من Project Settings -> API) وأضف SUPABASE_SECRET_KEY في إعدادات الأسرار (Settings -> Secrets) أو في ملف .env على خادم Node.js.'
              : 'Add SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, and SUPABASE_SECRET_KEY (from Supabase Project Settings -> API) to Settings -> Secrets or your Node.js .env file.'}
          </li>
          <li>
            {ar
              ? 'بعد اكتمال الخطوتين، اضغط زر "فحص الاتصال" أعلاه ثم "ترحيل البيانات إلى Supabase" (أو نفّذ الأمر npm run migrate:supabase:apply في الطرفية).'
              : 'Once steps 1 & 2 are done, click Test Connection above and then Migrate Data to Supabase (or run npm run migrate:supabase:apply).'}
          </li>
        </ol>
      </div>

      {/* Tables & Dry-Run Inspection */}
      {dry && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-3">
            <h3 className="font-bold text-sm text-slate-950 dark:text-white">
              {ar ? 'السجلات الجاهزة للترحيل (من الخادم الحالي)' : 'Local Records Ready for Migration'}
            </h3>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              {Object.entries(dry.existingRecordsFound).map(([k, v]) => (
                <div
                  key={k}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800"
                >
                  <span className="font-mono text-slate-600 dark:text-slate-300">{k}</span>
                  <span className="font-bold tabular-nums">{v}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-3">
            <h3 className="font-bold text-sm text-slate-950 dark:text-white">
              {ar ? 'عدد الصفوف الحية داخل Supabase' : 'Live Row Counts in Supabase Tables'}
            </h3>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              {Object.entries(d?.tables || {}).map(([tableName, count]) => (
                <div
                  key={tableName}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800"
                >
                  <span className="font-mono text-slate-600 dark:text-slate-300">{tableName}</span>
                  <span className="font-bold tabular-nums">
                    {count === null ? '—' : count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
