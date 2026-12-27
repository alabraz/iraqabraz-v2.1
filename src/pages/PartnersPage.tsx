import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Building2,
  Calendar,
  FolderKanban,
  Handshake,
  Search,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { RevealSection, StaggerCard, StaggerGrid } from '../components/MotionPrimitives';
import { GlassPillSelect } from '../components/ui/GlassPillSelect';
import { applyPageSeo } from '../utils/seo';
import { computePortfolioStats, sanitizeExternalHref } from '../utils/portfolioMath';
import { RELATIONSHIP_STATUS_LABELS, RELATIONSHIP_TYPE_LABELS } from '../utils/portfolioLabels';
import type { ClientRelationshipStatus, ClientRelationshipType } from '../types/platform';

export const PartnersPage: React.FC = () => {
  const { lang, data, navigate } = usePlatform();
  const ar = lang === 'ar';
  const ArrowIcon = ar ? ArrowLeft : ArrowRight;

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  useEffect(() => {
    applyPageSeo({
      title: ar
        ? 'شركاؤنا وعملاؤنا | الأبرز ABRAZ'
        : 'Our Partners & Clients | ABRAZ',
      description: ar
        ? 'سجل الشركات والمكاتب والجهات التي تتعاون مع الأبرز ABRAZ في مشاريع التحول الرقمي والأنظمة والهويات البصرية.'
        : 'Directory of companies, offices, and organizations collaborating with ABRAZ across digital transformation, systems, and brand identity.',
      type: 'website',
    });
  }, [ar]);

  const clients = useMemo(
    () => (data?.portfolioClients || []).filter((c) => c.isPublic && !c.isArchived),
    [data?.portfolioClients]
  );

  const projects = useMemo(
    () => (data?.portfolio || []).filter((p) => p.isVisible && !p.isArchived),
    [data?.portfolio]
  );

  const stats = useMemo(
    () => computePortfolioStats(projects, clients, data?.brandIdentities || []),
    [projects, clients, data?.brandIdentities]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clients
      .filter((c) => {
        if (typeFilter !== 'all' && c.relationshipType !== typeFilter) return false;
        if (statusFilter !== 'all' && c.relationshipStatus !== statusFilter) return false;
        if (q) {
          const hay = [
            c.nameAr,
            c.nameEn,
            c.industry,
            c.businessActivityAr,
            c.businessActivityEn,
            c.descriptionAr,
            c.descriptionEn,
            ...(c.servicesDelivered || []),
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.displayOrder - b.displayOrder);
  }, [clients, query, typeFilter, statusFilter]);

  if (!data) return null;

  const activeTypes = Array.from(new Set(clients.map((c) => c.relationshipType)));
  const activeStatuses = Array.from(new Set(clients.map((c) => c.relationshipStatus)));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
      {/* Header */}
      <RevealSection immediate className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#0F4C81]">
            <Handshake className="w-4 h-4" />
            <span className="uppercase tracking-wider">
              {ar ? 'شركاؤنا وعملاؤنا' : 'Our Partners & Clients'}
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F294A]">
            {ar ? 'جهات نعتز بالتعاون المستمر معها' : 'Organizations We Build & Grow With'}
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            {ar
              ? 'نوثق هنا شراكاتنا الرسمية والجهات المستفيدة مع الحفاظ الكامل على ألوان الشعارات الأصلية وسجل الأعمال المنفذة.'
              : 'Verified partnerships and active clients presented with their authentic brand marks and linked delivery timelines.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/portfolio')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#0F294A] hover:border-[#0F4C81]/40 hover:bg-slate-50 transition-colors"
          >
            <FolderKanban className="w-4 h-4 text-[#0F4C81]" />
            <span>{ar ? 'سجل الأعمال' : 'Portfolio'}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/brand-identities')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F294A] text-white text-xs font-semibold hover:bg-[#0F4C81] transition-colors"
          >
            <span>{ar ? 'مكتبة الهويات البصرية' : 'Brand Identity Library'}</span>
            <ArrowIcon className="w-4 h-4" />
          </button>
        </div>
      </RevealSection>

      {/* Real DB-Computed Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: ar ? 'العملاء والشركاء النشطون' : 'Active Partners & Clients',
            value: stats.activeClientsCount,
            icon: Building2,
          },
          {
            label: ar ? 'المشاريع المنشورة' : 'Published Projects',
            value: stats.publishedProjectsCount,
            icon: FolderKanban,
          },
          {
            label: ar ? 'القطاعات المخدومة' : 'Sectors Served',
            value: stats.sectorsServedCount,
            icon: Briefcase,
          },
          {
            label: ar ? 'الأنظمة والمواقع' : 'Systems & Websites',
            value: stats.systemsAndWebsitesCount,
            icon: Calendar,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="p-5 rounded-2xl border border-slate-200/90 bg-white/90 shadow-xs space-y-2"
            >
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">{item.label}</span>
                <Icon className="w-4 h-4 text-[#0F4C81]" />
              </div>
              <div className="font-display text-3xl font-bold text-[#0F294A] tabular-nums">
                {item.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-2xl border border-slate-200 bg-white/85 backdrop-blur-md">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={ar ? 'ابحث باسم الشركة أو القطاع...' : 'Search by partner or sector...'}
            className="w-full ps-9 pe-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/70 text-[#0F294A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {activeTypes.length > 0 && (
            <GlassPillSelect
              value={typeFilter}
              onChange={setTypeFilter}
              size="sm"
              align="end"
              ariaLabel={ar ? 'نوع العلاقة' : 'Relationship Type'}
              options={[
                { value: 'all', label: ar ? 'كل أنواع التعاون' : 'All Relationships' },
                ...activeTypes.map((tp) => ({
                  value: tp,
                  label: ar
                    ? RELATIONSHIP_TYPE_LABELS[tp as ClientRelationshipType]?.ar || tp
                    : RELATIONSHIP_TYPE_LABELS[tp as ClientRelationshipType]?.en || tp,
                })),
              ]}
            />
          )}
          {activeStatuses.length > 0 && (
            <GlassPillSelect
              value={statusFilter}
              onChange={setStatusFilter}
              size="sm"
              align="end"
              ariaLabel={ar ? 'حالة العلاقة' : 'Relationship Status'}
              options={[
                { value: 'all', label: ar ? 'كل الحالات' : 'All Statuses' },
                ...activeStatuses.map((st) => ({
                  value: st,
                  label: ar
                    ? RELATIONSHIP_STATUS_LABELS[st as ClientRelationshipStatus]?.ar || st
                    : RELATIONSHIP_STATUS_LABELS[st as ClientRelationshipStatus]?.en || st,
                })),
              ]}
            />
          )}
        </div>
      </div>

      {/* Uniform Logo Wall Grid */}
      {filtered.length === 0 ? (
        <div className="p-16 rounded-2xl border border-slate-200 bg-white text-center space-y-3">
          <Building2 className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm text-slate-500">
            {ar
              ? 'لا توجد جهات مطابقة لمعايير البحث الحالية.'
              : 'No partners or clients match your current filters.'}
          </p>
        </div>
      ) : (
        <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((client) => {
            const relType = RELATIONSHIP_TYPE_LABELS[client.relationshipType];
            const relStatus = RELATIONSHIP_STATUS_LABELS[client.relationshipStatus];
            const linkedProjectsCount = projects.filter((p) => p.partnerClientId === client.id).length;
            const websiteHref = sanitizeExternalHref(client.websiteUrl);

            return (
              <StaggerCard key={client.id} className="h-full">
                <div
                  onClick={() => navigate(`/partners/${client.slug}`)}
                  className="group h-full cursor-pointer rounded-2xl border border-slate-200 bg-white hover:border-[#0F4C81]/40 hover:shadow-[0_14px_34px_-14px_rgba(15,41,74,0.16)] transition-all flex flex-col justify-between overflow-hidden"
                >
                  <div>
                    {/* Uniform Logo Showcase Area — Original Colors Preserved */}
                    <div className="h-44 px-8 flex items-center justify-center bg-[#F6F8FC] border-b border-slate-100 relative">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border absolute top-3 start-3 ${relStatus.badgeClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${relStatus.dotClass}`} />
                        {ar ? relStatus.ar : relStatus.en}
                      </span>
                      {client.logoUrl ? (
                        <img
                          src={client.logoUrl}
                          alt={ar ? client.nameAr : client.nameEn || client.nameAr}
                          className="max-h-24 max-w-[75%] object-contain transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <Building2 className="w-12 h-12 text-slate-300" />
                      )}
                    </div>

                    <div className="p-6 space-y-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-[#0F4C81]">
                          {ar ? relType?.ar : relType?.en}
                        </span>
                        {(client.businessActivityAr || client.businessActivityEn || client.industry) && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              {ar
                                ? client.businessActivityAr || client.industry
                                : client.businessActivityEn || client.industry}
                            </span>
                          </>
                        )}
                      </div>

                      <h2 className="font-display text-xl font-bold text-[#0F294A] group-hover:text-[#0F4C81] transition-colors">
                        {ar ? client.nameAr : client.nameEn || client.nameAr}
                      </h2>

                      <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                        {ar ? client.descriptionAr : client.descriptionEn || client.descriptionAr}
                      </p>

                      {client.servicesDelivered && client.servicesDelivered.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {client.servicesDelivered.slice(0, 3).map((svc, idx) => (
                            <span
                              key={idx}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 text-[11px] font-medium text-slate-700"
                            >
                              {svc}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/40 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-3 text-slate-500 tabular-nums">
                      <span>
                        {linkedProjectsCount}{' '}
                        {ar ? (linkedProjectsCount === 1 ? 'مشروع' : 'مشاريع') : linkedProjectsCount === 1 ? 'project' : 'projects'}
                      </span>
                      {client.cooperationStartDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{ar ? `منذ ${client.cooperationStartDate.slice(0, 4)}` : `Since ${client.cooperationStartDate.slice(0, 4)}`}</span>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {websiteHref && (
                        <a
                          href={websiteHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          title={ar ? 'زيارة الموقع' : 'Visit Website'}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-[#0F4C81] hover:border-[#0F4C81]/30"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <span className="inline-flex items-center gap-1 font-semibold text-[#0F4C81]">
                        <span>{ar ? 'ملف الجهة' : 'Profile'}</span>
                        <ArrowIcon className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </div>
              </StaggerCard>
            );
          })}
        </StaggerGrid>
      )}
    </div>
  );
};
