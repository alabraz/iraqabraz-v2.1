import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  Building2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileCode2,
  FileText,
  FolderArchive,
  FolderKanban,
  Globe,
  Image as ImageIcon,
  Lock,
  Palette,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { adminFetch } from './adminTypes';
import { ContentSocialLinksEditor } from './ContentSocialLinksEditor';
import { GlassPillSelect } from '../ui/GlassPillSelect';
import { formatBytes } from '../../utils/fileUpload';
import {
  ASSET_CATEGORY_LABELS,
  getCategoryLabel,
  PRIMARY_PORTFOLIO_CATEGORIES,
  PROJECT_LIFECYCLE_LABELS,
  RELATIONSHIP_STATUS_LABELS,
  RELATIONSHIP_TYPE_LABELS,
} from '../../utils/portfolioLabels';
import { normalizeProjectStatus } from '../../utils/portfolioMath';
import type {
  BrandColorToken,
  BrandIdentityRecord,
  BrandLogoVariation,
  BrandTypographyToken,
  ClientRelationshipStatus,
  ClientRelationshipType,
  PortfolioAssetCategory,
  PortfolioAssetRecord,
  PortfolioCategory,
  PortfolioClientRecord,
  PortfolioEntityType,
  PortfolioProject,
  ProjectLifecycleStatus,
  ProjectWorkStage,
} from '../../types/platform';

interface PortfolioPartnersAdminPanelProps {
  lang: 'ar' | 'en';
  token: string;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onChanged: () => void;
}

type SubTab = 'projects' | 'clients' | 'brands' | 'files';

