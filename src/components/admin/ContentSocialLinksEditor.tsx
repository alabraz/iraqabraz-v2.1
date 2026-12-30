import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  GripVertical,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { adminFetch } from './adminTypes';
import { PlatformIconSvg } from '../ContentSocialIcons';
import {
  CONTENT_SOCIAL_LINK_KIND_OPTIONS,
  CONTENT_SOCIAL_PLATFORM_LIST,
  CONTENT_SOCIAL_PLATFORM_MAP,
  dedupeContentSocialLinks,
  reorderItems,
  validateAndNormalizeExternalUrl,
  type ContentSocialEntityType,
  type ContentSocialLinkKind,
  type ContentSocialLinkRecord,
  type ContentSocialPlatform,
} from '../../utils/contentSocialLinks';

interface EditableLinkRow {
  localKey: string;
  id?: string;
  platform: ContentSocialPlatform;
  url: string;
  label: string;
  linkKind: ContentSocialLinkKind;
  isActive: boolean;
}

export interface ContentSocialLinksEditorProps {
  token: string;
  entityType: ContentSocialEntityType;
  entityId: string;
  lang: 'ar' | 'en';
  titleAr?: string;
  titleEn?: string;
  onSaved?: (items: ContentSocialLinkRecord[]) => void;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const ContentSocialLinksEditor: React.FC<ContentSocialLinksEditorProps> = ({
  token,
  entityType,
  entityId,
  lang,
  titleAr = 'الروابط الخارجية والاجتماعية',
  titleEn = 'External & Social Links',
  onSaved,
  showToast,
}) => {
  const ar = lang === 'ar';
  const [rows, setRows] = useState<EditableLinkRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedFlag, setSavedFlag] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const loadLinks = useCallback(async () => {
    if (!token || !entityId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await adminFetch<{ items: ContentSocialLinkRecord[] }>(
        `/api/admin/content-social-links?entityType=${encodeURIComponent(entityType)}&entityId=${encodeURIComponent(entityId)}`,
        token
      );
      setRows(
        (res.items || []).map((item) => ({
          localKey: item.id,
          id: item.id,
          platform: item.platform,
          url: item.url,
          label: item.label || '',
          linkKind: item.linkKind || 'social',
          isActive: item.isActive !== false,
        }))
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : ar ? 'تعذر تحميل الروابط.' : 'Failed to load links.');
    } finally {
      setLoading(false);
    }
  }, [token, entityType, entityId, ar]);

  useEffect(() => {
    void loadLinks();
  }, [loadLinks]);

