import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Clock, Package, Search, Download } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { applyPageSeo } from '../utils/seo';
import { MediaImage } from '../components/MediaImage';
import { createServiceRequestUrl } from '../utils/serviceRequestRouting';
import { ContentSocialIcons } from '../components/ContentSocialIcons';
import { ReelsShowcaseSection } from '../components/ReelsShowcaseSection';

export const InsightsPage: React.FC<{ initialSection?: 'articles' | 'reels' }> = ({ initialSection = 'articles' }) => {
  const { lang, currency, data, navigate } = usePlatform();
  const ar = lang === 'ar';
  const ArrowIcon = ar ? ArrowLeft : ArrowRight;

  const [categorySlug, setCategorySlug] = useState<string>('all');
  const [search, setSearch] = useState('');

  const categories = data?.contentCategories || [];
  const articles = useMemo(
    () => (data?.articles || []).filter((a) => a.status === 'published'),
    [data?.articles]
  );
  const products = useMemo(
    () => (data?.digitalProducts || []).filter((p) => p.status === 'published'),
    [data?.digitalProducts]
  );

  useEffect(() => {
    applyPageSeo({
      title: ar
        ? 'المقالات والرؤى والمنتجات الرقمية | الأبرز'
        : 'Insights, Articles & Digital Products | ABRAZ',
      description: ar
        ? 'مقالات تخصصية في التحول الرقمي، حوكمة البيانات، وهندسة الأنظمة، مع قوالب ومنتجات رقمية جاهزة للتنفيذ.'
        : 'Specialist articles on digital transformation, data governance, and business architecture alongside ready-to-use digital products.',
    });
  }, [ar]);

  useEffect(() => {
    if (initialSection === 'reels') {
      const timer = window.setTimeout(() => {
        document.getElementById('reels')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
      return () => window.clearTimeout(timer);
    }
  }, [initialSection]);

  const filteredArticles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles.filter((a) => {
      if (categorySlug !== 'all' && a.categorySlug !== categorySlug) return false;
      if (!q) return true;
      return (
        a.titleAr.toLowerCase().includes(q) ||
        a.titleEn.toLowerCase().includes(q) ||
        a.excerptAr.toLowerCase().includes(q) ||
        a.excerptEn.toLowerCase().includes(q) ||
        (a.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [articles, categorySlug, search]);

  return (
    <div className="bg-[#FAFBFD] min-h-screen">
      <section className="bg-white border-b border-slate-200/80 py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-slate-500">
            <button type="button" onClick={() => navigate('/')} className="hover:text-[#0F294A]">
              {ar ? 'الرئيسية' : 'Home'}
            </button>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-[#0F294A]">
              {ar ? 'الرؤى والمقالات' : 'Insights'}
            </span>
          </nav>

          <div className="max-w-3xl space-y-2.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
              <BookOpen className="w-4 h-4" />
              <span>{ar ? 'مركز المعرفة والمحتوى' : 'Knowledge & Content Hub'}</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F294A]">
              {ar ? 'الرؤى، المقالات، والمنتجات الرقمية' : 'Insights, Articles & Digital Products'}
            </h1>
            <p className="text-base text-slate-600 leading-relaxed">
              {ar
                ? 'دراسات عملية وأدلة تنفيذية في بناء الأنظمة، التحول الرقمي، وحوكمة بيانات الشركات.'
                : 'Practical briefs and execution guides on systems architecture, digital transformation, and enterprise data governance.'}
            </p>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
        {/* Search & Category Filter */}
        <section className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200 w-fit">
              <button
                type="button"
                onClick={() => setCategorySlug('all')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  categorySlug === 'all' ? 'bg-white text-[#0F294A] shadow-2xs' : 'text-slate-600 hover:text-[#0F294A]'
                }`}
              >
                {ar ? 'الكل' : 'All'}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategorySlug(cat.slug)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    categorySlug === cat.slug ? 'bg-white text-[#0F294A] shadow-2xs' : 'text-slate-600 hover:text-[#0F294A]'
                  }`}
                >
                  {ar ? cat.nameAr : cat.nameEn}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={ar ? 'ابحث في المقالات...' : 'Search articles...'}
                className="w-full ps-9 pe-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-[#0F294A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25"
              />
            </div>
          </div>

          {filteredArticles.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              {ar ? 'لا توجد مقالات مطابقة للبحث حالياً.' : 'No articles match the current filter.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredArticles.map((article) => {
                const cat = categories.find((c) => c.slug === article.categorySlug);
                return (
                  <article
                    key={article.id}
                    onClick={() => navigate(`/insights/${article.slug}`)}
                    className="cursor-pointer group rounded-2xl border border-slate-200 bg-white overflow-hidden hover:border-[#2563EB]/40 transition-all flex flex-col justify-between"
                  >
                    <div>
                      {article.coverImageUrl && (
                        <div className="aspect-[16/9] bg-slate-100 overflow-hidden">
                          <MediaImage
                            src={article.coverImageUrl}
                            alt={ar ? article.titleAr : article.titleEn}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          />
                        </div>
                      )}
                      <div className="p-6 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                          <span className="font-semibold text-[#2563EB]">
                            {cat ? (ar ? cat.nameAr : cat.nameEn) : article.categorySlug}
                          </span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="w-3.5 h-3.5" />
                            {article.readingTimeMinutes} {ar ? 'دقيقة' : 'min'}
                          </span>
                        </div>
                        <h2 className="text-lg font-bold text-[#0F294A] group-hover:text-[#0F4C81] leading-snug">
                          {ar ? article.titleAr : article.titleEn}
                        </h2>
                        <p className="text-sm text-slate-600 line-clamp-3 leading-relaxed">
                          {ar ? article.excerptAr : article.excerptEn}
                        </p>
                        <ContentSocialIcons
                          links={data?.contentSocialLinks}
                          entityType="article"
                          entityId={article.id}
                          lang={lang}
                          size="sm"
                          className="pt-1"
                        />
                      </div>
                    </div>

                    <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="text-slate-400 tabular-nums">
                        {(article.publishedAt || article.updatedAt || '').slice(0, 10)}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#0F4C81]">
                        <span>{ar ? 'قراءة المقال' : 'Read Article'}</span>
                        <ArrowIcon className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Digital Products & Toolkits */}
        {products.length > 0 && (
          <section className="space-y-6 pt-8 border-t border-slate-200">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                <Package className="w-4 h-4" />
                <span>{ar ? 'المنتجات الرقمية والأدلة' : 'Digital Products & Toolkits'}</span>
              </div>
              <h2 className="font-display text-2xl font-bold text-[#0F294A]">
                {ar ? 'أدوات وقوالب تشغيلية جاهزة' : 'Ready-to-Use Toolkits & Templates'}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map((prod) => {
                const price =
                  currency === 'IQD' && prod.priceIQD
                    ? `${prod.priceIQD.toLocaleString()} IQD`
                    : prod.priceUSD
                    ? `$${prod.priceUSD}`
                    : ar
                    ? 'متاح عند الطلب'
                    : 'Available on request';

                return (
                  <div
                    key={prod.id}
                    className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-semibold text-[#0F4C81]">{prod.format || 'Toolkit'}</span>
                        <span className="font-bold text-[#0F294A] tabular-nums">{price}</span>
                      </div>
                      <h3 className="text-lg font-bold text-[#0F294A]">
                        {ar ? prod.titleAr : prod.titleEn}
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        {ar ? prod.shortDescAr : prod.shortDescEn}
                      </p>
                      {(ar ? prod.featuresAr : prod.featuresEn).slice(0, 3).length > 0 && (
                        <ul className="pt-2 space-y-1 text-xs text-slate-700">
                          {(ar ? prod.featuresAr : prod.featuresEn).slice(0, 3).map((f, i) => (
                            <li key={i}>• {f}</li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="pt-4 border-t border-slate-100">
                      {prod.isPublicDownload && prod.downloadUrl ? (
                        <a
                          href={prod.downloadUrl}
                          onClick={(e) => {
                            if (prod.downloadUrl?.startsWith('/')) {
                              e.preventDefault();
                              navigate(prod.downloadUrl);
                            }
                          }}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#0F4C81] text-white text-xs font-semibold transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{ar ? 'تحميل / استعراض' : 'Access Resource'}</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            navigate(
                              createServiceRequestUrl({
                                sourceType: 'article',
                                sourceId: prod.id,
                                intent: 'service_inquiry',
                                label: ar ? prod.titleAr : prod.titleEn,
                              })
                            )
                          }
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 text-[#0F294A] hover:bg-slate-50 text-xs font-semibold transition-colors"
                        >
                          <span>{ar ? 'اطلب المنتج الرقمي' : 'Request Product'}</span>
                          <ArrowIcon className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <ReelsShowcaseSection id="reels" />
      </div>
    </div>
  );
};
