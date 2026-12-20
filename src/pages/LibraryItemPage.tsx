import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  ExternalLink,
  Eye,
  FileArchive,
  FileText,
  Maximize2,
  Share2,
  UserCheck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT, t } from '../i18n/translations';
import { formatBytes } from '../utils/fileUpload';
import { getLibraryFileIcon } from './LibraryPage';
import {
  MagneticLink,
  RevealSection,
  SpotlightCard,
} from '../components/MotionPrimitives';

interface LibraryItemPageProps {
  slug: string;
}

export const LibraryItemPage: React.FC<LibraryItemPageProps> = ({ slug }) => {
  const { lang, data, navigate, showToast } = usePlatform();
  const [pdfZoom, setPdfZoom] = useState(100);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [textPreview, setTextPreview] = useState<string | null>(null);
  const [csvRows, setCsvRows] = useState<string[][] | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const item = data?.libraryItems.find((i) => i.slug === slug);

  useEffect(() => {
    if (!item) return;
    fetch('/api/public/track-view', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ libraryId: item.id }),
    }).catch(() => {});
  }, [item?.id]);

  useEffect(() => {
    if (!item || !item.allowPreview) {
      setTextPreview(null);
      setCsvRows(null);
      return;
    }
    const ft = item.fileType.toLowerCase();
    if (ft === 'csv' || ft === 'txt') {
      setPreviewLoading(true);
      fetch(item.fileUrl)
        .then((res) => res.text())
        .then((raw) => {
          if (ft === 'csv') {
            const lines = raw
              .split(/\r?\n/)
              .filter((line) => line.trim().length > 0)
              .slice(0, 120)
              .map((line) => line.split(',').map((cell) => cell.trim()));
            setCsvRows(lines);
            setTextPreview(null);
          } else {
            setTextPreview(raw.slice(0, 30000));
            setCsvRows(null);
          }
        })
        .catch(() => {
          setTextPreview(null);
          setCsvRows(null);
        })
        .finally(() => setPreviewLoading(false));
    }
  }, [item]);

  if (!data) return null;

  if (!item) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          {lang === 'ar' ? 'الملف غير موجود أو غير متاح للعرض العام' : 'Publication Not Found'}
        </h1>
        <button
          type="button"
          onClick={() => navigate('/library')}
          className="px-5 py-2.5 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-sm font-semibold"
        >
          {lang === 'ar' ? 'العودة إلى المكتبة الرقمية' : 'Back to Digital Library'}
        </button>
      </div>
    );
  }

  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;
  const FileIcon = getLibraryFileIcon(item.fileType);
  const category = data.libraryCategories.find((c) => c.id === item.categoryId);
  const contributor = data.team.find((m) => m.id === item.contributorMemberId);
  const relatedProjects = data.portfolio.filter((p) => item.relatedProjectIds?.includes(p.id));
  const relatedPubs = data.libraryItems.filter((pub) => item.relatedPublicationIds?.includes(pub.id));

  const ft = item.fileType.toLowerCase();
  const isPdf = ft === 'pdf';
  const isImage = ['jpg', 'jpeg', 'png', 'webp', 'svg'].includes(ft);
  const isArchive = ['zip', 'rar', '7z'].includes(ft);
  const isCsv = ft === 'csv';
  const isTxt = ft === 'txt';

  const downloadUrl = item.fileUrl.startsWith('/api/files/public/')
    ? `${item.fileUrl}?download=1`
    : item.fileUrl;

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast(lang === 'ar' ? 'تم نسخ رابط الوثيقة.' : 'Publication link copied.', 'success');
    } catch {
      showToast(window.location.href, 'info');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <button
        type="button"
        onClick={() => navigate('/library')}
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0F4C81]"
      >
        <BackIcon className="w-4 h-4" />
        <span>{t(UI_TEXT.nav.library, lang)}</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Main Content + Previewer */}
        <RevealSection immediate className="lg:col-span-8 space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F4C81] dark:text-blue-400 uppercase">
                <FileIcon className="w-4 h-4" />
                {item.fileType}
              </span>
              {category && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{lang === 'ar' ? category.nameAr : category.nameEn}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">v{item.version}</span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white leading-tight">
              {lang === 'ar' ? item.titleAr : item.titleEn}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {lang === 'ar' ? item.detailedDescAr : item.detailedDescEn}
            </p>
          </div>

          {/* Inline File Preview Area */}
          {item.allowPreview && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900/60">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
                  <FileIcon className="w-4 h-4 text-[#0F4C81] shrink-0" />
                  <span className="truncate">{item.fileName}</span>
                </div>
                {isPdf && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPdfZoom((z) => Math.max(75, z - 15))}
                      className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800"
                      aria-label="Zoom out"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-xs font-mono tabular-nums px-1.5">{pdfZoom}%</span>
                    <button
                      type="button"
                      onClick={() => setPdfZoom((z) => Math.min(150, z + 15))}
                      className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800"
                      aria-label="Zoom in"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <a
                      href={item.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ms-1 p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800"
                      aria-label="Open full screen"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
                {isImage && (
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C81] dark:text-blue-400"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'تكبير الصورة' : 'Zoom View'}</span>
                  </button>
                )}
              </div>

              {isPdf && (
                <div className="w-full h-[580px] overflow-auto bg-slate-100 dark:bg-slate-950">
                  <iframe
                    src={item.fileUrl}
                    title={item.fileName}
                    style={{ width: `${pdfZoom}%`, minWidth: '100%', height: '100%' }}
                    className="border-0"
                  />
                </div>
              )}

              {isImage && (
                <div className="p-6 flex items-center justify-center bg-slate-50 dark:bg-slate-950">
                  <img
                    src={item.fileUrl}
                    alt={lang === 'ar' ? item.titleAr : item.titleEn}
                    onClick={() => setLightboxOpen(true)}
                    className="max-h-[480px] w-auto object-contain rounded-lg cursor-zoom-in"
                  />
                </div>
              )}

              {isCsv && (
                <div className="p-4 overflow-x-auto max-h-[460px]">
                  {previewLoading ? (
                    <p className="text-xs text-slate-500 p-4">{t(UI_TEXT.states.loading, lang)}</p>
                  ) : csvRows && csvRows.length > 0 ? (
                    <table className="w-full text-xs text-start border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
                          {csvRows[0].map((header, idx) => (
                            <th key={idx} className="px-3 py-2 font-semibold text-slate-800 dark:text-slate-200 text-start">
                              {header}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {csvRows.slice(1).map((row, rIdx) => (
                          <tr key={rIdx}>
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="px-3 py-2 text-slate-600 dark:text-slate-300 tabular-nums">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p className="text-xs text-slate-500 p-4">
                      {lang === 'ar' ? 'استخدم زر التحميل لاستعراض الملف.' : 'Use Download File to open this spreadsheet.'}
                    </p>
                  )}
                </div>
              )}

              {isTxt && (
                <div className="p-5 max-h-[440px] overflow-auto bg-slate-50 dark:bg-slate-950">
                  <pre className="text-xs font-mono text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                    {textPreview || (previewLoading ? t(UI_TEXT.states.loading, lang) : '')}
                  </pre>
                </div>
              )}

              {isArchive && (
                <div className="p-8 text-center space-y-3">
                  <FileArchive className="w-10 h-10 text-[#0F4C81] dark:text-blue-400 mx-auto" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {lang === 'ar' ? 'حزمة ملفات مضغوطة' : 'Compressed Archive Package'} ({ft.toUpperCase()})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {item.fileName} · {formatBytes(item.fileSizeBytes)}
                  </p>
                  {item.archiveContentsSummary && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto bg-slate-50 dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                      {item.archiveContentsSummary}
                    </p>
                  )}
                </div>
              )}

              {!isPdf && !isImage && !isCsv && !isTxt && !isArchive && (
                <div className="p-8 text-center space-y-2">
                  <FileText className="w-10 h-10 text-slate-400 mx-auto" />
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {lang === 'ar'
                      ? `ملف بصيغة ${ft.toUpperCase()} — متاح للتحميل المباشر.`
                      : `${ft.toUpperCase()} document — available for direct download.`}
                  </p>
                </div>
              )}
            </div>
          )}
        </RevealSection>

        {/* Metadata Sidebar */}
        <aside className="lg:col-span-4 space-y-5">
          <SpotlightCard immediate className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-5">
            <div className="flex flex-col gap-2.5">
              {item.allowDownload ? (
                <MagneticLink
                  href={downloadUrl}
                  download={item.fileName}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 hover:bg-[#0F4C81] text-white text-sm font-semibold transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>{t(UI_TEXT.actions.download, lang)}</span>
                </MagneticLink>
              ) : (
                <div className="text-xs text-center p-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {lang === 'ar' ? 'المعاينة فقط — التحميل مقيد' : 'Preview Only — Download Restricted'}
                </div>
              )}
              <button
                type="button"
                onClick={handleShare}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'نسخ رابط المشاركة' : 'Share Publication Link'}</span>
              </button>
            </div>

            <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">{lang === 'ar' ? 'المؤلف / الناشر' : 'Author'}</dt>
                <dd className="font-semibold text-slate-900 dark:text-white text-end">
                  {contributor ? (
                    <button
                      type="button"
                      onClick={() => navigate(`/team/${contributor.slug}`)}
                      className="inline-flex items-center gap-1 text-[#0F4C81] dark:text-blue-400 hover:underline"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      {lang === 'ar' ? contributor.nameAr : contributor.nameEn}
                    </button>
                  ) : lang === 'ar' ? (
                    item.authorNameAr
                  ) : (
                    item.authorNameEn
                  )}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">{lang === 'ar' ? 'تاريخ النشر' : 'Published'}</dt>
                <dd className="tabular-nums font-medium text-slate-800 dark:text-slate-200">{item.publicationDate}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">{lang === 'ar' ? 'آخر تحديث' : 'Updated'}</dt>
                <dd className="tabular-nums font-medium text-slate-800 dark:text-slate-200">{item.updatedAt}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">{lang === 'ar' ? 'الحجم' : 'File Size'}</dt>
                <dd className="tabular-nums font-medium text-slate-800 dark:text-slate-200">
                  {formatBytes(item.fileSizeBytes)}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">{lang === 'ar' ? 'المشاهدات / التحميلات' : 'Views / Downloads'}</dt>
                <dd className="tabular-nums font-medium text-slate-800 dark:text-slate-200 inline-flex items-center gap-2">
                  <span className="inline-flex items-center gap-1">
                    <Eye className="w-3.5 h-3.5" />
                    {item.views}
                  </span>
                  <span>/</span>
                  <span className="inline-flex items-center gap-1">
                    <Download className="w-3.5 h-3.5" />
                    {item.downloads}
                  </span>
                </dd>
              </div>
            </dl>

            {item.tags.length > 0 && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-500 mb-2">
                  {lang === 'ar' ? 'الوسوم' : 'Tags'}
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {item.tags.join(' · ')}
                </p>
              </div>
            )}
          </SpotlightCard>

          {relatedProjects.length > 0 && (
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {lang === 'ar' ? 'مشاريع ذات صلة' : 'Related Portfolio Projects'}
              </h3>
              <ul className="space-y-2 text-xs">
                {relatedProjects.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => navigate('/portfolio')}
                      className="text-start font-medium text-[#0F4C81] dark:text-blue-400 hover:underline"
                    >
                      {lang === 'ar' ? p.titleAr : p.titleEn}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {relatedPubs.length > 0 && (
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {lang === 'ar' ? 'منشورات ذات صلة' : 'Related Publications'}
              </h3>
              <ul className="space-y-2 text-xs">
                {relatedPubs.map((pub) => (
                  <li key={pub.id}>
                    <button
                      type="button"
                      onClick={() => navigate(`/library/${pub.slug}`)}
                      className="text-start font-medium text-[#0F4C81] dark:text-blue-400 hover:underline"
                    >
                      {lang === 'ar' ? pub.titleAr : pub.titleEn}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

      {/* Image Lightbox */}
      {lightboxOpen && isImage && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-4 end-4 p-2 rounded-lg bg-white/10 text-white hover:bg-white/20"
            aria-label="Close"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={item.fileUrl}
            alt={lang === 'ar' ? item.titleAr : item.titleEn}
            className="max-w-[92vw] max-h-[88vh] object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};