interface FullPayload {
  projects: PortfolioProject[];
  clients: PortfolioClientRecord[];
  brandIdentities: BrandIdentityRecord[];
  assets: PortfolioAssetRecord[];
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

function makeUid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export const PortfolioPartnersAdminPanel: React.FC<PortfolioPartnersAdminPanelProps> = ({
  lang,
  token,
  showToast,
  onChanged,
}) => {
  const ar = lang === 'ar';
  const [subTab, setSubTab] = useState<SubTab>('projects');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  const [payload, setPayload] = useState<FullPayload>({
    projects: [],
    clients: [],
    brandIdentities: [],
    assets: [],
  });

  // Modals / Drawers
  const [editingProject, setEditingProject] = useState<Partial<PortfolioProject> | null>(null);
  const [editingClient, setEditingClient] = useState<Partial<PortfolioClientRecord> | null>(null);
  const [editingBrand, setEditingBrand] = useState<Partial<BrandIdentityRecord> | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{
    kind: 'projects' | 'clients' | 'brands' | 'assets';
    id: string;
    label: string;
  } | null>(null);
  const [previewAsset, setPreviewAsset] = useState<PortfolioAssetRecord | null>(null);

  // File Manager upload state
  const [uploadForm, setUploadForm] = useState<{
    visibility: 'public' | 'internal';
    fileCategory: PortfolioAssetCategory;
    projectId: string;
    clientId: string;
    brandIdentityId: string;
  }>({
    visibility: 'public',
    fileCategory: 'document',
    projectId: '',
    clientId: '',
    brandIdentityId: '',
  });
  const [uploadingFile, setUploadingFile] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<FullPayload>('/api/admin/portfolio/full', token);
      setPayload({
        projects: res.projects || [],
        clients: res.clients || [],
        brandIdentities: res.brandIdentities || [],
        assets: res.assets || [],
      });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : ar ? 'تعذر تحميل البيانات.' : 'Failed to load data.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [token, showToast, ar]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const uploadSinglePortfolioFile = async (
    file: File,
    opts: {
      visibility: 'public' | 'internal';
      fileCategory: PortfolioAssetCategory;
      projectId?: string;
      clientId?: string;
      brandIdentityId?: string;
    }
  ): Promise<PortfolioAssetRecord> => {
    const base64Data = await fileToBase64(file);
    const res = await adminFetch<{ asset: PortfolioAssetRecord }>(
      '/api/admin/portfolio/upload',
      token,
      {
        method: 'POST',
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          base64Data,
          visibility: opts.visibility,
          fileCategory: opts.fileCategory,
          projectId: opts.projectId || undefined,
          clientId: opts.clientId || undefined,
          brandIdentityId: opts.brandIdentityId || undefined,
        }),
      }
    );
    return res.asset;
  };

  const handleDeleteConfirm = async () => {
    if (!confirmDelete) return;
    setSaving(true);
    try {
      await adminFetch(`/api/admin/portfolio/${confirmDelete.kind}/${confirmDelete.id}`, token, {
        method: 'DELETE',
      });
      showToast(ar ? 'تم الحذف بنجاح.' : 'Deleted successfully.', 'success');
      setConfirmDelete(null);
      await loadData();
      onChanged();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : ar ? 'فشل الحذف.' : 'Delete failed.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  // ---------------- PROJECT HANDLERS ----------------
  const startNewProject = () => {
    setEditingProject({
      titleAr: '',
      titleEn: '',
      slug: '',
      category: 'websites',
      entityType: 'company',
      projectLifecycleStatus: 'completed',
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
      businessActivityAr: '',
      businessActivityEn: '',
      projectDate: new Date().toISOString().slice(0, 7),
      technologies: [],
      servicesProvided: [],
      workStages: [],
      galleryUrls: [],
      coverImageUrl: '',
      liveUrl: '',
      previewUrl: '',
      partnerClientId: '',
      brandIdentityId: '',
      clientName: '',
      clientLogoUrl: '',
      clientPermitted: true,
      showClientName: true,
      showClientLogo: true,
      isVisible: true,
      isFeatured: false,
      isArchived: false,
      seoTitleAr: '',
      seoTitleEn: '',
      seoDescriptionAr: '',
      seoDescriptionEn: '',
      ogImageUrl: '',
    });
  };

  const saveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;
    if (!editingProject.titleAr?.trim() && !editingProject.titleEn?.trim()) {
      showToast(ar ? 'يرجى إدخال اسم المشروع.' : 'Project title is required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const isEdit = Boolean(editingProject.id);
      const url = isEdit
        ? `/api/admin/portfolio/projects/${editingProject.id}`
        : '/api/admin/portfolio/projects';
      await adminFetch(url, token, {
        method: isEdit ? 'PATCH' : 'POST',
        body: JSON.stringify(editingProject),
      });
      showToast(ar ? 'تم حفظ المشروع بنجاح.' : 'Project saved.', 'success');
      setEditingProject(null);
      await loadData();
      onChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : ar ? 'فشل حفظ المشروع.' : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const patchProject = async (id: string, body: Record<string, unknown>, msgAr: string, msgEn: string) => {
    try {
      await adminFetch(`/api/admin/portfolio/projects/${id}`, token, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      showToast(ar ? msgAr : msgEn, 'success');
      await loadData();
      onChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  const moveProjectOrder = async (index: number, delta: -1 | 1) => {
    const sorted = [...payload.projects].sort((a, b) => a.order - b.order);
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= sorted.length) return;
    const current = sorted[index];
    const swap = sorted[targetIdx];
    await Promise.all([
      adminFetch(`/api/admin/portfolio/projects/${current.id}`, token, {
        method: 'PATCH',
        body: JSON.stringify({ order: swap.order }),
      }),
      adminFetch(`/api/admin/portfolio/projects/${swap.id}`, token, {
        method: 'PATCH',
        body: JSON.stringify({ order: current.order }),
      }),
    ]);
    await loadData();
    onChanged();
  };

  // ---------------- CLIENT HANDLERS ----------------
  const startNewClient = () => {
    setEditingClient({
      nameAr: '',
      nameEn: '',
      slug: '',
      logoUrl: '',
      businessActivityAr: '',
      businessActivityEn: '',
      industry: '',
      descriptionAr: '',
      descriptionEn: '',
      websiteUrl: '',
      relationshipType: 'business_partner',
      relationshipStatus: 'active',
      cooperationStartDate: new Date().toISOString().slice(0, 7),
      servicesDelivered: [],
      displayOrder: payload.clients.length + 1,
      isPublic: true,
      isArchived: false,
    });
  };

  const saveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient) return;
    if (!editingClient.nameAr?.trim() && !editingClient.nameEn?.trim()) {
      showToast(ar ? 'يرجى إدخال اسم الشركة أو الشريك.' : 'Client name is required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const isEdit = Boolean(editingClient.id);
      const url = isEdit
        ? `/api/admin/portfolio/clients/${editingClient.id}`
        : '/api/admin/portfolio/clients';
      await adminFetch(url, token, {
        method: isEdit ? 'PATCH' : 'POST',
        body: JSON.stringify(editingClient),
      });
      showToast(ar ? 'تم حفظ بيانات الشريك بنجاح.' : 'Client saved.', 'success');
      setEditingClient(null);
      await loadData();
      onChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : ar ? 'فشل الحفظ.' : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const patchClient = async (id: string, body: Record<string, unknown>, msgAr: string, msgEn: string) => {
    try {
      await adminFetch(`/api/admin/portfolio/clients/${id}`, token, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      showToast(ar ? msgAr : msgEn, 'success');
      await loadData();
      onChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  // ---------------- BRAND HANDLERS ----------------
  const startNewBrand = () => {
    setEditingBrand({
      brandNameAr: '',
      brandNameEn: '',
      slug: '',
      clientId: '',
      projectId: '',
      primaryLogoUrl: '',
      logoVariations: [],
      colorPalette: [],
      typography: [],
      usagePatternsAr: '',
      usagePatternsEn: '',
      guidelinesPdfUrl: '',
      mockupUrls: [],
      designDate: new Date().toISOString().slice(0, 7),
      descriptionAr: '',
      descriptionEn: '',
      displayOrder: payload.brandIdentities.length + 1,
      isPublic: true,
      isArchived: false,
    });
  };

  const saveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBrand) return;
    if (!editingBrand.brandNameAr?.trim() && !editingBrand.brandNameEn?.trim()) {
      showToast(ar ? 'يرجى إدخال اسم العلامة.' : 'Brand name is required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const isEdit = Boolean(editingBrand.id);
      const url = isEdit
        ? `/api/admin/portfolio/brands/${editingBrand.id}`
        : '/api/admin/portfolio/brands';
      await adminFetch(url, token, {
        method: isEdit ? 'PATCH' : 'POST',
        body: JSON.stringify(editingBrand),
      });
      showToast(ar ? 'تم حفظ الهوية البصرية بنجاح.' : 'Brand identity saved.', 'success');
      setEditingBrand(null);
      await loadData();
      onChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : ar ? 'فشل الحفظ.' : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const patchBrand = async (id: string, body: Record<string, unknown>, msgAr: string, msgEn: string) => {
    try {
      await adminFetch(`/api/admin/portfolio/brands/${id}`, token, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      showToast(ar ? msgAr : msgEn, 'success');
      await loadData();
      onChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error', 'error');
    }
  };

  // ---------------- FILE MANAGER UPLOAD ----------------
  const handleFileManagerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      await uploadSinglePortfolioFile(file, uploadForm);
      showToast(
        uploadForm.visibility === 'internal'
          ? ar
            ? 'تم رفع الملف إلى التخزين الداخلي المحمي.'
            : 'Uploaded to private internal storage.'
          : ar
          ? 'تم رفع الملف إلى التخزين العام بنجاح.'
          : 'Uploaded to public storage.',
        'success'
      );
      await loadData();
      onChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : ar ? 'فشل رفع الملف.' : 'Upload failed.', 'error');
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  const q = search.trim().toLowerCase();
  const sortedProjects = [...payload.projects]
    .sort((a, b) => a.order - b.order)
    .filter((p) => !q || `${p.titleAr} ${p.titleEn} ${p.slug} ${p.clientName || ''}`.toLowerCase().includes(q));
  const sortedClients = [...payload.clients]
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .filter((c) => !q || `${c.nameAr} ${c.nameEn} ${c.industry}`.toLowerCase().includes(q));
  const sortedBrands = [...payload.brandIdentities]
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .filter((b) => !q || `${b.brandNameAr} ${b.brandNameEn}`.toLowerCase().includes(q));
  const filteredAssets = payload.assets.filter(
    (a) => !q || `${a.fileName} ${a.fileType} ${a.visibility}`.toLowerCase().includes(q)
  );

  const tabs: Array<{ id: SubTab; ar: string; en: string; count: number; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'projects', ar: 'المشاريع', en: 'Projects', count: payload.projects.length, icon: FolderKanban },
    { id: 'clients', ar: 'العملاء والشركاء', en: 'Clients & Partners', count: payload.clients.length, icon: Building2 },
    { id: 'brands', ar: 'الهويات البصرية', en: 'Brand Identities', count: payload.brandIdentities.length, icon: Palette },
    { id: 'files', ar: 'مدير الملفات', en: 'File Manager', count: payload.assets.length, icon: FolderArchive },
  ];

  const isPreviewable = (asset: PortfolioAssetRecord) =>
    /^(image\/(png|jpeg|jpg|webp|svg\+xml)|application\/pdf)$/i.test(asset.mimeType) ||
    ['png', 'jpg', 'jpeg', 'webp', 'svg', 'pdf'].includes(asset.fileType.toLowerCase());

  return (
    <div className="space-y-6 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F294A]">
            {ar ? 'إدارة الأعمال والمشاريع والشركاء' : 'Portfolio, Partners & Brand Library CMS'}
          </h2>
          <p className="text-slate-500 mt-0.5">
            {ar
              ? 'إدارة متكاملة للمشاريع ودراسات الحالة، العملاء والشركاء، الهويات البصرية، مع فصل صارم بين الملفات العامة والداخلية.'
              : 'Manage projects, case studies, partner logos, brand identity books, and strictly separated public/internal assets.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {subTab === 'projects' && (
            <button
              type="button"
              onClick={startNewProject}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F294A] text-white font-semibold hover:bg-[#0F4C81]"
            >
              <Plus className="w-4 h-4" />
              <span>{ar ? 'مشروع جديد' : 'New Project'}</span>
            </button>
          )}
          {subTab === 'clients' && (
            <button
              type="button"
              onClick={startNewClient}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F294A] text-white font-semibold hover:bg-[#0F4C81]"
            >
              <Plus className="w-4 h-4" />
              <span>{ar ? 'عميل / شريك جديد' : 'New Client / Partner'}</span>
            </button>
          )}
          {subTab === 'brands' && (
            <button
              type="button"
              onClick={startNewBrand}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F294A] text-white font-semibold hover:bg-[#0F4C81]"
            >
              <Plus className="w-4 h-4" />
              <span>{ar ? 'هوية بصرية جديدة' : 'New Brand Identity'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-Tabs + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-2.5 rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl font-semibold transition-colors ${
                  active
                    ? 'bg-[#0F294A] text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{ar ? tab.ar : tab.en}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={ar ? 'بحث سريع...' : 'Quick search...'}
            className="w-full ps-8 pe-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:bg-white"
          />
        </div>
      </div>

      {loading ? (
        <div className="p-12 rounded-2xl border border-slate-200 bg-white text-center text-slate-500">
          {ar ? 'جاري تحميل البيانات...' : 'Loading portfolio system...'}
        </div>
      ) : (
        <>
          {/* ==================== SUB-TAB 1: PROJECTS ==================== */}
          {subTab === 'projects' && (
            <div className="space-y-3">
              {sortedProjects.length === 0 ? (
                <div className="p-12 rounded-2xl border border-slate-200 bg-white text-center text-slate-500">
                  {ar ? 'لا توجد مشاريع مسجلة.' : 'No projects found.'}
                </div>
              ) : (
                sortedProjects.map((proj, idx) => {
                  const lc = PROJECT_LIFECYCLE_LABELS[normalizeProjectStatus(proj)];
                  const linkedClient = payload.clients.find((c) => c.id === proj.partnerClientId);
                  return (
                    <div
                      key={proj.id}
                      className={`p-4 rounded-2xl border bg-white flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                        proj.isArchived ? 'border-amber-200 bg-amber-50/30 opacity-80' : 'border-slate-200'
                      }`}
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-24 h-16 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                          {proj.coverImageUrl ? (
                            <img src={proj.coverImageUrl} alt={proj.titleEn} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-slate-300">
                              <ImageIcon className="w-5 h-5" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-sm text-[#0F294A] truncate">
                              {ar ? proj.titleAr : proj.titleEn}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${lc.badgeClass}`}>
                              {ar ? lc.ar : lc.en}
                            </span>
                            {proj.isFeatured && (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-semibold">
                                <Star className="w-3 h-3 fill-amber-500" />
                                {ar ? 'مميز' : 'Featured'}
                              </span>
                            )}
                            {proj.isArchived && (
                              <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-semibold">
                                {ar ? 'مؤرشف' : 'Archived'}
                              </span>
                            )}
                            {!proj.isVisible && (
                              <span className="px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-[#DC2626] text-[10px] font-semibold">
                                {ar ? 'مخفي / مسودة' : 'Draft / Hidden'}
                              </span>
                            )}
                          </div>
                          <div className="text-slate-500 flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[#0F4C81]">{getCategoryLabel(proj.category, lang)}</span>
                            <span>·</span>
                            <span className="tabular-nums">{proj.projectDate}</span>
                            {linkedClient && (
                              <>
                                <span>·</span>
                                <span>{ar ? linkedClient.nameAr : linkedClient.nameEn}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveProjectOrder(idx, -1)}
                          disabled={idx === 0}
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-30"
                          title={ar ? 'تحريك لأعلى' : 'Move Up'}
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveProjectOrder(idx, 1)}
                          disabled={idx === sortedProjects.length - 1}
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-30"
                          title={ar ? 'تحريك لأسفل' : 'Move Down'}
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            patchProject(
                              proj.id,
                              { isFeatured: !proj.isFeatured },
                              proj.isFeatured ? 'تمت إزالة التمييز.' : 'تم تمييز المشروع بالرئيسية.',
                              'Featured status updated.'
                            )
                          }
                          className={`p-2 rounded-lg border transition-colors ${
                            proj.isFeatured
                              ? 'border-amber-300 bg-amber-50 text-amber-600'
                              : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                          }`}
                          title={ar ? 'تمييز في الرئيسية' : 'Feature on homepage'}
                        >
                          <Star className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            patchProject(
                              proj.id,
                              { isVisible: !proj.isVisible },
                              proj.isVisible ? 'تم تحويل المشروع إلى مسودة مخفية.' : 'تم نشر المشروع للعامة.',
                              'Visibility updated.'
                            )
                          }
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                          title={proj.isVisible ? (ar ? 'إخفاء / مسودة' : 'Unpublish') : ar ? 'نشر للعامة' : 'Publish'}
                        >
                          {proj.isVisible ? <Eye className="w-3.5 h-3.5 text-emerald-600" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            patchProject(
                              proj.id,
                              { isArchived: !proj.isArchived },
                              proj.isArchived ? 'تم استرجاع المشروع من الأرشيف.' : 'تمت أرشفة المشروع.',
                              'Archive state updated.'
                            )
                          }
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                          title={proj.isArchived ? (ar ? 'استرجاع' : 'Restore') : ar ? 'أرشفة' : 'Archive'}
                        >
                          {proj.isArchived ? <ArchiveRestore className="w-3.5 h-3.5 text-[#0F4C81]" /> : <Archive className="w-3.5 h-3.5" />}
                        </button>
                        {proj.isVisible && !proj.isArchived && (
                          <a
                            href={`/portfolio/${proj.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 rounded-lg border border-slate-200 text-[#0F4C81] hover:bg-slate-50"
                            title={ar ? 'معاينة الصفحة العامة' : 'Preview public page'}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingProject({ ...proj })}
                          className="p-2 rounded-lg border border-slate-200 text-[#0F294A] hover:bg-slate-50"
                          title={ar ? 'تعديل' : 'Edit'}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDelete({
                              kind: 'projects',
                              id: proj.id,
                              label: ar ? proj.titleAr : proj.titleEn,
                            })
                          }
                          className="p-2 rounded-lg border border-red-200 text-[#DC2626] hover:bg-red-50"
                          title={ar ? 'حذف' : 'Delete'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ==================== SUB-TAB 2: CLIENTS & PARTNERS ==================== */}
          {subTab === 'clients' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sortedClients.map((client) => {
                const relType = RELATIONSHIP_TYPE_LABELS[client.relationshipType];
                const relStatus = RELATIONSHIP_STATUS_LABELS[client.relationshipStatus];
                const projectCount = payload.projects.filter((p) => p.partnerClientId === client.id).length;
                return (
                  <div
                    key={client.id}
                    className={`p-4 rounded-2xl border bg-white flex flex-col justify-between gap-4 ${
                      client.isArchived ? 'border-amber-200 bg-amber-50/30 opacity-80' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="w-16 h-16 rounded-xl border border-slate-200 bg-[#F6F8FC] p-2 flex items-center justify-center shrink-0">
                        {client.logoUrl ? (
                          <img src={client.logoUrl} alt={client.nameEn} className="max-w-full max-h-full object-contain" />
                        ) : (
                          <Building2 className="w-6 h-6 text-slate-300" />
                        )}
                      </div>
                      <div className="min-w-0 space-y-1 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-sm text-[#0F294A]">
                            {ar ? client.nameAr : client.nameEn}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${relStatus.badgeClass}`}>
                            {ar ? relStatus.ar : relStatus.en}
                          </span>
                          {!client.isPublic && (
                            <span className="px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-[#DC2626] text-[10px] font-semibold">
                              {ar ? 'غير منشور' : 'Hidden'}
                            </span>
                          )}
                        </div>
                        <div className="text-slate-500">
                          {ar ? relType?.ar : relType?.en} · {client.industry || client.businessActivityAr}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {projectCount} {ar ? 'مشاريع مرتبطة' : 'linked projects'}
                          {client.cooperationStartDate ? ` · ${ar ? 'منذ' : 'Since'} ${client.cooperationStartDate}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-1.5 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() =>
                          patchClient(
                            client.id,
                            { isPublic: !client.isPublic },
                            client.isPublic ? 'تم إخفاء الجهة من الموقع.' : 'تم نشر الجهة.',
                            'Visibility updated.'
                          )
                        }
                        className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                      >
                        {client.isPublic ? <Eye className="w-3.5 h-3.5 text-emerald-600" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          patchClient(
                            client.id,
                            { isArchived: !client.isArchived },
                            client.isArchived ? 'تمت الاستعادة.' : 'تمت الأرشفة.',
                            'Archive updated.'
                          )
                        }
                        className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                      >
                        {client.isArchived ? <ArchiveRestore className="w-3.5 h-3.5 text-[#0F4C81]" /> : <Archive className="w-3.5 h-3.5" />}
                      </button>
                      <a
                        href={`/partners/${client.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg border border-slate-200 text-[#0F4C81] hover:bg-slate-50"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => setEditingClient({ ...client })}
                        className="p-2 rounded-lg border border-slate-200 text-[#0F294A] hover:bg-slate-50"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({
                            kind: 'clients',
                            id: client.id,
                            label: ar ? client.nameAr : client.nameEn,
                          })
                        }
                        className="p-2 rounded-lg border border-red-200 text-[#DC2626] hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ==================== SUB-TAB 3: BRAND IDENTITIES ==================== */}
          {subTab === 'brands' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sortedBrands.map((brand) => (
                <div
                  key={brand.id}
                  className={`rounded-2xl border bg-white overflow-hidden flex flex-col justify-between ${
                    brand.isArchived ? 'border-amber-200 bg-amber-50/30 opacity-80' : 'border-slate-200'
                  }`}
                >
                  <div>
                    <div className="h-28 bg-[#F6F8FC] border-b border-slate-100 flex items-center justify-center p-4">
                      {brand.primaryLogoUrl ? (
                        <img
                          src={brand.primaryLogoUrl}
                          alt={brand.brandNameEn}
                          className="max-h-16 max-w-full object-contain"
                        />
                      ) : (
                        <Palette className="w-8 h-8 text-slate-300" />
                      )}
                    </div>
                    {brand.colorPalette.length > 0 && (
                      <div className="flex h-2.5 w-full">
                        {brand.colorPalette.slice(0, 6).map((c) => (
                          <div key={c.id} className="flex-1" style={{ backgroundColor: c.hex }} />
                        ))}
                      </div>
                    )}
                    <div className="p-4 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-[#0F294A]">
                          {ar ? brand.brandNameAr : brand.brandNameEn}
                        </span>
                        {!brand.isPublic && (
                          <span className="px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-[#DC2626] text-[10px] font-semibold">
                            {ar ? 'خاص / غير منشور' : 'Internal'}
                          </span>
                        )}
                      </div>
                      <div className="text-slate-500">
                        {brand.logoVariations.length} {ar ? 'نسخ شعار' : 'logos'} · {brand.colorPalette.length}{' '}
                        {ar ? 'ألوان' : 'colors'} · {brand.typography.length} {ar ? 'خطوط' : 'fonts'} ·{' '}
                        {brand.mockupUrls.length} {ar ? 'نماذج' : 'mockups'}
                      </div>
                    </div>
                  </div>
                  <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        patchBrand(
                          brand.id,
                          { isPublic: !brand.isPublic },
                          brand.isPublic ? 'تم تحويل الهوية إلى خاصة.' : 'تم نشر الهوية للعامة.',
                          'Visibility updated.'
                        )
                      }
                      className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                    >
                      {brand.isPublic ? <Eye className="w-3.5 h-3.5 text-emerald-600" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    <a
                      href={`/brand-identities/${brand.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-lg border border-slate-200 text-[#0F4C81] hover:bg-slate-50"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setEditingBrand({ ...brand })}
                      className="p-2 rounded-lg border border-slate-200 text-[#0F294A] hover:bg-slate-50"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({
                          kind: 'brands',
                          id: brand.id,
                          label: ar ? brand.brandNameAr : brand.brandNameEn,
                        })
                      }
                      className="p-2 rounded-lg border border-red-200 text-[#DC2626] hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ==================== SUB-TAB 4: FILE MANAGER ==================== */}
          {subTab === 'files' && (
            <div className="space-y-5">
              {/* Upload Console */}
              <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#0F294A]">
                      {ar ? 'رفع ملف جديد (PDF, SVG, PNG, JPG, WEBP, AI, EPS, ZIP)' : 'Upload Asset (PDF, SVG, PNG, JPG, WEBP, AI, EPS, ZIP)'}
                    </h3>
                    <p className="text-slate-500 mt-0.5">
                      {ar
                        ? 'الملفات الداخلية تُحفظ تلقائياً في حاوية خاصة محمية ولا تظهر إطلاقاً في الموقع العام.'
                        : 'Internal assets route strictly to private storage and never appear on the public website.'}
                    </p>
                  </div>

                  {/* Explicit Public vs Internal Toggle */}
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setUploadForm((p) => ({ ...p, visibility: 'public' }))}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold ${
                        uploadForm.visibility === 'public'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-600'
                      }`}
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>{ar ? 'عام / منشور' : 'Public'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setUploadForm((p) => ({ ...p, visibility: 'internal' }))}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold ${
                        uploadForm.visibility === 'internal'
                          ? 'bg-[#DC2626] text-white'
                          : 'text-slate-600'
                      }`}
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>{ar ? 'داخلي / خاص' : 'Internal'}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {ar ? 'تصنيف الملف' : 'Category'}
                    </label>
                    <GlassPillSelect
                      value={uploadForm.fileCategory}
                      onChange={(v: string) => setUploadForm((p) => ({ ...p, fileCategory: v as PortfolioAssetCategory }))}
                      size="sm"
                      className="w-full"
                      options={Object.entries(ASSET_CATEGORY_LABELS).map(([k, lbl]) => ({
                        value: k,
                        label: ar ? lbl.ar : lbl.en,
                      }))}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {ar ? 'ربط بمشروع' : 'Link Project'}
                    </label>
                    <select
                      value={uploadForm.projectId}
                      onChange={(e) => setUploadForm((p) => ({ ...p, projectId: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                    >
                      <option value="">{ar ? 'بدون ربط' : 'None'}</option>
                      {payload.projects.map((pr) => (
                        <option key={pr.id} value={pr.id}>
                          {ar ? pr.titleAr : pr.titleEn}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {ar ? 'ربط بعميل / شريك' : 'Link Partner'}
                    </label>
                    <select
                      value={uploadForm.clientId}
                      onChange={(e) => setUploadForm((p) => ({ ...p, clientId: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                    >
                      <option value="">{ar ? 'بدون ربط' : 'None'}</option>
                      {payload.clients.map((cl) => (
                        <option key={cl.id} value={cl.id}>
                          {ar ? cl.nameAr : cl.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {ar ? 'ربط بهوية بصرية' : 'Link Brand'}
                    </label>
                    <select
                      value={uploadForm.brandIdentityId}
                      onChange={(e) => setUploadForm((p) => ({ ...p, brandIdentityId: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                    >
                      <option value="">{ar ? 'بدون ربط' : 'None'}</option>
                      {payload.brandIdentities.map((br) => (
                        <option key={br.id} value={br.id}>
                          {ar ? br.brandNameAr : br.brandNameEn}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F294A] text-white font-semibold hover:bg-[#0F4C81] cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>{uploadingFile ? (ar ? 'جاري الرفع...' : 'Uploading...') : ar ? 'اختيار ملف ورفعه' : 'Choose & Upload File'}</span>
                  <input
                    type="file"
                    accept=".pdf,.svg,.png,.jpg,.jpeg,.webp,.ai,.eps,.zip"
                    onChange={handleFileManagerUpload}
                    disabled={uploadingFile}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Assets Table */}
              <div className="rounded-2xl border border-slate-200 bg-white overflow-x-auto">
                <table className="w-full text-start border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-3 px-4 text-start font-semibold">{ar ? 'الملف' : 'File'}</th>
                      <th className="py-3 px-3 text-start font-semibold">{ar ? 'الخصوصية' : 'Visibility'}</th>
                      <th className="py-3 px-3 text-start font-semibold">{ar ? 'التصنيف' : 'Category'}</th>
                      <th className="py-3 px-3 text-start font-semibold">{ar ? 'النوع / الحجم' : 'Type / Size'}</th>
                      <th className="py-3 px-3 text-start font-semibold">{ar ? 'التاريخ' : 'Date'}</th>
                      <th className="py-3 px-4 text-end font-semibold">{ar ? 'إجراءات' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAssets.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-400">
                          {ar ? 'لا توجد ملفات مطابقة.' : 'No assets found.'}
                        </td>
                      </tr>
                    ) : (
                      filteredAssets.map((asset) => (
                        <tr key={asset.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-semibold text-[#0F294A]">
                            <div className="flex items-center gap-2 max-w-[260px]">
                              {asset.fileType === 'ai' || asset.fileType === 'eps' ? (
                                <FileCode2 className="w-4 h-4 text-[#0F4C81] shrink-0" />
                              ) : (
                                <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                              )}
                              <span className="truncate">{asset.fileName}</span>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            {asset.visibility === 'internal' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-[#DC2626] text-[10px] font-semibold">
                                <Lock className="w-3 h-3" />
                                {ar ? 'داخلي' : 'Internal'}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold">
                                <Globe className="w-3 h-3" />
                                {ar ? 'عام' : 'Public'}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-slate-600">
                            {ar
                              ? ASSET_CATEGORY_LABELS[asset.fileCategory]?.ar || asset.fileCategory
                              : ASSET_CATEGORY_LABELS[asset.fileCategory]?.en || asset.fileCategory}
                          </td>
                          <td className="py-3 px-3 text-slate-500 uppercase tabular-nums">
                            {asset.fileType}
                            {asset.fileSizeBytes ? ` · ${formatBytes(asset.fileSizeBytes)}` : ''}
                          </td>
                          <td className="py-3 px-3 text-slate-500 tabular-nums">
                            {(asset.createdAt || '').slice(0, 10)}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-end gap-1.5">
                              {isPreviewable(asset) && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewAsset(asset)}
                                  className="p-1.5 rounded-lg border border-slate-200 text-[#0F4C81] hover:bg-slate-50"
                                  title={ar ? 'معاينة' : 'Preview'}
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <a
                                href={asset.fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                download
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                                title={ar ? 'تحميل' : 'Download'}
                              >
                                <Download className="w-3.5 h-3.5" />
                              </a>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDelete({
                                    kind: 'assets',
                                    id: asset.id,
                                    label: asset.fileName,
                                  })
                                }
                                className="p-1.5 rounded-lg border border-red-200 text-[#DC2626] hover:bg-red-50"
                                title={ar ? 'حذف' : 'Delete'}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* ==================== MODAL: PROJECT EDITOR ==================== */}
      {editingProject && (
        <div className="fixed inset-0 z-50 bg-[#0F294A]/50 backdrop-blur-xs flex items-start justify-center p-4 overflow-y-auto">
          <form
            onSubmit={saveProject}
            className="w-full max-w-4xl bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-5 my-8"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#0F294A]">
                {editingProject.id ? (ar ? 'تعديل المشروع' : 'Edit Project') : ar ? 'إضافة مشروع جديد' : 'New Project'}
              </h3>
              <button type="button" onClick={() => setEditingProject(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'اسم المشروع (عربي) *' : 'Title (Arabic) *'}</label>
                <input
                  type="text"
                  required
                  value={editingProject.titleAr || ''}
                  onChange={(e) => setEditingProject((p) => ({ ...p, titleAr: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'اسم المشروع (إنجليزي)' : 'Title (English)'}</label>
                <input
                  type="text"
                  value={editingProject.titleEn || ''}
                  onChange={(e) => setEditingProject((p) => ({ ...p, titleEn: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'التصنيف' : 'Category'}</label>
                <select
                  value={editingProject.category || 'websites'}
                  onChange={(e) => setEditingProject((p) => ({ ...p, category: e.target.value as PortfolioCategory }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  {PRIMARY_PORTFOLIO_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {getCategoryLabel(c, lang)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'حالة المشروع' : 'Lifecycle Status'}</label>
                <select
                  value={editingProject.projectLifecycleStatus || 'completed'}
                  onChange={(e) =>
                    setEditingProject((p) => ({
                      ...p,
                      projectLifecycleStatus: e.target.value as ProjectLifecycleStatus,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  {Object.entries(PROJECT_LIFECYCLE_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {ar ? lbl.ar : lbl.en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'العميل / الشريك المرتبط' : 'Linked Partner / Client'}</label>
                <select
                  value={editingProject.partnerClientId || ''}
                  onChange={(e) => setEditingProject((p) => ({ ...p, partnerClientId: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="">{ar ? 'بدون ربط' : 'None'}</option>
                  {payload.clients.map((cl) => (
                    <option key={cl.id} value={cl.id}>
                      {ar ? cl.nameAr : cl.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'الهوية البصرية المرتبطة' : 'Linked Brand Identity'}</label>
                <select
                  value={editingProject.brandIdentityId || ''}
                  onChange={(e) => setEditingProject((p) => ({ ...p, brandIdentityId: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="">{ar ? 'بدون ربط' : 'None'}</option>
                  {payload.brandIdentities.map((br) => (
                    <option key={br.id} value={br.id}>
                      {ar ? br.brandNameAr : br.brandNameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'النشاط التجاري (عربي)' : 'Business Activity (AR)'}</label>
                <input
                  type="text"
                  value={editingProject.businessActivityAr || ''}
                  onChange={(e) => setEditingProject((p) => ({ ...p, businessActivityAr: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'النشاط التجاري (إنجليزي)' : 'Business Activity (EN)'}</label>
                <input
                  type="text"
                  value={editingProject.businessActivityEn || ''}
                  onChange={(e) => setEditingProject((p) => ({ ...p, businessActivityEn: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'تاريخ المشروع' : 'Project Date'}</label>
                <input
                  type="text"
                  placeholder="2026-01"
                  value={editingProject.projectDate || ''}
                  onChange={(e) => setEditingProject((p) => ({ ...p, projectDate: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'نوع الجهة' : 'Entity Type'}</label>
                <select
                  value={editingProject.entityType || 'company'}
                  onChange={(e) =>
                    setEditingProject((p) => ({ ...p, entityType: e.target.value as PortfolioEntityType }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  {['company', 'organization', 'office', 'institution', 'government', 'team', 'individual', 'other'].map(
                    (et) => (
                      <option key={et} value={et}>
                        {et}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'رابط الموقع المباشر' : 'Live Website URL'}</label>
                <input
                  type="url"
                  value={editingProject.liveUrl || editingProject.externalUrl || ''}
                  onChange={(e) =>
                    setEditingProject((p) => ({ ...p, liveUrl: e.target.value, externalUrl: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'رابط المعاينة' : 'Preview URL'}</label>
                <input
                  type="url"
                  value={editingProject.previewUrl || ''}
                  onChange={(e) => setEditingProject((p) => ({ ...p, previewUrl: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
            </div>

            {/* Cover & Gallery Uploads */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="font-bold text-[#0F294A]">
                  {ar ? 'الصورة الرئيسية ومعرض الصور' : 'Cover Image & Gallery'}
                </label>
                <div className="flex items-center gap-2">
                  <label className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-[#0F4C81] font-semibold cursor-pointer hover:bg-slate-50">
                    {ar ? 'رفع صورة رئيسية' : 'Upload Cover'}
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const asset = await uploadSinglePortfolioFile(file, {
                            visibility: 'public',
                            fileCategory: 'screenshot',
                            projectId: editingProject.id,
                          });
                          setEditingProject((p) => ({ ...p, coverImageUrl: asset.fileUrl }));
                          showToast(ar ? 'تم رفع الصورة الرئيسية.' : 'Cover uploaded.', 'success');
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Upload error', 'error');
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <label className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-[#0F4C81] font-semibold cursor-pointer hover:bg-slate-50">
                    {ar ? 'إضافة صور للمعرض' : 'Add Gallery Images'}
                    <input
                      type="file"
                      multiple
                      accept=".png,.jpg,.jpeg,.webp"
                      className="hidden"
                      onChange={async (e) => {
                        const files = Array.from(e.target.files || []);
                        if (!files.length) return;
                        try {
                          const uploaded: string[] = [];
                          for (const f of files) {
                            const asset = await uploadSinglePortfolioFile(f, {
                              visibility: 'public',
                              fileCategory: 'screenshot',
                              projectId: editingProject.id,
                            });
                            uploaded.push(asset.fileUrl);
                          }
                          setEditingProject((p) => ({
                            ...p,
                            galleryUrls: [...(p?.galleryUrls || []), ...uploaded],
                          }));
                          showToast(ar ? 'تمت إضافة الصور.' : 'Gallery updated.', 'success');
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Upload error', 'error');
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>
              <input
                type="text"
                placeholder={ar ? 'أو الصق رابط الصورة الرئيسية...' : 'Or paste cover image URL...'}
                value={editingProject.coverImageUrl || ''}
                onChange={(e) => setEditingProject((p) => ({ ...p, coverImageUrl: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
              />
              {(editingProject.galleryUrls || []).length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {(editingProject.galleryUrls || []).map((url, idx) => (
                    <div key={idx} className="relative w-20 h-16 rounded-lg overflow-hidden border border-slate-200 bg-white">
                      <img src={url} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          setEditingProject((p) => ({
                            ...p,
                            galleryUrls: (p?.galleryUrls || []).filter((_, i) => i !== idx),
                          }))
                        }
                        className="absolute top-0.5 end-0.5 w-5 h-5 rounded-full bg-white/90 text-[#DC2626] flex items-center justify-center shadow-xs"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'ملخص قصير (عربي)' : 'Summary (AR)'}</label>
                <textarea rows={2} value={editingProject.summaryAr || ''} onChange={(e) => setEditingProject((p) => ({ ...p, summaryAr: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'ملخص قصير (إنجليزي)' : 'Summary (EN)'}</label>
                <textarea rows={2} value={editingProject.summaryEn || ''} onChange={(e) => setEditingProject((p) => ({ ...p, summaryEn: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'الوصف الكامل (عربي)' : 'Description (AR)'}</label>
                <textarea rows={3} value={editingProject.descriptionAr || ''} onChange={(e) => setEditingProject((p) => ({ ...p, descriptionAr: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'الوصف الكامل (إنجليزي)' : 'Description (EN)'}</label>
                <textarea rows={3} value={editingProject.descriptionEn || ''} onChange={(e) => setEditingProject((p) => ({ ...p, descriptionEn: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'المشكلة / الحاجة (عربي)' : 'Problem / Need (AR)'}</label>
                <textarea rows={2} value={editingProject.problemAr || ''} onChange={(e) => setEditingProject((p) => ({ ...p, problemAr: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'الحل المنفذ (عربي)' : 'Solution (AR)'}</label>
                <textarea rows={2} value={editingProject.solutionAr || ''} onChange={(e) => setEditingProject((p) => ({ ...p, solutionAr: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'النتائج الموثقة (عربي)' : 'Verified Results (AR)'}</label>
                <textarea rows={2} value={editingProject.resultsAr || ''} onChange={(e) => setEditingProject((p) => ({ ...p, resultsAr: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'النتائج الموثقة (إنجليزي)' : 'Verified Results (EN)'}</label>
                <textarea rows={2} value={editingProject.resultsEn || ''} onChange={(e) => setEditingProject((p) => ({ ...p, resultsEn: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'التقنيات (مفصولة بفاصلة)' : 'Technologies (comma-separated)'}</label>
                <input
                  type="text"
                  value={(editingProject.technologies || []).join(', ')}
                  onChange={(e) =>
                    setEditingProject((p) => ({
                      ...p,
                      technologies: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'الخدمات المقدمة (مفصولة بفاصلة)' : 'Services Delivered (comma-separated)'}</label>
                <input
                  type="text"
                  value={(editingProject.servicesProvided || []).join(', ')}
                  onChange={(e) =>
                    setEditingProject((p) => ({
                      ...p,
                      servicesProvided: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
            </div>

            {/* Work Stages Builder */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0F294A]">{ar ? 'مراحل العمل والتنفيذ' : 'Work Stages'}</span>
                <button
                  type="button"
                  onClick={() =>
                    setEditingProject((p) => ({
                      ...p,
                      workStages: [
                        ...(p?.workStages || []),
                        { id: makeUid('stage'), titleAr: '', titleEn: '', descAr: '', descEn: '' },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[#0F4C81] font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{ar ? 'إضافة مرحلة' : 'Add Stage'}</span>
                </button>
              </div>
              {(editingProject.workStages || []).map((st: ProjectWorkStage, idx: number) => (
                <div key={st.id || idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start bg-white p-2.5 rounded-xl border border-slate-200">
                  <input
                    type="text"
                    placeholder={ar ? 'عنوان المرحلة (عربي)' : 'Stage Title (AR)'}
                    value={st.titleAr}
                    onChange={(e) =>
                      setEditingProject((p) => {
                        const next = [...(p?.workStages || [])];
                        next[idx] = { ...next[idx], titleAr: e.target.value };
                        return { ...p, workStages: next };
                      })
                    }
                    className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-200"
                  />
                  <input
                    type="text"
                    placeholder={ar ? 'عنوان المرحلة (EN)' : 'Stage Title (EN)'}
                    value={st.titleEn}
                    onChange={(e) =>
                      setEditingProject((p) => {
                        const next = [...(p?.workStages || [])];
                        next[idx] = { ...next[idx], titleEn: e.target.value };
                        return { ...p, workStages: next };
                      })
                    }
                    className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-200"
                  />
                  <input
                    type="text"
                    placeholder={ar ? 'وصف مختصر' : 'Description'}
                    value={ar ? st.descAr : st.descEn}
                    onChange={(e) =>
                      setEditingProject((p) => {
                        const next = [...(p?.workStages || [])];
                        next[idx] = ar
                          ? { ...next[idx], descAr: e.target.value }
                          : { ...next[idx], descEn: e.target.value };
                        return { ...p, workStages: next };
                      })
                    }
                    className="sm:col-span-5 px-2.5 py-1.5 rounded-lg border border-slate-200"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setEditingProject((p) => ({
                        ...p,
                        workStages: (p?.workStages || []).filter((_, i) => i !== idx),
                      }))
                    }
                    className="sm:col-span-1 p-1.5 rounded-lg text-[#DC2626] hover:bg-red-50 flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* SEO Fields */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">SEO Title (AR)</label>
                <input
                  type="text"
                  value={editingProject.seoTitleAr || ''}
                  onChange={(e) => setEditingProject((p) => ({ ...p, seoTitleAr: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">SEO Description (AR)</label>
                <input
                  type="text"
                  value={editingProject.seoDescriptionAr || ''}
                  onChange={(e) => setEditingProject((p) => ({ ...p, seoDescriptionAr: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white"
                />
              </div>
            </div>

            {/* Toggles */}
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                <input type="checkbox" checked={Boolean(editingProject.isVisible)} onChange={(e) => setEditingProject((p) => ({ ...p, isVisible: e.target.checked }))} />
                {ar ? 'منشور للعامة' : 'Published'}
              </label>
              <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                <input type="checkbox" checked={Boolean(editingProject.isFeatured)} onChange={(e) => setEditingProject((p) => ({ ...p, isFeatured: e.target.checked }))} />
                {ar ? 'مشروع مميز في الرئيسية' : 'Featured on Home'}
              </label>
              <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                <input type="checkbox" checked={Boolean(editingProject.clientPermitted)} onChange={(e) => setEditingProject((p) => ({ ...p, clientPermitted: e.target.checked }))} />
                {ar ? 'مصرح بإظهار اسم وشعار العميل' : 'Client permitted public credit'}
              </label>
            </div>

            {editingProject.id && (
              <ContentSocialLinksEditor
                token={token}
                entityType="project"
                entityId={editingProject.id}
                lang={lang}
                showToast={showToast}
                onSaved={() => onChanged()}
              />
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setEditingProject(null)} className="px-4 py-2 rounded-xl border border-slate-200 font-semibold text-slate-600">
                {ar ? 'إلغاء' : 'Cancel'}
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-[#0F294A] text-white font-semibold hover:bg-[#0F4C81] disabled:opacity-50">
                {saving ? '...' : ar ? 'حفظ المشروع' : 'Save Project'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: CLIENT / PARTNER EDITOR ==================== */}
      {editingClient && (
        <div className="fixed inset-0 z-50 bg-[#0F294A]/50 backdrop-blur-xs flex items-start justify-center p-4 overflow-y-auto">
          <form
            onSubmit={saveClient}
            className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4 my-8"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#0F294A]">
                {editingClient.id ? (ar ? 'تعديل بيانات العميل / الشريك' : 'Edit Partner') : ar ? 'إضافة عميل / شريك' : 'New Partner'}
              </h3>
              <button type="button" onClick={() => setEditingClient(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'الاسم (عربي) *' : 'Name (AR) *'}</label>
                <input type="text" required value={editingClient.nameAr || ''} onChange={(e) => setEditingClient((p) => ({ ...p, nameAr: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'الاسم (إنجليزي)' : 'Name (EN)'}</label>
                <input type="text" value={editingClient.nameEn || ''} onChange={(e) => setEditingClient((p) => ({ ...p, nameEn: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'نوع العلاقة' : 'Relationship Type'}</label>
                <select
                  value={editingClient.relationshipType || 'business_partner'}
                  onChange={(e) => setEditingClient((p) => ({ ...p, relationshipType: e.target.value as ClientRelationshipType }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  {Object.entries(RELATIONSHIP_TYPE_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {ar ? lbl.ar : lbl.en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'حالة العلاقة' : 'Relationship Status'}</label>
                <select
                  value={editingClient.relationshipStatus || 'active'}
                  onChange={(e) => setEditingClient((p) => ({ ...p, relationshipStatus: e.target.value as ClientRelationshipStatus }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  {Object.entries(RELATIONSHIP_STATUS_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {ar ? lbl.ar : lbl.en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'النشاط التجاري / القطاع' : 'Industry / Activity'}</label>
                <input type="text" value={editingClient.industry || ''} onChange={(e) => setEditingClient((p) => ({ ...p, industry: e.target.value, businessActivityAr: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'تاريخ بدء التعاون' : 'Cooperation Start'}</label>
                <input type="text" placeholder="2025-01" value={editingClient.cooperationStartDate || ''} onChange={(e) => setEditingClient((p) => ({ ...p, cooperationStartDate: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'الموقع الإلكتروني' : 'Website URL'}</label>
                <input type="url" value={editingClient.websiteUrl || ''} onChange={(e) => setEditingClient((p) => ({ ...p, websiteUrl: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div className="sm:col-span-2 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700">{ar ? 'الشعار (مع حفظ الألوان الأصلية)' : 'Logo'}</label>
                  <label className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[#0F4C81] font-semibold cursor-pointer">
                    {ar ? 'رفع شعار' : 'Upload Logo'}
                    <input
                      type="file"
                      accept=".png,.svg,.jpg,.jpeg,.webp"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const asset = await uploadSinglePortfolioFile(file, {
                            visibility: 'public',
                            fileCategory: 'logo',
                            clientId: editingClient.id,
                          });
                          setEditingClient((p) => ({ ...p, logoUrl: asset.fileUrl }));
                          showToast(ar ? 'تم رفع الشعار.' : 'Logo uploaded.', 'success');
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Upload error', 'error');
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                <input type="text" placeholder="/assets/..." value={editingClient.logoUrl || ''} onChange={(e) => setEditingClient((p) => ({ ...p, logoUrl: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'نبذة (عربي)' : 'Description (AR)'}</label>
                <textarea rows={2} value={editingClient.descriptionAr || ''} onChange={(e) => setEditingClient((p) => ({ ...p, descriptionAr: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'نبذة (إنجليزي)' : 'Description (EN)'}</label>
                <textarea rows={2} value={editingClient.descriptionEn || ''} onChange={(e) => setEditingClient((p) => ({ ...p, descriptionEn: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'الخدمات المقدمة (مفصولة بفاصلة)' : 'Services Delivered (comma-separated)'}</label>
                <input
                  type="text"
                  value={(editingClient.servicesDelivered || []).join(', ')}
                  onChange={(e) =>
                    setEditingClient((p) => ({
                      ...p,
                      servicesDelivered: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
              <input type="checkbox" checked={Boolean(editingClient.isPublic)} onChange={(e) => setEditingClient((p) => ({ ...p, isPublic: e.target.checked }))} />
              {ar ? 'إظهار في جدار الشركاء العام' : 'Show on public Logo Wall'}
            </label>

            {editingClient.id && (
              <ContentSocialLinksEditor
                token={token}
                entityType="partner"
                entityId={editingClient.id}
                lang={lang}
                showToast={showToast}
                onSaved={() => onChanged()}
              />
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setEditingClient(null)} className="px-4 py-2 rounded-xl border border-slate-200 font-semibold text-slate-600">
                {ar ? 'إلغاء' : 'Cancel'}
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-[#0F294A] text-white font-semibold hover:bg-[#0F4C81]">
                {saving ? '...' : ar ? 'حفظ' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: BRAND IDENTITY EDITOR ==================== */}
      {editingBrand && (
        <div className="fixed inset-0 z-50 bg-[#0F294A]/50 backdrop-blur-xs flex items-start justify-center p-4 overflow-y-auto">
          <form
            onSubmit={saveBrand}
            className="w-full max-w-4xl bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-5 my-8"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#0F294A]">
                {editingBrand.id ? (ar ? 'تعديل الهوية البصرية' : 'Edit Brand Identity') : ar ? 'إضافة هوية بصرية' : 'New Brand Identity'}
              </h3>
              <button type="button" onClick={() => setEditingBrand(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'اسم العلامة (عربي) *' : 'Brand Name (AR) *'}</label>
                <input type="text" required value={editingBrand.brandNameAr || ''} onChange={(e) => setEditingBrand((p) => ({ ...p, brandNameAr: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'اسم العلامة (إنجليزي)' : 'Brand Name (EN)'}</label>
                <input type="text" value={editingBrand.brandNameEn || ''} onChange={(e) => setEditingBrand((p) => ({ ...p, brandNameEn: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'العميل المرتبط' : 'Linked Partner'}</label>
                <select value={editingBrand.clientId || ''} onChange={(e) => setEditingBrand((p) => ({ ...p, clientId: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                  <option value="">{ar ? 'بدون ربط' : 'None'}</option>
                  {payload.clients.map((cl) => (
                    <option key={cl.id} value={cl.id}>{ar ? cl.nameAr : cl.nameEn}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'المشروع المرتبط' : 'Linked Project'}</label>
                <select value={editingBrand.projectId || ''} onChange={(e) => setEditingBrand((p) => ({ ...p, projectId: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                  <option value="">{ar ? 'بدون ربط' : 'None'}</option>
                  {payload.projects.map((pr) => (
                    <option key={pr.id} value={pr.id}>{ar ? pr.titleAr : pr.titleEn}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{ar ? 'تاريخ التصميم' : 'Design Date'}</label>
                <input type="text" placeholder="2026-01" value={editingBrand.designDate || ''} onChange={(e) => setEditingBrand((p) => ({ ...p, designDate: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700">{ar ? 'الشعار الرئيسي' : 'Primary Logo'}</label>
                  <label className="text-[#0F4C81] font-semibold cursor-pointer hover:underline">
                    {ar ? 'رفع' : 'Upload'}
                    <input
                      type="file"
                      accept=".png,.svg,.jpg,.jpeg,.webp"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const asset = await uploadSinglePortfolioFile(file, {
                            visibility: editingBrand.isPublic ? 'public' : 'internal',
                            fileCategory: 'logo',
                            brandIdentityId: editingBrand.id,
                          });
                          setEditingBrand((p) => ({ ...p, primaryLogoUrl: asset.fileUrl }));
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Upload error', 'error');
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                <input type="text" value={editingBrand.primaryLogoUrl || ''} onChange={(e) => setEditingBrand((p) => ({ ...p, primaryLogoUrl: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
            </div>

            {/* Color Palette Builder */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0F294A]">{ar ? 'لوحة الألوان' : 'Color Palette'}</span>
                <button
                  type="button"
                  onClick={() =>
                    setEditingBrand((p) => ({
                      ...p,
                      colorPalette: [
                        ...(p?.colorPalette || []),
                        { id: makeUid('col'), name: 'Navy', hex: '#0F294A', role: 'primary', usage: '' },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[#0F4C81] font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{ar ? 'إضافة لون' : 'Add Color'}</span>
                </button>
              </div>
              {(editingBrand.colorPalette || []).map((col: BrandColorToken, idx: number) => (
                <div key={col.id || idx} className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-xl border border-slate-200">
                  <input
                    type="color"
                    value={col.hex}
                    onChange={(e) =>
                      setEditingBrand((p) => {
                        const next = [...(p?.colorPalette || [])];
                        next[idx] = { ...next[idx], hex: e.target.value.toUpperCase() };
                        return { ...p, colorPalette: next };
                      })
                    }
                    className="w-9 h-9 rounded-lg border border-slate-200 cursor-pointer"
                  />
                  <input
                    type="text"
                    placeholder="HEX"
                    value={col.hex}
                    onChange={(e) =>
                      setEditingBrand((p) => {
                        const next = [...(p?.colorPalette || [])];
                        next[idx] = { ...next[idx], hex: e.target.value };
                        return { ...p, colorPalette: next };
                      })
                    }
                    className="w-24 px-2 py-1.5 rounded-lg border border-slate-200 font-mono"
                  />
                  <input
                    type="text"
                    placeholder={ar ? 'اسم اللون' : 'Name'}
                    value={col.name}
                    onChange={(e) =>
                      setEditingBrand((p) => {
                        const next = [...(p?.colorPalette || [])];
                        next[idx] = { ...next[idx], name: e.target.value };
                        return { ...p, colorPalette: next };
                      })
                    }
                    className="flex-1 min-w-[120px] px-2 py-1.5 rounded-lg border border-slate-200"
                  />
                  <select
                    value={col.role}
                    onChange={(e) =>
                      setEditingBrand((p) => {
                        const next = [...(p?.colorPalette || [])];
                        next[idx] = { ...next[idx], role: e.target.value as BrandColorToken['role'] };
                        return { ...p, colorPalette: next };
                      })
                    }
                    className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="primary">primary</option>
                    <option value="secondary">secondary</option>
                    <option value="accent">accent</option>
                    <option value="neutral">neutral</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingBrand((p) => ({
                        ...p,
                        colorPalette: (p?.colorPalette || []).filter((_, i) => i !== idx),
                      }))
                    }
                    className="p-1.5 text-[#DC2626] hover:bg-red-50 rounded-lg"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Typography Builder */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0F294A]">{ar ? 'نظام الخطوط' : 'Typography'}</span>
                <button
                  type="button"
                  onClick={() =>
                    setEditingBrand((p) => ({
                      ...p,
                      typography: [
                        ...(p?.typography || []),
                        { id: makeUid('type'), family: 'IBM Plex Sans Arabic', weights: '400 / 600 / 700', role: 'Display', sampleText: '' },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[#0F4C81] font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{ar ? 'إضافة خط' : 'Add Font'}</span>
                </button>
              </div>
              {(editingBrand.typography || []).map((tp: BrandTypographyToken, idx: number) => (
                <div key={tp.id || idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-white p-2 rounded-xl border border-slate-200">
                  <input type="text" placeholder="Font family" value={tp.family} onChange={(e) => setEditingBrand((p) => { const n = [...(p?.typography || [])]; n[idx] = { ...n[idx], family: e.target.value }; return { ...p, typography: n }; })} className="sm:col-span-4 px-2 py-1.5 rounded-lg border border-slate-200" />
                  <input type="text" placeholder="Weights" value={tp.weights} onChange={(e) => setEditingBrand((p) => { const n = [...(p?.typography || [])]; n[idx] = { ...n[idx], weights: e.target.value }; return { ...p, typography: n }; })} className="sm:col-span-3 px-2 py-1.5 rounded-lg border border-slate-200" />
                  <input type="text" placeholder="Role" value={tp.role} onChange={(e) => setEditingBrand((p) => { const n = [...(p?.typography || [])]; n[idx] = { ...n[idx], role: e.target.value }; return { ...p, typography: n }; })} className="sm:col-span-4 px-2 py-1.5 rounded-lg border border-slate-200" />
                  <button type="button" onClick={() => setEditingBrand((p) => ({ ...p, typography: (p?.typography || []).filter((_, i) => i !== idx) }))} className="sm:col-span-1 p-1.5 text-[#DC2626] flex items-center justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>

            {/* Logo Variations Builder */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0F294A]">{ar ? 'نسخ الشعار (فاتح / داكن / أحادي)' : 'Logo Variations'}</span>
                <button
                  type="button"
                  onClick={() =>
                    setEditingBrand((p) => ({
                      ...p,
                      logoVariations: [
                        ...(p?.logoVariations || []),
                        { id: makeUid('var'), labelAr: 'نسخة جديدة', labelEn: 'Variation', url: '', tone: 'light', format: 'PNG' },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[#0F4C81] font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{ar ? 'إضافة نسخة' : 'Add Variation'}</span>
                </button>
              </div>
              {(editingBrand.logoVariations || []).map((v: BrandLogoVariation, idx: number) => (
                <div key={v.id || idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-white p-2 rounded-xl border border-slate-200 items-center">
                  <input type="text" placeholder={ar ? 'تسمية (عربي)' : 'Label AR'} value={v.labelAr} onChange={(e) => setEditingBrand((p) => { const n = [...(p?.logoVariations || [])]; n[idx] = { ...n[idx], labelAr: e.target.value }; return { ...p, logoVariations: n }; })} className="sm:col-span-3 px-2 py-1.5 rounded-lg border border-slate-200" />
                  <select value={v.tone} onChange={(e) => setEditingBrand((p) => { const n = [...(p?.logoVariations || [])]; n[idx] = { ...n[idx], tone: e.target.value as BrandLogoVariation['tone'] }; return { ...p, logoVariations: n }; })} className="sm:col-span-2 px-2 py-1.5 rounded-lg border border-slate-200 bg-white">
                    <option value="light">light</option>
                    <option value="dark">dark</option>
                    <option value="mono">mono</option>
                  </select>
                  <input type="text" placeholder="/assets/..." value={v.url} onChange={(e) => setEditingBrand((p) => { const n = [...(p?.logoVariations || [])]; n[idx] = { ...n[idx], url: e.target.value }; return { ...p, logoVariations: n }; })} className="sm:col-span-6 px-2 py-1.5 rounded-lg border border-slate-200" />
                  <button type="button" onClick={() => setEditingBrand((p) => ({ ...p, logoVariations: (p?.logoVariations || []).filter((_, i) => i !== idx) }))} className="sm:col-span-1 p-1.5 text-[#DC2626] flex items-center justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>

            {/* Guidelines PDF & Mockups */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700">{ar ? 'ملف دليل الهوية (PDF)' : 'Guidelines PDF'}</label>
                  <label className="text-[#0F4C81] font-semibold cursor-pointer hover:underline">
                    {ar ? 'رفع PDF' : 'Upload PDF'}
                    <input
                      type="file"
                      accept=".pdf"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const asset = await uploadSinglePortfolioFile(file, {
                            visibility: editingBrand.isPublic ? 'public' : 'internal',
                            fileCategory: 'guideline',
                            brandIdentityId: editingBrand.id,
                          });
                          setEditingBrand((p) => ({ ...p, guidelinesPdfUrl: asset.fileUrl }));
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Upload error', 'error');
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                <input type="text" value={editingBrand.guidelinesPdfUrl || ''} onChange={(e) => setEditingBrand((p) => ({ ...p, guidelinesPdfUrl: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700">{ar ? 'صور Mockups' : 'Mockups'}</label>
                  <label className="text-[#0F4C81] font-semibold cursor-pointer hover:underline">
                    {ar ? 'رفع صور' : 'Upload Mockups'}
                    <input
                      type="file"
                      multiple
                      accept=".png,.jpg,.jpeg,.webp"
                      className="hidden"
                      onChange={async (e) => {
                        const files = Array.from(e.target.files || []);
                        try {
                          const urls: string[] = [];
                          for (const f of files) {
                            const asset = await uploadSinglePortfolioFile(f, {
                              visibility: editingBrand.isPublic ? 'public' : 'internal',
                              fileCategory: 'mockup',
                              brandIdentityId: editingBrand.id,
                            });
                            urls.push(asset.fileUrl);
                          }
                          setEditingBrand((p) => ({ ...p, mockupUrls: [...(p?.mockupUrls || []), ...urls] }));
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Upload error', 'error');
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                <div className="text-[11px] text-slate-500">
                  {(editingBrand.mockupUrls || []).length} {ar ? 'صورة مرفقة' : 'attached mockups'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <textarea rows={2} placeholder={ar ? 'وصف الهوية (عربي)' : 'Description (AR)'} value={editingBrand.descriptionAr || ''} onChange={(e) => setEditingBrand((p) => ({ ...p, descriptionAr: e.target.value }))} className="px-3 py-2 rounded-xl border border-slate-200" />
              <textarea rows={2} placeholder={ar ? 'أنماط وقواعد الاستخدام (عربي)' : 'Usage patterns (AR)'} value={editingBrand.usagePatternsAr || ''} onChange={(e) => setEditingBrand((p) => ({ ...p, usagePatternsAr: e.target.value }))} className="px-3 py-2 rounded-xl border border-slate-200" />
            </div>

            <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
              <input type="checkbox" checked={Boolean(editingBrand.isPublic)} onChange={(e) => setEditingBrand((p) => ({ ...p, isPublic: e.target.checked }))} />
              {ar ? 'نشر في مكتبة الهويات العامة (غير المفعّل يبقى داخلياً)' : 'Publish in public Brand Identity Library'}
            </label>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setEditingBrand(null)} className="px-4 py-2 rounded-xl border border-slate-200 font-semibold text-slate-600">
                {ar ? 'إلغاء' : 'Cancel'}
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-[#0F294A] text-white font-semibold hover:bg-[#0F4C81]">
                {saving ? '...' : ar ? 'حفظ الهوية' : 'Save Brand Identity'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: CONFIRM DELETE ==================== */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-[#0F294A]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-[#DC2626]">
              {ar ? 'تأكيد الحذف النهائي' : 'Confirm Permanent Deletion'}
            </h3>
            <p className="text-slate-600 leading-relaxed">
              {ar
                ? `هل أنت متأكد من حذف "${confirmDelete.label}"؟ لا يمكن التراجع عن هذا الإجراء.`
                : `Are you sure you want to delete "${confirmDelete.label}"? This action cannot be undone.`}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button type="button" onClick={() => setConfirmDelete(null)} className="px-4 py-2 rounded-xl border border-slate-200 font-semibold text-slate-600">
                {ar ? 'إلغاء' : 'Cancel'}
              </button>
              <button type="button" onClick={handleDeleteConfirm} disabled={saving} className="px-4 py-2 rounded-xl bg-[#DC2626] text-white font-semibold hover:bg-red-700 disabled:opacity-50">
                {saving ? '...' : ar ? 'تأكيد الحذف' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: ASSET PREVIEW ==================== */}
      {previewAsset && (
        <div
          className="fixed inset-0 z-50 bg-[#0F294A]/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewAsset(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-white rounded-2xl p-4 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-bold text-sm text-[#0F294A] truncate">{previewAsset.fileName}</span>
                {previewAsset.visibility === 'internal' && (
                  <span className="px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-[#DC2626] text-[10px] font-semibold">
                    {ar ? 'داخلي' : 'Internal'}
                  </span>
                )}
              </div>
              <button type="button" onClick={() => setPreviewAsset(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            {previewAsset.fileType.toLowerCase() === 'pdf' || previewAsset.mimeType === 'application/pdf' ? (
              <iframe src={previewAsset.fileUrl} title={previewAsset.fileName} className="w-full h-[70vh] rounded-xl border border-slate-200" />
            ) : (
              <div className="bg-[#F6F8FC] rounded-xl p-4 flex items-center justify-center max-h-[75vh] overflow-hidden">
                <img src={previewAsset.fileUrl} alt={previewAsset.fileName} className="max-h-[70vh] max-w-full object-contain" />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
