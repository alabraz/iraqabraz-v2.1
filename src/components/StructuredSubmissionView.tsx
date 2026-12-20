import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Mic,
  Volume2,
} from 'lucide-react';
import type {
  CompanyInfo,
  DocumentPrintTemplateConfig,
  Language,
  VoiceMessageAttachment,
} from '../types/platform';
import { formatBytes } from '../utils/fileUpload';
import {
  copyFormattedSubmissionToClipboard,
  type NormalizedSubmissionReport,
} from '../utils/requestFormatter';
import { downloadProtectedFile, fetchProtectedBlobUrl } from './admin/adminTypes';

interface StructuredSubmissionViewProps {
  report: NormalizedSubmissionReport;
  lang: Language;
  token?: string | null;
  printMode?: boolean;
  template?: DocumentPrintTemplateConfig;
  company?: CompanyInfo;
  includeInternalNotesInCopy?: boolean;
  showCopyActions?: boolean;
  showToast?: (m: string, t?: 'success' | 'error' | 'info') => void;
}

const VoiceMessageRow: React.FC<{
  voice: VoiceMessageAttachment;
  idx: number;
  lang: Language;
  token?: string | null;
  printMode?: boolean;
}> = ({ voice, idx, lang, token, printMode }) => {
  const ar = lang === 'ar';
  const [resolvedUrl, setResolvedUrl] = useState<string>(
    voice.url.startsWith('/api/files/private/') ? '' : voice.url
  );
  const [loadingAudio, setLoadingAudio] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl = '';
    if (voice.url.startsWith('/api/files/private/') && token && !printMode) {
      setLoadingAudio(true);
      fetchProtectedBlobUrl(voice.url, token)
        .then((url) => {
          if (active) {
            objectUrl = url;
            setResolvedUrl(url);
          } else if (url.startsWith('blob:')) {
            URL.revokeObjectURL(url);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoadingAudio(false);
        });
    } else if (!voice.url.startsWith('/api/files/private/')) {
      setResolvedUrl(voice.url);
    }
    return () => {
      active = false;
      if (objectUrl && objectUrl.startsWith('blob:')) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [voice.url, token, printMode]);

  const mins = Math.floor((voice.durationSeconds || 0) / 60);
  const secs = Math.round((voice.durationSeconds || 0) % 60);
  const formattedDuration = `${mins}:${secs.toString().padStart(2, '0')}`;

  return (
    <div
      className={
        printMode
          ? 'p-2.5 border border-slate-300 rounded-lg flex items-center justify-between text-[11px]'
          : 'p-3 rounded-xl border border-cyan-500/25 bg-cyan-500/5 dark:bg-cyan-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3'
      }
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
          {printMode ? <Volume2 className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </div>
        <div className="min-w-0">
          <div className="font-semibold text-xs truncate">
            {voice.name || `${ar ? 'تسجيل صوتي' : 'Voice Note'} #${idx + 1}`}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {ar ? 'المدة:' : 'Duration:'} {formattedDuration} · {formatBytes(voice.size || 0)}
          </div>
        </div>
      </div>

      {!printMode && (
        <div className="flex items-center gap-2 flex-wrap">
          {loadingAudio ? (
            <span className="text-[11px] text-slate-400">{ar ? 'جاري التحميل...' : 'Loading audio...'}</span>
          ) : resolvedUrl ? (
            <audio controls preload="metadata" src={resolvedUrl} className="h-8 max-w-[230px]" />
          ) : null}
          {token ? (
            <button
              type="button"
              onClick={() => downloadProtectedFile(voice.url, token, voice.name)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{ar ? 'تنزيل' : 'Save'}</span>
            </button>
          ) : (
            <a
              href={voice.shareUrl || voice.url}
              download={voice.name}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{ar ? 'تنزيل' : 'Save'}</span>
            </a>
          )}
        </div>
      )}
    </div>
  );
};

export const StructuredSubmissionView: React.FC<StructuredSubmissionViewProps> = ({
  report,
  lang,
  token,
  printMode = false,
  template,
  company,
  includeInternalNotesInCopy = false,
  showCopyActions = true,
  showToast,
}) => {
  const ar = lang === 'ar';
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await copyFormattedSubmissionToClipboard(report, lang, {
        template,
        company,
        includeInternalNotes: includeInternalNotesInCopy,
      });
      setCopied(true);
      showToast?.(
        ar ? 'تم نسخ التقرير المنسق بنجاح (جاهز للصق في Word أو البريد).' : 'Formatted report copied for Word/Docs/Email.',
        'success'
      );
      setTimeout(() => setCopied(false), 2500);
    } catch {
      showToast?.(ar ? 'تعذر النسخ إلى الحافظة.' : 'Could not copy to clipboard.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Copy & Metadata Header Bar */}
      {!printMode && showCopyActions && (
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
          <div className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <FileText className="w-4 h-4 text-cyan-500" />
            <span>{report.cleanTitle}</span>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/20 text-[11px] font-semibold transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>
              {copied
                ? ar
                  ? 'تم النسخ'
                  : 'Copied!'
                : ar
                ? 'نسخ التقرير المنسق (Word / نص)'
                : 'Copy Formatted Report'}
            </span>
          </button>
        </div>
      )}

      {/* Structured Sections */}
      {report.sections
        .filter((s) => s.rows.length > 0)
        .map((sec) => (
          <div
            key={sec.id}
            className={
              printMode
                ? 'border border-slate-300 rounded-lg overflow-hidden print-avoid-break'
                : 'border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-slate-50/70 dark:bg-[#0D1322]'
            }
          >
            <div
              className={
                printMode
                  ? 'px-3 py-2 bg-slate-100 border-b border-slate-300 text-xs font-bold text-slate-900'
                  : 'px-4 py-2.5 bg-slate-100/90 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-900 dark:text-white'
              }
            >
              {sec.title}
            </div>
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
              {sec.rows.map((row) => (
                <div
                  key={row.key}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-4 px-3.5 py-2.5 text-xs"
                >
                  <div className="font-semibold text-slate-600 dark:text-slate-400">
                    {row.label}
                  </div>
                  <div className="sm:col-span-2 text-slate-900 dark:text-slate-100 whitespace-pre-wrap break-words leading-relaxed">
                    {row.isLink && /^https?:\/\//i.test(row.value) ? (
                      <a
                        href={row.value}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-cyan-600 dark:text-cyan-400 hover:underline inline-flex items-center gap-1"
                        dir="ltr"
                      >
                        <span>{row.value}</span>
                        {!printMode && <ExternalLink className="w-3 h-3" />}
                      </a>
                    ) : (
                      row.value
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}

      {/* Voice Messages */}
      {report.voiceMessages.length > 0 && (
        <div className="space-y-2 print-avoid-break">
          <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
            {ar ? 'الرسائل الصوتية المرفقة' : 'Attached Voice Notes'} ({report.voiceMessages.length})
          </div>
          <div className="space-y-2">
            {report.voiceMessages.map((vm, idx) => (
              <VoiceMessageRow
                key={vm.id || idx}
                voice={vm}
                idx={idx}
                lang={lang}
                token={token}
                printMode={printMode}
              />
            ))}
          </div>
        </div>
      )}

      {/* Attachments */}
      {report.attachments.length > 0 && (
        <div className="space-y-2 print-avoid-break">
          <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
            {ar ? 'المرفقات والملفات' : 'Attached Files'} ({report.attachments.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {report.attachments.map((att, idx) => (
              <button
                key={`${att.url}-${idx}`}
                type="button"
                disabled={printMode}
                onClick={() => {
                  if (printMode) return;
                  if (token && att.url.startsWith('/api/files/private/')) {
                    downloadProtectedFile(att.url, token, att.name);
                  } else if (token) {
                    downloadProtectedFile(att.url, token, att.name);
                  } else {
                    window.location.assign(att.shareUrl || att.url);
                  }
                }}
                className={
                  printMode
                    ? 'px-2.5 py-1 border border-slate-300 rounded text-[11px]'
                    : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:border-cyan-500/40 text-xs font-semibold transition-colors'
                }
              >
                <Download className="w-3.5 h-3.5 text-cyan-500" />
                <span>{att.name || `${ar ? 'ملف' : 'File'} ${idx + 1}`}</span>
                {att.size ? (
                  <span className="text-[10px] text-slate-400 tabular-nums">({formatBytes(att.size)})</span>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
