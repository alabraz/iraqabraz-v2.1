import React, { useState } from 'react';
import { Check, Download, Plus, Save, Trash2, Upload, X } from 'lucide-react';
import type { Language, LibraryCategory, LibraryItem } from '../../types/platform';
import { formatBytes, uploadFile } from '../../utils/fileUpload';
import { adminFetch, downloadProtectedFile } from './adminTypes';

interface LibraryAdminPanelProps {
  lang: Language;
  token: string;
  initialItems: LibraryItem[];
  initialCategories: LibraryCategory[];
  onSaved: (items: LibraryItem[], cats: LibraryCategory[]) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const LibraryAdminPanel: React.FC<LibraryAdminPanelProps> = ({
  lang,
  token,
  initialItems,
  initialCategories,
  onSaved,
  showToast,
}) => {
  const [items, setItems] = useState<LibraryItem[]>(initialItems);
  const [categories, setCategories] = useState<LibraryCategory[]>(initialCategories);
  const [selectedId, setSelectedId] = useState<string>(initialItems[0]?.id || '');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [newCatAr, setNewCatAr] = useState('');
  const [newCatEn, setNewCatEn] = useState('');

  const selected = items.find((i) => i.id === selectedId) || items[0];

  const updateItem = (id: string, patch: Partial<LibraryItem>) => {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch, updatedAt: new Date().toISOString().slice(0, 10) } : i)));
  };

  const persistAll = async (nextItems = items, nextCats = categories) => {
    setSaving(true);
    try {
      const [savedItems, savedCats] = await Promise.all([
        adminFetch<LibraryItem[]>('/api/admin/library', token, {
          method: 'PUT',
          body: JSON.stringify(nextItems),
        }),
        adminFetch<LibraryCategory[]>('/api/admin/library-categories', token, {
          method: 'PUT',
          body: JSON.stringify(nextCats),
        }),
      ]);
      setItems(savedItems);
      setCategories(savedCats);
      onSaved(savedItems, savedCats);
      showToast(lang === 'ar' ? 'تم حفظ المكتبة والتصنيفات بنجاح.' : 'Library & categories saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, targetItemId?: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const targetItem = targetItemId ? items.find((i) => i.id === targetItemId) : null;
      const isPrivate = targetItem ? targetItem.accessLevel !== 'public' : false;
      const res = await uploadFile(file, { endpoint: '/api/admin/upload', token, isPrivate });

      if (targetItem) {
        updateItem(targetItem.id, {
          fileUrl: res.fileUrl,
          fileName: file.name,
          fileType: res.fileType as LibraryItem['fileType'],
          mimeType: res.mimeType,
          fileSizeBytes: res.fileSizeBytes,
        });
      } else {
        const created: LibraryItem = {
          id: `lib-${Date.now()}`,
          slug: `doc-${Date.now().toString(36)}`,
          titleAr: file.name,
          titleEn: file.name,
          shortDescAr: '',
          shortDescEn: '',
          detailedDescAr: '',
          detailedDescEn: '',
          coverUrl: '/assets/library-hub.jpg',
          thumbnailUrl: '/assets/library-hub.jpg',
          fileUrl: res.fileUrl,
          fileName: file.name,
          fileType: res.fileType as LibraryItem['fileType'],
          mimeType: res.mimeType,
          fileSizeBytes: res.fileSizeBytes,
          categoryId: categories[0]?.id || 'cat-other',
          tags: [],
          authorNameAr: 'الأبرز',
          authorNameEn: 'ABRAZ',
          publicationDate: new Date().toISOString().slice(0, 10),
          updatedAt: new Date().toISOString().slice(0, 10),
          version: '1.0',
          accessLevel: 'public',
          approvalStatus: 'approved',
          allowDownload: true,
          allowPreview: true,
          isFeatured: false,
          views: 0,
          downloads: 0,
          relatedProjectIds: [],
          relatedMemberIds: [],
          relatedPublicationIds: [],
          contentType: 'document',
        };
        setItems((prev) => [created, ...prev]);
        setSelectedId(created.id);
      }
      showToast(lang === 'ar' ? 'تم رفع الملف.' : 'File uploaded.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteItem = async (id: string) => {
    try {
      await adminFetch(`/api/admin/library/${id}`, token, { method: 'DELETE' });
      const remaining = items.filter((i) => i.id !== id);
      setItems(remaining);
      setSelectedId(remaining[0]?.id || '');
      onSaved(remaining, categories);
      showToast(lang === 'ar' ? 'تم حذف الملف.' : 'Item deleted.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const pendingCount = items.filter((i) => i.approvalStatus === 'pending_review').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-950 dark:text-white">
            {lang === 'ar' ? 'إدارة المكتبة الرقمية والمنشورات' : 'Digital Library & Publications Manager'}
          </h2>
          <p className="text-xs text-slate-500">
            {lang === 'ar'
              ? `إجمالي الملفات: ${items.length} · بانتظار المراجعة: ${pendingCount}`
              : `Total Items: ${items.length} · Pending Review: ${pendingCount}`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading ? '...' : lang === 'ar' ? 'رفع ملف جديد للمكتبة' : 'Upload New Publication'}</span>
            <input type="file" onChange={(e) => handleFileUpload(e)} className="hidden" />
          </label>
          <button
            type="button"
            disabled={saving}
            onClick={() => persistAll()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-xs font-semibold"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? '...' : lang === 'ar' ? 'حفظ المكتبة' : 'Save Library'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Items list */}
        <div className="lg:col-span-5 space-y-2 max-h-[600px] overflow-y-auto">
          {items.map((item) => (
            <div
              key={item.id}
              onClick={() => setSelectedId(item.id)}
              className={`p-3.5 rounded-xl border cursor-pointer space-y-1.5 transition-colors ${
                selected?.id === item.id
                  ? 'border-[#0F4C81] bg-[#0F4C81]/5 dark:bg-blue-500/10'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="uppercase font-mono font-semibold text-[#0F4C81] dark:text-blue-400">
                  {item.fileType} · {formatBytes(item.fileSizeBytes)}
                </span>
                <span
                  className={`font-semibold ${
                    item.approvalStatus === 'pending_review'
                      ? 'text-amber-600'
                      : item.approvalStatus === 'approved'
                      ? 'text-emerald-600'
                      : 'text-rose-600'
                  }`}
                >
                  {item.approvalStatus} · {item.accessLevel}
                </span>
              </div>
              <div className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                {lang === 'ar' ? item.titleAr : item.titleEn}
              </div>
              <div className="text-[11px] text-slate-500">
                {lang === 'ar' ? item.authorNameAr : item.authorNameEn} · {item.views} views
              </div>
            </div>
          ))}
        </div>

        {/* Item Editor */}
        {selected && (
          <div className="lg:col-span-7 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                {selected.approvalStatus === 'pending_review' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const updated = items.map((i) =>
                          i.id === selected.id ? { ...i, approvalStatus: 'approved' as const, accessLevel: 'public' as const } : i
                        );
                        setItems(updated);
                        persistAll(updated, categories);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{lang === 'ar' ? 'موافقة ونشر عام' : 'Approve & Publish'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateItem(selected.id, { approvalStatus: 'rejected' })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>{lang === 'ar' ? 'رفض' : 'Reject'}</span>
                    </button>
                  </>
                )}
                {selected.fileUrl.startsWith('/api/files/private/') ? (
                  <button
                    type="button"
                    onClick={() => downloadProtectedFile(selected.fileUrl, token, selected.fileName)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'تنزيل / فحص الملف' : 'Inspect File'}</span>
                  </button>
                ) : (
                  <a
                    href={selected.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'تنزيل / فحص الملف' : 'Inspect File'}</span>
                  </a>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleDeleteItem(selected.id)}
                className="p-2 rounded-lg border border-rose-200 text-rose-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Title (AR)</label>
                <input
                  type="text"
                  value={selected.titleAr}
                  onChange={(e) => updateItem(selected.id, { titleAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Title (EN)</label>
                <input
                  type="text"
                  value={selected.titleEn}
                  onChange={(e) => updateItem(selected.id, { titleEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Category</label>
                <select
                  value={selected.categoryId}
                  onChange={(e) => updateItem(selected.id, { categoryId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'ar' ? c.nameAr : c.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Access Level</label>
                <select
                  value={selected.accessLevel}
                  onChange={(e) => updateItem(selected.id, { accessLevel: e.target.value as LibraryItem['accessLevel'] })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="public">Public</option>
                  <option value="members">Members</option>
                  <option value="team_only">Team Only</option>
                  <option value="private">Private</option>
                  <option value="admin_only">Admin Only</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Approval Status</label>
                <select
                  value={selected.approvalStatus}
                  onChange={(e) =>
                    updateItem(selected.id, { approvalStatus: e.target.value as LibraryItem['approvalStatus'] })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="approved">Approved</option>
                  <option value="pending_review">Pending Review</option>
                  <option value="rejected">Rejected</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Version</label>
                <input
                  type="text"
                  value={selected.version}
                  onChange={(e) => updateItem(selected.id, { version: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Short Desc (AR)</label>
                <textarea
                  rows={2}
                  value={selected.shortDescAr}
                  onChange={(e) => updateItem(selected.id, { shortDescAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Short Desc (EN)</label>
                <textarea
                  rows={2}
                  value={selected.shortDescEn}
                  onChange={(e) => updateItem(selected.id, { shortDescEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={selected.allowDownload}
                  onChange={(e) => updateItem(selected.id, { allowDownload: e.target.checked })}
                />
                <span>Allow Download</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={selected.allowPreview}
                  onChange={(e) => updateItem(selected.id, { allowPreview: e.target.checked })}
                />
                <span>Allow Preview</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={selected.isFeatured}
                  onChange={(e) => updateItem(selected.id, { isFeatured: e.target.checked })}
                />
                <span>Featured</span>
              </label>
              <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-slate-100 dark:bg-slate-800 cursor-pointer">
                <Upload className="w-3 h-3" />
                <span>{lang === 'ar' ? 'استبدال الملف' : 'Replace File'}</span>
                <input type="file" onChange={(e) => handleFileUpload(e, selected.id)} className="hidden" />
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Categories Quick Add */}
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-3">
        <h3 className="text-xs font-bold">{lang === 'ar' ? 'تصنيفات المكتبة' : 'Library Categories'}</h3>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <span
              key={c.id}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs"
            >
              <span>{lang === 'ar' ? c.nameAr : c.nameEn}</span>
              <button
                type="button"
                onClick={() => setCategories((prev) => prev.filter((x) => x.id !== c.id))}
                className="text-slate-400 hover:text-rose-500"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <input
            placeholder="Category AR"
            value={newCatAr}
            onChange={(e) => setNewCatAr(e.target.value)}
            className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
          />
          <input
            placeholder="Category EN"
            value={newCatEn}
            onChange={(e) => setNewCatEn(e.target.value)}
            className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
          />
          <button
            type="button"
            onClick={() => {
              if (!newCatAr.trim() && !newCatEn.trim()) return;
              const slug = (newCatEn || newCatAr).toLowerCase().replace(/[^a-z0-9]+/g, '-');
              setCategories((prev) => [
                ...prev,
                {
                  id: `cat-${Date.now()}`,
                  slug: slug || `cat-${Date.now()}`,
                  nameAr: newCatAr || newCatEn,
                  nameEn: newCatEn || newCatAr,
                  order: prev.length + 1,
                },
              ]);
              setNewCatAr('');
              setNewCatEn('');
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-slate-900 dark:bg-blue-600 text-white font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'إضافة تصنيف' : 'Add Category'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
