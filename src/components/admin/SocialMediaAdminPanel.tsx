import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from 'lucide-react';
import type {
  CompanyInfo,
  Language,
  SocialLinkDisplayLocation,
  SocialLinkItem,
  SocialPlatformDefinition,
} from '../../types/platform';
import { adminFetch } from './adminTypes';
import { SocialPlatformIcon } from '../SocialPlatformIcon';
import { ContentSocialLinksEditor } from './ContentSocialLinksEditor';
import {
  CONTENT_SOCIAL_ENTITY_LABELS,
  CONTENT_SOCIAL_ENTITY_TYPES,
  type ContentSocialEntityType,
} from '../../utils/contentSocialLinks';

interface EntityOption {
  id: string;
  label: string;
}

interface SocialMediaAdminPanelProps {
  lang: Language;
  token: string;
  initialPlatforms: SocialPlatformDefinition[];
  initialCompany: CompanyInfo;
  contentEntities?: Partial<Record<ContentSocialEntityType, EntityOption[]>>;
  onSaved: (platforms: SocialPlatformDefinition[], company: CompanyInfo) => void;
  onContentLinksSaved?: () => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const DISPLAY_LOCATIONS: Array<{ id: SocialLinkDisplayLocation; ar: string; en: string }> = [
  { id: 'header', ar: 'الرأس (Header)', en: 'Header' },
  { id: 'footer', ar: 'التذييل (Footer)', en: 'Footer' },
  { id: 'contact', ar: 'صفحة التواصل', en: 'Contact Page' },
  { id: 'hero', ar: 'الواجهة الرئيسية', en: 'Hero' },
  { id: 'about', ar: 'من نحن', en: 'About' },
];

export const SocialMediaAdminPanel: React.FC<SocialMediaAdminPanelProps> = ({
  lang,
  token,
  initialPlatforms,
  initialCompany,
  contentEntities,
  onSaved,
  onContentLinksSaved,
  showToast,
}) => {
  const ar = lang === 'ar';
  const [platforms, setPlatforms] = useState<SocialPlatformDefinition[]>(initialPlatforms);
  const [company, setCompany] = useState<CompanyInfo>(initialCompany);
  const [savingPlatforms, setSavingPlatforms] = useState(false);
  const [savingCompany, setSavingCompany] = useState(false);
  const [selectedEntityType, setSelectedEntityType] = useState<ContentSocialEntityType>('project');
  const [selectedEntityId, setSelectedEntityId] = useState<string>('');

  const availableEntities = contentEntities?.[selectedEntityType] || [];
  useEffect(() => {
    if (availableEntities.length === 0) {
      setSelectedEntityId('');
      return;
    }
    if (!availableEntities.some((item) => item.id === selectedEntityId)) {
      setSelectedEntityId(availableEntities[0].id);
    }
  }, [selectedEntityType, availableEntities, selectedEntityId]);

  useEffect(() => {
    setPlatforms(initialPlatforms);
  }, [initialPlatforms]);

  useEffect(() => {
    setCompany(initialCompany);
  }, [initialCompany]);

  const handleSavePlatforms = async () => {
    setSavingPlatforms(true);
    try {
      const normalized = platforms.map((p, idx) => ({ ...p, order: idx + 1 }));
      const saved = await adminFetch<SocialPlatformDefinition[]>('/api/admin/social-platforms', token, {
        method: 'PUT',
        body: JSON.stringify(normalized),
      });
      setPlatforms(saved);
      onSaved(saved, company);
      showToast(ar ? 'تم حفظ سجل المنصات الاجتماعية بنجاح.' : 'Social platform registry saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSavingPlatforms(false);
    }
  };

  const handleSaveLinks = async () => {
    setSavingCompany(true);
    try {
      const normalizedLinks = (company.socialLinks || []).map((l, idx) => ({ ...l, order: idx + 1 }));
      const nextCompany = { ...company, socialLinks: normalizedLinks };
      const savedCompany = await adminFetch<CompanyInfo>('/api/admin/company', token, {
        method: 'PUT',
        body: JSON.stringify(nextCompany),
      });
      setCompany(savedCompany);
      onSaved(platforms, savedCompany);
      showToast(ar ? 'تم حفظ روابط التواصل الرسمية بنجاح.' : 'Company social links updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSavingCompany(false);
    }
  };

  const movePlatform = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= platforms.length) return;
    const copy = [...platforms];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setPlatforms(copy);
  };

  const moveCompanyLink = (idx: number, delta: -1 | 1) => {
    const links = [...(company.socialLinks || [])];
    const target = idx + delta;
    if (target < 0 || target >= links.length) return;
    const [item] = links.splice(idx, 1);
    links.splice(target, 0, item);
    setCompany({ ...company, socialLinks: links });
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Section A: Global Social Platform Registry */}
      <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-950">
              {ar ? 'سجل المنصات الاجتماعية القابل للتوسيع' : 'Expandable Global Social Platform Registry'}
            </h2>
            <p className="text-slate-500 mt-0.5">
              {ar
                ? 'أضف أي منصة جديدة مع أيقونة Lucide أو كود SVG آمن لتظهر فوراً في روابط الشركة وفريق العمل.'
                : 'Add custom platforms with built-in icons or sanitized inline SVG vectors used across Company & Team profiles.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setPlatforms((prev) => [
                  ...prev,
                  {
                    id: `sp-${Date.now()}`,
                    key: `custom_${prev.length + 1}`,
                    nameAr: 'منصة جديدة',
                    nameEn: 'New Platform',
                    iconKind: 'lucide',
                    iconValue: 'globe',
                    defaultLinkType: 'social',
                    isBuiltIn: false,
                    isActive: true,
                    order: prev.length + 1,
                  },
                ])
              }
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 font-semibold hover:bg-slate-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{ar ? 'إضافة منصة مخصصة' : 'Add Platform'}</span>
            </button>
            <button
              type="button"
              disabled={savingPlatforms}
              onClick={handleSavePlatforms}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A0F1A] text-white font-semibold disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingPlatforms ? '...' : ar ? 'حفظ المنصات' : 'Save Registry'}</span>
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {platforms.map((sp, idx) => (
            <div
              key={sp.id}
              className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                <div className="sm:col-span-1 flex items-center justify-center p-2 rounded-lg bg-white border border-slate-200">
                  <SocialPlatformIcon
                    platform={sp.key}
                    customSvg={sp.customSvg}
                    platforms={platforms}
                    className="w-5 h-5 text-cyan-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] text-slate-400 mb-0.5">Key</label>
                  <input
                    dir="ltr"
                    disabled={sp.isBuiltIn}
                    value={sp.key}
                    onChange={(e) => {
                      const next = [...platforms];
                      next[idx] = { ...sp, key: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '') };
                      setPlatforms(next);
                    }}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-200 bg-transparent font-mono disabled:opacity-60"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] text-slate-400 mb-0.5">{ar ? 'الاسم (عربي)' : 'Name (AR)'}</label>
                  <input
                    value={sp.nameAr}
                    onChange={(e) => {
                      const next = [...platforms];
                      next[idx] = { ...sp, nameAr: e.target.value };
                      setPlatforms(next);
                    }}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-200 bg-transparent"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] text-slate-400 mb-0.5">{ar ? 'الاسم (إنجليزي)' : 'Name (EN)'}</label>
                  <input
                    value={sp.nameEn}
                    onChange={(e) => {
                      const next = [...platforms];
                      next[idx] = { ...sp, nameEn: e.target.value };
                      setPlatforms(next);
                    }}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-200 bg-transparent"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] text-slate-400 mb-0.5">{ar ? 'نوع الأيقونة' : 'Icon Mode'}</label>
                  <select
                    value={sp.iconKind}
                    onChange={(e) => {
                      const next = [...platforms];
                      next[idx] = { ...sp, iconKind: e.target.value as SocialPlatformDefinition['iconKind'] };
                      setPlatforms(next);
                    }}
                    className="w-full px-2 py-1.5 rounded border border-slate-200 bg-white"
                  >
                    <option value="lucide">Built-in Icon</option>
                    <option value="custom_svg">Custom SVG</option>
                  </select>
                </div>
                <div className="sm:col-span-3 flex items-center justify-end gap-2 pt-3">
                  <label className="inline-flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={sp.isActive}
                      onChange={(e) => {
                        const next = [...platforms];
                        next[idx] = { ...sp, isActive: e.target.checked };
                        setPlatforms(next);
                      }}
                    />
                    <span>{ar ? 'نشط' : 'Active'}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => movePlatform(idx, -1)}
                    className="p-1 rounded border border-slate-200"
                    aria-label="Move up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => movePlatform(idx, 1)}
                    className="p-1 rounded border border-slate-200"
                    aria-label="Move down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  {!sp.isBuiltIn && (
                    <button
                      type="button"
                      onClick={() => setPlatforms((prev) => prev.filter((item) => item.id !== sp.id))}
                      className="p-1 text-rose-500"
                      aria-label="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {sp.iconKind === 'custom_svg' && (
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    {ar ? 'كود SVG مخصص (يتم تعقيمه تلقائياً لعناصر المتجهات الآمنة فقط)' : 'Custom SVG Markup (auto-sanitized to safe vector paths)'}
                  </label>
                  <textarea
                    rows={2}
                    dir="ltr"
                    value={sp.customSvg || ''}
                    onChange={(e) => {
                      const next = [...platforms];
                      next[idx] = { ...sp, customSvg: e.target.value };
                      setPlatforms(next);
                    }}
                    placeholder='<svg viewBox="0 0 24 24"><path d="..."/></svg>'
                    className="w-full px-2.5 py-1.5 rounded border border-slate-200 bg-transparent font-mono text-[11px]"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Section B: Company Official Social Links & Placement */}
      <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-950">
              {ar ? 'روابط الشركة الرسمية ومواضع الظهور' : 'Official Company Social Links & Placements'}
            </h2>
            <p className="text-slate-500 mt-0.5">
              {ar
                ? 'أدر روابط الأبرز الرسمية واختر أين تظهر (التذييل، صفحة التواصل، الرأس).'
                : 'Configure ABRAZ official channel URLs, visibility, order, and display placements.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const defaultPlat = platforms.find((p) => p.isActive) || platforms[0];
                const newLink: SocialLinkItem = {
                  id: `comp-sl-${Date.now()}`,
                  platform: defaultPlat?.key || 'website',
                  icon: defaultPlat?.iconValue || 'globe',
                  url: 'https://',
                  label: defaultPlat ? (ar ? defaultPlat.nameAr : defaultPlat.nameEn) : 'Link',
                  linkType: defaultPlat?.defaultLinkType || 'social',
                  isVisible: true,
                  displayLocations: ['footer', 'contact'],
                  order: (company.socialLinks || []).length + 1,
                };
                setCompany({ ...company, socialLinks: [...(company.socialLinks || []), newLink] });
              }}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{ar ? 'إضافة رابط رسمي' : 'Add Official Link'}</span>
            </button>
            <button
              type="button"
              disabled={savingCompany}
              onClick={handleSaveLinks}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A0F1A] text-white font-semibold disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingCompany ? '...' : ar ? 'حفظ الروابط الرسمية' : 'Save Official Links'}</span>
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {(company.socialLinks || []).map((link, idx) => (
            <div
              key={link.id}
              className="p-3.5 rounded-xl border border-slate-200 space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                <div className="sm:col-span-3 flex items-center gap-2">
                  <SocialPlatformIcon
                    platform={link.platform}
                    customSvg={link.customSvg}
                    platforms={platforms}
                    className="w-4 h-4 text-cyan-500 shrink-0"
                  />
                  <select
                    value={link.platform.toLowerCase()}
                    onChange={(e) => {
                      const plat = platforms.find((p) => p.key === e.target.value);
                      const copy = [...(company.socialLinks || [])];
                      copy[idx] = {
                        ...link,
                        platform: e.target.value,
                        icon: plat?.iconValue || e.target.value,
                        label: plat ? (ar ? plat.nameAr : plat.nameEn) : e.target.value,
                      };
                      setCompany({ ...company, socialLinks: copy });
                    }}
                    className="w-full px-2 py-1.5 rounded border border-slate-200 bg-white"
                  >
                    {platforms.map((p) => (
                      <option key={p.id} value={p.key}>
                        {ar ? p.nameAr : p.nameEn}
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  dir="ltr"
                  value={link.url}
                  onChange={(e) => {
                    const copy = [...(company.socialLinks || [])];
                    copy[idx] = { ...link, url: e.target.value };
                    setCompany({ ...company, socialLinks: copy });
                  }}
                  placeholder="https://..."
                  className="sm:col-span-5 px-2.5 py-1.5 rounded border border-slate-200 bg-transparent font-mono"
                />

                <input
                  value={link.label || ''}
                  onChange={(e) => {
                    const copy = [...(company.socialLinks || [])];
                    copy[idx] = { ...link, label: e.target.value };
                    setCompany({ ...company, socialLinks: copy });
                  }}
                  placeholder={ar ? 'اسم العرض' : 'Label'}
                  className="sm:col-span-2 px-2.5 py-1.5 rounded border border-slate-200 bg-transparent"
                />

                <div className="sm:col-span-2 flex items-center justify-end gap-1.5">
                  <label className="inline-flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={link.isVisible}
                      onChange={(e) => {
                        const copy = [...(company.socialLinks || [])];
                        copy[idx] = { ...link, isVisible: e.target.checked };
                        setCompany({ ...company, socialLinks: copy });
                      }}
                    />
                    <span>{ar ? 'إظهار' : 'Visible'}</span>
                  </label>
                  <button type="button" onClick={() => moveCompanyLink(idx, -1)} className="p-1 rounded hover:bg-slate-100">
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => moveCompanyLink(idx, 1)} className="p-1 rounded hover:bg-slate-100">
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCompany({
                        ...company,
                        socialLinks: (company.socialLinks || []).filter((x) => x.id !== link.id),
                      })
                    }
                    className="p-1 text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-500">
                <span>{ar ? 'مواضع الظهور:' : 'Display in:'}</span>
                {DISPLAY_LOCATIONS.map((loc) => {
                  const locs = link.displayLocations || ['footer', 'contact'];
                  const checked = locs.includes(loc.id);
                  return (
                    <label key={loc.id} className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const nextLocs = e.target.checked
                            ? [...locs, loc.id]
                            : locs.filter((x) => x !== loc.id);
                          const copy = [...(company.socialLinks || [])];
                          copy[idx] = { ...link, displayLocations: nextLocs };
                          setCompany({ ...company, socialLinks: copy });
                        }}
                      />
                      <span>{ar ? loc.ar : loc.en}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Section C: Unified Centralized Content Social & External Links Manager */}
      <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-slate-950">
            {ar
              ? 'إدارة الروابط الخارجية والاجتماعية للمحتوى (موحّدة)'
              : 'Centralized Content Social & External Links'}
          </h2>
          <p className="text-slate-500">
            {ar
              ? 'اربط أي مقال، منشور، مشروع، شريك، خدمة، عضو فريق أو Reel بروابطه الخارجية لتظهر للزوار كأيقونات فقط.'
              : 'Attach external & social links to any article, post, project, partner, service, team member, or reel.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">
              {ar ? 'نوع المحتوى' : 'Content Type'}
            </span>
            <select
              value={selectedEntityType}
              onChange={(e) => setSelectedEntityType(e.target.value as ContentSocialEntityType)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
            >
              {CONTENT_SOCIAL_ENTITY_TYPES.map((et) => (
                <option key={et} value={et}>
                  {ar ? CONTENT_SOCIAL_ENTITY_LABELS[et].ar : CONTENT_SOCIAL_ENTITY_LABELS[et].en}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-slate-700">
              {ar ? 'اختر العنصر' : 'Select Item'}
            </span>
            <select
              value={selectedEntityId}
              onChange={(e) => setSelectedEntityId(e.target.value)}
              disabled={availableEntities.length === 0}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs disabled:opacity-50"
            >
              {availableEntities.length === 0 ? (
                <option value="">{ar ? 'لا توجد عناصر متاحة' : 'No items available'}</option>
              ) : (
                availableEntities.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))
              )}
            </select>
          </label>
        </div>

        {selectedEntityId && (
          <ContentSocialLinksEditor
            token={token}
            entityType={selectedEntityType}
            entityId={selectedEntityId}
            lang={lang}
            onSaved={() => onContentLinksSaved?.()}
            showToast={showToast}
          />
        )}
      </div>
    </div>
  );
};