  const addRow = () => {
    setSavedFlag(false);
    setRows((prev) => [
      ...prev,
      {
        localKey: `new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        platform: 'instagram',
        url: '',
        label: '',
        linkKind: 'social',
        isActive: true,
      },
    ]);
  };

  const updateRow = (localKey: string, patch: Partial<EditableLinkRow>) => {
    setSavedFlag(false);
    setErrorMsg(null);
    setRows((prev) => prev.map((r) => (r.localKey === localKey ? { ...r, ...patch } : r)));
  };

  const removeRow = (localKey: string) => {
    setSavedFlag(false);
    setRows((prev) => prev.filter((r) => r.localKey !== localKey));
  };

  const moveRow = (from: number, to: number) => {
    setSavedFlag(false);
    setRows((prev) => reorderItems(prev, from, to));
  };

  const handleSave = async () => {
    setErrorMsg(null);
    setSavedFlag(false);

    // Validate all non-empty rows strictly before sending
    const validated: Array<{
      id?: string;
      platform: ContentSocialPlatform;
      url: string;
      label: string;
      linkKind: ContentSocialLinkKind;
      displayOrder: number;
      isActive: boolean;
    }> = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (!row.url.trim()) continue;
      const check = validateAndNormalizeExternalUrl(row.url);
      if (!check.valid) {
        setErrorMsg(
          ar
            ? `الصف ${i + 1}: ${check.errorAr || 'الرابط غير صالح.'}`
            : `Row ${i + 1}: ${check.errorEn || 'Invalid URL.'}`
        );
        return;
      }
      validated.push({
        id: row.id,
        platform: row.platform,
        url: check.url,
        label: row.label.trim(),
        linkKind: row.linkKind,
        displayOrder: validated.length,
        isActive: row.isActive,
      });
    }

    const deduped = dedupeContentSocialLinks(validated) as typeof validated;
    if (deduped.length !== validated.length) {
      showToast?.(
        ar ? 'تم تجاهل الروابط المكررة لنفس المنصة.' : 'Duplicate links for the same platform were removed.',
        'info'
      );
    }

    setSaving(true);
    try {
      const res = await adminFetch<{ items: ContentSocialLinkRecord[] }>(
        `/api/admin/content-social-links/entity/${encodeURIComponent(entityType)}/${encodeURIComponent(entityId)}`,
        token,
        {
          method: 'PUT',
          body: JSON.stringify({ links: deduped }),
        }
      );
      setRows(
        (res.items || []).map((item) => ({
          localKey: item.id,
          id: item.id,
          platform: item.platform,
          url: item.url,
          label: item.label || '',
          linkKind: item.linkKind || 'social',
          isActive: item.isActive !== false,
        }))
      );
      setSavedFlag(true);
      onSaved?.(res.items || []);
      showToast?.(ar ? 'تم حفظ الروابط بنجاح.' : 'Links saved successfully.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : ar ? 'تعذر حفظ الروابط.' : 'Failed to save links.';
      setErrorMsg(msg);
      showToast?.(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const previewActive = rows
    .filter((r) => r.isActive && validateAndNormalizeExternalUrl(r.url).valid)
    .map((r) => ({ ...r, safeUrl: validateAndNormalizeExternalUrl(r.url).url }));

  if (!entityId) {
    return (
      <div className="p-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-500">
        {ar
          ? 'احفظ العنصر أولاً لتتمكن من إضافة الروابط الخارجية والاجتماعية المرتبطة به.'
          : 'Save this item first before attaching external and social links.'}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-bold text-[#0F294A]">{ar ? titleAr : titleEn}</h4>
          <p className="text-[11px] text-slate-500">
            {ar
              ? 'تظهر للزوار كأيقونات فقط بدون نصوص روابط طويلة، وتخفي تلقائياً عند عدم وجود روابط فعالة.'
              : 'Shown publicly as icons only with tooltips. Automatically hidden when empty.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={addRow}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{ar ? 'إضافة رابط' : 'Add Link'}</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F294A] hover:bg-[#0F4C81] text-white text-xs font-semibold disabled:opacity-50"
          >
            {savedFlag ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? (ar ? 'جاري الحفظ...' : 'Saving...') : ar ? 'حفظ الروابط' : 'Save Links'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="text-xs text-slate-500 py-3">{ar ? 'جاري تحميل الروابط...' : 'Loading links...'}</div>
      ) : rows.length === 0 ? (
        <div className="text-xs text-slate-500 py-3 text-center border border-dashed border-slate-200 rounded-lg bg-white">
          {ar ? 'لا توجد روابط مضافة لهذا العنصر بعد.' : 'No links attached to this item yet.'}
        </div>
      ) : (
        <div className="space-y-2.5">
          {rows.map((row, idx) => {
            const urlCheck = row.url.trim() ? validateAndNormalizeExternalUrl(row.url) : null;
            const meta = CONTENT_SOCIAL_PLATFORM_MAP[row.platform] || CONTENT_SOCIAL_PLATFORM_MAP.other;
            return (
              <div
                key={row.localKey}
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null && dragIndex !== idx) {
                    moveRow(dragIndex, idx);
                  }
                  setDragIndex(null);
                }}
                className="p-3 rounded-xl border border-slate-200 bg-white grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center"
              >
                <div className="md:col-span-3 flex items-center gap-2">
                  <span className="cursor-grab text-slate-400 hover:text-slate-600" title={ar ? 'اسحب لإعادة الترتيب' : 'Drag to reorder'}>
                    <GripVertical className="w-4 h-4" />
                  </span>
                  <span className="w-7 h-7 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center text-[#0F4C81] shrink-0">
                    <PlatformIconSvg platform={row.platform} className="w-3.5 h-3.5" />
                  </span>
                  <select
                    value={row.platform}
                    onChange={(e) =>
                      updateRow(row.localKey, { platform: e.target.value as ContentSocialPlatform })
                    }
                    className="flex-1 min-w-0 px-2 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                  >
                    {CONTENT_SOCIAL_PLATFORM_LIST.map((p) => (
                      <option key={p.key} value={p.key}>
                        {ar ? p.labelAr : p.labelEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-4 space-y-1">
                  <input
                    type="text"
                    dir="ltr"
                    value={row.url}
                    onChange={(e) => updateRow(row.localKey, { url: e.target.value })}
                    placeholder={meta.placeholder}
                    className={`w-full px-2.5 py-1.5 rounded-lg border text-xs bg-white ${
                      urlCheck && !urlCheck.valid ? 'border-rose-400' : 'border-slate-200'
                    }`}
                  />
                  {urlCheck && !urlCheck.valid && (
                    <div className="text-[11px] text-rose-600">
                      {ar ? urlCheck.errorAr : urlCheck.errorEn}
                    </div>
                  )}
                </div>

                <div className="md:col-span-2">
                  <input
                    type="text"
                    value={row.label}
                    onChange={(e) => updateRow(row.localKey, { label: e.target.value })}
                    placeholder={ar ? 'وصف اختياري' : 'Optional label'}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                  />
                </div>

                <div className="md:col-span-1">
                  <select
                    value={row.linkKind}
                    onChange={(e) =>
                      updateRow(row.localKey, { linkKind: e.target.value as ContentSocialLinkKind })
                    }
                    className="w-full px-1.5 py-1.5 rounded-lg border border-slate-200 text-[11px] bg-white"
                    title={ar ? 'نوع الرابط' : 'Link kind'}
                  >
                    {CONTENT_SOCIAL_LINK_KIND_OPTIONS.map((k) => (
                      <option key={k.value} value={k.value}>
                        {ar ? k.ar : k.en}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2 flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => updateRow(row.localKey, { isActive: !row.isActive })}
                    className={`px-2 py-1 rounded-md text-[11px] font-semibold border ${
                      row.isActive
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-slate-100 text-slate-500'
                    }`}
                  >
                    {row.isActive ? (ar ? 'مفعل' : 'Active') : ar ? 'معطل' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => moveRow(idx, idx - 1)}
                    disabled={idx === 0}
                    className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
                    aria-label={ar ? 'تحريك لأعلى' : 'Move up'}
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveRow(idx, idx + 1)}
                    disabled={idx === rows.length - 1}
                    className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
                    aria-label={ar ? 'تحريك لأسفل' : 'Move down'}
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeRow(row.localKey)}
                    className="p-1 rounded text-rose-500 hover:bg-rose-50"
                    aria-label={ar ? 'حذف الرابط' : 'Delete link'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Live Icon-Only Preview */}
      {previewActive.length > 0 && (
        <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center gap-3">
          <span className="text-[11px] font-semibold text-slate-500">
            {ar ? 'معاينة العرض للزوار:' : 'Visitor Icon Preview:'}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {previewActive.map((item) => {
              const meta = CONTENT_SOCIAL_PLATFORM_MAP[item.platform] || CONTENT_SOCIAL_PLATFORM_MAP.other;
              return (
                <a
                  key={item.localKey}
                  href={item.safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={item.label || (ar ? meta.labelAr : meta.labelEn)}
                  className={`w-8 h-8 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-600 transition-colors ${meta.hoverBgClass}`}
                >
                  <PlatformIconSvg platform={item.platform} className="w-3.5 h-3.5" />
                </a>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
