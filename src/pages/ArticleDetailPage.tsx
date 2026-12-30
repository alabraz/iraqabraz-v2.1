import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Clock, Tag } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { applyPageSeo } from '../utils/seo';
import { MediaImage } from '../components/MediaImage';
import type { ArticleRecord } from '../types/platform';
import { createServiceRequestUrl } from '../utils/serviceRequestRouting';
import { ContentSocialIcons } from '../components/ContentSocialIcons';

export const ArticleDetailPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { lang, data, navigate } = usePlatform();
  const ar = lang === 'ar';
  const BackIcon = ar ? ArrowRight : ArrowLeft;

  const [article, setArticle] = useState<ArticleRecord | null>(null);
  const [related, setRelated] = useState<ArticleRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/public/insights/${encodeURIComponent(slug)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active) return;
        if (payload?.article) {
          setArticle(payload.article);
          setRelated(payload.related || []);
        } else {
          const found = (data?.articles || []).find((a) => a.slug === slug && a.status === 'published');
          setArticle(found || null);
          setRelated(
            (data?.articles || []).filter((a) => a.slug !== slug && a.status === 'published').slice(0, 3)
          );
        }
      })
      .catch(() => {
        if (!active) return;
        setArticle(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, data?.articles]);

  useEffect(() => {
    if (!article) return;
    const title = ar
      ? article.seoTitleAr || `${article.titleAr} | الأبرز`
      : article.seoTitleEn || `${article.titleEn} | ABRAZ`;
    const description = ar
      ? article.seoDescriptionAr || article.excerptAr
      : article.seoDescriptionEn || article.excerptEn;

    applyPageSeo({
      title,
      description,
      image: article.ogImageUrl || article.coverImageUrl,
      type: 'article',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: ar ? article.titleAr : article.titleEn,
        description,
        datePublished: article.publishedAt || article.createdAt,
        dateModified: article.updatedAt,
        publisher: {
          '@type': 'Organization',
          name: 'ABRAZ | الأبرز',
          url: 'https://iraqabraz.com',
        },
      },
    });
  }, [article, ar]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-24 text-center text-sm text-slate-500">
        {ar ? 'جاري تحميل المقال...' : 'Loading article...'}
      </div>
    );
  }

  if (!article) {
    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#0F294A]">
          {ar ? 'المقال غير موجود' : 'Article not found'}
        </h1>
        <button
          type="button"
          onClick={() => navigate('/insights')}
          className="px-5 py-2.5 rounded-xl bg-[#0F294A] text-white text-xs font-semibold"
        >
          {ar ? 'العودة إلى المقالات' : 'Back to Insights'}
        </button>
      </div>
    );
  }

  const bodyText = ar ? article.contentAr : article.contentEn;
  const paragraphs = bodyText.split(/\n{2,}/).filter(Boolean);

  return (
    <div className="bg-white min-h-screen py-12 lg:py-16">
      <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <button type="button" onClick={() => navigate('/')} className="hover:text-[#0F294A]">
            {ar ? 'الرئيسية' : 'Home'}
          </button>
          <span aria-hidden="true">/</span>
          <button type="button" onClick={() => navigate('/insights')} className="hover:text-[#0F294A]">
            {ar ? 'الرؤى والمقالات' : 'Insights'}
          </button>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-[#0F294A] truncate max-w-[260px]">
            {ar ? article.titleAr : article.titleEn}
          </span>
        </nav>

        <header className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span className="font-semibold text-[#2563EB]">{article.categorySlug}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              {article.readingTimeMinutes} {ar ? 'دقيقة قراءة' : 'min read'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {(article.publishedAt || article.updatedAt || '').slice(0, 10)}
            </span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F294A] leading-tight">
            {ar ? article.titleAr : article.titleEn}
          </h1>

          <p className="text-lg text-slate-600 leading-relaxed">
            {ar ? article.excerptAr : article.excerptEn}
          </p>
        </header>

        {article.coverImageUrl && (
          <div className="aspect-[16/9] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
            <MediaImage
              src={article.coverImageUrl}
              alt={ar ? article.titleAr : article.titleEn}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="space-y-5 text-base text-slate-700 leading-[1.85]">
          {paragraphs.map((para, idx) => (
            <p key={idx} className="whitespace-pre-line">
              {para}
            </p>
          ))}
        </div>

        {article.tags && article.tags.length > 0 && (
          <div className="pt-6 border-t border-slate-200 flex flex-wrap items-center gap-2">
            <Tag className="w-4 h-4 text-slate-400" />
            {article.tags.map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 rounded-lg bg-[#FAFBFD] border border-slate-200 text-xs font-medium text-slate-700"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        <ContentSocialIcons
          links={data?.contentSocialLinks}
          entityType="article"
          entityId={article.id}
          lang={lang}
          showSectionHeading
          headingAr="روابط المقال ومنصات النشر"
          headingEn="Article Links & Channels"
          className="pt-2"
        />

        <div className="pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate('/insights')}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F4C81] hover:underline"
          >
            <BackIcon className="w-4 h-4" />
            <span>{ar ? 'العودة إلى الرؤى والمقالات' : 'Back to Insights'}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              navigate(
                createServiceRequestUrl({
                  sourceType: 'article',
                  sourceId: article.id,
                  articleId: article.id,
                  serviceCategory: article.categorySlug,
                  intent: 'service_inquiry',
                  label: ar ? article.titleAr : article.titleEn,
                })
              )
            }
            className="px-5 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#0F4C81] text-white text-xs font-semibold transition-colors"
          >
            {ar ? 'ناقش مشروعك معنا' : 'Discuss your project'}
          </button>
        </div>

        {related.length > 0 && (
          <section className="pt-10 border-t border-slate-200 space-y-5">
            <h2 className="font-display text-xl font-bold text-[#0F294A]">
              {ar ? 'مقالات ذات صلة' : 'Related Articles'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {related.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(`/insights/${item.slug}`)}
                  className="text-start rounded-xl border border-slate-200 bg-[#FAFBFD] p-5 hover:border-[#2563EB]/40 transition-colors space-y-2"
                >
                  <div className="text-sm font-bold text-[#0F294A]">
                    {ar ? item.titleAr : item.titleEn}
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">
                    {ar ? item.excerptAr : item.excerptEn}
                  </p>
                </button>
              ))}
            </div>
          </section>
        )}
      </article>
    </div>
  );
};
