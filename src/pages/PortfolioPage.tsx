import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Building2,
  FolderKanban,
  Handshake,
  Layers,
  Palette,
  Search,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT, t } from '../i18n/translations';
import { MediaImage } from '../components/MediaImage';
import { ParallaxMediaFrame, RevealSection } from '../components/MotionPrimitives';
import { CrosshairZone } from '../components/fx/InteractiveCursors';
import { GlassPillSelect } from '../components/ui/GlassPillSelect';
import { LiveRegroup } from '../components/ui/LiveRegroup';
import { applyPageSeo } from '../utils/seo';
import {
  computePortfolioStats,
  filterPortfolioProjects,
  normalizeProjectStatus,
  sanitizeExternalHref,
} from '../utils/portfolioMath';
import {
  ENTITY_TYPE_LABELS,
  getCategoryLabel,
  PROJECT_LIFECYCLE_LABELS,
} from '../utils/portfolioLabels';
import type { PortfolioEntityType } from '../types/platform';

export const PortfolioPage: React.FC = () => {
  const { lang, data, navigate } = usePlatform();
  const [category, setCategory] = useState<string>('all');
  const [entityFilter, setEntityFilter] = useState<string>('all');
  const [activityFilter, setActivityFilter] = useState<string>('all');
  const [techFilter, setTechFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [groupBy, setGroupBy] = useState<string>('all');
  const [query, setQuery] = useState<string>('');

  const ar = lang === 'ar';
  const ArrowIcon = ar ? ArrowLeft : ArrowRight;

  useEffect(() => {
    applyPageSeo({
      title: ar ? 'أعمالنا والمشاريع المنفذة | الأبرز ABRAZ' : 'Our Portfolio & Projects | ABRAZ',
      description: ar
        ? 'استعرض المشاريع والمواقع والأنظمة والهويات البصرية التي نفذتها الأبرز مع دراسات حالة كاملة ونتائج موثقة.'
        : 'Browse websites, web apps, ERP/CRM systems, and brand identities delivered by ABRAZ with full case studies.',
      type: 'website',
    });
  }, [ar]);

  const allPublicProjects = useMemo(
    () => (data?.portfolio || []).filter((p) => p.isVisible && !p.isArchived),
    [data?.portfolio]
  );

  const allPublicClients = useMemo(
    () => (data?.portfolioClients || []).filter((c) => c.isPublic && !c.isArchived),
    [data?.portfolioClients]
  );

  const stats = useMemo(
    () => computePortfolioStats(allPublicProjects, allPublicClients, data?.brandIdentities || []),
    [allPublicProjects, allPublicClients, data?.brandIdentities]
  );

  const filtered = useMemo(
    () =>
      filterPortfolioProjects(allPublicProjects, allPublicClients, {
        category,
        entityType: entityFilter,
        activity: activityFilter,
        technology: techFilter,
        status: statusFilter,
        query,
      }),
    [allPublicProjects, allPublicClients, category, entityFilter, activityFilter, techFilter, statusFilter, query]
  );

  const activeCategories = useMemo(
    () => Array.from(new Set(allPublicProjects.map((p) => p.category))),
    [allPublicProjects]
  );

  const activeEntities = useMemo(
    () => Array.from(new Set(allPublicProjects.map((p) => (p.entityType || 'company') as PortfolioEntityType))),
    [allPublicProjects]
  );

  const activeActivities = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of allPublicProjects) {
      const val = ar ? p.businessActivityAr || p.businessActivityEn : p.businessActivityEn || p.businessActivityAr;
      if (val && val.trim()) map.set(val.trim().toLowerCase(), val.trim());
    }
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [allPublicProjects, ar]);

  const activeTechnologies = useMemo(() => {
    const set = new Set<string>();
    for (const p of allPublicProjects) {
      for (const tech of p.technologies || []) {
        if (tech.trim()) set.add(tech.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allPublicProjects]);

  if (!data) return null;

  const clientMap = new Map(allPublicClients.map((c) => [c.id, c]));

  const hasActiveFilters =
    category !== 'all' ||
    entityFilter !== 'all' ||
    activityFilter !== 'all' ||
    techFilter !== 'all' ||
    statusFilter !== 'all' ||
    Boolean(query.trim());

  const resetFilters = () => {
    setCategory('all');
    setEntityFilter('all');
    setActivityFilter('all');
    setTechFilter('all');
    setStatusFilter('all');
    setQuery('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      {/* Header + Quick Navigation */}
      <RevealSection immediate className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl space-y-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81]">
            {t(UI_TEXT.nav.portfolio, lang)}
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F294A]">
            {ar ? 'الأعمال والمشاريع والأنظمة الموثقة' : 'Portfolio, Systems & Case Studies'}
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            {ar
              ? 'سجل أعمال فعلي للمواقع وتطبيقات الويب والأنظمة والهويات البصرية، مع ربط مباشر بملفات الشركاء ودراسات الحالة الكاملة.'
              : 'Verified deliverables across websites, web apps, ERP/CRM systems, and brand identities linked to client profiles and full case studies.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/partners')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#0F294A] hover:border-[#0F4C81]/40 hover:bg-slate-50 transition-colors"
          >
            <Handshake className="w-4 h-4 text-[#0F4C81]" />
            <span>{ar ? 'شركاؤنا وعملاؤنا' : 'Partners & Clients'}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/brand-identities')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F294A] text-white text-xs font-semibold hover:bg-[#0F4C81] transition-colors"
          >
            <Palette className="w-4 h-4" />
            <span>{ar ? 'مكتبة الهويات البصرية' : 'Brand Identities'}</span>
          </button>
        </div>
      </RevealSection>

      {/* Real DB-Computed Portfolio Statistics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: ar ? 'المشاريع المنشورة' : 'Published Projects',
            value: stats.publishedProjectsCount,
            icon: FolderKanban,
          },
          {
            label: ar ? 'العملاء والشركاء النشطون' : 'Active Clients',
            value: stats.activeClientsCount,
            icon: Building2,
          },
          {
            label: ar ? 'القطاعات المخدومة' : 'Sectors Served',
            value: stats.sectorsServedCount,
            icon: Briefcase,
          },
          {
            label: ar ? 'الأنظمة والمواقع' : 'Systems & Websites',
            value: stats.systemsAndWebsitesCount,
            icon: Layers,
          },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="p-5 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-1.5"
            >
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">{stat.label}</span>
                <Icon className="w-4 h-4 text-[#0F4C81]" />
              </div>
              <div className="font-display text-3xl font-bold text-[#0F294A] tabular-nums">
                {stat.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* Multi-Filter Command Bar */}
      <div className="p-4 rounded-2xl border border-slate-200 bg-white/90 backdrop-blur-md space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={ar ? 'بحث بالاسم، العميل، النشاط أو التقنية...' : 'Search project, client, sector or tech...'}
              className="w-full ps-9 pe-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/70 text-[#0F294A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <GlassPillSelect
              value={statusFilter}
              onChange={setStatusFilter}
              size="sm"
              align="end"
              ariaLabel={ar ? 'حالة المشروع' : 'Project Status'}
              options={[
                { value: 'all', label: ar ? 'كل الحالات' : 'All Statuses' },
                { value: 'completed', label: ar ? 'مكتمل' : 'Completed' },
                { value: 'in_development', label: ar ? 'قيد التطوير' : 'In Development' },
                { value: 'under_maintenance', label: ar ? 'قيد الصيانة' : 'Maintenance' },
              ]}
            />

            {activeActivities.length > 0 && (
              <GlassPillSelect
                value={activityFilter}
                onChange={setActivityFilter}
                size="sm"
                align="end"
                ariaLabel={ar ? 'النشاط التجاري' : 'Business Activity'}
                options={[
                  { value: 'all', label: ar ? 'كل الأنشطة' : 'All Activities' },
                  ...activeActivities,
                ]}
              />
            )}

            {activeTechnologies.length > 0 && (
              <GlassPillSelect
                value={techFilter}
                onChange={setTechFilter}
                size="sm"
                align="end"
                ariaLabel={ar ? 'التقنية' : 'Technology'}
                options={[
                  { value: 'all', label: ar ? 'كل التقنيات' : 'All Technologies' },
                  ...activeTechnologies.map((tech) => ({ value: tech, label: tech })),
                ]}
              />
            )}

            {activeEntities.length > 0 && (
              <GlassPillSelect
                value={entityFilter}
                onChange={setEntityFilter}
                size="sm"
                align="end"
                ariaLabel={ar ? 'نوع الجهة' : 'Entity Type'}
                testId="portfolio-entity-select"
                options={[
                  { value: 'all', label: ar ? ENTITY_TYPE_LABELS.all.ar : ENTITY_TYPE_LABELS.all.en },
                  ...activeEntities.map((ent) => ({
                    value: ent,
                    label: ar ? ENTITY_TYPE_LABELS[ent]?.ar || ent : ENTITY_TYPE_LABELS[ent]?.en || ent,
                  })),
                ]}
              />
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-[#DC2626] hover:underline px-2"
              >
                {ar ? 'إعادة تعيين' : 'Reset'}
              </button>
            )}
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setCategory('all')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              category === 'all'
                ? 'bg-[#0F294A] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t(UI_TEXT.actions.all, lang)}
          </button>
          {activeCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                category === cat
                  ? 'bg-[#0F294A] text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {getCategoryLabel(cat, lang)}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-14 text-center rounded-2xl border border-slate-200 bg-white space-y-3">
          <FolderKanban className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm text-slate-500">{t(UI_TEXT.states.empty, lang)}</p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
            >
              {ar ? 'عرض جميع المشاريع' : 'Show All Projects'}
            </button>
          )}
        </div>
      ) : (
        <LiveRegroup
          items={filtered}
          getItemId={(proj) => proj.id}
          activeGroupId={groupBy}
          onGroupChange={setGroupBy}
          layoutMode="grid"
          gridClassName="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          groupControlLabel={ar ? 'تجميع المشاريع حسب' : 'Group projects by'}
          fallbackGroupLabel={ar ? 'أخرى' : 'Other'}
          testId="portfolio-regroup"
          groups={[
            {
              id: 'all',
              label: ar ? 'عرض موحّد' : 'Unified View',
              getKey: () => '__all__',
              getGroupLabel: () => (ar ? 'جميع المشاريع المطابقة' : 'All Matching Projects'),
            },
            {
              id: 'category',
              label: ar ? 'التصنيف' : 'Category',
              getKey: (p) => p.category || 'other',
              getGroupLabel: (key) => getCategoryLabel(key, lang),
            },
            {
              id: 'status',
              label: ar ? 'الحالة' : 'Status',
              getKey: (p) => normalizeProjectStatus(p),
              getGroupLabel: (key) =>
                ar
                  ? PROJECT_LIFECYCLE_LABELS[key as keyof typeof PROJECT_LIFECYCLE_LABELS]?.ar || key
                  : PROJECT_LIFECYCLE_LABELS[key as keyof typeof PROJECT_LIFECYCLE_LABELS]?.en || key,
            },
            {
              id: 'year',
              label: ar ? 'السنة' : 'Year',
              getKey: (p) => (p.projectDate || '').slice(0, 4) || 'other',
              getGroupLabel: (key) => (key === 'other' ? (ar ? 'غير محدد' : 'Unspecified') : key),
              sortGroups: (a, b) => b.key.localeCompare(a.key),
            },
          ]}
          renderItem={(proj) => {
            const pEntity = (proj.entityType || 'company') as PortfolioEntityType;
            const lc = PROJECT_LIFECYCLE_LABELS[normalizeProjectStatus(proj)];
            const linkedClient = proj.partnerClientId ? clientMap.get(proj.partnerClientId) : undefined;
            const showLogo = Boolean(
              proj.clientPermitted && proj.showClientLogo !== false && (proj.clientLogoUrl || linkedClient?.logoUrl)
            );
            const showName = Boolean(
              proj.clientPermitted && proj.showClientName !== false && (proj.clientName || linkedClient)
            );
            const displayLogo = proj.clientLogoUrl || linkedClient?.logoUrl;
            const displayName = proj.clientName || (ar ? linkedClient?.nameAr : linkedClient?.nameEn || linkedClient?.nameAr);
            const liveHref = sanitizeExternalHref(proj.liveUrl || proj.externalUrl);

            return (
              <CrosshairZone className="rounded-2xl border border-slate-200 bg-white hover:border-[#0F4C81]/45 hover:shadow-[0_14px_34px_-14px_rgba(15,41,74,0.16)] transition-all h-full overflow-hidden">
                <div className="flex flex-col justify-between h-full group">
                  <div
                    onClick={() => navigate(`/portfolio/${proj.slug}`)}
                    className="cursor-pointer"
                  >
                    <ParallaxMediaFrame className="aspect-[16/10] bg-slate-100 relative overflow-hidden">
                      <MediaImage
                        src={proj.coverImageUrl}
                        alt={ar ? proj.titleAr : proj.titleEn}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border backdrop-blur-sm bg-white/90 absolute top-3 start-3 ${lc.badgeClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${lc.dotClass}`} />
                        {ar ? lc.ar : lc.en}
                      </span>
                    </ParallaxMediaFrame>

                    <div className="p-5 space-y-2.5">
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 tabular-nums">
                        <span className="font-semibold text-[#0F4C81]">
                          {getCategoryLabel(proj.category, lang)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{ar ? ENTITY_TYPE_LABELS[pEntity]?.ar : ENTITY_TYPE_LABELS[pEntity]?.en}</span>
                        {proj.projectDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{proj.projectDate}</span>
                          </>
                        )}
                      </div>
                      <h2 className="font-display text-lg font-bold text-[#0F294A] group-hover:text-[#0F4C81] transition-colors">
                        {ar ? proj.titleAr : proj.titleEn}
                      </h2>
                      <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                        {ar ? proj.summaryAr : proj.summaryEn}
                      </p>

                      {(showLogo || showName) && (
                        <div className="flex items-center gap-2 pt-1">
                          {showLogo && displayLogo && (
                            <img
                              src={displayLogo}
                              alt={displayName || ''}
                              className="w-6 h-6 rounded object-contain bg-white border border-slate-200 p-0.5 shrink-0"
                            />
                          )}
                          {showName && displayName && (
                            <span className="text-xs font-medium text-slate-700 truncate">
                              {displayName}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/40 flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => navigate(`/portfolio/${proj.slug}`)}
                      className="inline-flex items-center gap-1.5 font-semibold text-[#0F294A] hover:text-[#0F4C81]"
                    >
                      <span>{ar ? 'عرض المشروع' : 'View Project'}</span>
                      <ArrowIcon className="w-3.5 h-3.5" />
                    </button>

                    {liveHref ? (
                      <a
                        href={liveHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-[#0F4C81] hover:bg-[#0F4C81] hover:text-white transition-colors"
                      >
                        <span>{ar ? 'زيارة الموقع' : 'Visit Site'}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                    ) : (
                      <span className="text-slate-400 truncate max-w-[120px]">
                        {(proj.technologies || []).slice(0, 2).join(' · ')}
                      </span>
                    )}
                  </div>
                </div>
              </CrosshairZone>
            );
          }}
        />
      )}
    </div>
  );
};
