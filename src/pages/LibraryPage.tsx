import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  Eye,
  FileArchive,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Plus,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT, t } from '../i18n/translations';
import { formatBytes, uploadFile } from '../utils/fileUpload';
import { MediaImage } from '../components/MediaImage';
import {
  MagneticButton,
  ParallaxMediaFrame,
  RevealSection,
  StaggerCard,
  StaggerGrid,
} from '../components/MotionPrimitives';
import { FolderFloat } from '../components/fx/ReactBitsEquivalents';
import type { LibraryItem } from '../types/platform';

type SortTab = 'all' | 'featured' | 'latest' | 'most_viewed' | 'most_downloaded';

export function getLibraryFileIcon(fileType: string) {
  const ft = fileType.toLowerCase();
  if (['jpg', 'jpeg', 'png', 'webp', 'svg'].includes(ft)) return ImageIcon;
  if (['csv', 'xls', 'xlsx'].includes(ft)) return FileSpreadsheet;
  if (['zip', 'rar', '7z'].includes(ft)) return FileArchive;
  return FileText;
}

export const LibraryPage: React.FC = () => {
  const { lang, data, navigate, showToast } = usePlatform();
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState('all');
  const [selectedType, setSelectedType] = useState('all');
  const [sortTab, setSortTab] = useState<SortTab>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Contribution submission modal
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [contrib, setContrib] = useState({
    titleAr: '',
    titleEn: '',
    descriptionAr: '',
    descriptionEn: '',
    categoryId: 'cat-studies',
    contentType: 'research' as LibraryItem['contentType'],
    tagsText: '',
    authorName: '',
    contributorMemberId: '',
    requestedAccess: 'public' as 'public' | 'private',
    allowDownload: true,
    confidentialityConfirmed: false,
    copyrightConfirmed: false,
    fileUrl: '',
    fileName: '',
    mimeType: '',
    fileSizeBytes: 0,
  });

  const filteredItems = useMemo(() => {
    if (!data) return [];
    let list = [...data.libraryItems];

    if (selectedCat !== 'all') {
      list = list.filter((i) => i.categoryId === selectedCat);
    }
    if (selectedType !== 'all') {
      list = list.filter((i) => {
        const ft = i.fileType.toLowerCase();
        if (selectedType === 'images') return ['jpg', 'jpeg', 'png', 'webp', 'svg'].includes(ft);
        if (selectedType === 'archives') return ['zip', 'rar', '7z'].includes(ft);
        if (selectedType === 'spreadsheets') return ['csv', 'xls', 'xlsx'].includes(ft);
        return ft === selectedType;
      });
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (i) =>
          i.titleAr.toLowerCase().includes(q) ||
          i.titleEn.toLowerCase().includes(q) ||
          i.shortDescAr.toLowerCase().includes(q) ||
          i.shortDescEn.toLowerCase().includes(q) ||
          i.authorNameAr.toLowerCase().includes(q) ||
          i.authorNameEn.toLowerCase().includes(q) ||
          i.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    }
    if (sortTab === 'featured') {
      list = list.filter((i) => i.isFeatured);
    } else if (sortTab === 'latest') {
      list.sort((a, b) => (b.publicationDate || '').localeCompare(a.publicationDate || ''));
    } else if (sortTab === 'most_viewed') {
      list.sort((a, b) => (b.views || 0) - (a.views || 0));
    } else if (sortTab === 'most_downloaded') {
      list.sort((a, b) => (b.downloads || 0) - (a.downloads || 0));
    }
    return list;
  }, [data, selectedCat, selectedType, search, sortTab]);

  if (!data) return null;

  const getCategoryLabel = (catId: string) => {
    const cat = data.libraryCategories.find((c) => c.id === catId);
    if (!cat) return '';
    return lang === 'ar' ? cat.nameAr : cat.nameEn;
  };

  const handleContribFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      const res = await uploadFile(file, {
        endpoint: '/api/public/upload-submission',
        isPrivate: true,
      });
      setContrib((prev) => ({
        ...prev,
        fileUrl: res.fileUrl,
        fileName: file.name,
        mimeType: res.mimeType,
        fileSizeBytes: res.fileSizeBytes,
      }));
      showToast(lang === 'ar' ? 'تم رفع الملف بنجاح للمراجعة.' : 'File uploaded safely for review.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleContributionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contrib.fileUrl) {
      showToast(lang === 'ar' ? 'يرجى إرفاق الملف أولاً.' : 'Please upload a file first.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/public/library-contributions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...contrib,
          tags: contrib.tagsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload?.error || 'Submission failed.');
      showToast(
        lang === 'ar'
          ? 'تم استلام مساهمتك بنجاح وهي الآن قيد المراجعة الإدارية قبل النشر.'
          : 'Contribution received and queued for administrator review before publishing.',
        'success'
      );
      setShowSubmitModal(false);
      setContrib({
        titleAr: '',
        titleEn: '',
        descriptionAr: '',
        descriptionEn: '',
        categoryId: 'cat-studies',
        contentType: 'research',
        tagsText: '',
        authorName: '',
        contributorMemberId: '',
        requestedAccess: 'public',
        allowDownload: true,
        confidentialityConfirmed: false,
        copyrightConfirmed: false,
        fileUrl: '',
        fileName: '',
        mimeType: '',
        fileSizeBytes: 0,
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission error.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const sortTabs: Array<{ id: SortTab; ar: string; en: string }> = [
    { id: 'all', ar: 'الكل', en: 'All' },
    { id: 'featured', ar: 'المميزة', en: 'Featured' },
    { id: 'latest', ar: 'الأحدث', en: 'Latest' },
    { id: 'most_viewed', ar: 'الأكثر مشاهدة', en: 'Most Viewed' },
    { id: 'most_downloaded', ar: 'الأكثر تحميلاً', en: 'Most Downloaded' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      {/* Header */}
      <RevealSection immediate className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-slate-200 dark:border-slate-800 pb-8">
        <div className="max-w-2xl space-y-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81] dark:text-blue-400">
            {t(UI_TEXT.nav.library, lang)}
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-950 dark:text-white">
            {lang === 'ar' ? 'المكتبة الرقمية ومستودع المعرفة' : 'Digital Library & Knowledge Repository'}
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300">
            {lang === 'ar'
              ? 'دراسات الجدوى، الأطر الإدارية، النماذج المالية، والأبحاث التطبيقية من إعداد فريق الأبرز.'
              : 'Published research briefs, financial frameworks, structured templates, and case documentation from ABRAZ.'}
          </p>
        </div>

        <MagneticButton
          type="button"
          onClick={() => setShowSubmitModal(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 hover:bg-[#0F4C81] text-white text-sm font-semibold transition-colors shrink-0 self-start lg:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{lang === 'ar' ? 'تقديم مساهمة معرفية' : 'Submit Contribution'}</span>
        </MagneticButton>
      </RevealSection>

      {/* Interactive Category Folders */}
      {data.libraryCategories.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <FolderFloat
            title={lang === 'ar' ? 'كافة الإصدارات' : 'All Editions'}
            countLabel={String(data.libraryItems.length)}
            active={selectedCat === 'all'}
            onClick={() => setSelectedCat('all')}
          />
          {data.libraryCategories.slice(0, 4).map((cat) => {
            const count = data.libraryItems.filter((item) => item.categoryId === cat.id).length;
            return (
              <FolderFloat
                key={cat.id}
                title={lang === 'ar' ? cat.nameAr : cat.nameEn}
                countLabel={String(count)}
                active={selectedCat === cat.id}
                onClick={() => setSelectedCat(cat.id)}
              />
            );
          })}
        </div>
      )}

      {/* Controls Bar */}
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'ابحث بالعنوان، المؤلف، الوسوم، أو الوصف...'
                  : 'Search title, author, tags, or summary...'
              }
              className="w-full ps-10 pe-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={selectedCat}
              onChange={(e) => setSelectedCat(e.target.value)}
              aria-label={lang === 'ar' ? 'التصنيف' : 'Category'}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] text-sm text-slate-800 dark:text-slate-200"
            >
              <option value="all">{lang === 'ar' ? 'جميع التصنيفات' : 'All Categories'}</option>
              {data.libraryCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {lang === 'ar' ? c.nameAr : c.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              aria-label={lang === 'ar' ? 'نوع الملف' : 'File Type'}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] text-sm text-slate-800 dark:text-slate-200"
            >
              <option value="all">{lang === 'ar' ? 'كل الصيغ' : 'All Formats'}</option>
              <option value="pdf">PDF</option>
              <option value="spreadsheets">{lang === 'ar' ? 'جداول CSV / Excel' : 'CSV / Excel'}</option>
              <option value="images">{lang === 'ar' ? 'صور' : 'Images'}</option>
              <option value="archives">{lang === 'ar' ? 'ملفات مضغوطة ZIP/RAR' : 'Archives'}</option>
              <option value="txt">TXT</option>
            </select>
          </div>

          <div className="md:col-span-2 flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid View"
              className={`p-2.5 rounded-lg border transition-colors ${
                viewMode === 'grid'
                  ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List View"
              className={`p-2.5 rounded-lg border transition-colors ${
                viewMode === 'list'
                  ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sort Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-slate-100 dark:bg-[#111726] border border-slate-200 dark:border-slate-800 w-fit">
          {sortTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSortTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                sortTab === tab.id
                  ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              {lang === 'ar' ? tab.ar : tab.en}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      {filteredItems.length === 0 ? (
        <div className="p-14 text-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-2">
          <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm text-slate-500 dark:text-slate-400">{t(UI_TEXT.states.empty, lang)}</p>
        </div>
      ) : viewMode === 'grid' ? (
        <StaggerGrid
          key={`${selectedCat}-${selectedType}-${sortTab}-${search}-${viewMode}`}
          immediate
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {filteredItems.map((item) => {
            const FileIcon = getLibraryFileIcon(item.fileType);
            return (
              <StaggerCard
                key={item.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] flex flex-col justify-between group"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => navigate(`/library/${item.slug}`)}
                    className="block w-full aspect-[16/9] overflow-hidden bg-slate-100 dark:bg-slate-900 text-start"
                  >
                    <ParallaxMediaFrame className="w-full h-full">
                      <MediaImage
                        src={item.thumbnailUrl || item.coverUrl}
                        alt={lang === 'ar' ? item.titleAr : item.titleEn}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      />
                    </ParallaxMediaFrame>
                  </button>
                  <div className="p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#0F4C81] dark:text-blue-400">
                        <FileIcon className="w-3.5 h-3.5" />
                        <span className="uppercase">{item.fileType}</span>
                        <span aria-hidden="true">·</span>
                        <span>{getCategoryLabel(item.categoryId)}</span>
                      </span>
                      <span className="tabular-nums">{formatBytes(item.fileSizeBytes)}</span>
                    </div>

                    <h2 className="text-base font-bold text-slate-950 dark:text-white leading-snug">
                      <button
                        type="button"
                        onClick={() => navigate(`/library/${item.slug}`)}
                        className="text-start hover:text-[#0F4C81] dark:hover:text-blue-400 transition-colors"
                      >
                        {lang === 'ar' ? item.titleAr : item.titleEn}
                      </button>
                    </h2>

                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {lang === 'ar' ? item.shortDescAr : item.shortDescEn}
                    </p>
                  </div>
                </div>

                <div className="px-5 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <div className="truncate">
                    <span>{lang === 'ar' ? item.authorNameAr : item.authorNameEn}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="tabular-nums">{item.publicationDate}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" />
                      {item.views}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Download className="w-3.5 h-3.5" />
                      {item.downloads}
                    </span>
                  </div>
                </div>
              </StaggerCard>
            );
          })}
        </StaggerGrid>
      ) : (
        <RevealSection
          key={`${selectedCat}-${selectedType}-${sortTab}-${search}-${viewMode}`}
          immediate
          className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#111726]"
        >
          {filteredItems.map((item) => {
            const FileIcon = getLibraryFileIcon(item.fileType);
            return (
              <div
                key={item.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
              >
                <div className="space-y-1.5 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#0F4C81] dark:text-blue-400 uppercase">
                      <FileIcon className="w-3.5 h-3.5" />
                      {item.fileType}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{getCategoryLabel(item.categoryId)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{lang === 'ar' ? item.authorNameAr : item.authorNameEn}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatBytes(item.fileSizeBytes)}</span>
                  </div>
                  <h2 className="text-base font-bold text-slate-950 dark:text-white">
                    <button
                      type="button"
                      onClick={() => navigate(`/library/${item.slug}`)}
                      className="text-start hover:text-[#0F4C81] dark:hover:text-blue-400"
                    >
                      {lang === 'ar' ? item.titleAr : item.titleEn}
                    </button>
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {lang === 'ar' ? item.shortDescAr : item.shortDescEn}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {item.views} {lang === 'ar' ? 'مشاهدة' : 'views'}
                  </span>
                  <MagneticButton
                    type="button"
                    onClick={() => navigate(`/library/${item.slug}`)}
                    className="px-4 py-2 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-xs font-semibold"
                  >
                    {t(UI_TEXT.actions.viewDetails, lang)}
                  </MagneticButton>
                </div>
              </div>
            );
          })}
        </RevealSection>
      )}

      {/* Contribution Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-950 dark:text-white">
                  {lang === 'ar' ? 'تقديم مساهمة إلى مكتبة الأبرز' : 'Submit Contribution to ABRAZ Library'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {lang === 'ar'
                    ? 'تخضع كافة المساهمات لمراجعة الإدارة والتحقق قبل النشر العام.'
                    : 'All submitted materials remain private in review until approved by an administrator.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleContributionSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'ar' ? 'العنوان (عربي) *' : 'Title (Arabic) *'}
                  </label>
                  <input
                    required
                    type="text"
                    value={contrib.titleAr}
                    onChange={(e) => setContrib((p) => ({ ...p, titleAr: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'ar' ? 'العنوان (إنجليزي)' : 'Title (English)'}
                  </label>
                  <input
                    type="text"
                    value={contrib.titleEn}
                    onChange={(e) => setContrib((p) => ({ ...p, titleEn: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'ar' ? 'اسم المساهم / المؤلف *' : 'Contributor / Author Name *'}
                  </label>
                  <input
                    required
                    type="text"
                    value={contrib.authorName}
                    onChange={(e) => setContrib((p) => ({ ...p, authorName: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'ar' ? 'ربط بعضو فريق (اختياري)' : 'Link to Team Profile (Optional)'}
                  </label>
                  <select
                    value={contrib.contributorMemberId}
                    onChange={(e) => setContrib((p) => ({ ...p, contributorMemberId: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    <option value="">{lang === 'ar' ? 'مساهم خارجي' : 'External Contributor'}</option>
                    {data.team.map((m) => (
                      <option key={m.id} value={m.id}>
                        {lang === 'ar' ? m.nameAr : m.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'ar' ? 'التصنيف' : 'Category'}
                  </label>
                  <select
                    value={contrib.categoryId}
                    onChange={(e) => setContrib((p) => ({ ...p, categoryId: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    {data.libraryCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {lang === 'ar' ? c.nameAr : c.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'ar' ? 'نوع المحتوى' : 'Content Type'}
                  </label>
                  <select
                    value={contrib.contentType}
                    onChange={(e) =>
                      setContrib((p) => ({ ...p, contentType: e.target.value as LibraryItem['contentType'] }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    <option value="research">{lang === 'ar' ? 'بحث / دراسة' : 'Research / Study'}</option>
                    <option value="report">{lang === 'ar' ? 'تقرير' : 'Report'}</option>
                    <option value="template">{lang === 'ar' ? 'قالب عمل' : 'Template'}</option>
                    <option value="article">{lang === 'ar' ? 'مقال' : 'Article'}</option>
                    <option value="project">{lang === 'ar' ? 'ملف مشروع' : 'Project Case'}</option>
                    <option value="training">{lang === 'ar' ? 'مادة تدريبية' : 'Training Material'}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'ar' ? 'الملخص والوصف' : 'Summary & Description'}
                </label>
                <textarea
                  rows={3}
                  value={lang === 'ar' ? contrib.descriptionAr : contrib.descriptionEn}
                  onChange={(e) =>
                    setContrib((p) =>
                      lang === 'ar'
                        ? { ...p, descriptionAr: e.target.value }
                        : { ...p, descriptionEn: e.target.value }
                    )
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'ar' ? 'الوسوم (مفصولة بفاصلة)' : 'Tags (comma-separated)'}
                </label>
                <input
                  type="text"
                  value={contrib.tagsText}
                  onChange={(e) => setContrib((p) => ({ ...p, tagsText: e.target.value }))}
                  placeholder="Feasibility, Financial Modeling, ERP"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </div>

              <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {lang === 'ar'
                    ? 'رفع الملف (PDF, Word, Excel, PPT, CSV, TXT, الصور, ZIP/RAR/7Z — بحد 15MB)'
                    : 'Upload Document or Archive (Max 15MB)'}
                </label>
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>
                    {uploadingFile
                      ? lang === 'ar'
                        ? 'جاري الرفع...'
                        : 'Uploading...'
                      : lang === 'ar'
                      ? 'اختيار ملف'
                      : 'Choose File'}
                  </span>
                  <input type="file" onChange={handleContribFile} className="hidden" />
                </label>
                {contrib.fileName && (
                  <p className="text-xs text-emerald-600 dark:text-emerald-400">
                    {contrib.fileName} ({formatBytes(contrib.fileSizeBytes)})
                  </p>
                )}
              </div>

              <div className="space-y-2 pt-1 text-xs text-slate-600 dark:text-slate-300">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    required
                    type="checkbox"
                    checked={contrib.confidentialityConfirmed}
                    onChange={(e) => setContrib((p) => ({ ...p, confidentialityConfirmed: e.target.checked }))}
                    className="mt-0.5"
                  />
                  <span>
                    {lang === 'ar'
                      ? 'أقر بأن الملف لا يحتوي على بيانات سرية تخص أطرافاً ثالثة دون تصريح.'
                      : 'I confirm this document contains no unauthorized confidential third-party data.'}
                  </span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    required
                    type="checkbox"
                    checked={contrib.copyrightConfirmed}
                    onChange={(e) => setContrib((p) => ({ ...p, copyrightConfirmed: e.target.checked }))}
                    className="mt-0.5"
                  />
                  <span>
                    {lang === 'ar'
                      ? 'أقر بملكية حقوق النشر أو امتلاك صلاحية مشاركة هذا العمل مع منصة الأبرز.'
                      : 'I confirm authorship or valid rights to submit this work for review.'}
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSubmitModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  {t(UI_TEXT.actions.cancel, lang)}
                </button>
                <button
                  type="submit"
                  disabled={submitting || uploadingFile}
                  className="px-5 py-2 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-xs font-semibold disabled:opacity-60"
                >
                  {submitting
                    ? lang === 'ar'
                      ? 'جاري الإرسال...'
                      : 'Submitting...'
                    : lang === 'ar'
                    ? 'إرسال للمراجعة'
                    : 'Submit for Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
