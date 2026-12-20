import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, FileText, Image as ImageIcon, Plus, Save, Trash2, Upload } from 'lucide-react';
import type {
  ClientAccountPublic,
  CompanyInfo,
  HomepageContent,
  Language,
  PortfolioCategory,
  PortfolioEntityType,
  PortfolioProject,
  ServiceItem,
  SystemProduct,
  TeamMember,
  TestimonialItem,
} from '../../types/platform';
import { uploadFile } from '../../utils/fileUpload';
import { adminFetch } from './adminTypes';

const PORTFOLIO_CATEGORIES: Array<{ id: PortfolioCategory; ar: string; en: string }> = [
  { id: 'websites', ar: 'مواقع إلكترونية', en: 'Websites' },
  { id: 'applications', ar: 'تطبيقات', en: 'Applications' },
  { id: 'business_systems', ar: 'أنظمة أعمال', en: 'Business Systems' },
  { id: 'financial_projects', ar: 'مشاريع مالية', en: 'Financial Projects' },
  { id: 'administrative_solutions', ar: 'حلول إدارية', en: 'Administrative Solutions' },
  { id: 'digital_transformation', ar: 'تحول رقمي', en: 'Digital Transformation' },
  { id: 'consulting', ar: 'استشارات', en: 'Consulting' },
  { id: 'design', ar: 'تصميم وهوية', en: 'Design & Branding' },
  { id: 'automation', ar: 'أتمتة العمليات', en: 'Automation' },
  { id: 'data_analysis', ar: 'تحليل البيانات', en: 'Data Analysis' },
  { id: 'other', ar: 'أخرى', en: 'Other' },
];

const ENTITY_TYPE_OPTIONS: Array<{ id: PortfolioEntityType; ar: string; en: string }> = [
  { id: 'individual', ar: 'فرد', en: 'Individual' },
  { id: 'company', ar: 'شركة', en: 'Company' },
  { id: 'organization', ar: 'منظمة', en: 'Organization' },
  { id: 'office', ar: 'مكتب', en: 'Office' },
  { id: 'team', ar: 'فريق', en: 'Team' },
  { id: 'institution', ar: 'مؤسسة', en: 'Institution' },
  { id: 'government', ar: 'جهة حكومية', en: 'Government' },
  { id: 'other', ar: 'أخرى', en: 'Other' },
];

