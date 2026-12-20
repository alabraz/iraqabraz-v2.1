import React, { useMemo, useState } from 'react';
import { Copy, Mail, MessageSquare, Share2, Trash2 } from 'lucide-react';
import type {
  FileAttachmentMeta,
  Language,
  VoiceMessageAttachment,
} from '../../types/platform';
import { formatBytes, uploadFile, type UploadPurpose } from '../../utils/fileUpload';
import { VoicePill, type VoiceRecordingResult } from '../ui/VoicePill';
import { SlingButton } from '../ui/SlingButton';
import { MultiFileDropzone } from './MultiFileDropzone';

interface UnifiedMessageComposerProps {
  lang: Language;
  subject: string;
  notes: string;
  onNotesChange: (val: string) => void;
  attachments: FileAttachmentMeta[];
  onAttachmentsChange: (files: FileAttachmentMeta[]) => void;
  voiceMessages: VoiceMessageAttachment[];
  onVoiceMessagesChange: (voices: VoiceMessageAttachment[]) => void;
  purpose?: UploadPurpose;
  submitting?: boolean;
  onSubmitPlatform: () => Promise<boolean | void> | boolean | void;
  whatsappNumber?: string;
  officialEmail?: string;
  structuredSummaryText?: string;
  showToast?: (m: string, t?: 'success' | 'error' | 'info') => void;
  notesLabel?: string;
  notesPlaceholder?: string;
  notesRequired?: boolean;
  hideNotesBox?: boolean;
}

