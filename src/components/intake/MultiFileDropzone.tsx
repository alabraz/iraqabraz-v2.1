import React, { useRef, useState } from 'react';
import { FileText, Music, Paperclip, Trash2, Upload, Video } from 'lucide-react';
import type { FileAttachmentMeta, Language } from '../../types/platform';
import { formatBytes, uploadFile, type UploadPurpose } from '../../utils/fileUpload';

interface MultiFileDropzoneProps {
  lang: Language;
  files: FileAttachmentMeta[];
  onChange: (files: FileAttachmentMeta[]) => void;
  purpose?: UploadPurpose;
  isPrivate?: boolean;
  generateShareToken?: boolean;
  maxFiles?: number;
  maxBytes?: number;
  label?: string;
  showToast?: (m: string, t?: 'success' | 'error' | 'info') => void;
}

const ACCEPTED_EXTENSIONS =
  '.pdf,.doc,.docx,.rtf,.odt,.xls,.xlsx,.ods,.csv,.ppt,.pptx,.odp,.txt,.md,.jpg,.jpeg,.png,.webp,.gif,.zip,.rar,.7z,.mp3,.wav,.m4a,.ogg,.opus,.mp4,.mov';

export const MultiFileDropzone: React.FC<MultiFileDropzoneProps> = ({
  lang,
  files,
  onChange,
  purpose = 'general',
  isPrivate = true,
  generateShareToken = false,
  maxFiles = 8,
  maxBytes = 25 * 1024 * 1024,
  label,
  showToast,
}) => {
  const ar = lang === 'ar';
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);

  const handleFiles = async (selectedList: FileList | null) => {
    if (!selectedList || selectedList.length === 0) return;
    const incoming = Array.from(selectedList);
    const remainingSlots = Math.max(0, maxFiles - files.length);
    if (remainingSlots === 0) {
      showToast?.(
        ar ? `الحد الأقصى للمرفقات هو ${maxFiles} ملفات.` : `Maximum ${maxFiles} files allowed.`,
        'error'
      );
      return;
    }

    const batch = incoming.slice(0, remainingSlots);
    setUploadingCount((c) => c + batch.length);
    const added: FileAttachmentMeta[] = [];

    for (const file of batch) {
      try {
        const res = await uploadFile(file, {
          endpoint: '/api/public/upload-submission',
          isPrivate,
          purpose,
          generateShareToken,
          maxBytes,
        });
        added.push({
          name: file.name,
          url: res.fileUrl,
          size: res.fileSizeBytes,
          mimeType: res.mimeType,
          shareToken: res.shareToken,
          shareUrl: res.shareUrl,
        });
      } catch (err) {
        showToast?.(
          err instanceof Error
            ? `${file.name}: ${err.message}`
            : ar
            ? 'فشل رفع الملف.'
            : 'Upload failed.',
          'error'
        );
      } finally {
        setUploadingCount((c) => Math.max(0, c - 1));
      }
    }

    if (added.length > 0) {
      onChange([...files, ...added]);
      showToast?.(
        ar ? `تم رفع ${added.length} ملف بنجاح.` : `Uploaded ${added.length} file(s) securely.`,
        'success'
      );
    }
    if (inputRef.current) inputRef.current.value = '';
  };

  const renderIcon = (mime?: string, name?: string) => {
    const lower = `${mime || ''} ${name || ''}`.toLowerCase();
    if (lower.includes('audio') || /\.(mp3|wav|m4a|ogg|opus)$/.test(lower)) {
      return <Music className="w-4 h-4 text-cyan-500 shrink-0" />;
    }
    if (lower.includes('video') || /\.(mp4|mov)$/.test(lower)) {
      return <Video className="w-4 h-4 text-violet-500 shrink-0" />;
    }
    return <FileText className="w-4 h-4 text-cyan-500 shrink-0" />;
  };

  return (
    <div className="space-y-2.5">
      {label && (
        <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-between">
          <span>{label}</span>
          <span className="text-[11px] text-slate-400 tabular-nums">
            {files.length}/{maxFiles}
          </span>
        </div>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`rounded-xl border border-dashed p-4 text-center cursor-pointer transition-colors ${
          dragging
            ? 'border-cyan-500 bg-cyan-500/10'
            : 'border-slate-300 dark:border-slate-700 hover:border-cyan-500/60 bg-slate-50/60 dark:bg-[#0D1322]/70'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED_EXTENSIONS}
          onChange={(e) => handleFiles(e.target.files)}
          className="hidden"
        />
        <div className="flex flex-col items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
          {uploadingCount > 0 ? (
            <span className="inline-flex items-center gap-2 text-cyan-600 dark:text-cyan-400 font-semibold">
              <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              <span>{ar ? 'جاري رفع الملفات بأمان...' : 'Uploading files securely...'}</span>
            </span>
          ) : (
            <>
              <Upload className="w-5 h-5 text-cyan-500" />
              <span className="font-semibold">
                {ar
                  ? 'اسحب الملفات وأفلتها هنا أو اضغط للاختيار'
                  : 'Drag & drop files here, or click to browse'}
              </span>
              <span className="text-[11px] text-slate-400">
                {ar
                  ? 'PDF، مستندات Office، جداول، صور، صوتيات، فيديو، أو ملفات مضغوطة (حتى 25MB)'
                  : 'PDF, Word, Excel, PowerPoint, Images, Audio, Video, ZIP/RAR (max 25MB)'}
              </span>
            </>
          )}
        </div>
      </div>

      {files.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {files.map((f, idx) => (
            <div
              key={`${f.url}-${idx}`}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                {renderIcon(f.mimeType, f.name)}
                <div className="min-w-0">
                  <div className="font-medium truncate text-slate-900 dark:text-slate-100">
                    {f.name}
                  </div>
                  <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                    {f.size ? <span>{formatBytes(f.size)}</span> : null}
                    {f.shareUrl ? (
                      <span className="text-emerald-500 inline-flex items-center gap-0.5">
                        <Paperclip className="w-2.5 h-2.5" />
                        {ar ? 'جاهز للمشاركة' : 'Shareable'}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onChange(files.filter((_, i) => i !== idx))}
                className="p-1 rounded text-rose-500 hover:bg-rose-500/10 shrink-0"
                aria-label={ar ? 'إزالة الملف' : 'Remove file'}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