export const WebsiteCmsPanel: React.FC<{
  lang: Language;
  token: string;
  initialCompany: CompanyInfo;
  initialHomepage: HomepageContent;
  initialTestimonials: TestimonialItem[];
  onSaved: () => void;
  showToast: (m: string, t?: 'success' | 'error' | 'info') => void;
}> = ({ lang, token, initialCompany, initialHomepage, initialTestimonials, onSaved, showToast }) => {
  const [company, setCompany] = useState<CompanyInfo>(initialCompany);
  const [homepage, setHomepage] = useState<HomepageContent>(initialHomepage);
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>(initialTestimonials);
  const [saving, setSaving] = useState(false);

  const saveCms = async () => {
    setSaving(true);
    try {
      await Promise.all([
        adminFetch('/api/admin/company', token, { method: 'PUT', body: JSON.stringify(company) }),
        adminFetch('/api/admin/homepage', token, { method: 'PUT', body: JSON.stringify(homepage) }),
        adminFetch('/api/admin/testimonials', token, { method: 'PUT', body: JSON.stringify(testimonials) }),
      ]);
      onSaved();
      showToast(lang === 'ar' ? 'تم حفظ محتوى الموقع وإعدادات الشركة.' : 'Website CMS & Company settings saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleHeroImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadFile(file, { endpoint: '/api/admin/upload', token, isPrivate: false });
      setHomepage((h) => ({ ...h, heroImageUrl: res.fileUrl }));
      showToast('Hero image updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-slate-950 dark:text-white">
          {lang === 'ar' ? 'إدارة محتوى الموقع والهوية وSEO' : 'Website CMS, Company & SEO Settings'}
        </h2>
        <button
          type="button"
          disabled={saving}
          onClick={saveCms}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-xs font-semibold"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? '...' : lang === 'ar' ? 'حفظ كافة التغييرات' : 'Save Website CMS'}</span>
        </button>
      </div>

      {/* Homepage & Hero */}
      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-sm">{lang === 'ar' ? 'الواجهة الرئيسية والأقسام' : 'Homepage Hero & Sections'}</h3>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 cursor-pointer font-semibold">
            <Upload className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'تغيير صورة الواجهة' : 'Upload Hero Image'}</span>
            <input type="file" accept="image/*" onChange={handleHeroImage} className="hidden" />
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-medium mb-1">Hero Headline (AR)</label>
            <input
              value={homepage.heroHeadlineAr}
              onChange={(e) => setHomepage((h) => ({ ...h, heroHeadlineAr: e.target.value }))}
              className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Hero Headline (EN)</label>
            <input
              value={homepage.heroHeadlineEn}
              onChange={(e) => setHomepage((h) => ({ ...h, heroHeadlineEn: e.target.value }))}
              className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Hero Subtitle (AR)</label>
            <textarea
              rows={2}
              value={homepage.heroSubtitleAr}
              onChange={(e) => setHomepage((h) => ({ ...h, heroSubtitleAr: e.target.value }))}
              className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Hero Subtitle (EN)</label>
            <textarea
              rows={2}
              value={homepage.heroSubtitleEn}
              onChange={(e) => setHomepage((h) => ({ ...h, heroSubtitleEn: e.target.value }))}
              className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
            />
          </div>
        </div>

        <div>
          <div className="font-semibold mb-2">{lang === 'ar' ? 'الأقسام الظاهرة في الصفحة الرئيسية' : 'Homepage Section Visibility'}</div>
          <div className="flex flex-wrap gap-3">
            {Object.entries(homepage.visibleSections).map(([key, val]) => (
              <label key={key} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <input
                  type="checkbox"
                  checked={val}
                  onChange={(e) =>
                    setHomepage((h) => ({
                      ...h,
                      visibleSections: { ...h.visibleSections, [key]: e.target.checked },
                    }))
                  }
                />
                <span className="capitalize">{key}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Contact, Vision, Mission, Team Mode */}
      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-4 text-xs">
        <h3 className="font-bold text-sm">{lang === 'ar' ? 'بيانات المؤسسة والتواصل والمصطلحات' : 'Company Contact, Vision & Terminology'}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-medium mb-1">Official Email</label>
            <input
              value={company.email}
              onChange={(e) => setCompany((c) => ({ ...c, email: e.target.value }))}
              className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Phone / WhatsApp</label>
            <input
              value={company.phone}
              onChange={(e) => setCompany((c) => ({ ...c, phone: e.target.value }))}
              className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Team Directory Terminology</label>
            <select
              value={company.teamTerminologyMode}
              onChange={(e) => setCompany((c) => ({ ...c, teamTerminologyMode: e.target.value as 'team' | 'network' }))}
              className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="team">Team / فريق العمل</option>
              <option value="network">Professional Network / الشبكة المهنية</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-medium mb-1">Vision (AR)</label>
            <textarea
              rows={2}
              value={company.visionAr}
              onChange={(e) => setCompany((c) => ({ ...c, visionAr: e.target.value }))}
              className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Vision (EN)</label>
            <textarea
              rows={2}
              value={company.visionEn}
              onChange={(e) => setCompany((c) => ({ ...c, visionEn: e.target.value }))}
              className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
            />
          </div>
        </div>
      </div>

      {/* Verified Testimonials CRUD */}
      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-sm">
            {lang === 'ar' ? 'شهادات العملاء الموثقة (تُعرض فقط عند التفعيل والتوثيق)' : 'Verified Testimonials'}
          </h3>
          <button
            type="button"
            onClick={() =>
              setTestimonials((t) => [
                ...t,
                {
                  id: `test-${Date.now()}`,
                  authorName: '',
                  role: '',
                  organization: '',
                  quoteAr: '',
                  quoteEn: '',
                  isVerified: true,
                  isVisible: false,
                },
              ])
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </div>
        {testimonials.map((item, idx) => (
          <div key={item.id} className="p-3 rounded border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                placeholder="Author Name"
                value={item.authorName}
                onChange={(e) => {
                  const next = [...testimonials];
                  next[idx] = { ...item, authorName: e.target.value };
                  setTestimonials(next);
                }}
                className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
              />
              <input
                placeholder="Role"
                value={item.role}
                onChange={(e) => {
                  const next = [...testimonials];
                  next[idx] = { ...item, role: e.target.value };
                  setTestimonials(next);
                }}
                className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
              />
              <input
                placeholder="Organization"
                value={item.organization}
                onChange={(e) => {
                  const next = [...testimonials];
                  next[idx] = { ...item, organization: e.target.value };
                  setTestimonials(next);
                }}
                className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={item.isVisible}
                  onChange={(e) => {
                    const next = [...testimonials];
                    next[idx] = { ...item, isVisible: e.target.checked };
                    setTestimonials(next);
                  }}
                />
                <span>Visible Publicly</span>
              </label>
              <button
                type="button"
                onClick={() => setTestimonials((t) => t.filter((x) => x.id !== item.id))}
                className="text-rose-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const CatalogCrudPanel: React.FC<{
  mode: 'services' | 'systems' | 'portfolio';
  lang: Language;
  token: string;
  initialServices: ServiceItem[];
  initialSystems: SystemProduct[];
  initialPortfolio: PortfolioProject[];
  team?: TeamMember[];
  clients?: ClientAccountPublic[];
  onSaved: () => void;
  showToast: (m: string, t?: 'success' | 'error' | 'info') => void;
}> = ({
  mode,
  lang,
  token,
  initialServices,
  initialSystems,
  initialPortfolio,
  team = [],
  clients = [],
  onSaved,
  showToast,
}) => {
  const ar = lang === 'ar';
  const [services, setServices] = useState<ServiceItem[]>(initialServices);
  const [systems, setSystems] = useState<SystemProduct[]>(initialSystems);
  const [portfolio, setPortfolio] = useState<PortfolioProject[]>(initialPortfolio);
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(initialPortfolio[0]?.id || null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setServices(initialServices);
    setSystems(initialSystems);
    setPortfolio(initialPortfolio);
  }, [initialPortfolio, initialServices, initialSystems]);

  const saveMode = async () => {
    setSaving(true);
    try {
      if (mode === 'services') {
        await adminFetch('/api/admin/services', token, { method: 'PUT', body: JSON.stringify(services) });
      } else if (mode === 'systems') {
        await adminFetch('/api/admin/systems', token, { method: 'PUT', body: JSON.stringify(systems) });
      } else {
        await adminFetch('/api/admin/portfolio', token, { method: 'PUT', body: JSON.stringify(portfolio) });
      }
      onSaved();
      showToast(ar ? 'تم الحفظ بنجاح.' : 'Saved successfully.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const updateProject = (id: string, patch: Partial<PortfolioProject>) => {
    setPortfolio((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const uploadProjectAsset = async (
    projectId: string,
    target: 'cover' | 'logo' | 'gallery' | 'pdf',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadFile(file, { endpoint: '/api/admin/upload', token, isPrivate: false });
      const prj = portfolio.find((p) => p.id === projectId);
      if (!prj) return;
      if (target === 'cover') {
        updateProject(projectId, { coverImageUrl: res.fileUrl });
      } else if (target === 'logo') {
        updateProject(projectId, { clientLogoUrl: res.fileUrl });
      } else if (target === 'gallery') {
        updateProject(projectId, { galleryUrls: [...(prj.galleryUrls || []), res.fileUrl] });
      } else if (target === 'pdf') {
        updateProject(projectId, {
          pdfs: [
            ...(prj.pdfs || []),
            {
              id: `pdf-${Date.now()}`,
              title: file.name.replace(/\.[^.]+$/, ''),
              fileUrl: res.fileUrl,
              fileName: file.name,
              fileSizeBytes: res.fileSizeBytes,
            },
          ],
        });
      }
      showToast(ar ? 'تم رفع الملف. اضغط حفظ لتثبيت التغييرات.' : 'File uploaded. Click Save.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-slate-950 dark:text-white capitalize">
          {mode === 'services'
            ? ar
              ? 'إدارة الخدمات'
              : 'Services Management'
            : mode === 'systems'
            ? ar
              ? 'إدارة الأنظمة'
              : 'Systems Management'
            : ar
            ? 'إدارة معرض الأعمال والمشاريع'
            : 'Portfolio & Client Case Studies'}
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (mode === 'services') {
                setServices((p) => [
                  ...p,
                  {
                    id: `srv-${Date.now()}`,
                    slug: `service-${Date.now().toString(36)}`,
                    category: 'administrative',
                    titleAr: 'خدمة جديدة',
                    titleEn: 'New Service',
                    shortDescAr: '',
                    shortDescEn: '',
                    descriptionAr: '',
                    descriptionEn: '',
                    icon: 'Layers',
                    benefitsAr: [],
                    benefitsEn: [],
                    deliverablesAr: [],
                    deliverablesEn: [],
                    processAr: [],
                    processEn: [],
                    estimatedDurationAr: '',
                    estimatedDurationEn: '',
                    pricingModel: 'custom_quote',
                    customQuoteAvailable: true,
                    relatedServiceIds: [],
                    ctaLabelAr: 'اطلب الخدمة',
                    ctaLabelEn: 'Request Service',
                    isVisible: true,
                    isFeatured: false,
                    order: p.length + 1,
                  },
                ]);
              } else if (mode === 'systems') {
                setSystems((p) => [
                  ...p,
                  {
                    id: `sys-${Date.now()}`,
                    slug: `system-${Date.now().toString(36)}`,
                    kind: 'custom',
                    category: 'Business Systems',
                    nameAr: 'نظام جديد',
                    nameEn: 'New System',
                    shortDescAr: '',
                    shortDescEn: '',
                    descriptionAr: '',
                    descriptionEn: '',
                    featuresAr: [],
                    featuresEn: [],
                    screenshots: ['/assets/systems-erp.jpg'],
                    deploymentOptionsAr: [],
                    deploymentOptionsEn: [],
                    pricingModel: 'custom_quote',
                    status: 'custom_only',
                    ctaLabelAr: 'اطلب النظام',
                    ctaLabelEn: 'Request System',
                    relatedSystemIds: [],
                    isVisible: true,
                    isFeatured: false,
                    order: p.length + 1,
                  },
                ]);
              } else {
                const newId = `prj-${Date.now()}`;
                setPortfolio((p) => [
                  ...p,
                  {
                    id: newId,
                    slug: `project-${Date.now().toString(36)}`,
                    category: 'websites',
                    entityType: 'company',
                    titleAr: 'مشروع جديد',
                    titleEn: 'New Project',
                    summaryAr: '',
                    summaryEn: '',
                    descriptionAr: '',
                    descriptionEn: '',
                    problemAr: '',
                    problemEn: '',
                    solutionAr: '',
                    solutionEn: '',
                    resultsAr: '',
                    resultsEn: '',
                    clientName: '',
                    clientLogoUrl: '',
                    showClientName: false,
                    showClientLogo: false,
                    clientPermitted: false,
                    projectDate: new Date().toISOString().slice(0, 7),
                    status: 'completed',
                    servicesProvided: [],
                    technologies: [],
                    contributorIds: [],
                    contributorRoles: [],
                    coverImageUrl: '/assets/portfolio-platform.jpg',
                    galleryUrls: [],
                    pdfs: [],
                    entityLinks: [],
                    relatedProjectIds: [],
                    isVisible: true,
                    isFeatured: false,
                    order: p.length + 1,
                  },
                ]);
                setExpandedProjectId(newId);
              }
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{ar ? 'إضافة عنصر' : 'Add Item'}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={saveMode}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-xs font-semibold"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? '...' : ar ? 'حفظ' : 'Save'}</span>
          </button>
        </div>
      </div>

      {mode === 'services' && (
        <div className="space-y-3 text-xs">
          {services.map((srv, idx) => (
            <div key={srv.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  placeholder="Title AR"
                  value={srv.titleAr}
                  onChange={(e) => {
                    const next = [...services];
                    next[idx] = { ...srv, titleAr: e.target.value };
                    setServices(next);
                  }}
                  className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent font-semibold"
                />
                <input
                  placeholder="Title EN"
                  value={srv.titleEn}
                  onChange={(e) => {
                    const next = [...services];
                    next[idx] = { ...srv, titleEn: e.target.value };
                    setServices(next);
                  }}
                  className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent font-semibold"
                />
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={srv.isVisible}
                      onChange={(e) => {
                        const next = [...services];
                        next[idx] = { ...srv, isVisible: e.target.checked };
                        setServices(next);
                      }}
                    />
                    <span>Visible</span>
                  </label>
                  <label className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={srv.isFeatured}
                      onChange={(e) => {
                        const next = [...services];
                        next[idx] = { ...srv, isFeatured: e.target.checked };
                        setServices(next);
                      }}
                    />
                    <span>Featured</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setServices((p) => p.filter((x) => x.id !== srv.id))}
                    className="text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  placeholder="Short Desc AR"
                  value={srv.shortDescAr}
                  onChange={(e) => {
                    const next = [...services];
                    next[idx] = { ...srv, shortDescAr: e.target.value };
                    setServices(next);
                  }}
                  className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                />
                <input
                  placeholder="Short Desc EN"
                  value={srv.shortDescEn}
                  onChange={(e) => {
                    const next = [...services];
                    next[idx] = { ...srv, shortDescEn: e.target.value };
                    setServices(next);
                  }}
                  className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {mode === 'systems' && (
        <div className="space-y-3 text-xs">
          {systems.map((sys, idx) => (
            <div key={sys.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <input
                  placeholder="Name AR"
                  value={sys.nameAr}
                  onChange={(e) => {
                    const next = [...systems];
                    next[idx] = { ...sys, nameAr: e.target.value };
                    setSystems(next);
                  }}
                  className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent font-semibold"
                />
                <input
                  placeholder="Name EN"
                  value={sys.nameEn}
                  onChange={(e) => {
                    const next = [...systems];
                    next[idx] = { ...sys, nameEn: e.target.value };
                    setSystems(next);
                  }}
                  className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent font-semibold"
                />
                <select
                  value={sys.kind}
                  onChange={(e) => {
                    const next = [...systems];
                    next[idx] = { ...sys, kind: e.target.value as 'ready_made' | 'custom' };
                    setSystems(next);
                  }}
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="ready_made">Ready-Made</option>
                  <option value="custom">Custom Built</option>
                </select>
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={sys.isVisible}
                      onChange={(e) => {
                        const next = [...systems];
                        next[idx] = { ...sys, isVisible: e.target.checked };
                        setSystems(next);
                      }}
                    />
                    <span>Visible</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setSystems((p) => p.filter((x) => x.id !== sys.id))}
                    className="text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  placeholder="Short Desc AR"
                  value={sys.shortDescAr}
                  onChange={(e) => {
                    const next = [...systems];
                    next[idx] = { ...sys, shortDescAr: e.target.value };
                    setSystems(next);
                  }}
                  className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                />
                <input
                  placeholder="Short Desc EN"
                  value={sys.shortDescEn}
                  onChange={(e) => {
                    const next = [...systems];
                    next[idx] = { ...sys, shortDescEn: e.target.value };
                    setSystems(next);
                  }}
                  className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {mode === 'portfolio' && (
        <div className="space-y-4 text-xs">
          {portfolio.map((prj) => {
            const expanded = expandedProjectId === prj.id;
            return (
              <div
                key={prj.id}
                className="p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setExpandedProjectId(expanded ? null : prj.id)}
                    className="flex items-center gap-2 text-start font-bold text-sm text-slate-950 dark:text-white"
                  >
                    {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    <span>{ar ? prj.titleAr : prj.titleEn}</span>
                    <span className="text-[11px] font-mono font-normal text-slate-400">
                      ({prj.entityType || 'other'} · {prj.category})
                    </span>
                  </button>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={prj.isVisible}
                        onChange={(e) => updateProject(prj.id, { isVisible: e.target.checked })}
                      />
                      <span>{ar ? 'ظاهر' : 'Visible'}</span>
                    </label>
                    <label className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={prj.isFeatured}
                        onChange={(e) => updateProject(prj.id, { isFeatured: e.target.checked })}
                      />
                      <span>{ar ? 'مميز' : 'Featured'}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setPortfolio((p) => p.filter((x) => x.id !== prj.id))}
                      className="text-rose-600 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    placeholder={ar ? 'عنوان المشروع (عربي)' : 'Project Title (AR)'}
                    value={prj.titleAr}
                    onChange={(e) => updateProject(prj.id, { titleAr: e.target.value })}
                    className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent font-semibold"
                  />
                  <input
                    placeholder={ar ? 'عنوان المشروع (إنجليزي)' : 'Project Title (EN)'}
                    value={prj.titleEn}
                    onChange={(e) => updateProject(prj.id, { titleEn: e.target.value })}
                    className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent font-semibold"
                  />
                  <input
                    dir="ltr"
                    placeholder="Slug (URL)"
                    value={prj.slug}
                    onChange={(e) => updateProject(prj.id, { slug: e.target.value })}
                    className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent font-mono"
                  />
                </div>

                {expanded && (
                  <div className="space-y-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                    {/* Entity Type, Category, Status, Date */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium mb-1">
                          {ar ? 'نوع الجهة / المستفيد' : 'Entity Type'}
                        </label>
                        <select
                          value={prj.entityType || 'company'}
                          onChange={(e) =>
                            updateProject(prj.id, { entityType: e.target.value as PortfolioEntityType })
                          }
                          className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        >
                          {ENTITY_TYPE_OPTIONS.map((et) => (
                            <option key={et.id} value={et.id}>
                              {ar ? et.ar : et.en}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium mb-1">{ar ? 'التصنيف' : 'Category'}</label>
                        <select
                          value={prj.category}
                          onChange={(e) =>
                            updateProject(prj.id, { category: e.target.value as PortfolioCategory })
                          }
                          className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        >
                          {PORTFOLIO_CATEGORIES.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {ar ? cat.ar : cat.en}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium mb-1">{ar ? 'الحالة' : 'Status'}</label>
                        <select
                          value={prj.status}
                          onChange={(e) =>
                            updateProject(prj.id, { status: e.target.value as PortfolioProject['status'] })
                          }
                          className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        >
                          <option value="completed">{ar ? 'مكتمل' : 'Completed'}</option>
                          <option value="ongoing">{ar ? 'قيد التنفيذ' : 'Ongoing'}</option>
                          <option value="internal_flagship">{ar ? 'نظام داخلي / رائد' : 'Internal Flagship'}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium mb-1">{ar ? 'تاريخ التنفيذ' : 'Project Date'}</label>
                        <input
                          value={prj.projectDate}
                          onChange={(e) => updateProject(prj.id, { projectDate: e.target.value })}
                          placeholder="2025-03"
                          className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                        />
                      </div>
                    </div>

                    {/* Client Linking & Visibility Controls */}
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 space-y-3">
                      <div className="font-bold">{ar ? 'بيانات الجهة / العميل وصلاحية العرض' : 'Client Linking & Display Controls'}</div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <select
                          value={prj.clientId || ''}
                          onChange={(e) => {
                            const cid = e.target.value;
                            const matched = clients.find((c) => c.id === cid);
                            updateProject(prj.id, {
                              clientId: cid || undefined,
                              clientName: matched ? matched.companyName || matched.fullName : prj.clientName,
                            });
                          }}
                          className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        >
                          <option value="">{ar ? '— ربط بعميل من CRM (اختياري) —' : '— Link CRM Client (Optional) —'}</option>
                          {clients.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.companyName ? `${c.companyName} (${c.fullName})` : c.fullName}
                            </option>
                          ))}
                        </select>
                        <input
                          placeholder={ar ? 'اسم الجهة / العميل للعرض' : 'Client / Entity Display Name'}
                          value={prj.clientName || ''}
                          onChange={(e) => updateProject(prj.id, { clientName: e.target.value })}
                          className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                        <div className="flex items-center gap-2">
                          {prj.clientLogoUrl && (
                            <img src={prj.clientLogoUrl} alt="" className="w-8 h-8 rounded object-contain bg-white border p-0.5" />
                          )}
                          <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer font-semibold">
                            <Upload className="w-3 h-3" />
                            <span>{ar ? 'شعار الجهة' : 'Client Logo'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => uploadProjectAsset(prj.id, 'logo', e)}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-4">
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={prj.clientPermitted}
                            onChange={(e) => updateProject(prj.id, { clientPermitted: e.target.checked })}
                          />
                          <span>{ar ? 'موافقة العميل على النشر' : 'Client Publication Permitted'}</span>
                        </label>
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={Boolean(prj.showClientName)}
                            onChange={(e) => updateProject(prj.id, { showClientName: e.target.checked })}
                          />
                          <span>{ar ? 'إظهار اسم الجهة' : 'Show Client Name'}</span>
                        </label>
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={Boolean(prj.showClientLogo)}
                            onChange={(e) => updateProject(prj.id, { showClientLogo: e.target.checked })}
                          />
                          <span>{ar ? 'إظهار شعار الجهة' : 'Show Client Logo'}</span>
                        </label>
                      </div>
                    </div>

                    {/* Summaries, Descriptions, Problem, Solution, Results */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        placeholder={ar ? 'ملخص قصير (عربي)' : 'Summary (AR)'}
                        value={prj.summaryAr}
                        onChange={(e) => updateProject(prj.id, { summaryAr: e.target.value })}
                        className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <input
                        placeholder={ar ? 'ملخص قصير (إنجليزي)' : 'Summary (EN)'}
                        value={prj.summaryEn}
                        onChange={(e) => updateProject(prj.id, { summaryEn: e.target.value })}
                        className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <textarea
                        rows={2}
                        placeholder={ar ? 'الوصف التفصيلي (عربي)' : 'Detailed Description (AR)'}
                        value={prj.descriptionAr}
                        onChange={(e) => updateProject(prj.id, { descriptionAr: e.target.value })}
                        className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <textarea
                        rows={2}
                        placeholder={ar ? 'الوصف التفصيلي (إنجليزي)' : 'Detailed Description (EN)'}
                        value={prj.descriptionEn}
                        onChange={(e) => updateProject(prj.id, { descriptionEn: e.target.value })}
                        className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <textarea
                        rows={2}
                        placeholder={ar ? 'التحدي / المشكلة (عربي)' : 'Challenge (AR)'}
                        value={prj.problemAr}
                        onChange={(e) => updateProject(prj.id, { problemAr: e.target.value })}
                        className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <textarea
                        rows={2}
                        placeholder={ar ? 'الحل المنفذ (عربي)' : 'Solution (AR)'}
                        value={prj.solutionAr}
                        onChange={(e) => updateProject(prj.id, { solutionAr: e.target.value })}
                        className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <input
                        placeholder={ar ? 'النتائج المتحققة (عربي)' : 'Results (AR)'}
                        value={prj.resultsAr || ''}
                        onChange={(e) => updateProject(prj.id, { resultsAr: e.target.value })}
                        className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <input
                        placeholder={ar ? 'النتائج المتحققة (إنجليزي)' : 'Results (EN)'}
                        value={prj.resultsEn || ''}
                        onChange={(e) => updateProject(prj.id, { resultsEn: e.target.value })}
                        className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                    </div>

                    {/* Services, Technologies, External URL */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        placeholder={ar ? 'الخدمات المقدمة (مفصولة بفاصلة)' : 'Services Provided (comma separated)'}
                        value={(prj.servicesProvided || []).join(', ')}
                        onChange={(e) =>
                          updateProject(prj.id, {
                            servicesProvided: e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          })
                        }
                        className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <input
                        placeholder={ar ? 'التقنيات المستخدمة (مفصولة بفاصلة)' : 'Technologies (comma separated)'}
                        value={(prj.technologies || []).join(', ')}
                        onChange={(e) =>
                          updateProject(prj.id, {
                            technologies: e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          })
                        }
                        className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                      <input
                        dir="ltr"
                        placeholder={ar ? 'رابط خارجي للمشروع' : 'External Project URL'}
                        value={prj.externalUrl || ''}
                        onChange={(e) => updateProject(prj.id, { externalUrl: e.target.value })}
                        className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent font-mono"
                      />
                    </div>

                    {/* Media Assets (Cover, Gallery, PDFs) */}
                    <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 cursor-pointer font-semibold">
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>{ar ? 'صورة الغلاف' : 'Cover Image'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => uploadProjectAsset(prj.id, 'cover', e)}
                            className="hidden"
                          />
                        </label>
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 cursor-pointer font-semibold">
                          <Plus className="w-3.5 h-3.5" />
                          <span>{ar ? 'إضافة صورة للمعرض' : 'Add Gallery Image'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => uploadProjectAsset(prj.id, 'gallery', e)}
                            className="hidden"
                          />
                        </label>
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 cursor-pointer font-semibold">
                          <FileText className="w-3.5 h-3.5" />
                          <span>{ar ? 'إرفاق ملف PDF' : 'Attach PDF'}</span>
                          <input
                            type="file"
                            accept="application/pdf"
                            onChange={(e) => uploadProjectAsset(prj.id, 'pdf', e)}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {prj.galleryUrls && prj.galleryUrls.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {prj.galleryUrls.map((gUrl, gIdx) => (
                            <div key={gIdx} className="relative w-16 h-16 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700">
                              <img src={gUrl} alt="" className="w-full h-full object-cover" />
                              <button
                                type="button"
                                onClick={() =>
                                  updateProject(prj.id, {
                                    galleryUrls: prj.galleryUrls.filter((_, idx) => idx !== gIdx),
                                  })
                                }
                                className="absolute top-0.5 end-0.5 px-1 rounded bg-rose-600 text-white text-[10px]"
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {prj.pdfs && prj.pdfs.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {prj.pdfs.map((pdf) => (
                            <span
                              key={pdf.id}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800"
                            >
                              <FileText className="w-3 h-3" />
                              <span>{pdf.fileName}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateProject(prj.id, {
                                    pdfs: (prj.pdfs || []).filter((x) => x.id !== pdf.id),
                                  })
                                }
                                className="text-rose-600 font-bold"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Team Contributors + Roles */}
                    {team.length > 0 && (
                      <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                        <div className="font-bold">{ar ? 'أعضاء الفريق المساهمون وأدوارهم' : 'Team Contributors & Roles'}</div>
                        <div className="flex flex-wrap gap-2">
                          {team.map((member) => {
                            const checked = (prj.contributorIds || []).includes(member.id);
                            return (
                              <label
                                key={member.id}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) => {
                                    const nextIds = e.target.checked
                                      ? [...(prj.contributorIds || []), member.id]
                                      : (prj.contributorIds || []).filter((id) => id !== member.id);
                                    updateProject(prj.id, { contributorIds: nextIds });
                                  }}
                                />
                                <span>{ar ? member.nameAr : member.nameEn}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
