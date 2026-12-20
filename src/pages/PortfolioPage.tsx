import React, { useState } from 'react';
import { Search, Building2, ArrowLeft, ArrowRight } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT, t } from '../i18n/translations';
import { MediaImage } from '../components/MediaImage';
import {
  ParallaxMediaFrame,
  RevealSection,
} from '../components/MotionPrimitives';
import { CrosshairZone } from '../components/fx/InteractiveCursors';
import { CardSpread } from '../components/fx/ReactBitsEquivalents';
import type { PortfolioEntityType } from '../types/platform';

const CATEGORY_LABELS: Record<string, { ar: string; en: string }> = {
  all: { ar: 'الكل', en: 'All' },
  websites: { ar: 'المواقع والمنصات', en: 'Websites' },
  applications: { ar: 'التطبيقات', en: 'Applications' },
  business_systems: { ar: 'أنظمة الأعمال', en: 'Business Systems' },
  financial_projects: { ar: 'المشاريع المالية', en: 'Financial Projects' },
  administrative_solutions: { ar: 'الحلول الإدارية', en: 'Administrative Solutions' },
  digital_transformation: { ar: 'التحول الرقمي', en: 'Digital Transformation' },
  consulting: { ar: 'الاستشارات', en: 'Consulting' },
  design: { ar: 'التصميم', en: 'Design' },
  automation: { ar: 'الأتمتة', en: 'Automation' },
  data_analysis: { ar: 'تحليل البيانات', en: 'Data Analysis' },
  other: { ar: 'أخرى', en: 'Other' },
};

const ENTITY_TYPE_LABELS: Record<PortfolioEntityType | 'all', { ar: string; en: string }> = {
  all: { ar: 'جميع الجهات', en: 'All Entities' },
  individual: { ar: 'فرد', en: 'Individual' },
  company: { ar: 'شركة', en: 'Company' },
  organization: { ar: 'منظمة', en: 'Organization' },
  office: { ar: 'مكتب', en: 'Office' },
  team: { ar: 'فريق', en: 'Team' },
  institution: { ar: 'مؤسسة', en: 'Institution' },
  government: { ar: 'جهة حكومية', en: 'Government' },
  other: { ar: 'أخرى', en: 'Other' },
};

