import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Bell,
  Cookie,
  FileSpreadsheet,
  FileText,
  Globe,
  Laptop,
  Mail,
  MapPin,
  Phone,
  Printer,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  ClientAccountPublic,
  ConsentStatus,
  CookieConsentPreferences,
  CrmSegment,
  Language,
  PushSubscriptionRecord,
  ServiceRequestRecord,
  SiteRequestRecord,
  VisitorLogRecord,
  VisitorProfileSummary,
} from '../../types/platform';
import { adminFetch, type AdminPrintTarget } from './adminTypes';
import { exportFilteredClientsToCsv, exportFilteredClientsToExcel } from '../../utils/adminExport';

interface ClientsAdminPanelProps {
  lang: Language;
  token: string;
  initialClients: ClientAccountPublic[];
  serviceRequests: ServiceRequestRecord[];
  siteRequests: SiteRequestRecord[];
  visitorLogs: VisitorLogRecord[];
  visitorProfiles: VisitorProfileSummary[];
  consentRecords: CookieConsentPreferences[];
  pushSubscriptions: PushSubscriptionRecord[];
  onUpdated: (clients: ClientAccountPublic[]) => void;
  showToast: (m: string, t?: 'success' | 'error' | 'info') => void;
  onPrint?: (target: AdminPrintTarget) => void;
}

type VisitorsSubTab = 'visitors' | 'customers' | 'cookies' | 'push';

const SEGMENT_LABELS: Record<CrmSegment, { ar: string; en: string }> = {
  lead: { ar: 'عميل محتمل (Lead)', en: 'Lead' },
  active: { ar: 'عميل نشط', en: 'Active' },
  vip: { ar: 'عميل VIP', en: 'VIP' },
  repeat: { ar: 'عميل متكرر', en: 'Repeat Client' },
  archived: { ar: 'مؤرشف', en: 'Archived' },
};

const CONSENT_STATUS_BADGE: Record<ConsentStatus, { ar: string; en: string; cls: string }> = {
  accepted_all: {
    ar: 'مقبول بالكامل',
    en: 'Accepted All',
    cls: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300',
  },
  rejected_non_essential: {
    ar: 'الضرورية فقط',
    en: 'Essential Only',
    cls: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300',
  },
  customized: {
    ar: 'تخصيص مخصص',
    en: 'Customized',
    cls: 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300',
  },
  withdrawn: {
    ar: 'تم السحب',
    en: 'Withdrawn',
    cls: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300',
  },
};

