import React, { useMemo, useState } from 'react';
import { Globe, Monitor, ShieldCheck, Users } from 'lucide-react';
import type {
  ClientAccountPublic,
  CookieConsentPreferences,
  Language,
  PushSubscriptionRecord,
  VisitorLogRecord,
  VisitorProfileSummary,
} from '../../types/platform';

interface VisitorIntelligenceAdminPanelProps {
  lang: Language;
  visitorProfiles: VisitorProfileSummary[];
  visitorLogs: VisitorLogRecord[];
  clients: ClientAccountPublic[];
  consentRecords: CookieConsentPreferences[];
  pushSubscriptions: PushSubscriptionRecord[];
}

function countBy(items: string[]): Array<[string, number]> {
  const map = new Map<string, number>();
  items.forEach((raw) => {
    const key = (raw || 'Unknown').trim() || 'Unknown';
    map.set(key, (map.get(key) || 0) + 1);
  });
  return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
}

export const VisitorIntelligenceAdminPanel: React.FC<VisitorIntelligenceAdminPanelProps> = ({
  lang,
  visitorProfiles,
  visitorLogs,
  clients,
  consentRecords,
  pushSubscriptions,
}) => {
  const ar = lang === 'ar';
  const [search, setSearch] = useState('');

  const consentedLogs = useMemo(
    () => visitorLogs.filter((l) => l.consentGranted),
    [visitorLogs]
  );

  const devicesBreakdown = useMemo(
    () => countBy(visitorProfiles.map((v) => v.deviceType || 'Unknown')),
    [visitorProfiles]
  );
  const osBreakdown = useMemo(
    () => countBy(visitorProfiles.map((v) => v.osName || 'Unknown')),
    [visitorProfiles]
  );
  const sourcesBreakdown = useMemo(
    () => countBy(visitorProfiles.map((v) => v.trafficSource || 'direct')),
    [visitorProfiles]
  );
  const countriesBreakdown = useMemo(
    () => countBy(visitorProfiles.map((v) => v.country || (ar ? 'غير محدد' : 'Unspecified'))),
    [visitorProfiles, ar]
  );
  const topPages = useMemo(
    () => countBy(consentedLogs.map((l) => l.pagePath)).slice(0, 8),
    [consentedLogs]
  );
  const consentBreakdown = useMemo(
    () => countBy(consentRecords.map((c) => c.consentStatus)),
    [consentRecords]
  );

  const ageRangeBreakdown = useMemo(
    () => countBy(clients.filter((c) => Boolean(c.ageRange)).map((c) => String(c.ageRange))),
    [clients]
  );
  const segmentBreakdown = useMemo(
    () => countBy(clients.map((c) => c.segment || 'lead')),
    [clients]
  );

  const filteredVisitors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visitorProfiles.filter((v) =>
      !q
        ? true
        : `${v.visitorId} ${v.country || ''} ${v.city || ''} ${v.deviceType} ${v.osName} ${v.browserName} ${v.trafficSource} ${v.email || ''}`
            .toLowerCase()
            .includes(q)
    );
  }, [visitorProfiles, search]);

  const activePushCount = pushSubscriptions.filter((p) => p.status === 'active').length;

  return (
    <div className="space-y-6 text-xs">
      {/* Compliance Notice */}
      <div className="p-4 rounded-xl border border-cyan-500/30 bg-cyan-500/[0.05] flex items-start gap-3">
        <ShieldCheck className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />
        <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
          {ar
            ? 'يعرض هذا القسم تحليلات حقيقية مفصولة بصرامة بين الزوار المجهولين الموافقين على التحليلات وبين عملاء CRM المعروفين الذين أرسلوا بياناتهم طوعياً عبر النماذج.'
            : 'Real consented visitor intelligence separated strictly between anonymous consented visitors and known CRM customers who voluntarily submitted forms.'}
        </p>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]">
          <div className="text-slate-500">{ar ? 'ملفات الزوار' : 'Visitor Profiles'}</div>
          <div className="text-2xl font-bold tabular-nums mt-1">{visitorProfiles.length}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]">
          <div className="text-slate-500">{ar ? 'مشاهدات بموافقة' : 'Consented Page Hits'}</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-cyan-500">{consentedLogs.length}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]">
          <div className="text-slate-500">{ar ? 'عملاء CRM المعروفون' : 'Known CRM Customers'}</div>
          <div className="text-2xl font-bold tabular-nums mt-1">{clients.length}</div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]">
          <div className="text-slate-500">{ar ? 'اشتراكات الإشعارات' : 'Active Push Opt-Ins'}</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-emerald-500">{activePushCount}</div>
        </div>
      </div>

      {/* SECTION 1: Anonymous Consented Visitors Breakdown */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-950 dark:text-white flex items-center gap-2">
            <Monitor className="w-4 h-4 text-cyan-500" />
            <span>{ar ? '1. تحليلات الزوار والأجهزة والمصادر' : '1. Anonymous Consented Visitor Telemetry'}</span>
          </h2>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={ar ? 'بحث في الزوار، المدن، الأجهزة...' : 'Filter visitors, cities, devices...'}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent min-w-[220px]"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {[
            { title: ar ? 'الأجهزة' : 'Devices', list: devicesBreakdown },
            { title: ar ? 'أنظمة التشغيل' : 'OS', list: osBreakdown },
            { title: ar ? 'المصادر' : 'Sources', list: sourcesBreakdown },
            { title: ar ? 'الدول' : 'Countries', list: countriesBreakdown },
            { title: ar ? 'حالات الموافقة' : 'Consent Status', list: consentBreakdown },
          ].map((col) => (
            <div key={col.title} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="font-bold text-slate-700 dark:text-slate-200">{col.title}</div>
              {col.list.length === 0 ? (
                <div className="text-slate-400">—</div>
              ) : (
                <div className="space-y-1">
                  {col.list.slice(0, 6).map(([k, count]) => (
                    <div key={k} className="flex items-center justify-between text-[11px]">
                      <span className="truncate text-slate-600 dark:text-slate-300">{k}</span>
                      <span className="font-mono font-bold tabular-nums">{count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {topPages.length > 0 && (
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="font-bold flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-cyan-500" />
              <span>{ar ? 'أكثر الصفحات زيارة (بموافقة التحليلات)' : 'Top Consented Pages Visited'}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {topPages.map(([path, hits]) => (
                <div key={path} className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 font-mono text-[11px]">
                  <span className="truncate">{path}</span>
                  <span className="font-bold text-cyan-600 dark:text-cyan-400 tabular-nums">{hits}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                <th className="py-2 px-2 text-start">Visitor ID</th>
                <th className="py-2 px-2 text-start">{ar ? 'الجهاز / النظام' : 'Device / OS'}</th>
                <th className="py-2 px-2 text-start">{ar ? 'المتصفح' : 'Browser'}</th>
                <th className="py-2 px-2 text-start">{ar ? 'الموقع التقريبي' : 'Location'}</th>
                <th className="py-2 px-2 text-start">{ar ? 'المصدر' : 'Source'}</th>
                <th className="py-2 px-2 text-start">{ar ? 'الموافقة' : 'Consent'}</th>
                <th className="py-2 px-2 text-start">{ar ? 'الزيارات' : 'Visits'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {filteredVisitors.slice(0, 40).map((v) => (
                <tr key={v.visitorId}>
                  <td className="py-2 px-2 font-mono text-[11px]">
                    {v.visitorId.slice(0, 14)}
                    {v.email ? <div className="text-emerald-500">{v.email}</div> : null}
                  </td>
                  <td className="py-2 px-2">
                    {v.deviceType} · {v.osName}
                  </td>
                  <td className="py-2 px-2">{v.browserName}</td>
                  <td className="py-2 px-2">{[v.country, v.city].filter(Boolean).join(' · ') || '—'}</td>
                  <td className="py-2 px-2">{v.trafficSource || 'direct'}</td>
                  <td className="py-2 px-2">{v.consentStatus}</td>
                  <td className="py-2 px-2 font-mono font-bold tabular-nums">{v.visitCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 2: Known CRM Customers Breakdown */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-4">
        <h2 className="text-base font-bold text-slate-950 dark:text-white flex items-center gap-2">
          <Users className="w-4 h-4 text-cyan-500" />
          <span>{ar ? '2. تصنيفات عملاء CRM المعروفين' : '2. Known CRM Customer Intelligence'}</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="font-bold">{ar ? 'توزيع الشرائح (CRM Segments)' : 'CRM Segment Breakdown'}</div>
            {segmentBreakdown.length === 0 ? (
              <div className="text-slate-400">—</div>
            ) : (
              segmentBreakdown.map(([seg, count]) => (
                <div key={seg} className="flex justify-between">
                  <span className="uppercase font-mono">{seg}</span>
                  <span className="font-bold tabular-nums">{count}</span>
                </div>
              ))
            )}
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="font-bold">
              {ar ? 'الفئات العمرية المصرح بها طوعياً' : 'Voluntarily Provided Age Ranges'}
            </div>
            {ageRangeBreakdown.length === 0 ? (
              <div className="text-slate-400">
                {ar
                  ? 'لا توجد فئات عمرية مسجلة بعد (تُعرض فقط عند تقديمها طوعياً).'
                  : 'No age ranges submitted yet (only logged when voluntarily provided).'}
              </div>
            ) : (
              ageRangeBreakdown.map(([age, count]) => (
                <div key={age} className="flex justify-between">
                  <span>{age}</span>
                  <span className="font-bold tabular-nums">{count}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