export const PortfolioPage: React.FC = () => {
  const { lang, data, navigate } = usePlatform();
  const [category, setCategory] = useState<string>('all');
  const [entityFilter, setEntityFilter] = useState<string>('all');
  const [query, setQuery] = useState<string>('');

  if (!data) return null;
  const ar = lang === 'ar';
  const ArrowIcon = ar ? ArrowLeft : ArrowRight;

  const filtered = data.portfolio.filter((p) => {
    const matchCat = category === 'all' || p.category === category;
    const pEntity = p.entityType || 'company';
    const matchEntity = entityFilter === 'all' || pEntity === entityFilter;
    const q = query.trim().toLowerCase();
    const matchQuery =
      !q ||
      p.titleAr.toLowerCase().includes(q) ||
      p.titleEn.toLowerCase().includes(q) ||
      p.summaryAr.toLowerCase().includes(q) ||
      p.summaryEn.toLowerCase().includes(q) ||
      (p.clientPermitted && p.showClientName !== false && (p.clientName || '').toLowerCase().includes(q)) ||
      p.technologies.some((tech) => tech.toLowerCase().includes(q));
    return matchCat && matchEntity && matchQuery;
  });

  const activeCategories = Array.from(new Set(data.portfolio.map((p) => p.category)));
  const activeEntities = Array.from(
    new Set(data.portfolio.map((p) => (p.entityType || 'company') as PortfolioEntityType))
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      <RevealSection immediate className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl space-y-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81] dark:text-blue-400">
            {t(UI_TEXT.nav.portfolio, lang)}
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-950 dark:text-white">
            {ar ? 'الأعمال والمشاريع الموثقة' : 'Portfolio & Delivered Architecture'}
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300">
            {ar
              ? 'مشاريع وحلول فعلية للأفراد والشركات والمؤسسات والمنظمات، موثقة في التحدي والمعالجة والنتائج.'
              : 'Verified deliverables across companies, organizations, teams, offices, and individuals with full case studies.'}
          </p>
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(UI_TEXT.actions.searchPlaceholder, lang)}
            className="w-full ps-9 pe-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111726] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </RevealSection>

      {/* Filters: Category + Entity Type */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-slate-100 dark:bg-[#111726] border border-slate-200 dark:border-slate-800 w-fit">
          <button
            type="button"
            onClick={() => setCategory('all')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              category === 'all'
                ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t(UI_TEXT.actions.all, lang)}
          </button>
          {activeCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                category === cat
                  ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {ar ? CATEGORY_LABELS[cat]?.ar || cat : CATEGORY_LABELS[cat]?.en || cat}
            </button>
          ))}
        </div>

        {activeEntities.length > 0 && (
          <div className="flex items-center gap-2 text-xs">
            <Building2 className="w-4 h-4 text-slate-400" />
            <select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111726] font-semibold"
              aria-label={ar ? 'تصفية حسب نوع الجهة' : 'Filter by Entity Type'}
            >
              <option value="all">{ar ? ENTITY_TYPE_LABELS.all.ar : ENTITY_TYPE_LABELS.all.en}</option>
              {activeEntities.map((ent) => (
                <option key={ent} value={ent}>
                  {ar ? ENTITY_TYPE_LABELS[ent]?.ar || ent : ENTITY_TYPE_LABELS[ent]?.en || ent}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="p-12 text-center rounded-xl border border-slate-200 dark:border-slate-800 text-sm text-slate-500">
          {t(UI_TEXT.states.empty, lang)}
        </div>
      ) : (
        <CardSpread key={`${category}-${entityFilter}-${query}`}>
          {filtered.map((proj) => {
            const pEntity = (proj.entityType || 'company') as PortfolioEntityType;
            const showLogo = Boolean(proj.clientPermitted && proj.showClientLogo !== false && proj.clientLogoUrl);
            const showName = Boolean(proj.clientPermitted && proj.showClientName !== false && proj.clientName);

            return (
              <CrosshairZone
                key={proj.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] hover:border-cyan-500/50 transition-colors h-full"
              >
                <div
                  onClick={() => navigate(`/portfolio/${proj.slug}`)}
                  className="cursor-pointer group flex flex-col justify-between h-full"
                >
                  <div>
                    <ParallaxMediaFrame className="aspect-[4/3] bg-slate-100 dark:bg-slate-900 relative">
                      <MediaImage
                        src={proj.coverImageUrl}
                        alt={ar ? proj.titleAr : proj.titleEn}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      />
                    </ParallaxMediaFrame>
                    <div className="p-5 space-y-2.5">
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2 tabular-nums">
                        <span className="font-semibold text-[#0F4C81] dark:text-cyan-400">
                          {ar ? ENTITY_TYPE_LABELS[pEntity]?.ar : ENTITY_TYPE_LABELS[pEntity]?.en}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{ar ? CATEGORY_LABELS[proj.category]?.ar : CATEGORY_LABELS[proj.category]?.en}</span>
                        <span aria-hidden="true">·</span>
                        <span>{proj.projectDate}</span>
                      </div>
                      <h2 className="text-lg font-bold text-slate-950 dark:text-white group-hover:text-[#0F4C81] dark:group-hover:text-cyan-400 transition-colors">
                        {ar ? proj.titleAr : proj.titleEn}
                      </h2>
                      <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                        {ar ? proj.summaryAr : proj.summaryEn}
                      </p>
                      {(showLogo || showName) && (
                        <div className="flex items-center gap-2 pt-1">
                          {showLogo && (
                            <img
                              src={proj.clientLogoUrl}
                              alt={proj.clientName || ''}
                              className="w-6 h-6 rounded object-contain bg-white border border-slate-200 p-0.5"
                            />
                          )}
                          {showName && (
                            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
                              {proj.clientName}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                    <span className="truncate">{proj.technologies.slice(0, 3).join(' · ')}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#0F4C81] dark:text-cyan-400 shrink-0">
                      <span>{t(UI_TEXT.actions.viewDetails, lang)}</span>
                      <ArrowIcon className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </CrosshairZone>
            );
          })}
        </CardSpread>
      )}
    </div>
  );
};