export const ClientsAdminPanel: React.FC<ClientsAdminPanelProps> = ({
  lang,
  token,
  initialClients,
  serviceRequests,
  siteRequests,
  visitorLogs,
  visitorProfiles,
  consentRecords,
  pushSubscriptions,
  onUpdated,
  showToast,
  onPrint,
}) => {
  const ar = lang === 'ar';
  const [subTab, setSubTab] = useState<VisitorsSubTab>('visitors');
  const [clients, setClients] = useState<ClientAccountPublic[]>(initialClients);
  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState<'all' | CrmSegment>('all');
  const [pushFilter, setPushFilter] = useState<'all' | 'subscribed' | 'unsubscribed'>('all');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [consentFilter, setConsentFilter] = useState<'all' | ConsentStatus>('all');
  const [pushSubStatusFilter, setPushSubStatusFilter] = useState<'all' | 'active' | 'unsubscribed'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(initialClients[0]?.id || null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [editDraft, setEditDraft] = useState({
    fullName: '',
    companyName: '',
    phone: '',
    country: '',
    city: '',
    address: '',
    segment: 'lead' as CrmSegment,
    tagsText: '',
    adminNotes: '',
  });

  useEffect(() => {
    setClients(initialClients);
  }, [initialClients]);

  const countries = useMemo(() => {
    const set = new Set<string>();
    for (const c of clients) {
      if (c.country && c.country.trim()) set.add(c.country.trim());
    }
    return Array.from(set).sort();
  }, [clients]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (segmentFilter !== 'all' && (c.segment || 'lead') !== segmentFilter) return false;
      if (pushFilter === 'subscribed' && !c.pushSubscribed) return false;
      if (pushFilter === 'unsubscribed' && c.pushSubscribed) return false;
      if (countryFilter !== 'all' && (c.country || '') !== countryFilter) return false;
      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        (c.companyName || '').toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.country || '').toLowerCase().includes(q) ||
        (c.city || '').toLowerCase().includes(q) ||
        (c.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [clients, countryFilter, pushFilter, search, segmentFilter]);

  const selected = useMemo(
    () => filteredClients.find((c) => c.id === selectedId) || filteredClients[0] || null,
    [filteredClients, selectedId]
  );

  useEffect(() => {
    if (!selected) return;
    setEditDraft({
      fullName: selected.fullName || '',
      companyName: selected.companyName || '',
      phone: selected.phone || '',
      country: selected.country || '',
      city: selected.city || '',
      address: selected.address || '',
      segment: selected.segment || 'lead',
      tagsText: (selected.tags || []).join(', '),
      adminNotes: selected.adminNotes || '',
    });
  }, [selected]);

  const selectedSiteRequests = useMemo(() => {
    if (!selected) return [];
    const emailLower = selected.email.toLowerCase();
    return siteRequests.filter(
      (r) => r.clientId === selected.id || (r.contactInfo?.email || '').toLowerCase() === emailLower
    );
  }, [selected, siteRequests]);

  const selectedLegacyRequests = useMemo(() => {
    if (!selected) return [];
    const emailLower = selected.email.toLowerCase();
    return serviceRequests.filter(
      (r) => r.clientId === selected.id || r.customer.email.toLowerCase() === emailLower
    );
  }, [selected, serviceRequests]);

  const selectedVisits = useMemo(() => {
    if (!selected) return [];
    return visitorLogs.filter((v) => v.clientId === selected.id);
  }, [selected, visitorLogs]);

  const selectedPushSubs = useMemo(() => {
    if (!selected) return [];
    const emailLower = selected.email.toLowerCase();
    return pushSubscriptions.filter(
      (p) => p.clientId === selected.id || (p.email || '').toLowerCase() === emailLower
    );
  }, [pushSubscriptions, selected]);

  // Sub-section 1: Real Visitor Analytics computed strictly from DB/Supabase records
  const visitorStats = useMemo(() => {
    const totalVisitors = visitorProfiles.length;
    const newVisitors = visitorProfiles.filter((v) => (v.visitCount || 1) <= 1).length;
    const returningVisitors = visitorProfiles.filter((v) => (v.visitCount || 1) > 1).length;
    const totalVisits = visitorLogs.length;

    const deviceCounts: Record<string, number> = {};
    const sourceCounts: Record<string, number> = {};
    for (const v of visitorProfiles) {
      const dev = v.deviceType || 'unknown';
      deviceCounts[dev] = (deviceCounts[dev] || 0) + 1;
      const src = v.trafficSource || 'direct';
      sourceCounts[src] = (sourceCounts[src] || 0) + 1;
    }

    const dailyMap: Record<string, { visits: number; visitors: Set<string> }> = {};
    for (const log of visitorLogs) {
      const day = (log.visitedAt || '').slice(0, 10) || 'unknown';
      if (!dailyMap[day]) dailyMap[day] = { visits: 0, visitors: new Set() };
      dailyMap[day].visits += 1;
      if (log.visitorId) dailyMap[day].visitors.add(log.visitorId);
    }
    const visitsByDay = Object.entries(dailyMap)
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 14)
      .map(([day, val]) => ({ day, visits: val.visits, uniqueVisitors: val.visitors.size }));

    return {
      totalVisitors,
      newVisitors,
      returningVisitors,
      totalVisits,
      deviceCounts,
      sourceCounts,
      visitsByDay,
    };
  }, [visitorLogs, visitorProfiles]);

  // Sub-section 3: Cookie Consent Logs
  const filteredConsents = useMemo(() => {
    return consentRecords.filter((rec) => {
      const st = rec.consentStatus || 'customized';
      return consentFilter === 'all' || st === consentFilter;
    });
  }, [consentFilter, consentRecords]);

  // Sub-section 4: Push Subscriptions
  const filteredPushSubs = useMemo(() => {
    return pushSubscriptions.filter((sub) => {
      return pushSubStatusFilter === 'all' || sub.status === pushSubStatusFilter;
    });
  }, [pushSubStatusFilter, pushSubscriptions]);

  const patchClient = async (id: string, patch: Record<string, unknown>) => {
    setSaving(true);
    try {
      const updated = await adminFetch<ClientAccountPublic>(`/api/admin/clients/${id}`, token, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      const next = clients.map((c) => (c.id === id ? updated : c));
      setClients(next);
      onUpdated(next);
      showToast(ar ? 'تم تحديث ملف العميل في نظام CRM.' : 'CRM client record updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEditDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const tags = editDraft.tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await patchClient(selected.id, {
      fullName: editDraft.fullName,
      companyName: editDraft.companyName,
      phone: editDraft.phone,
      country: editDraft.country,
      city: editDraft.city,
      address: editDraft.address,
      segment: editDraft.segment,
      tags,
      adminNotes: editDraft.adminNotes,
    });
  };

  const wipeLocation = async (id: string) => {
    setSaving(true);
    try {
      const updated = await adminFetch<ClientAccountPublic>(`/api/admin/clients/${id}/location`, token, {
        method: 'DELETE',
      });
      const next = clients.map((c) => (c.id === id ? updated : c));
      setClients(next);
      onUpdated(next);
      showToast(ar ? 'تم مسح الموقع الجغرافي المخزن.' : 'Stored approximate location wiped.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to wipe location.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const deleteClient = async (id: string) => {
    try {
      await adminFetch(`/api/admin/clients/${id}`, token, { method: 'DELETE' });
      const next = clients.filter((c) => c.id !== id);
      setClients(next);
      onUpdated(next);
      setConfirmDeleteId(null);
      if (selectedId === id) setSelectedId(next[0]?.id || null);
      showToast(ar ? 'تم حذف سجل العميل.' : 'Client deleted.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const clientEmailById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of clients) map.set(c.id, c.email);
    return map;
  }, [clients]);

  const subTabs: Array<{ id: VisitorsSubTab; ar: string; en: string; count: number; icon: React.FC<{ className?: string }> }> = [
    { id: 'visitors', ar: 'أولاً: إحصائيات الزوار', en: '1. Visitor Analytics', count: visitorProfiles.length, icon: BarChart3 },
    { id: 'customers', ar: 'ثانياً: بيانات العملاء', en: '2. Customers CRM', count: clients.length, icon: Users },
    { id: 'cookies', ar: 'ثالثاً: سجل موافقات Cookies', en: '3. Cookie Consents', count: consentRecords.length, icon: Cookie },
    { id: 'push', ar: 'رابعاً: اشتراكات الإشعارات', en: '4. Push Subscriptions', count: pushSubscriptions.length, icon: Bell },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-950 dark:text-white">
            {ar ? 'بيانات الزوار والعملاء' : 'Visitors & Customers Data'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {ar
              ? 'إحصائيات الزوار الحقيقية، سجل العملاء الموحد عبر النماذج، سجل موافقات الكوكيز، واشتراكات الإشعارات المستقلة.'
              : 'Live visitor analytics, form-linked CRM customers, cookie consent ledger, and push notification subscriptions.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              exportFilteredClientsToExcel(filteredClients, lang).catch((e) =>
                showToast(e instanceof Error ? e.message : 'Export failed.', 'error')
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{ar ? 'تحميل إكسل' : 'Excel'}</span>
          </button>
          <button
            type="button"
            onClick={() => exportFilteredClientsToCsv(filteredClients, lang)}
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
                  kind: 'filtered_clients',
                  clients: filteredClients,
                  filterLabel: segmentFilter,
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

      {/* 4 Sub-section Tabs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
        {subTabs.map((tItem) => {
          const Icon = tItem.icon;
          const active = subTab === tItem.id;
          return (
            <button
              key={tItem.id}
              type="button"
              onClick={() => setSubTab(tItem.id)}
              className={`flex items-center justify-between gap-2 p-3 rounded-xl border font-semibold transition-colors ${
                active
                  ? 'bg-[#0A0F1A] dark:bg-blue-600 text-white border-transparent'
                  : 'bg-white dark:bg-[#111726] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900'
              }`}
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{ar ? tItem.ar : tItem.en}</span>
              </span>
              <span className="font-mono tabular-nums px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10 text-[11px]">
                {tItem.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* ===================================================================== */}
      {/* 1. VISITOR ANALYTICS SUB-TAB                                          */}
      {/* ===================================================================== */}
      {subTab === 'visitors' && (
        <div className="space-y-5 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]">
              <div className="text-slate-500">{ar ? 'إجمالي الزوار المسجلين' : 'Registered Visitors'}</div>
              <div className="text-2xl font-bold mt-1 tabular-nums">{visitorStats.totalVisitors}</div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]">
              <div className="text-slate-500">{ar ? 'الزوار الجدد (زيارة واحدة)' : 'New Visitors'}</div>
              <div className="text-2xl font-bold mt-1 tabular-nums text-emerald-600">{visitorStats.newVisitors}</div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]">
              <div className="text-slate-500">{ar ? 'الزوار العائدون' : 'Returning Visitors'}</div>
              <div className="text-2xl font-bold mt-1 tabular-nums text-[#0F4C81] dark:text-blue-400">
                {visitorStats.returningVisitors}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]">
              <div className="text-slate-500">{ar ? 'إجمالي الزيارات (بموافقة)' : 'Consented Visits'}</div>
              <div className="text-2xl font-bold mt-1 tabular-nums">{visitorStats.totalVisits}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Device Breakdown */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-2">
              <div className="font-bold text-sm text-slate-950 dark:text-white">
                {ar ? 'توزيع الأجهزة' : 'Device Breakdown'}
              </div>
              {Object.keys(visitorStats.deviceCounts).length === 0 ? (
                <div className="text-slate-400">{ar ? 'لا توجد بيانات أجهزة مسجلة بعد.' : 'No device records yet.'}</div>
              ) : (
                <div className="space-y-1.5">
                  {Object.entries(visitorStats.deviceCounts).map(([dev, cnt]) => (
                    <div key={dev} className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800 last:border-0">
                      <span className="capitalize font-medium">{dev}</span>
                      <span className="font-mono font-bold tabular-nums">{cnt}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Traffic Sources */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-2">
              <div className="font-bold text-sm text-slate-950 dark:text-white">
                {ar ? 'مصادر الوصول' : 'Traffic Sources'}
              </div>
              {Object.keys(visitorStats.sourceCounts).length === 0 ? (
                <div className="text-slate-400">{ar ? 'لا توجد مصادر وصول مسجلة بعد.' : 'No traffic sources logged yet.'}</div>
              ) : (
                <div className="space-y-1.5">
                  {Object.entries(visitorStats.sourceCounts).map(([src, cnt]) => (
                    <div key={src} className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800 last:border-0">
                      <span className="truncate font-mono">{src}</span>
                      <span className="font-mono font-bold tabular-nums">{cnt}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Visits by Day */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-2">
              <div className="font-bold text-sm text-slate-950 dark:text-white">
                {ar ? 'الزيارات حسب اليوم' : 'Visits by Day'}
              </div>
              {visitorStats.visitsByDay.length === 0 ? (
                <div className="text-slate-400">{ar ? 'لا توجد زيارات مسجلة بموافقة التحليلات.' : 'No analytics-consented visits yet.'}</div>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {visitorStats.visitsByDay.map((row) => (
                    <div key={row.day} className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800 last:border-0">
                      <span className="font-mono">{row.day}</span>
                      <span className="font-mono tabular-nums">
                        <strong>{row.visits}</strong> {ar ? 'زيارة' : 'visits'} ({row.uniqueVisitors} {ar ? 'زائر' : 'uniq'})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Visitor Profiles Table */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 font-bold text-sm">
              {ar ? 'ملفات الزوار المسجلين (بموافقة صريحة)' : 'Registered Visitor Profiles'}
            </div>
            {visitorProfiles.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                {ar ? 'لا توجد سجلات زوار في قاعدة البيانات بعد.' : 'No visitor profiles stored in database yet.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-start text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500">
                    <tr>
                      <th className="py-2.5 px-3 text-start">{ar ? 'معرف الزائر' : 'Visitor ID'}</th>
                      <th className="py-2.5 px-3 text-start">{ar ? 'البريد (عند التقديم)' : 'Email (Form-Linked)'}</th>
                      <th className="py-2.5 px-3 text-start">{ar ? 'الجهاز والنظام' : 'Device / OS / Browser'}</th>
                      <th className="py-2.5 px-3 text-start">{ar ? 'المصدر والدولة' : 'Source & Geo'}</th>
                      <th className="py-2.5 px-3 text-start">{ar ? 'الزيارات' : 'Visits'}</th>
                      <th className="py-2.5 px-3 text-start">{ar ? 'أول / آخر زيارة' : 'First / Last Visit'}</th>
                      <th className="py-2.5 px-3 text-start">{ar ? 'حالة الموافقة' : 'Consent'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {visitorProfiles.map((vp) => {
                      const badge = CONSENT_STATUS_BADGE[vp.consentStatus || 'rejected_non_essential'];
                      return (
                        <tr key={vp.visitorId} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                          <td className="py-2.5 px-3 font-mono text-[11px]">{vp.visitorId}</td>
                          <td className="py-2.5 px-3" dir="ltr">
                            {vp.email || <span className="text-slate-400">—</span>}
                          </td>
                          <td className="py-2.5 px-3">
                            {[vp.deviceType, vp.osName, vp.browserName].filter(Boolean).join(' · ') || '—'}
                          </td>
                          <td className="py-2.5 px-3">
                            {vp.trafficSource || 'direct'}
                            {(vp.city || vp.country) ? ` · ${[vp.city, vp.country].filter(Boolean).join(', ')}` : ''}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold tabular-nums">{vp.visitCount || 1}</td>
                          <td className="py-2.5 px-3 font-mono text-[11px]">
                            {(vp.firstVisitAt || '').slice(0, 10)} → {(vp.lastVisitAt || '').slice(0, 10)}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`px-2 py-0.5 rounded font-semibold ${badge.cls}`}>
                              {ar ? badge.ar : badge.en}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 2. CUSTOMERS CRM SUB-TAB                                              */}
      {/* ===================================================================== */}
      {subTab === 'customers' && (
        <div className="space-y-4">
          {/* Search & Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  ar
                    ? 'بحث بالاسم، الشركة، البريد، الهاتف، المدينة أو الوسوم...'
                    : 'Search name, company, email, phone, city, tags...'
                }
                className="w-full ps-9 pe-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]"
              />
            </div>
            <select
              value={segmentFilter}
              onChange={(e) => setSegmentFilter(e.target.value as 'all' | CrmSegment)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]"
            >
              <option value="all">{ar ? 'كل التصنيفات' : 'All Segments'}</option>
              {(Object.keys(SEGMENT_LABELS) as CrmSegment[]).map((s) => (
                <option key={s} value={s}>
                  {ar ? SEGMENT_LABELS[s].ar : SEGMENT_LABELS[s].en}
                </option>
              ))}
            </select>
            <select
              value={pushFilter}
              onChange={(e) => setPushFilter(e.target.value as typeof pushFilter)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]"
            >
              <option value="all">{ar ? 'الإشعارات: الكل' : 'Push: All'}</option>
              <option value="subscribed">{ar ? 'مشترك بالإشعارات' : 'Push Subscribed'}</option>
              <option value="unsubscribed">{ar ? 'غير مشترك' : 'Not Subscribed'}</option>
            </select>
            <select
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]"
            >
              <option value="all">{ar ? 'كل الدول' : 'All Countries'}</option>
              {countries.map((co) => (
                <option key={co} value={co}>
                  {co}
                </option>
              ))}
            </select>
          </div>

          {filteredClients.length === 0 ? (
            <div className="p-10 text-center rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500 bg-white dark:bg-[#111726]">
              {ar ? 'لا يوجد عملاء مسجلون بعد. يُنشأ سجل العميل تلقائياً عند إرسال أي طلب عبر الموقع.' : 'No CRM customer records found.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Client List */}
              <div className="lg:col-span-5 space-y-2.5 max-h-[780px] overflow-y-auto">
                {filteredClients.map((c) => {
                  const reqCount = siteRequests.filter(
                    (r) => r.clientId === c.id || (r.contactInfo?.email || '').toLowerCase() === c.email.toLowerCase()
                  ).length;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(c.id);
                        setConfirmDeleteId(null);
                      }}
                      className={`w-full text-start p-4 rounded-xl border transition-colors ${
                        selected?.id === c.id
                          ? 'border-[#0F4C81] dark:border-blue-500 bg-[#0F4C81]/5 dark:bg-blue-500/10'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] hover:bg-slate-50 dark:hover:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-slate-950 dark:text-white truncate">
                            {c.fullName}
                            {c.companyName ? ` · ${c.companyName}` : ''}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate" dir="ltr">
                            {c.email}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                            {[c.phone, c.city, c.country].filter(Boolean).join(' · ') || '—'}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0 text-[10px]">
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold">
                            {ar ? SEGMENT_LABELS[c.segment || 'lead'].ar : SEGMENT_LABELS[c.segment || 'lead'].en}
                          </span>
                          <span className="text-slate-500 tabular-nums font-mono">
                            {reqCount} {ar ? 'طلب' : 'req'}
                          </span>
                          <span className="text-slate-400 font-mono">
                            {(c.lastVisitAt || c.createdAt).slice(0, 10)}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Selected CRM Dossier */}
              {selected && (
                <div className="lg:col-span-7 p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-5 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-bold text-slate-950 dark:text-white">{selected.fullName}</h3>
                        {selected.emailVerified ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{ar ? 'موثق' : 'Verified'}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-semibold">
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>{ar ? 'بريد مرسل عبر نموذج' : 'Form Lead'}</span>
                          </span>
                        )}
                        {selected.pushSubscribed && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold">
                            <Bell className="w-3.5 h-3.5" />
                            <span>{ar ? 'مشترك بالإشعارات' : 'Push Active'}</span>
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                        {selected.id} · {selected.email}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {confirmDeleteId === selected.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => deleteClient(selected.id)}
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
                          title={ar ? 'حذف العميل' : 'Delete Client'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Technical & Attribution Metadata */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 space-y-1">
                      <div className="text-slate-400 flex items-center gap-1">
                        <Laptop className="w-3.5 h-3.5" />
                        <span>{ar ? 'الجهاز والنظام والمتصفح' : 'Device / OS / Browser'}</span>
                      </div>
                      <div className="font-semibold">
                        {[selected.deviceType, selected.osName, selected.browserName].filter(Boolean).join(' · ') || '—'}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 space-y-1">
                      <div className="text-slate-400 flex items-center gap-1">
                        <Globe className="w-3.5 h-3.5" />
                        <span>{ar ? 'مصدر الوصول وآخر تواصل' : 'Traffic Source & Last Contact'}</span>
                      </div>
                      <div className="font-semibold">
                        {selected.trafficSource || '—'} ·{' '}
                        {selected.lastVisitAt ? selected.lastVisitAt.slice(0, 10) : selected.createdAt.slice(0, 10)}
                      </div>
                    </div>
                    <div className="sm:col-span-2 p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-slate-400 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          <span>{ar ? 'الموقع الجغرافي التقريبي (بموافقة)' : 'Approximate Location (Opt-In)'}</span>
                        </div>
                        <div className="font-semibold mt-0.5">
                          {selected.approximateLocation
                            ? selected.approximateLocation.label ||
                              `${selected.approximateLocation.lat}, ${selected.approximateLocation.lng}`
                            : ar
                            ? 'غير مسجل'
                            : 'Not stored'}
                        </div>
                      </div>
                      {selected.approximateLocation && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => wipeLocation(selected.id)}
                          className="px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 font-semibold"
                        >
                          {ar ? 'مسح الموقع' : 'Wipe Location'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Editable CRM Details Form */}
                  <form onSubmit={handleSaveEditDraft} className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {ar ? 'تعديل بيانات وتصنيف العميل' : 'Edit CRM Profile & Classification'}
                      </div>
                      <button
                        type="submit"
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white font-semibold"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{saving ? '...' : ar ? 'حفظ التعديل' : 'Save CRM'}</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        placeholder={ar ? 'الاسم الكامل' : 'Full Name'}
                        value={editDraft.fullName}
                        onChange={(e) => setEditDraft((d) => ({ ...d, fullName: e.target.value }))}
                        className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <input
                        placeholder={ar ? 'الشركة / الجهة' : 'Company'}
                        value={editDraft.companyName}
                        onChange={(e) => setEditDraft((d) => ({ ...d, companyName: e.target.value }))}
                        className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <input
                        dir="ltr"
                        placeholder={ar ? 'الهاتف' : 'Phone'}
                        value={editDraft.phone}
                        onChange={(e) => setEditDraft((d) => ({ ...d, phone: e.target.value }))}
                        className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <select
                        value={editDraft.segment}
                        onChange={(e) => setEditDraft((d) => ({ ...d, segment: e.target.value as CrmSegment }))}
                        className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        {(Object.keys(SEGMENT_LABELS) as CrmSegment[]).map((s) => (
                          <option key={s} value={s}>
                            {ar ? SEGMENT_LABELS[s].ar : SEGMENT_LABELS[s].en}
                          </option>
                        ))}
                      </select>
                      <input
                        placeholder={ar ? 'الدولة' : 'Country'}
                        value={editDraft.country}
                        onChange={(e) => setEditDraft((d) => ({ ...d, country: e.target.value }))}
                        className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <input
                        placeholder={ar ? 'المدينة' : 'City'}
                        value={editDraft.city}
                        onChange={(e) => setEditDraft((d) => ({ ...d, city: e.target.value }))}
                        className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <input
                        placeholder={ar ? 'وسوم مفصولة بفاصلة' : 'Tags (comma separated)'}
                        value={editDraft.tagsText}
                        onChange={(e) => setEditDraft((d) => ({ ...d, tagsText: e.target.value }))}
                        className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <textarea
                        rows={2}
                        placeholder={ar ? 'ملاحظات الإدارة على العميل' : 'Internal Admin Notes'}
                        value={editDraft.adminNotes}
                        onChange={(e) => setEditDraft((d) => ({ ...d, adminNotes: e.target.value }))}
                        className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                    </div>
                  </form>

                  <div className="flex flex-wrap gap-3 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5" />
                      <span>{selected.email}</span>
                    </span>
                    {selected.phone && (
                      <span className="inline-flex items-center gap-1" dir="ltr">
                        <Phone className="w-3.5 h-3.5" />
                        <span>{selected.phone}</span>
                      </span>
                    )}
                    {selected.firstVisitAt && (
                      <span>
                        {ar ? 'أول زيارة:' : 'First Visit:'} {selected.firstVisitAt.slice(0, 10)}
                      </span>
                    )}
                  </div>

                  {/* Linked Requests */}
                  <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="font-bold text-slate-800 dark:text-slate-200">
                      {ar
                        ? `سجل الطلبات والمعاملات (${selectedSiteRequests.length})`
                        : `Linked Requests (${selectedSiteRequests.length})`}
                    </div>
                    {selectedSiteRequests.length === 0 && selectedLegacyRequests.length === 0 ? (
                      <p className="text-slate-400">
                        {ar ? 'لا توجد طلبات مسجلة لهذا العميل بعد.' : 'No requests submitted yet.'}
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-52 overflow-y-auto">
                        {selectedSiteRequests.map((req) => (
                          <div
                            key={req.id}
                            className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div>
                              <div className="font-mono text-[10px] text-[#0F4C81] dark:text-blue-400">
                                {req.requestNumber} · {req.requestType}
                              </div>
                              <div className="font-bold text-slate-900 dark:text-white">{req.title}</div>
                              <div className="text-[11px] text-slate-500">{req.createdAt.slice(0, 10)}</div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold uppercase text-[10px]">
                                {req.status}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {(selectedPushSubs.length > 0 || selectedVisits.length > 0) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                      {selectedPushSubs.length > 0 && (
                        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/50 space-y-1">
                          <div className="font-bold">{ar ? 'اشتراكات الإشعارات المرتبطة' : 'Push Subscriptions'}</div>
                          {selectedPushSubs.map((sub) => (
                            <div key={sub.id} className="text-[11px] text-slate-600 dark:text-slate-300">
                              {sub.status} · {sub.deviceType}
                            </div>
                          ))}
                        </div>
                      )}
                      {selectedVisits.length > 0 && (
                        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/50 space-y-1">
                          <div className="font-bold">
                            {ar ? `الزيارات المسجلة (${selectedVisits.length})` : `Logged Visits (${selectedVisits.length})`}
                          </div>
                          <div className="space-y-1 max-h-24 overflow-y-auto text-[11px]">
                            {selectedVisits.slice(0, 8).map((v) => (
                              <div key={v.id} className="flex justify-between gap-2 text-slate-600 dark:text-slate-300">
                                <span className="font-mono truncate">{v.pagePath}</span>
                                <span>{v.visitedAt.slice(0, 10)}</span>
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
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* 3. COOKIE CONSENTS LEDGER SUB-TAB                                     */}
      {/* ===================================================================== */}
      {subTab === 'cookies' && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', ar: 'الكل', en: 'All' },
                  { id: 'accepted_all', ar: 'مقبول بالكامل', en: 'Accepted All' },
                  { id: 'customized', ar: 'تخصيص مخصص', en: 'Customized' },
                  { id: 'rejected_non_essential', ar: 'الضرورية فقط', en: 'Essential Only' },
                  { id: 'withdrawn', ar: 'تم السحب', en: 'Withdrawn' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setConsentFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg border font-semibold ${
                    consentFilter === f.id
                      ? 'bg-[#0A0F1A] dark:bg-blue-600 text-white border-transparent'
                      : 'bg-white dark:bg-[#111726] border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {ar ? f.ar : f.en}
                </button>
              ))}
            </div>
            <span className="text-slate-500 font-mono">{filteredConsents.length} records</span>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] overflow-hidden">
            {filteredConsents.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                {ar ? 'لا توجد سجلات موافقة كوكيز مسجلة بعد.' : 'No cookie consent records logged yet.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-start">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500">
                    <tr>
                      <th className="py-2.5 px-3 text-start">{ar ? 'معرف الزائر' : 'Visitor ID'}</th>
                      <th className="py-2.5 px-3 text-start">{ar ? 'البريد (إن وُجد)' : 'Linked Email'}</th>
                      <th className="py-2.5 px-3 text-start">{ar ? 'حالة الموافقة' : 'Status'}</th>
                      <th className="py-2.5 px-3 text-start">{ar ? 'الفئات المقبولة' : 'Accepted Categories'}</th>
                      <th className="py-2.5 px-3 text-start">{ar ? 'الفئات المرفوضة' : 'Rejected Categories'}</th>
                      <th className="py-2.5 px-3 text-start">{ar ? 'تاريخ الموافقة' : 'Consented At'}</th>
                      <th className="py-2.5 px-3 text-start">{ar ? 'آخر تحديث' : 'Last Updated'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredConsents.map((rec) => {
                      const status =
                        rec.consentStatus ||
                        (rec.analytics && rec.preferences && rec.notifications_marketing
                          ? 'accepted_all'
                          : !rec.analytics && !rec.preferences && !rec.notifications_marketing
                          ? 'rejected_non_essential'
                          : 'customized');
                      const badge = CONSENT_STATUS_BADGE[status];
                      const accepted: string[] = [ar ? 'الضرورية' : 'Essential'];
                      const rejected: string[] = [];
                      if (rec.analytics) accepted.push(ar ? 'التحليلات' : 'Analytics');
                      else rejected.push(ar ? 'التحليلات' : 'Analytics');
                      if (rec.preferences) accepted.push(ar ? 'التفضيلات' : 'Preferences');
                      else rejected.push(ar ? 'التفضيلات' : 'Preferences');
                      if (rec.notifications_marketing) accepted.push(ar ? 'التسويق' : 'Marketing');
                      else rejected.push(ar ? 'التسويق' : 'Marketing');

                      const linkedEmail =
                        rec.email || (rec.customerId ? clientEmailById.get(rec.customerId) : undefined);

                      return (
                        <tr key={rec.visitorId} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                          <td className="py-2.5 px-3 font-mono text-[11px]">{rec.visitorId}</td>
                          <td className="py-2.5 px-3" dir="ltr">
                            {linkedEmail || <span className="text-slate-400">—</span>}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`px-2 py-0.5 rounded font-semibold ${badge.cls}`}>
                              {ar ? badge.ar : badge.en}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-emerald-700 dark:text-emerald-400 font-medium">
                            {accepted.join('، ')}
                          </td>
                          <td className="py-2.5 px-3 text-slate-500">
                            {rejected.length > 0 ? rejected.join('، ') : '—'}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px]">
                            {(rec.consentedAt || rec.updatedAt || '').slice(0, 19).replace('T', ' ')}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px]">
                            {(rec.updatedAt || '').slice(0, 19).replace('T', ' ')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 4. PUSH SUBSCRIPTIONS SUB-TAB                                         */}
      {/* ===================================================================== */}
      {subTab === 'push' && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', ar: 'الكل', en: 'All' },
                  { id: 'active', ar: 'نشط', en: 'Active' },
                  { id: 'unsubscribed', ar: 'ملغي الاشتراك', en: 'Unsubscribed' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setPushSubStatusFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg border font-semibold ${
                    pushSubStatusFilter === f.id
                      ? 'bg-[#0A0F1A] dark:bg-blue-600 text-white border-transparent'
                      : 'bg-white dark:bg-[#111726] border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {ar ? f.ar : f.en}
                </button>
              ))}
            </div>
            <span className="text-slate-500 font-mono">{filteredPushSubs.length} subscriptions</span>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] overflow-hidden">
            {filteredPushSubs.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                {ar ? 'لا توجد اشتراكات إشعارات مسجلة بعد.' : 'No browser push notification subscriptions yet.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-start">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500">
                    <tr>
                      <th className="py-2.5 px-3 text-start">{ar ? 'معرف الاشتراك' : 'Subscription ID'}</th>
                      <th className="py-2.5 px-3 text-start">{ar ? 'البريد / الزائر' : 'Email / Visitor'}</th>
                      <th className="py-2.5 px-3 text-start">{ar ? 'الجهاز والنظام' : 'Device & OS'}</th>
                      <th className="py-2.5 px-3 text-start">{ar ? 'الحالة' : 'Status'}</th>
                      <th className="py-2.5 px-3 text-start">{ar ? 'فئات الإشعارات المسموحة' : 'Allowed Categories'}</th>
                      <th className="py-2.5 px-3 text-start">{ar ? 'تاريخ الاشتراك' : 'Subscribed At'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredPushSubs.map((sub) => {
                      const allowedCats: string[] = [];
                      if (sub.preferences?.orderStatus) allowedCats.push(ar ? 'حالة الطلب' : 'Order Status');
                      if (sub.preferences?.bookingConfirmations) allowedCats.push(ar ? 'تأكيد الحجز' : 'Bookings');
                      if (sub.preferences?.serviceUpdates) allowedCats.push(ar ? 'تحديثات الخدمة' : 'Service Updates');
                      if (sub.preferences?.orderCompletion) allowedCats.push(ar ? 'الاكتمال' : 'Completion');
                      if (sub.preferences?.offersAndUpdates) allowedCats.push(ar ? 'العروض التسويقية' : 'Offers');

                      return (
                        <tr key={sub.subscriptionId} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                          <td className="py-2.5 px-3 font-mono text-[11px]">{sub.subscriptionId}</td>
                          <td className="py-2.5 px-3" dir="ltr">
                            {sub.email || sub.visitorId || '—'}
                          </td>
                          <td className="py-2.5 px-3">
                            {[sub.deviceType, sub.osName, sub.browserName].filter(Boolean).join(' · ') || '—'}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded font-semibold ${
                                sub.status === 'active'
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              {sub.status === 'active' ? (ar ? 'نشط' : 'Active') : ar ? 'متوقف' : 'Unsubscribed'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            {allowedCats.length > 0 ? allowedCats.join('، ') : '—'}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px]">
                            {(sub.subscribedAt || '').slice(0, 19).replace('T', ' ')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
