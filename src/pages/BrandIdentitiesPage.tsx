import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Palette, Search } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { RevealSection, StaggerCard, StaggerGrid } from '../components/MotionPrimitives';
import { applyPageSeo } from '../utils/seo';

export const BrandIdentitiesPage: React.FC = () => {
  const { lang, data, navigate } = usePlatform();
  const ar = lang === 'ar';
  const ArrowIcon = ar ? ArrowLeft : ArrowRight;
  const [query, setQuery] = useState('');

  useEffect(() => {
    applyPageSeo({
      title: ar
        ? 'مكتبة الهويات البصرية | الأبرز ABRAZ'
        : 'Brand Identity Library | ABRAZ',
      description: ar
        ? 'استعرض أدلة الهويات البصرية والشعارات ولوحات الألوان والخطوط والنماذج المعتمدة من الأبرز.'
        : 'Explore published brand identity books, logo systems, color palettes, typography specimens, and mockups crafted by ABRAZ.',
      type: 'website',
    });
  }, [ar]);

  const brands = useMemo(() => {
    const all = (data?.brandIdentities || []).filter((b) => b.isPublic && !b.isArchived);
    const q = query.trim().toLowerCase();
    return all
      .filter((b) => {
        if (!q) return true;
        return [b.brandNameAr, b.brandNameEn, b.descriptionAr, b.descriptionEn]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => a.displayOrder - b.displayOrder);
  }, [data?.brandIdentities, query]);

  if (!data) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      <RevealSection immediate className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0F4C81] uppercase tracking-wider">
            <Palette className="w-4 h-4" />
            <span>{ar ? 'مكتبة الهويات البصرية' : 'Brand Identity Library'}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F294A]">
            {ar ? 'أنظمة الشعارات والهويات البصرية المنشورة' : 'Published Brand Systems & Guidelines'}
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            {ar
              ? 'عرض منظم للشعارات الأساسية، الألوان المعتمدة، الخطوط، أنماط الاستخدام، وأدلة الهوية القابلة للتحميل — مع فصل صارم عن الملفات الداخلية.'
              : 'Curated public brand books featuring logo variations, interactive color tokens, typography rules, and downloadable guidelines.'}
          </p>
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={ar ? 'ابحث باسم العلامة...' : 'Search brand name...'}
            className="w-full ps-9 pe-3 py-2 text-sm rounded-xl border border-slate-200 bg-white text-[#0F294A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
          />
        </div>
      </RevealSection>

      {brands.length === 0 ? (
        <div className="p-16 rounded-2xl border border-slate-200 bg-white text-center space-y-3">
          <Palette className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm text-slate-500">
            {ar ? 'لا توجد هويات بصرية مطابقة للبحث حالياً.' : 'No published brand identities match your search.'}
          </p>
        </div>
      ) : (
        <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {brands.map((brand) => {
            const client = brand.clientId
              ? (data.portfolioClients || []).find((c) => c.id === brand.clientId && c.isPublic && !c.isArchived)
              : undefined;

            return (
              <StaggerCard key={brand.id} className="h-full">
                <div
                  onClick={() => navigate(`/brand-identities/${brand.slug}`)}
                  className="group h-full cursor-pointer rounded-2xl border border-slate-200 bg-white hover:border-[#0F4C81]/40 hover:shadow-[0_14px_34px_-14px_rgba(15,41,74,0.16)] transition-all overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="h-48 px-8 bg-[#F6F8FC] border-b border-slate-100 flex items-center justify-center">
                      <img
                        src={brand.primaryLogoUrl}
                        alt={ar ? brand.brandNameAr : brand.brandNameEn}
                        className="max-h-24 max-w-[75%] object-contain transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>

                    {/* Color Palette Strip */}
                    {brand.colorPalette.length > 0 && (
                      <div className="flex h-3 w-full">
                        {brand.colorPalette.slice(0, 6).map((token) => (
                          <div
                            key={token.id}
                            title={`${token.name} ${token.hex}`}
                            className="flex-1"
                            style={{ backgroundColor: token.hex }}
                          />
                        ))}
                      </div>
                    )}

                    <div className="p-6 space-y-2.5">
                      <div className="text-xs text-slate-500 flex items-center gap-2 tabular-nums">
                        {brand.designDate && <span>{brand.designDate}</span>}
                        {client && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-[#0F4C81] truncate">
                              {ar ? client.nameAr : client.nameEn || client.nameAr}
                            </span>
                          </>
                        )}
                      </div>
                      <h2 className="font-display text-xl font-bold text-[#0F294A] group-hover:text-[#0F4C81]">
                        {ar ? brand.brandNameAr : brand.brandNameEn}
                      </h2>
                      <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                        {ar ? brand.descriptionAr : brand.descriptionEn}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span>
                      {brand.logoVariations.length} {ar ? 'نسخ شعار' : 'logos'} · {brand.colorPalette.length}{' '}
                      {ar ? 'ألوان' : 'colors'}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#0F4C81]">
                      <span>{ar ? 'فتح دليل الهوية' : 'Open Brand Book'}</span>
                      <ArrowIcon className="w-3.5 h-3.5" />
                    </span>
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
