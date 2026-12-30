import React, { useMemo } from 'react';
import { ArrowLeft, ArrowRight, Film, Layers } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { MediaImage } from './MediaImage';
import { ContentSocialIcons } from './ContentSocialIcons';
import { createServiceRequestUrl } from '../utils/serviceRequestRouting';
import { getPublicEntitySocialLinks } from '../utils/contentSocialLinks';

interface ReelCardItem {
  id: string;
  entityType: 'reel' | 'post' | 'article';
  title: string;
  excerpt: string;
  imageUrl?: string;
  date?: string;
  serviceCategory?: string;
  serviceSlug?: string;
  navigateTarget?: string;
}

/**
 * Real-data Reels & visual posts showcase driven strictly by published articles,
 * visible team posts, and active contentSocialLinks. Zero mock items.
 */
export const ReelsShowcaseSection: React.FC<{ id?: string }> = ({ id = 'reels' }) => {
  const { lang, data, navigate } = usePlatform();
  const ar = lang === 'ar';
  const ArrowIcon = ar ? ArrowLeft : ArrowRight;

  const items = useMemo<ReelCardItem[]>(() => {
    if (!data) return [];
    const list: ReelCardItem[] = [];

    for (const work of data.teamWorks || []) {
      if (!work.isVisible) continue;
      const postLinks = getPublicEntitySocialLinks(data.contentSocialLinks, 'post', work.id);
      const reelLinks = getPublicEntitySocialLinks(data.contentSocialLinks, 'reel', work.id);
      const cover = work.images?.[0];
      if (postLinks.length === 0 && reelLinks.length === 0 && !cover) continue;
      list.push({
        id: work.id,
        entityType: reelLinks.length > 0 ? 'reel' : 'post',
        title: ar ? work.titleAr : work.titleEn || work.titleAr,
        excerpt: ar ? work.descriptionAr : work.descriptionEn || work.descriptionAr,
        imageUrl: cover,
        date: work.date,
        serviceCategory: 'consulting',
      });
    }

    for (const art of data.articles || []) {
      if (art.status !== 'published') continue;
      const artLinks = getPublicEntitySocialLinks(data.contentSocialLinks, 'article', art.id);
      const reelLinks = getPublicEntitySocialLinks(data.contentSocialLinks, 'reel', art.id);
      if (artLinks.length > 0 || reelLinks.length > 0 || art.coverImageUrl) {
        list.push({
          id: art.id,
          entityType: reelLinks.length > 0 ? 'reel' : 'article',
          title: ar ? art.titleAr : art.titleEn,
          excerpt: ar ? art.excerptAr : art.excerptEn,
          imageUrl: art.coverImageUrl,
          date: (art.publishedAt || art.updatedAt || '').slice(0, 10),
          serviceCategory: art.categorySlug,
          navigateTarget: `/insights/${art.slug}`,
        });
      }
    }

    return list.slice(0, 9);
  }, [data, ar]);

  if (!data || items.length === 0) return null;

  return (
    <section id={id} className="scroll-mt-24 space-y-6 pt-8 border-t border-slate-200">
      <div className="space-y-1.5">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
          <Film className="w-4 h-4" />
          <span>{ar ? 'Reels ومنشورات الأعمال' : 'Reels & Visual Highlights'}</span>
        </div>
        <h2 className="font-display text-2xl font-bold text-[#0F294A]">
          {ar ? 'مقاطع ومنشورات تفاعلية مرتبطة بخدماتنا' : 'Featured Reels & Social Posts'}
        </h2>
        <p className="text-sm text-slate-600 max-w-2xl">
          {ar
            ? 'تابع أبرز المنشورات والأعمال المرئية وافتح المنصة الأصلية عبر الأيقونات أو اطلب خدمة مشابهة مباشرة.'
            : 'Explore visual highlights, open original posts via the platform icons, or request a similar service directly.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {items.map((item) => {
          const matchedService = item.serviceCategory
            ? data.services.find(
                (s) => s.category === item.serviceCategory || s.slug === item.serviceCategory
              )
            : undefined;

          return (
            <article
              key={`${item.entityType}-${item.id}`}
              className="rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col justify-between hover:border-[#0F4C81]/35 transition-all"
            >
              <div>
                {item.imageUrl && (
                  <div
                    onClick={() => item.navigateTarget && navigate(item.navigateTarget)}
                    className={`aspect-[16/10] bg-slate-100 overflow-hidden ${
                      item.navigateTarget ? 'cursor-pointer' : ''
                    }`}
                  >
                    <MediaImage
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                    />
                  </div>
                )}

                <div className="p-5 space-y-2.5">
                  {item.date && (
                    <div className="text-[11px] text-slate-400 tabular-nums">{item.date}</div>
                  )}
                  <h3 className="text-base font-bold text-[#0F294A] leading-snug">{item.title}</h3>
                  {item.excerpt && (
                    <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">{item.excerpt}</p>
                  )}

                  <ContentSocialIcons
                    links={data.contentSocialLinks}
                    entityType={item.entityType}
                    entityId={item.id}
                    lang={lang}
                    size="sm"
                    className="pt-1"
                  />
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-slate-100 bg-[#FAFBFD] flex flex-wrap items-center gap-2">
                {matchedService && (
                  <button
                    type="button"
                    onClick={() => navigate(`/services/${matchedService.slug}`)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-[#0F294A] hover:bg-slate-50"
                  >
                    <Layers className="w-3.5 h-3.5 text-[#0F4C81]" />
                    <span>{ar ? 'اكتشف الخدمة' : 'Explore Service'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      createServiceRequestUrl({
                        sourceType: item.entityType === 'reel' ? 'reel' : item.entityType === 'post' ? 'post' : 'article',
                        sourceId: item.id,
                        reelId: item.entityType === 'reel' ? item.id : undefined,
                        articleId: item.entityType === 'article' ? item.id : undefined,
                        serviceId: matchedService?.id,
                        serviceSlug: matchedService?.slug,
                        serviceCategory: matchedService?.category || item.serviceCategory,
                        intent: 'service_inquiry',
                        label: item.title,
                      })
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F294A] hover:bg-[#0F4C81] text-white text-[11px] font-semibold transition-colors ms-auto"
                >
                  <span>{ar ? 'اطلب خدمة مشابهة' : 'Request Similar'}</span>
                  <ArrowIcon className="w-3 h-3" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
