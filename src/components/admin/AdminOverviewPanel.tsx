import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Bell,
  Briefcase,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  GraduationCap,
  HardDrive,
  Inbox,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type { Language } from '../../types/platform';
import type { AdminOverviewPayload, AdminTabId } from './adminTypes';
import { formatBytes } from '../../utils/fileUpload';

interface AdminOverviewPanelProps {
  lang: Language;
  overview: AdminOverviewPayload;
  onNavigateTab: (tab: AdminTabId) => void;
  onMarkNotificationsRead: () => void;
}

const AnimatedCounter: React.FC<{ value: number }> = ({ value }) => {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const target = Number.isFinite(value) ? value : 0;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || target === 0) {
      setDisplay(target);
      return;
    }
    const start = performance.now();
    const duration = 520;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(target * eased));
      if (p < 1) raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [value]);

  return <span className="tabular-nums">{display.toLocaleString()}</span>;
};

export const AdminOverviewPanel: React.FC<AdminOverviewPanelProps> = ({
  lang,
  overview,
  onNavigateTab,
  onMarkNotificationsRead,
}) => {
  const ar = lang === 'ar';
  const [activityFilter, setActivityFilter] = useState<'all' | 'requests' | 'auth'>('all');

  const stats = useMemo(() => {
    const allSite = overview.siteRequests || [];
    const totalRequests = allSite.length;
    const pendingRequests = allSite.filter((r) =>
      ['new', 'pending_review', 'pending'].includes(r.status)
    ).length;
    const approvedRequests = allSite.filter((r) =>
      ['approved', 'in_progress', 'in_review', 'confirmed'].includes(r.status)
    ).length;
    const completedRequests = allSite.filter((r) => r.status === 'completed').length;
    const archivedOrRejected = Math.max(
      0,
      totalRequests - pendingRequests - approvedRequests - completedRequests
    );

    const byTypeMap = new Map<string, number>();
    for (const r of allSite) {
      byTypeMap.set(r.requestType, (byTypeMap.get(r.requestType) || 0) + 1);
    }

    const typeLabels: Record<string, { ar: string; en: string; color: string }> = {
      service_request: { ar: 'طلبات الخدمات', en: 'Service Requests', color: '#3B82F6' },
      quote_request: { ar: 'عروض الأسعار', en: 'Quote Requests', color: '#6366F1' },
      paid_service: { ar: 'خدمات مدفوعة', en: 'Paid Services', color: '#0EA5E9' },
      course_purchase: { ar: 'تسجيل الدورات', en: 'Course Enrollments', color: '#10B981' },
      contact_message: { ar: 'رسائل التواصل', en: 'Contact Messages', color: '#06B6D4' },
      partnership: { ar: 'طلبات الشراكة', en: 'Partnerships', color: '#8B5CF6' },
      recruitment: { ar: 'طلبات التوظيف', en: 'Team Applications', color: '#F59E0B' },
      other: { ar: 'طلبات أخرى', en: 'Other Requests', color: '#64748B' },
    };

    const byType = Array.from(byTypeMap.entries())
      .map(([key, count]) => ({
        key,
        count,
        label: ar ? typeLabels[key]?.ar || key : typeLabels[key]?.en || key,
        color: typeLabels[key]?.color || '#64748B',
      }))
      .sort((a, b) => b.count - a.count);

    const topPages = Object.entries(overview.analytics.pageViews || {})
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    const maxPageViews = Math.max(1, ...topPages.map(([, v]) => v));

    return {
      totalRequests,
      pendingRequests,
      approvedRequests,
      completedRequests,
      archivedOrRejected,
      totalCustomers: (overview.clients || []).length,
      courseRegistrations: (overview.courseEnrollments || []).length,
      serviceRequests: (overview.serviceRequests || []).length,
      teamApplications: (overview.recruitmentApplications || []).length,
      totalViews: overview.analytics.totalSiteViews || 0,
      activePush: (overview.pushSubscriptions || []).filter((s) => s.status === 'active').length,
      byType,
      topPages,
      maxPageViews,
    };
  }, [overview, ar]);

  const kpiCards: Array<{
    id: string;
    label: string;
    value: number;
    icon: React.FC<{ className?: string }>;
    tone: string;
    target: AdminTabId;
  }> = [
    {
      id: 'total_requests',
      label: ar ? 'إجمالي طلبات الموقع' : 'Total Website Requests',
      value: stats.totalRequests,
      icon: ClipboardList,
      tone: 'from-blue-500/15 to-indigo-500/5 text-blue-600 dark:text-blue-400',
      target: 'unified_requests',
    },
    {
      id: 'pending',
      label: ar ? 'طلبات قيد الانتظار' : 'Pending Requests',
      value: stats.pendingRequests,
      icon: Clock,
      tone: 'from-amber-500/15 to-orange-500/5 text-amber-600 dark:text-amber-400',
      target: 'unified_requests',
    },
    {
      id: 'approved',
      label: ar ? 'قيد التنفيذ / معتمدة' : 'Approved / Active',
      value: stats.approvedRequests,
      icon: TrendingUp,
      tone: 'from-cyan-500/15 to-blue-500/5 text-cyan-600 dark:text-cyan-400',
      target: 'unified_requests',
    },
    {
      id: 'completed',
      label: ar ? 'الطلبات المكتملة' : 'Completed Requests',
      value: stats.completedRequests,
      icon: CheckCircle2,
      tone: 'from-emerald-500/15 to-teal-500/5 text-emerald-600 dark:text-emerald-400',
      target: 'unified_requests',
    },
    {
      id: 'customers',
      label: ar ? 'إجمالي العملاء' : 'Total Customers',
      value: stats.totalCustomers,
      icon: UserCheck,
      tone: 'from-indigo-500/15 to-purple-500/5 text-indigo-600 dark:text-indigo-400',
      target: 'clients',
    },
    {
      id: 'courses',
      label: ar ? 'تسجيلات الدورات' : 'Course Registrations',
      value: stats.courseRegistrations,
      icon: GraduationCap,
      tone: 'from-emerald-500/15 to-cyan-500/5 text-emerald-600 dark:text-emerald-400',
      target: 'courses',
    },
    {
      id: 'services',
      label: ar ? 'طلبات الخدمات' : 'Service Requests',
      value: stats.serviceRequests,
      icon: Briefcase,
      tone: 'from-blue-500/15 to-sky-500/5 text-blue-600 dark:text-blue-400',
      target: 'requests',
    },
    {
      id: 'team_apps',
      label: ar ? 'طلبات الانضمام' : 'Team Applications',
      value: stats.teamApplications,
      icon: UserPlus,
      tone: 'from-violet-500/15 to-fuchsia-500/5 text-violet-600 dark:text-violet-400',
      target: 'recruitment',
    },
  ];

  const statusBars = [
    {
      label: ar ? 'قيد الانتظار' : 'Pending',
      count: stats.pendingRequests,
      color: '#F59E0B',
    },
    {
      label: ar ? 'قيد التنفيذ / معتمد' : 'Approved / Active',
      count: stats.approvedRequests,
      color: '#3B82F6',
    },
    {
      label: ar ? 'مكتمل' : 'Completed',
      count: stats.completedRequests,
      color: '#10B981',
    },
    {
      label: ar ? 'مؤرشف / حالات أخرى' : 'Archived / Other',
      count: stats.archivedOrRejected,
      color: '#94A3B8',
    },
  ];

  const filteredLogs = (overview.activityLogs || []).filter((log) => {
    if (activityFilter === 'auth') return log.entityType === 'auth' || log.action.includes('LOGIN') || log.action.includes('LOGOUT');
    if (activityFilter === 'requests') return log.entityType?.includes('request') || log.action.includes('REQUEST');
    return true;
  });

  const denom = Math.max(1, stats.totalRequests);

  return (
    <div className="space-y-6">
      {/* Executive Hero Snapshot */}
      <div className="rounded-3xl border border-white/60 dark:border-white/10 bg-white/80 dark:bg-[#111726]/75 backdrop-blur-xl shadow-[0_12px_40px_rgba(15,23,42,0.06)] dark:shadow-[0_16px_48px_rgba(0,0,0,0.38)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {ar ? 'لوحة البيانات الحية' : 'Live Database Intelligence'}
          </div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            {ar ? 'نظرة تنفيذية شاملة' : 'Executive Platform Snapshot'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="px-4 py-2.5 rounded-2xl bg-slate-100/80 dark:bg-white/[0.06] border border-slate-200/70 dark:border-white/10">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {ar ? 'نشاط الموقع' : 'Website Activity'}
            </div>
            <div className="text-lg font-bold text-slate-950 dark:text-white tabular-nums">
              <AnimatedCounter value={stats.totalViews} />
            </div>
          </div>
          <div className="px-4 py-2.5 rounded-2xl bg-slate-100/80 dark:bg-white/[0.06] border border-slate-200/70 dark:border-white/10">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {ar ? 'مشتركو الإشعارات' : 'Push Subscribers'}
            </div>
            <div className="text-lg font-bold text-[#0F4C81] dark:text-blue-400 tabular-nums">
              <AnimatedCounter value={stats.activePush} />
            </div>
          </div>
        </div>
      </div>

      {/* 8 Real KPI Glass Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.id}
              type="button"
              onClick={() => onNavigateTab(kpi.target)}
              className="group text-start p-5 rounded-3xl border border-white/70 dark:border-white/10 bg-white/80 dark:bg-[#111726]/75 backdrop-blur-xl shadow-[0_8px_28px_rgba(15,23,42,0.04)] hover:shadow-[0_14px_34px_rgba(15,23,42,0.08)] dark:hover:border-white/20 hover:-translate-y-0.5 transition-all"
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span
                  className={`w-10 h-10 rounded-2xl bg-gradient-to-br flex items-center justify-center ${kpi.tone}`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <ArrowUpRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors" />
              </div>
              <div className="font-display text-3xl font-bold text-slate-950 dark:text-white tracking-tight">
                <AnimatedCounter value={kpi.value} />
              </div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                {kpi.label}
              </div>
            </button>
          );
        })}
      </div>

      {/* Interactive Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Status Breakdown */}
        <div className="p-6 rounded-3xl border border-white/70 dark:border-white/10 bg-white/80 dark:bg-[#111726]/75 backdrop-blur-xl shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-950 dark:text-white">
              {ar ? 'توزيع حالات الطلبات' : 'Request Status Distribution'}
            </h3>
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              n = {stats.totalRequests}
            </span>
          </div>

          {/* Stacked visual bar */}
          <div className="h-3 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden flex">
            {statusBars.map((s) =>
              s.count > 0 ? (
                <div
                  key={s.label}
                  className="h-full transition-all duration-500"
                  style={{
                    width: `${(s.count / denom) * 100}%`,
                    backgroundColor: s.color,
                  }}
                />
              ) : null
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            {statusBars.map((s) => {
              const pct = stats.totalRequests > 0 ? Math.round((s.count / denom) * 100) : 0;
              return (
                <div
                  key={s.label}
                  className="p-3 rounded-2xl bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/60 dark:border-white/10 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: s.color }}
                    />
                    <span className="text-xs text-slate-600 dark:text-slate-300 truncate">
                      {s.label}
                    </span>
                  </div>
                  <div className="text-xs font-bold tabular-nums text-slate-950 dark:text-white shrink-0">
                    {s.count}{' '}
                    <span className="text-[10px] font-normal text-slate-400">({pct}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Requests by Type */}
        <div className="p-6 rounded-3xl border border-white/70 dark:border-white/10 bg-white/80 dark:bg-[#111726]/75 backdrop-blur-xl shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-950 dark:text-white">
              {ar ? 'الطلبات حسب النوع' : 'Requests by Category'}
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('unified_requests')}
              className="text-xs font-semibold text-[#0F4C81] dark:text-blue-400 hover:underline"
            >
              {ar ? 'عرض الكل' : 'View All'}
            </button>
          </div>

          {stats.byType.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              {ar ? 'لا توجد طلبات مسجلة حتى الآن.' : 'No requests recorded yet.'}
            </div>
          ) : (
            <div className="space-y-3">
              {stats.byType.slice(0, 6).map((item) => {
                const pct = Math.max(4, Math.round((item.count / denom) * 100));
                return (
                  <div key={item.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {item.label}
                      </span>
                      <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                        {item.count}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct}%`, backgroundColor: item.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions Strip */}
      <div className="flex flex-wrap items-center gap-2.5">
        {[
          { tab: 'unified_requests' as AdminTabId, label: ar ? 'إدارة الطلبات' : 'Manage Requests', icon: Inbox },
          { tab: 'clients' as AdminTabId, label: ar ? 'العملاء CRM' : 'CRM Customers', icon: Users },
          { tab: 'services' as AdminTabId, label: ar ? 'الخدمات' : 'Services', icon: Briefcase },
          { tab: 'courses' as AdminTabId, label: ar ? 'الدورات' : 'Courses', icon: GraduationCap },
          { tab: 'team' as AdminTabId, label: ar ? 'فريق العمل' : 'Team', icon: UserPlus },
          { tab: 'security' as AdminTabId, label: ar ? 'سجل العمليات' : 'Activity Logs', icon: Activity },
        ].map((q) => {
          const Icon = q.icon;
          return (
            <button
              key={q.tab}
              type="button"
              onClick={() => onNavigateTab(q.tab)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/[0.05] hover:bg-slate-950 hover:text-white dark:hover:bg-blue-600 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{q.label}</span>
            </button>
          );
        })}
      </div>

      {/* Notifications + Recent Activity + Page Views */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Notifications & Storage */}
        <div className="xl:col-span-5 space-y-5">
          <div className="p-6 rounded-3xl border border-white/70 dark:border-white/10 bg-white/80 dark:bg-[#111726]/75 backdrop-blur-xl shadow-sm space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 font-bold text-sm text-slate-950 dark:text-white">
                <Bell className="w-4 h-4 text-[#0F4C81] dark:text-blue-400" />
                <span>{ar ? 'التنبيهات المباشرة' : 'Notifications'}</span>
              </span>
              <button
                type="button"
                onClick={onMarkNotificationsRead}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F4C81] dark:text-blue-400 hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>{ar ? 'تحديد كمقروء' : 'Mark Read'}</span>
              </button>
            </div>

            {overview.notifications.length === 0 ? (
              <div className="text-slate-400 py-6 text-center">
                {ar ? 'لا توجد إشعارات جديدة.' : 'No notifications yet.'}
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pe-1">
                {overview.notifications.slice(0, 10).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => n.targetTab && onNavigateTab(n.targetTab as AdminTabId)}
                    className={`w-full text-start p-3 rounded-2xl border transition-colors ${
                      n.isRead
                        ? 'border-slate-100 dark:border-white/5 bg-slate-50/50 dark:bg-white/[0.02] opacity-70'
                        : 'border-blue-500/30 bg-blue-50/70 dark:bg-blue-500/10'
                    }`}
                  >
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {ar ? n.titleAr : n.titleEn}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                      {ar ? n.bodyAr : n.bodyEn}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="p-6 rounded-3xl border border-white/70 dark:border-white/10 bg-white/80 dark:bg-[#111726]/75 backdrop-blur-xl shadow-sm space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-950 dark:text-white">
                <HardDrive className="w-4 h-4 text-[#0F4C81] dark:text-blue-400" />
                <span>{ar ? 'نشاط الصفحات والتخزين' : 'Page Views & Storage'}</span>
              </div>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {formatBytes(overview.storageStats.totalBytes)}
              </span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {ar ? 'عامة:' : 'Public:'} {overview.storageStats.publicCount} ·{' '}
              {ar ? 'خاصة:' : 'Private:'} {overview.storageStats.privateCount}
            </div>
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-white/10">
              {stats.topPages.length === 0 ? (
                <div className="text-slate-400">{ar ? 'لا توجد مشاهدات مسجلة بعد.' : 'No tracked views yet.'}</div>
              ) : (
                stats.topPages.map(([routePath, views]) => (
                  <div key={routePath} className="space-y-1">
                    <div className="flex justify-between font-mono text-[11px]">
                      <span className="truncate text-slate-600 dark:text-slate-300">{routePath}</span>
                      <span className="tabular-nums font-bold text-slate-950 dark:text-white">{views}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#0F4C81] dark:bg-blue-500"
                        style={{ width: `${Math.max(6, Math.round((views / stats.maxPageViews) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Recent Administrative Activity Timeline */}
        <div className="xl:col-span-7 p-6 rounded-3xl border border-white/70 dark:border-white/10 bg-white/80 dark:bg-[#111726]/75 backdrop-blur-xl shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-bold text-sm text-slate-950 dark:text-white">
              <Activity className="w-4 h-4 text-[#0F4C81] dark:text-blue-400" />
              <span>{ar ? 'أحدث العمليات الإدارية' : 'Recent Administrative Actions'}</span>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-full bg-slate-100 dark:bg-white/[0.06] text-[11px]">
              {(
                [
                  { id: 'all', ar: 'الكل', en: 'All' },
                  { id: 'requests', ar: 'الطلبات', en: 'Requests' },
                  { id: 'auth', ar: 'الدخول والأمان', en: 'Auth' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setActivityFilter(opt.id)}
                  className={`px-3 py-1 rounded-full font-medium transition-colors ${
                    activityFilter === opt.id
                      ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {ar ? opt.ar : opt.en}
                </button>
              ))}
            </div>
          </div>

          {filteredLogs.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              {ar ? 'لا توجد عمليات ضمن هذا الفلتر.' : 'No activity matching this filter.'}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pe-1">
              {filteredLogs.slice(0, 14).map((log) => (
                <div
                  key={log.id}
                  className="p-3.5 rounded-2xl border border-slate-100 dark:border-white/[0.06] bg-slate-50/70 dark:bg-white/[0.03] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-white/10 text-slate-800 dark:text-slate-200">
                        {log.action}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 truncate">
                        {log.actorUsername || log.actorEmail}
                      </span>
                    </div>
                    <div className="text-slate-700 dark:text-slate-200 leading-relaxed">
                      {log.details}
                    </div>
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                    {log.timestamp.slice(0, 19).replace('T', ' ')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