export const UnifiedMessageComposer: React.FC<UnifiedMessageComposerProps> = ({
  lang,
  subject,
  notes,
  onNotesChange,
  attachments,
  onAttachmentsChange,
  voiceMessages,
  onVoiceMessagesChange,
  purpose = 'contact_attachment',
  submitting = false,
  onSubmitPlatform,
  whatsappNumber = '+9647809858673',
  officialEmail = 'admin@iraqabraz.com',
  structuredSummaryText,
  showToast,
  notesLabel,
  notesPlaceholder,
  notesRequired = true,
  hideNotesBox = false,
}) => {
  const ar = lang === 'ar';
  const [uploadingVoice, setUploadingVoice] = useState(false);

  const handleVoiceRecorded = async (rec: VoiceRecordingResult) => {
    setUploadingVoice(true);
    try {
      const uploaded = await uploadFile(rec.file, {
        endpoint: '/api/public/upload-submission',
        isPrivate: true,
        purpose: 'voice_message',
        generateShareToken: true,
        maxBytes: 25 * 1024 * 1024,
      });

      const entry: VoiceMessageAttachment = {
        id: `voice-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: rec.filename,
        url: uploaded.fileUrl,
        shareToken: uploaded.shareToken,
        shareUrl: uploaded.shareUrl,
        mimeType: uploaded.mimeType || rec.mimeType,
        size: uploaded.fileSizeBytes || rec.size,
        durationSeconds: rec.durationSeconds,
        createdAt: new Date().toISOString(),
      };
      onVoiceMessagesChange([...voiceMessages, entry]);
      showToast?.(
        ar ? 'تم حفظ الرسالة الصوتية وإرفاقها بنجاح.' : 'Voice message uploaded and attached.',
        'success'
      );
    } catch (err) {
      showToast?.(
        err instanceof Error
          ? err.message
          : ar
          ? 'فشل رفع الرسالة الصوتية.'
          : 'Voice upload failed.',
        'error'
      );
    } finally {
      setUploadingVoice(false);
    }
  };

  const fullDispatchText = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const baseSummary = structuredSummaryText?.trim() || [subject ? `Subject: ${subject}` : '', notes.trim()].filter(Boolean).join('\n\n');
    const sharedFileLinks = attachments
      .filter((f) => f.shareUrl)
      .map((f) => `- ${f.name}: ${origin}${f.shareUrl}`);
    const sharedVoiceLinks = voiceMessages
      .filter((v) => v.shareUrl)
      .map((v) => `- Voice Note (${v.durationSeconds}s): ${origin}${v.shareUrl}`);

    const blocks = [baseSummary];
    if (sharedFileLinks.length > 0) {
      blocks.push(`--- ${ar ? 'المرفقات' : 'Attachments'} ---\n${sharedFileLinks.join('\n')}`);
    }
    if (sharedVoiceLinks.length > 0) {
      blocks.push(`--- ${ar ? 'الرسائل الصوتية' : 'Voice Notes'} ---\n${sharedVoiceLinks.join('\n')}`);
    }
    return blocks.filter(Boolean).join('\n\n');
  }, [ar, attachments, notes, structuredSummaryText, subject, voiceMessages]);

  const cleanWa = whatsappNumber.replace(/[^0-9]/g, '');
  const whatsappHref = `https://wa.me/${cleanWa}?text=${encodeURIComponent(fullDispatchText)}`;
  const emailHref = `mailto:${officialEmail}?subject=${encodeURIComponent(
    subject || (ar ? 'رسالة عبر منصة الأبرز+' : 'ABRAZ+ Inquiry')
  )}&body=${encodeURIComponent(fullDispatchText)}`;

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleNativeShare = async () => {
    try {
      await navigator.share({
        title: subject || 'ABRAZ+',
        text: fullDispatchText,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(fullDispatchText);
      showToast?.(ar ? 'تم نسخ الملخص وروابط المرفقات.' : 'Summary and media links copied.', 'success');
    } catch {
      showToast?.(ar ? 'تعذر النسخ التلقائي.' : 'Could not copy automatically.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {!hideNotesBox && (
        <div>
          <label className="block text-xs font-medium mb-1 text-slate-700 dark:text-slate-200">
            {notesLabel || (ar ? 'الرسالة والملاحظات *' : 'Message & Notes *')}
          </label>
          <textarea
            rows={4}
            required={notesRequired}
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder={
              notesPlaceholder ||
              (ar
                ? 'اكتب رسالتك أو تفاصيل طلبك بوضوح...'
                : 'Write your message or project details clearly...')
            }
            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-slate-900 dark:text-white"
          />
        </div>
      )}

      {/* Multi-File Upload */}
      <MultiFileDropzone
        lang={lang}
        files={attachments}
        onChange={onAttachmentsChange}
        purpose={purpose}
        isPrivate={true}
        generateShareToken={true}
        showToast={showToast}
        label={ar ? 'إرفاق ملفات أو مستندات (اختياري، متعدد)' : 'Attach Files or Documents (Optional, Multi-file)'}
      />

      {/* Voice Message Pill */}
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D1322]/80 space-y-3">
        <VoicePill
          lang={lang}
          reactive="mic"
          disabled={uploadingVoice || submitting}
          onRecorded={handleVoiceRecorded}
        />

        {uploadingVoice && (
          <div className="text-xs text-cyan-600 dark:text-cyan-400 font-medium">
            {ar ? 'جاري حفظ الرسالة الصوتية وتوليد رابط المشاركة الآمن...' : 'Saving voice note and generating secure link...'}
          </div>
        )}

        {voiceMessages.length > 0 && (
          <div className="space-y-2 pt-1">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              {ar ? `الرسائل الصوتية المرفقة (${voiceMessages.length})` : `Attached Voice Notes (${voiceMessages.length})`}
            </div>
            {voiceMessages.map((v, idx) => (
              <div
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090D18]"
              >
                <audio controls src={v.shareUrl || v.url} className="h-8 flex-1 min-w-[200px]" />
                <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono tabular-nums">
                  <span>{v.durationSeconds}s</span>
                  <span>{formatBytes(v.size)}</span>
                  <button
                    type="button"
                    onClick={() => onVoiceMessagesChange(voiceMessages.filter((_, i) => i !== idx))}
                    className="p-1 rounded text-rose-500 hover:bg-rose-500/10"
                    aria-label={ar ? 'حذف التسجيل' : 'Remove voice message'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Multi-Channel Dispatch Bar */}
      <div className="p-4 rounded-xl border border-cyan-500/25 bg-gradient-to-br from-slate-950/[0.03] to-cyan-500/[0.05] dark:from-[#0D1322] dark:to-[#0F172A] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-slate-900 dark:text-white">
              {ar ? 'الإرسال عبر منصة الأبرز+' : 'Submit Directly to ABRAZ+'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {ar
                ? 'اسحب زر الإرسال أو اضغط عليه لتأكيد الحفظ والتسجيل الفوري، أو اختر الإرسال عبر القنوات المباشرة.'
                : 'Pull or tap the launch button to save directly into our CRM, or dispatch via WhatsApp / Email.'}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={submitting || uploadingVoice}
              onClick={() => {
                onSubmitPlatform();
              }}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-semibold shadow-sm disabled:opacity-50"
            >
              {submitting
                ? ar
                  ? 'جاري الإرسال...'
                  : 'Submitting...'
                : ar
                ? 'إرسال عبر المنصة'
                : 'Submit to Platform'}
            </button>

            <SlingButton
              size={50}
              disabled={submitting || uploadingVoice}
              isSubmitting={submitting || uploadingVoice}
              onSend={onSubmitPlatform}
              ariaLabel={ar ? 'إرسال الطلب' : 'Send submission'}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{ar ? 'إرسال عبر واتساب' : 'Send via WhatsApp'}</span>
          </a>

          <a
            href={emailHref}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>{ar ? 'إرسال عبر البريد' : 'Send via Email'}</span>
          </a>

          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{ar ? 'نسخ الملخص' : 'Copy Summary'}</span>
          </button>

          {canNativeShare && (
            <button
              type="button"
              onClick={handleNativeShare}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-500/40 text-cyan-600 dark:text-cyan-400 hover:bg-cyan-500/10 text-xs font-semibold transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{ar ? 'مشاركة' : 'Share'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
