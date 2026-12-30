import React, { useState } from 'react';
import { BookOpen, Package, Plus, Save, Trash2, X } from 'lucide-react';
import { adminFetch } from './adminTypes';
import { GlassPillSelect } from '../ui/GlassPillSelect';
import { ContentSocialLinksEditor } from './ContentSocialLinksEditor';
import type { ArticleRecord, ContentCategoryRecord, DigitalProductRecord, PublicationStatus } from '../../types/platform';

interface InsightsProductsAdminPanelProps {
  lang: 'ar' | 'en';
  token: string;
  categories: ContentCategoryRecord[];
  articles: ArticleRecord[];
  digitalProducts: DigitalProductRecord[];
  onRefresh: () => Promise<void>;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const InsightsProductsAdminPanel: React.FC<InsightsProductsAdminPanelProps> = ({
  lang,
  token,
  categories,
  articles,
  digitalProducts,
  onRefresh,
  showToast,
}) => {
  const ar = lang === 'ar';
  const [subTab, setSubTab] = useState<'articles' | 'products'>('articles');
  const [editingArticle, setEditingArticle] = useState<Partial<ArticleRecord> | null>(null);
  const [editingProduct, setEditingProduct] = useState<Partial<DigitalProductRecord> | null>(null);
  const [saving, setSaving] = useState(false);

  const saveArticle = async () => {
    if (!editingArticle?.titleAr?.trim()) {
      showToast(ar ? 'عنوان المقال بالعربية مطلوب.' : 'Arabic title is required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        titleAr: editingArticle.titleAr.trim(),
        titleEn: editingArticle.titleEn?.trim() || '',
        slug: editingArticle.slug?.trim() || undefined,
        categorySlug: editingArticle.categorySlug || categories[0]?.slug || 'digital-transformation',
        excerptAr: editingArticle.excerptAr?.trim() || '',
        excerptEn: editingArticle.excerptEn?.trim() || '',
        contentAr: editingArticle.contentAr?.trim() || '',
        contentEn: editingArticle.contentEn?.trim() || '',
        coverImageUrl: editingArticle.coverImageUrl?.trim() || '',
        tags: editingArticle.tags || [],
        readingTimeMinutes: Number(editingArticle.readingTimeMinutes || 4),
        status: (editingArticle.status || 'draft') as PublicationStatus,
        seoTitleAr: editingArticle.seoTitleAr?.trim() || '',
        seoTitleEn: editingArticle.seoTitleEn?.trim() || '',
        seoDescriptionAr: editingArticle.seoDescriptionAr?.trim() || '',
        seoDescriptionEn: editingArticle.seoDescriptionEn?.trim() || '',
      };
      const isUpdate = Boolean(editingArticle.id);
      await adminFetch(isUpdate ? `/api/admin/articles/${editingArticle.id}` : '/api/admin/articles', token, {
        method: isUpdate ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      });
      setEditingArticle(null);
      await onRefresh();
      showToast(ar ? 'تم حفظ المقال.' : 'Article saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const deleteArticle = async (id: string) => {
    try {
      await adminFetch(`/api/admin/articles/${id}`, token, { method: 'DELETE' });
      await onRefresh();
      showToast(ar ? 'تم حذف المقال.' : 'Article deleted.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const saveProduct = async () => {
    if (!editingProduct?.titleAr?.trim()) {
      showToast(ar ? 'اسم المنتج بالعربية مطلوب.' : 'Arabic product title is required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        titleAr: editingProduct.titleAr.trim(),
        titleEn: editingProduct.titleEn?.trim() || '',
        slug: editingProduct.slug?.trim() || undefined,
        category: editingProduct.category || 'template',
        shortDescAr: editingProduct.shortDescAr?.trim() || '',
        shortDescEn: editingProduct.shortDescEn?.trim() || '',
        descriptionAr: editingProduct.descriptionAr?.trim() || '',
        descriptionEn: editingProduct.descriptionEn?.trim() || '',
        featuresAr: editingProduct.featuresAr || [],
        featuresEn: editingProduct.featuresEn || [],
        format: editingProduct.format || 'PDF / Toolkit',
        priceUSD: editingProduct.priceUSD ?? null,
        priceIQD: editingProduct.priceIQD ?? null,
        downloadUrl: editingProduct.downloadUrl?.trim() || '',
        isPublicDownload: Boolean(editingProduct.isPublicDownload),
        status: (editingProduct.status || 'draft') as PublicationStatus,
        displayOrder: Number(editingProduct.displayOrder || 0),
      };
      await adminFetch('/api/admin/digital-products', token, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setEditingProduct(null);
      await onRefresh();
      showToast(ar ? 'تم حفظ المنتج الرقمي.' : 'Digital product saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const deleteProduct = async (id: string) => {
    try {
      await adminFetch(`/api/admin/digital-products/${id}`, token, { method: 'DELETE' });
      await onRefresh();
      showToast(ar ? 'تم حذف المنتج الرقمي.' : 'Product deleted.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 p-1 rounded-xl bg-slate-100 border border-slate-200 w-fit">
          <button
            type="button"
            onClick={() => setSubTab('articles')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold ${
              subTab === 'articles' ? 'bg-white text-[#0F294A] shadow-2xs' : 'text-slate-600'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{ar ? 'المقالات والرؤى' : 'Articles & Insights'} ({articles.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('products')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold ${
              subTab === 'products' ? 'bg-white text-[#0F294A] shadow-2xs' : 'text-slate-600'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>{ar ? 'المنتجات الرقمية' : 'Digital Products'} ({digitalProducts.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            if (subTab === 'articles') {
              setEditingArticle({
                categorySlug: categories[0]?.slug || 'digital-transformation',
                readingTimeMinutes: 4,
                status: 'draft',
                tags: [],
              });
            } else {
              setEditingProduct({
                format: 'PDF / Excel',
                status: 'draft',
                isPublicDownload: false,
                featuresAr: [],
                featuresEn: [],
              });
            }
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F294A] hover:bg-[#0F4C81] text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>{subTab === 'articles' ? (ar ? 'مقال جديد' : 'New Article') : ar ? 'منتج جديد' : 'New Product'}</span>
        </button>
      </div>

      {subTab === 'articles' ? (
        <div className="space-y-3">
          {articles.map((art) => (
            <div
              key={art.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`px-2 py-0.5 rounded-md font-semibold ${
                      art.status === 'published'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}
                  >
                    {art.status}
                  </span>
                  <span className="text-[#2563EB] font-semibold">{art.categorySlug}</span>
                  <span className="text-slate-400">
                    {art.revisions?.length || 0} {ar ? 'مراجعات' : 'revisions'}
                  </span>
                </div>
                <div className="text-base font-bold text-[#0F294A] truncate">
                  {ar ? art.titleAr : art.titleEn || art.titleAr}
                </div>
                <div className="text-xs text-slate-500 truncate">{art.excerptAr}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingArticle({ ...art })}
                  className="px-3 py-1.5 rounded-lg bg-[#EEF4FF] text-[#0F4C81] text-xs font-semibold"
                >
                  {ar ? 'تعديل' : 'Edit'}
                </button>
                <button
                  type="button"
                  onClick={() => deleteArticle(art.id)}
                  className="p-2 rounded-lg border border-slate-200 text-[#DC2626] hover:bg-red-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {digitalProducts.map((prod) => (
            <div
              key={prod.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2 py-0.5 rounded-md font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {prod.status}
                  </span>
                  <span className="text-[#0F4C81] font-semibold">{prod.format}</span>
                  {prod.priceUSD ? <span className="tabular-nums font-bold text-[#0F294A]">${prod.priceUSD}</span> : null}
                </div>
                <div className="text-base font-bold text-[#0F294A] truncate">
                  {ar ? prod.titleAr : prod.titleEn || prod.titleAr}
                </div>
                <div className="text-xs text-slate-500 truncate">{prod.shortDescAr}</div>
              </div>
              <button
                type="button"
                onClick={() => deleteProduct(prod.id)}
                className="p-2 rounded-lg border border-slate-200 text-[#DC2626] hover:bg-red-50 shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Article Editor Modal */}
      {editingArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-[#0F294A]">
                {editingArticle.id ? (ar ? 'تعديل المقال' : 'Edit Article') : ar ? 'إنشاء مقال' : 'New Article'}
              </h3>
              <button type="button" onClick={() => setEditingArticle(null)} className="p-2 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'العنوان (عربي) *' : 'Title AR *'}</span>
                <input
                  value={editingArticle.titleAr || ''}
                  onChange={(e) => setEditingArticle({ ...editingArticle, titleAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'العنوان (إنجليزي)' : 'Title EN'}</span>
                <input
                  value={editingArticle.titleEn || ''}
                  onChange={(e) => setEditingArticle({ ...editingArticle, titleEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'التصنيف' : 'Category'}</span>
                <GlassPillSelect
                  value={editingArticle.categorySlug || 'digital-transformation'}
                  onChange={(v) => setEditingArticle({ ...editingArticle, categorySlug: v })}
                  options={categories.map((c) => ({ value: c.slug, label: ar ? c.nameAr : c.nameEn }))}
                  className="w-full"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'الحالة' : 'Status'}</span>
                <GlassPillSelect
                  value={editingArticle.status || 'draft'}
                  onChange={(v) => setEditingArticle({ ...editingArticle, status: v as PublicationStatus })}
                  options={[
                    { value: 'published', label: ar ? 'منشور' : 'Published' },
                    { value: 'draft', label: ar ? 'مسودة' : 'Draft' },
                    { value: 'archived', label: ar ? 'مؤرشف' : 'Archived' },
                  ]}
                  className="w-full"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700 md:col-span-2">
                <span>{ar ? 'الملخص (عربي)' : 'Excerpt AR'}</span>
                <textarea
                  rows={2}
                  value={editingArticle.excerptAr || ''}
                  onChange={(e) => setEditingArticle({ ...editingArticle, excerptAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700 md:col-span-2">
                <span>{ar ? 'المحتوى (عربي)' : 'Content AR'}</span>
                <textarea
                  rows={5}
                  value={editingArticle.contentAr || ''}
                  onChange={(e) => setEditingArticle({ ...editingArticle, contentAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700 md:col-span-2">
                <span>{ar ? 'المحتوى (إنجليزي)' : 'Content EN'}</span>
                <textarea
                  rows={4}
                  value={editingArticle.contentEn || ''}
                  onChange={(e) => setEditingArticle({ ...editingArticle, contentEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </label>
            </div>
            {editingArticle.id && (
              <ContentSocialLinksEditor
                token={token}
                entityType="article"
                entityId={editingArticle.id}
                lang={lang}
                showToast={showToast}
                onSaved={() => {
                  void onRefresh();
                }}
              />
            )}
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setEditingArticle(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">
                {ar ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={saveArticle}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#0F294A] text-white text-xs font-semibold"
              >
                <Save className="w-4 h-4" />
                <span>{ar ? 'حفظ المقال' : 'Save Article'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Editor Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-[#0F294A]">
                {ar ? 'إضافة منتج رقمي' : 'New Digital Product'}
              </h3>
              <button type="button" onClick={() => setEditingProduct(null)} className="p-2 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'الاسم (عربي) *' : 'Title AR *'}</span>
                <input
                  value={editingProduct.titleAr || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, titleAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'الاسم (إنجليزي)' : 'Title EN'}</span>
                <input
                  value={editingProduct.titleEn || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, titleEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'الصيغة' : 'Format'}</span>
                <input
                  value={editingProduct.format || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, format: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700">
                <span>{ar ? 'الحالة' : 'Status'}</span>
                <GlassPillSelect
                  value={editingProduct.status || 'draft'}
                  onChange={(v) => setEditingProduct({ ...editingProduct, status: v as PublicationStatus })}
                  options={[
                    { value: 'published', label: ar ? 'منشور' : 'Published' },
                    { value: 'draft', label: ar ? 'مسودة' : 'Draft' },
                  ]}
                  className="w-full"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700 md:col-span-2">
                <span>{ar ? 'وصف مختصر' : 'Short Description AR'}</span>
                <textarea
                  rows={2}
                  value={editingProduct.shortDescAr || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, shortDescAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700 md:col-span-2">
                <span>{ar ? 'رابط التحميل الآمن (اختياري)' : 'Download URL (optional)'}</span>
                <input
                  value={editingProduct.downloadUrl || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, downloadUrl: e.target.value })}
                  placeholder="/library/... or https://..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setEditingProduct(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">
                {ar ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={saveProduct}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#0F294A] text-white text-xs font-semibold"
              >
                <Save className="w-4 h-4" />
                <span>{ar ? 'حفظ المنتج' : 'Save Product'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
