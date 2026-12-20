import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FilePlus2,
  FileText,
  History,
  LayoutTemplate,
  Paperclip,
  Plus,
  Save,
  Search,
  Settings2,
  Trash2,
} from 'lucide-react';
import type {
  BrandSettings,
  DocumentCurrency,
  DocumentRecord,
  DocumentRevisionRecord,
  DocumentSettings,
  DocumentStatus,
  DocumentTemplateRecord,
  DocumentTypeId,
} from '../../types/platform';
import {
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_TYPES,
  DOCUMENT_TYPE_MAP,
  buildPdfFileName,
  computeFinancialTotals,
  createDefaultPageSettings,
  formatDocumentMoney,
  generateDocumentNumber,
} from '../../utils/documentMath';
import { adminFetch } from './adminTypes';

interface DocumentBuilderPanelProps {
  lang: 'ar' | 'en';
  token: string;
  initialDocuments: DocumentRecord[];
  initialTemplates: DocumentTemplateRecord[];
  initialRevisions: DocumentRevisionRecord[];
  initialSettings?: DocumentSettings;
  brandSettings?: BrandSettings;
  onRefresh: () => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type SubTab = 'builder' | 'saved' | 'templates' | 'settings' | 'logs';

function createEmptyDocument(
  type: DocumentTypeId,
  existingNumbers: string[],
  settings?: DocumentSettings,
  template?: DocumentTemplateRecord
): DocumentRecord {
  const meta = DOCUMENT_TYPE_MAP[type] || DOCUMENT_TYPE_MAP.official_letter;
  const now = new Date().toISOString();
  const basePage = template?.pageSettings
    ? { ...template.pageSettings }
    : createDefaultPageSettings(settings?.defaultPageSettings || {});
  const finEnabled = template ? template.enableFinancialByDefault : meta.financialDefault;
  const currency: DocumentCurrency = template?.defaultCurrency || settings?.defaultCurrency || 'IQD';

  return {
    id: '',
    documentNumber: generateDocumentNumber(type, existingNumbers),
    documentType: type,
    templateId: template?.id,
    status: 'draft',
    issueDate: now.slice(0, 10),
    issuerName: template?.issuerName || settings?.defaultIssuerName || 'الأبرز | ABRAZ',
    issuerDetails:
      template?.issuerDetails ||
      settings?.defaultIssuerDetails ||
      'بغداد، العراق · admin@iraqabraz.com · 07809858673',
    recipientName: '',
    recipientDetails: '',
    subject: '',
    title: meta.defaultTitleAr,
    introText: template?.defaultIntroText || 'تحية طيبة وبعد،',
    paragraphs: [{ id: `p_${Date.now()}`, heading: '', body: '' }],
    lists: [],
    customTables: [],
    financial: {
      enabled: finEnabled,
      currency,
      itemLabel: 'البند',
      detailLabel: 'التفاصيل',
      qtyLabel: 'الكمية',
      unitPriceLabel: 'سعر الوحدة',
      totalLabel: 'الإجمالي',
      extraColumns: [],
      rows: finEnabled
        ? [{ id: `r_${Date.now()}`, item: '', details: '', quantity: 1, unitPrice: 0, extras: {} }]
        : [],
      discountType: 'none',
      discountValue: 0,
      taxEnabled: false,
      taxRatePercent: 0,
      notes: '',
    },
    notesTerms: template?.defaultNotesTerms || '',
    signatoryName: template?.defaultSignatoryName || 'محمد عمر الأبرز',
    signatoryRole: template?.defaultSignatoryRole || 'المؤسس والمدير العام',
    attachments: [],
    pageSettings: basePage,
    createdBy: 'super_admin',
    createdAt: now,
    updatedBy: 'super_admin',
    updatedAt: now,
  };
}

export const DocumentBuilderPanel: React.FC<DocumentBuilderPanelProps> = ({
  lang,
  token,
  initialDocuments,
  initialTemplates,
  initialRevisions,
  initialSettings,
  brandSettings,
  onRefresh,
  showToast,
}) => {
  const ar = lang === 'ar';
  const [subTab, setSubTab] = useState<SubTab>('builder');
  const [documents, setDocuments] = useState<DocumentRecord[]>(initialDocuments || []);
  const [templates, setTemplates] = useState<DocumentTemplateRecord[]>(initialTemplates || []);
  const [revisions, setRevisions] = useState<DocumentRevisionRecord[]>(initialRevisions || []);
  const [settings, setSettings] = useState<DocumentSettings>(
    initialSettings || {
      numberPrefix: 'ABRAZ',
      defaultCurrency: 'IQD',
      defaultIssuerName: 'الأبرز | ABRAZ',
      defaultIssuerDetails: 'بغداد، العراق · admin@iraqabraz.com · 07809858673',
      defaultFooterText: 'iraqabraz.com  |  admin@iraqabraz.com  |  07809858673',
      defaultAccentColor: '#0F4C81',
      defaultPageSettings: createDefaultPageSettings(),
    }
  );

  const [draft, setDraft] = useState<DocumentRecord>(() =>
    createEmptyDocument(
      'quotation',
      (initialDocuments || []).map((d) => d.documentNumber),
      initialSettings,
      (initialTemplates || []).find((t) => t.documentType === 'quotation')
    )
  );
  const [saving, setSaving] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [showLivePreview, setShowLivePreview] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [uploadingAtt, setUploadingAtt] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<DocumentTemplateRecord | null>(null);

  const finTotals = useMemo(() => computeFinancialTotals(draft.financial), [draft.financial]);
  const activeLogoUrl =
    brandSettings?.lightLogoUrl ||
    brandSettings?.primaryLogoUrl ||
    '/assets/brand/abraz-mark-light-v2.png';

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((d) => {
      if (filterType && d.documentType !== filterType) return false;
      if (filterStatus && d.status !== filterStatus) return false;
      if (q) {
        const hay = `${d.documentNumber} ${d.title} ${d.subject} ${d.recipientName} ${d.documentType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [documents, filterStatus, filterType, searchQuery]);

  const reloadAll = async () => {
    try {
      const resp = await adminFetch<{
        documents: DocumentRecord[];
        templates: DocumentTemplateRecord[];
        revisions: DocumentRevisionRecord[];
        settings: DocumentSettings;
      }>('/api/admin/documents', token);
      setDocuments(resp.documents || []);
      setTemplates(resp.templates || []);
      setRevisions(resp.revisions || []);
      if (resp.settings) setSettings(resp.settings);
      onRefresh();
    } catch {
      // keep existing state
    }
  };

  const handleSaveDocument = async (targetStatus?: DocumentStatus) => {
    setSaving(true);
    try {
      const payload = { ...draft, status: targetStatus || draft.status };
      if (draft.id) {
        const resp = await adminFetch<{ document: DocumentRecord }>(
          `/api/admin/documents/${draft.id}`,
          token,
          { method: 'PUT', body: JSON.stringify(payload) }
        );
        setDraft(resp.document);
        showToast(
          ar ? 'تم حفظ التعديلات وتوثيقها في سجل المراجعة.' : 'Document updated and logged.',
          'success'
        );
      } else {
        const resp = await adminFetch<{ document: DocumentRecord }>('/api/admin/documents', token, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setDraft(resp.document);
        showToast(ar ? 'تم حفظ المستند بنجاح.' : 'Document saved successfully.', 'success');
      }
      await reloadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = async (docToExport?: DocumentRecord) => {
    const target = docToExport || draft;
    setExportingPdf(true);
    try {
      const url = target.id ? `/api/admin/documents/${target.id}/pdf` : '/api/admin/documents/preview-pdf';
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: target.id ? undefined : JSON.stringify(target),
      });
      if (!res.ok) {
        const errPayload = await res.json().catch(() => ({}));
        throw new Error(errPayload?.error || 'PDF generation failed.');
      }
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = buildPdfFileName(target);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
      showToast(
        ar ? `تم تحميل ${buildPdfFileName(target)} بنجاح.` : `Downloaded ${buildPdfFileName(target)}.`,
        'success'
      );
      if (target.id) await reloadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : ar ? 'فشل توليد ملف PDF.' : 'PDF export failed.', 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleApproveDoc = async (id: string) => {
    try {
      const resp = await adminFetch<{ document: DocumentRecord }>(
        `/api/admin/documents/${id}/approve`,
        token,
        { method: 'POST' }
      );
      if (draft.id === id) setDraft(resp.document);
      showToast(ar ? 'تم اعتماد المستند رسمياً.' : 'Document officially approved.', 'success');
      await reloadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Approval failed.', 'error');
    }
  };

  const handleDuplicateDoc = async (id: string) => {
    try {
      const resp = await adminFetch<{ document: DocumentRecord }>(
        `/api/admin/documents/${id}/duplicate`,
        token,
        { method: 'POST' }
      );
      setDraft(resp.document);
      setSubTab('builder');
      showToast(ar ? 'تم نسخ المستند كمسودة جديدة.' : 'Document duplicated as a new draft.', 'success');
      await reloadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Duplicate failed.', 'error');
    }
  };

  const handleDeleteDoc = async (doc: DocumentRecord) => {
    if (!window.confirm(ar ? `هل تريد حذف المستند ${doc.documentNumber}؟` : `Delete ${doc.documentNumber}?`)) {
      return;
    }
    try {
      await adminFetch(`/api/admin/documents/${doc.id}`, token, { method: 'DELETE' });
      if (draft.id === doc.id) {
        setDraft(
          createEmptyDocument(
            'official_letter',
            documents.map((d) => d.documentNumber),
            settings
          )
        );
      }
      showToast(ar ? 'تم حذف المستند وتوثيق العملية.' : 'Document deleted.', 'info');
      await reloadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const handleAttachmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingAtt(true);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Read error'));
        reader.readAsDataURL(file);
      });
      const res = await adminFetch<{ fileUrl: string; mimeType: string; fileSizeBytes: number }>(
        '/api/admin/upload',
        token,
        {
          method: 'POST',
          body: JSON.stringify({
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            base64Data,
            isPrivate: true,
          }),
        }
      );
      setDraft((d) => ({
        ...d,
        attachments: [
          ...d.attachments,
          {
            id: `att_${Date.now()}`,
            fileName: file.name,
            fileUrl: res.fileUrl,
            mimeType: res.mimeType || file.type,
            sizeBytes: res.fileSizeBytes || file.size,
            includeInPdf: false,
            uploadedAt: new Date().toISOString(),
          },
        ],
      }));
      showToast(ar ? 'تم إرفاق الملف (غير مضمن في PDF إلا باختيارك).' : 'Attachment added.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Attachment upload failed.', 'error');
    } finally {
      setUploadingAtt(false);
    }
  };

  const handleSaveTemplate = async (tpl: DocumentTemplateRecord) => {
    try {
      if (tpl.id && templates.some((t) => t.id === tpl.id)) {
        await adminFetch(`/api/admin/document-templates/${tpl.id}`, token, {
          method: 'PUT',
          body: JSON.stringify(tpl),
        });
      } else {
        await adminFetch('/api/admin/document-templates', token, {
          method: 'POST',
          body: JSON.stringify(tpl),
        });
      }
      setEditingTemplate(null);
      showToast(ar ? 'تم حفظ القالب بنجاح.' : 'Template saved.', 'success');
      await reloadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Template save failed.', 'error');
    }
  };

  const handleSaveSettings = async () => {
    try {
      await adminFetch('/api/admin/document-settings', token, {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      showToast(ar ? 'تم حفظ إعدادات المستندات الافتراضية.' : 'Document defaults saved.', 'success');
      await reloadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Settings save failed.', 'error');
    }
  };

  const applyTypeChange = (type: DocumentTypeId) => {
    const meta = DOCUMENT_TYPE_MAP[type];
    const tpl = templates.find((t) => t.documentType === type);
    setDraft((prev) => ({
      ...prev,
      documentType: type,
      templateId: tpl?.id || prev.templateId,
      title: prev.id ? prev.title : meta.defaultTitleAr,
      financial: {
        ...prev.financial,
        enabled: tpl ? tpl.enableFinancialByDefault : meta.financialDefault,
      },
    }));
  };

  const isRtlPreview = draft.pageSettings.direction !== 'ltr';

  return (
    <div className="space-y-5 text-xs">
      {/* Sub-navigation Tabs */}
      <div className="p-2 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/90 dark:bg-[#111726]/85 backdrop-blur-xl flex flex-wrap items-center gap-1.5">
        {[
          { id: 'builder' as SubTab, icon: FilePlus2, ar: 'إنشاء مستند جديد', en: 'New Document' },
          { id: 'saved' as SubTab, icon: FileText, ar: `المستندات المحفوظة (${documents.length})`, en: `Saved (${documents.length})` },
          { id: 'templates' as SubTab, icon: LayoutTemplate, ar: 'قوالب المستندات', en: 'Templates' },
          { id: 'settings' as SubTab, icon: Settings2, ar: 'إعدادات المستندات', en: 'Settings' },
          { id: 'logs' as SubTab, icon: History, ar: 'سجل المستندات', en: 'Audit Log' },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-semibold transition-all ${
                active
                  ? 'bg-[#0A0F1A] dark:bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{ar ? tab.ar : tab.en}</span>
            </button>
          );
        })}
      </div>

      {/* ================= BUILDER ================= */}
      {subTab === 'builder' && (
        <div className="space-y-4">
          {/* Action Toolbar */}
          <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111726] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono font-bold text-[#0F4C81] dark:text-blue-400">
                #{draft.documentNumber}
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-white/10 text-[10px] font-semibold">
                {ar ? DOCUMENT_STATUS_LABELS[draft.status].ar : DOCUMENT_STATUS_LABELS[draft.status].en}
              </span>
              <button
                type="button"
                onClick={() =>
                  setDraft(
                    createEmptyDocument(
                      draft.documentType,
                      documents.map((d) => d.documentNumber),
                      settings
                    )
                  )
                }
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px]"
              >
                {ar ? '+ مستند جديد' : '+ Reset Blank'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowLivePreview((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{showLivePreview ? (ar ? 'إخفاء المعاينة' : 'Hide Preview') : ar ? 'معاينة' : 'Preview'}</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveDocument()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322] font-semibold hover:bg-slate-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? '...' : ar ? 'حفظ المسودة' : 'Save Draft'}</span>
              </button>
              {draft.id && draft.status !== 'approved' && (
                <button
                  type="button"
                  onClick={() => handleApproveDoc(draft.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 font-semibold"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{ar ? 'اعتماد' : 'Approve'}</span>
                </button>
              )}
              <button
                type="button"
                disabled={exportingPdf}
                onClick={() => handleDownloadPdf()}
                data-testid="doc-download-pdf-btn"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                <span>{exportingPdf ? '...' : ar ? 'تحميل PDF' : 'Download PDF'}</span>
              </button>
            </div>
          </div>

          {/* Split Editor & Live Preview */}
          <div className={`grid grid-cols-1 ${showLivePreview ? 'xl:grid-cols-12' : ''} gap-5 items-start`}>
            {/* LEFT: Structured Form Editor */}
            <div className={`${showLivePreview ? 'xl:col-span-6' : ''} space-y-4`}>
              {/* Section A: Metadata */}
              <div className="p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111726] space-y-3">
                <h3 className="font-bold text-sm text-slate-950 dark:text-white">
                  {ar ? 'أ. بيانات المستند' : 'A. Document Details'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium mb-1">{ar ? 'نوع المستند' : 'Document Type'}</label>
                    <select
                      value={draft.documentType}
                      onChange={(e) => applyTypeChange(e.target.value as DocumentTypeId)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322]"
                    >
                      {DOCUMENT_TYPES.map((t) => (
                        <option key={t.id} value={t.id}>
                          {ar ? `${t.labelAr} (${t.labelEn})` : `${t.labelEn}`}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{ar ? 'تطبيق قالب' : 'Apply Template'}</label>
                    <select
                      value={draft.templateId || ''}
                      onChange={(e) => {
                        const tpl = templates.find((t) => t.id === e.target.value);
                        if (!tpl) return;
                        setDraft((d) => ({
                          ...d,
                          templateId: tpl.id,
                          documentType: tpl.documentType,
                          issuerName: tpl.issuerName,
                          issuerDetails: tpl.issuerDetails,
                          introText: tpl.defaultIntroText || d.introText,
                          notesTerms: tpl.defaultNotesTerms || d.notesTerms,
                          signatoryName: tpl.defaultSignatoryName || d.signatoryName,
                          signatoryRole: tpl.defaultSignatoryRole || d.signatoryRole,
                          pageSettings: { ...tpl.pageSettings },
                          financial: {
                            ...d.financial,
                            enabled: tpl.enableFinancialByDefault,
                            currency: tpl.defaultCurrency,
                          },
                        }));
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322]"
                    >
                      <option value="">{ar ? '— اختر قالباً —' : '— Select Template —'}</option>
                      {templates.map((tpl) => (
                        <option key={tpl.id} value={tpl.id}>
                          {ar ? tpl.nameAr : tpl.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{ar ? 'رقم المستند' : 'Document Number'}</label>
                    <input
                      dir="ltr"
                      value={draft.documentNumber}
                      onChange={(e) => setDraft((d) => ({ ...d, documentNumber: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{ar ? 'التاريخ' : 'Issue Date'}</label>
                    <input
                      type="date"
                      value={draft.issueDate}
                      onChange={(e) => setDraft((d) => ({ ...d, issueDate: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{ar ? 'الجهة المصدرة' : 'Issuer'}</label>
                    <input
                      value={draft.issuerName}
                      onChange={(e) => setDraft((d) => ({ ...d, issuerName: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{ar ? 'الجهة المستلمة' : 'Recipient'}</label>
                    <input
                      value={draft.recipientName}
                      onChange={(e) => setDraft((d) => ({ ...d, recipientName: e.target.value }))}
                      placeholder={ar ? 'اسم الشركة أو الجهة المستلمة' : 'Company or person name'}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-medium mb-1">{ar ? 'الموضوع' : 'Subject'}</label>
                    <input
                      value={draft.subject}
                      onChange={(e) => setDraft((d) => ({ ...d, subject: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                </div>
              </div>

              {/* Section B: Content */}
              <div className="p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111726] space-y-3">
                <h3 className="font-bold text-sm text-slate-950 dark:text-white">
                  {ar ? 'ب. محتوى المستند' : 'B. Document Content'}
                </h3>
                <div>
                  <label className="block font-medium mb-1">{ar ? 'عنوان المستند' : 'Document Title'}</label>
                  <input
                    value={draft.title}
                    onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent font-bold"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">{ar ? 'المقدمة أو النص التمهيدي' : 'Introduction'}</label>
                  <textarea
                    rows={2}
                    value={draft.introText}
                    onChange={(e) => setDraft((d) => ({ ...d, introText: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                </div>

                {/* Paragraphs */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {ar ? 'الفقرات النصية' : 'Paragraphs'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((d) => ({
                          ...d,
                          paragraphs: [...d.paragraphs, { id: `p_${Date.now()}`, heading: '', body: '' }],
                        }))
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{ar ? 'إضافة فقرة' : 'Add Paragraph'}</span>
                    </button>
                  </div>
                  {draft.paragraphs.map((p, idx) => (
                    <div key={p.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                      <div className="flex items-center gap-2">
                        <input
                          value={p.heading || ''}
                          onChange={(e) => {
                            const next = [...draft.paragraphs];
                            next[idx] = { ...p, heading: e.target.value };
                            setDraft((d) => ({ ...d, paragraphs: next }));
                          }}
                          placeholder={ar ? 'عنوان فرعي (اختياري)' : 'Subheading (optional)'}
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((d) => ({
                              ...d,
                              paragraphs: d.paragraphs.filter((x) => x.id !== p.id),
                            }))
                          }
                          className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={p.body}
                        onChange={(e) => {
                          const next = [...draft.paragraphs];
                          next[idx] = { ...p, body: e.target.value };
                          setDraft((d) => ({ ...d, paragraphs: next }));
                        }}
                        placeholder={ar ? 'نص الفقرة...' : 'Paragraph text...'}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                      />
                    </div>
                  ))}
                </div>

                {/* Notes & Signatory */}
                <div>
                  <label className="block font-medium mb-1">{ar ? 'ملاحظات وشروط' : 'Notes & Terms'}</label>
                  <textarea
                    rows={2}
                    value={draft.notesTerms}
                    onChange={(e) => setDraft((d) => ({ ...d, notesTerms: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium mb-1">{ar ? 'اسم المسؤول الموقّع' : 'Signatory Name'}</label>
                    <input
                      value={draft.signatoryName}
                      onChange={(e) => setDraft((d) => ({ ...d, signatoryName: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{ar ? 'الصفة الوظيفية' : 'Role / Title'}</label>
                    <input
                      value={draft.signatoryRole}
                      onChange={(e) => setDraft((d) => ({ ...d, signatoryRole: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                </div>
              </div>

              {/* Section C: Financial Table (Optional on non-financial docs!) */}
              <div className="p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111726] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-sm text-slate-950 dark:text-white">
                    {ar ? 'ج. الجدول المالي والحسابات' : 'C. Financial Line Items'}
                  </h3>
                  <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-blue-600 dark:text-blue-400">
                    <input
                      type="checkbox"
                      checked={draft.financial.enabled}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          financial: {
                            ...d.financial,
                            enabled: e.target.checked,
                            rows:
                              e.target.checked && d.financial.rows.length === 0
                                ? [{ id: `r_${Date.now()}`, item: '', details: '', quantity: 1, unitPrice: 0, extras: {} }]
                                : d.financial.rows,
                          },
                        }))
                      }
                    />
                    <span>{ar ? 'تفعيل الجدول المالي' : 'Enable Financial Table'}</span>
                  </label>
                </div>

                {draft.financial.enabled && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div>
                        <label className="block text-[11px] mb-1">{ar ? 'العملة' : 'Currency'}</label>
                        <select
                          value={draft.financial.currency}
                          onChange={(e) =>
                            setDraft((d) => ({
                              ...d,
                              financial: { ...d.financial, currency: e.target.value as DocumentCurrency },
                            }))
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322]"
                        >
                          <option value="IQD">IQD (دينار عراقي)</option>
                          <option value="USD">USD ($)</option>
                          <option value="EUR">EUR (€)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] mb-1">{ar ? 'الخصم' : 'Discount Type'}</label>
                        <select
                          value={draft.financial.discountType}
                          onChange={(e) =>
                            setDraft((d) => ({
                              ...d,
                              financial: {
                                ...d.financial,
                                discountType: e.target.value as 'none' | 'percent' | 'fixed',
                              },
                            }))
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322]"
                        >
                          <option value="none">{ar ? 'بدون' : 'None'}</option>
                          <option value="percent">{ar ? 'نسبة %' : 'Percent %'}</option>
                          <option value="fixed">{ar ? 'مبلغ ثابت' : 'Fixed'}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] mb-1">{ar ? 'قيمة الخصم' : 'Discount Value'}</label>
                        <input
                          type="number"
                          min={0}
                          value={draft.financial.discountValue}
                          onChange={(e) =>
                            setDraft((d) => ({
                              ...d,
                              financial: { ...d.financial, discountValue: Number(e.target.value) || 0 },
                            }))
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent font-mono"
                        />
                      </div>
                      <div className="flex flex-col justify-end gap-1">
                        <label className="inline-flex items-center gap-1.5 text-[11px]">
                          <input
                            type="checkbox"
                            checked={draft.financial.taxEnabled}
                            onChange={(e) =>
                              setDraft((d) => ({
                                ...d,
                                financial: { ...d.financial, taxEnabled: e.target.checked },
                              }))
                            }
                          />
                          <span>{ar ? 'ضريبة %' : 'Tax %'}</span>
                        </label>
                        {draft.financial.taxEnabled && (
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={draft.financial.taxRatePercent}
                            onChange={(e) =>
                              setDraft((d) => ({
                                ...d,
                                financial: { ...d.financial, taxRatePercent: Number(e.target.value) || 0 },
                              }))
                            }
                            className="w-full px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent font-mono"
                          />
                        )}
                      </div>
                    </div>

                    {/* Rows */}
                    <div className="space-y-2">
                      {draft.financial.rows.map((row, idx) => (
                        <div
                          key={row.id}
                          className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 grid grid-cols-12 gap-2 items-center"
                        >
                          <input
                            value={row.item}
                            onChange={(e) => {
                              const rows = [...draft.financial.rows];
                              rows[idx] = { ...row, item: e.target.value };
                              setDraft((d) => ({ ...d, financial: { ...d.financial, rows } }));
                            }}
                            placeholder={ar ? 'البند' : 'Item'}
                            className="col-span-12 sm:col-span-4 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                          />
                          <input
                            value={row.details}
                            onChange={(e) => {
                              const rows = [...draft.financial.rows];
                              rows[idx] = { ...row, details: e.target.value };
                              setDraft((d) => ({ ...d, financial: { ...d.financial, rows } }));
                            }}
                            placeholder={ar ? 'التفاصيل' : 'Details'}
                            className="col-span-12 sm:col-span-3 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                          />
                          <input
                            type="number"
                            min={0}
                            value={row.quantity}
                            onChange={(e) => {
                              const rows = [...draft.financial.rows];
                              rows[idx] = { ...row, quantity: Number(e.target.value) || 0 };
                              setDraft((d) => ({ ...d, financial: { ...d.financial, rows } }));
                            }}
                            placeholder={ar ? 'كمية' : 'Qty'}
                            className="col-span-4 sm:col-span-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent font-mono"
                          />
                          <input
                            type="number"
                            min={0}
                            value={row.unitPrice}
                            onChange={(e) => {
                              const rows = [...draft.financial.rows];
                              rows[idx] = { ...row, unitPrice: Number(e.target.value) || 0 };
                              setDraft((d) => ({ ...d, financial: { ...d.financial, rows } }));
                            }}
                            placeholder={ar ? 'السعر' : 'Price'}
                            className="col-span-6 sm:col-span-3 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent font-mono"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((d) => ({
                                ...d,
                                financial: {
                                  ...d.financial,
                                  rows: d.financial.rows.filter((r) => r.id !== row.id),
                                },
                              }))
                            }
                            className="col-span-2 sm:col-span-1 p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg justify-self-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((d) => ({
                              ...d,
                              financial: {
                                ...d.financial,
                                rows: [
                                  ...d.financial.rows,
                                  { id: `r_${Date.now()}`, item: '', details: '', quantity: 1, unitPrice: 0, extras: {} },
                                ],
                              },
                            }))
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-white/10 font-semibold"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{ar ? 'إضافة صف' : 'Add Row'}</span>
                        </button>
                      </div>
                      <div className="font-mono font-bold text-sm text-[#0F4C81] dark:text-blue-400">
                        {formatDocumentMoney(finTotals.grandTotal, draft.financial.currency)}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Section D: Page Setup & Attachments */}
              <div className="p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111726] space-y-3">
                <h3 className="font-bold text-sm text-slate-950 dark:text-white">
                  {ar ? 'د. إعدادات الصفحة والمرفقات' : 'D. Page Layout & Attachments'}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <select
                    value={draft.pageSettings.orientation}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        pageSettings: {
                          ...d.pageSettings,
                          orientation: e.target.value as 'portrait' | 'landscape',
                        },
                      }))
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322]"
                  >
                    <option value="portrait">{ar ? 'A4 عمودي' : 'A4 Portrait'}</option>
                    <option value="landscape">{ar ? 'A4 أفقي' : 'A4 Landscape'}</option>
                  </select>
                  <select
                    value={draft.pageSettings.direction}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        pageSettings: {
                          ...d.pageSettings,
                          direction: e.target.value as 'rtl' | 'ltr',
                        },
                      }))
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322]"
                  >
                    <option value="rtl">{ar ? 'عربي RTL' : 'Arabic RTL'}</option>
                    <option value="ltr">{ar ? 'English LTR' : 'English LTR'}</option>
                  </select>
                  <input
                    type="number"
                    min={8}
                    max={15}
                    value={draft.pageSettings.fontSizePt}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        pageSettings: { ...d.pageSettings, fontSizePt: Number(e.target.value) || 10 },
                      }))
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent font-mono"
                    title={ar ? 'حجم الخط (pt)' : 'Font size (pt)'}
                  />
                  <input
                    type="color"
                    value={draft.pageSettings.accentColor}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        pageSettings: { ...d.pageSettings, accentColor: e.target.value },
                      }))
                    }
                    className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.pageSettings.showLogo}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          pageSettings: { ...d.pageSettings, showLogo: e.target.checked },
                        }))
                      }
                    />
                    <span>{ar ? 'إظهار شعار ABRAZ' : 'Show Logo'}</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.pageSettings.showPageNumbers}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          pageSettings: { ...d.pageSettings, showPageNumbers: e.target.checked },
                        }))
                      }
                    />
                    <span>{ar ? 'ترقيم الصفحات' : 'Page Numbers'}</span>
                  </label>
                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-white/10 font-semibold">
                    <Paperclip className="w-3.5 h-3.5" />
                    <span>{uploadingAtt ? '...' : ar ? 'إضافة مرفق' : 'Attach File'}</span>
                    <input type="file" className="sr-only" onChange={handleAttachmentUpload} />
                  </label>
                </div>
                {draft.attachments.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {draft.attachments.map((att) => (
                      <div key={att.id} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-900">
                        <span className="truncate">{att.fileName}</span>
                        <label className="inline-flex items-center gap-1.5 text-[11px] shrink-0">
                          <input
                            type="checkbox"
                            checked={att.includeInPdf}
                            onChange={(e) =>
                              setDraft((d) => ({
                                ...d,
                                attachments: d.attachments.map((x) =>
                                  x.id === att.id ? { ...x, includeInPdf: e.target.checked } : x
                                ),
                              }))
                            }
                          />
                          <span>{ar ? 'تضمين في PDF' : 'Include in PDF'}</span>
                        </label>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT: Live A4 Preview Sheet */}
            {showLivePreview && (
              <div className="xl:col-span-6 xl:sticky xl:top-20">
                <div
                  dir={draft.pageSettings.direction}
                  className="bg-white text-slate-900 rounded-2xl border border-slate-300 shadow-xl p-6 sm:p-8 space-y-5 min-h-[640px]"
                  style={{ fontSize: `${Math.max(10, draft.pageSettings.fontSizePt + 1)}px` }}
                >
                  {/* Preview Header */}
                  {draft.pageSettings.showHeader && (
                    <div
                      className="flex items-center justify-between gap-3 pb-4"
                      style={{ borderBottom: `2px solid ${draft.pageSettings.accentColor}` }}
                    >
                      <div className="flex items-center gap-3">
                        {draft.pageSettings.showLogo && (
                          <img src={activeLogoUrl} alt="ABRAZ" className="w-11 h-11 object-contain" />
                        )}
                        <div>
                          <div className="font-extrabold text-sm text-slate-950">
                            {draft.pageSettings.headerTitle || draft.issuerName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {draft.pageSettings.headerSubtitle || draft.issuerDetails}
                          </div>
                        </div>
                      </div>
                      <div className={isRtlPreview ? 'text-left' : 'text-right'}>
                        <div className="font-bold text-xs" style={{ color: draft.pageSettings.accentColor }}>
                          {isRtlPreview
                            ? DOCUMENT_TYPE_MAP[draft.documentType].labelAr
                            : DOCUMENT_TYPE_MAP[draft.documentType].labelEn}
                        </div>
                        <div className="font-mono text-[11px] text-slate-600">#{draft.documentNumber}</div>
                        <div className="text-[10px] text-slate-400">{draft.issueDate}</div>
                      </div>
                    </div>
                  )}

                  {/* Meta Box */}
                  <div className="grid grid-cols-2 gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-[11px]">
                    <div><strong>{isRtlPreview ? 'إلى:' : 'To:'}</strong> {draft.recipientName || '—'}</div>
                    <div><strong>{isRtlPreview ? 'الموضوع:' : 'Subject:'}</strong> {draft.subject || '—'}</div>
                  </div>

                  {draft.title && (
                    <h4 className="text-center font-extrabold text-base text-slate-950">{draft.title}</h4>
                  )}

                  {draft.introText && (
                    <p className="text-slate-700 leading-relaxed whitespace-pre-line">{draft.introText}</p>
                  )}

                  {draft.paragraphs.map(
                    (p) =>
                      (p.heading || p.body) && (
                        <div key={p.id} className="space-y-1">
                          {p.heading && (
                            <h5 className="font-bold" style={{ color: draft.pageSettings.accentColor }}>
                              {p.heading}
                            </h5>
                          )}
                          <p className="text-slate-700 leading-relaxed whitespace-pre-line">{p.body}</p>
                        </div>
                      )
                  )}

                  {draft.financial.enabled && (
                    <div className="space-y-3 overflow-x-auto">
                      <table className="w-full text-[11px] border-collapse">
                        <thead>
                          <tr style={{ backgroundColor: draft.pageSettings.accentColor }} className="text-white">
                            <th className="p-2 text-start">{draft.financial.itemLabel}</th>
                            <th className="p-2 text-start">{draft.financial.detailLabel}</th>
                            <th className="p-2 text-center">{draft.financial.qtyLabel}</th>
                            <th className="p-2 text-end">{draft.financial.unitPriceLabel}</th>
                            <th className="p-2 text-end">{draft.financial.totalLabel}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {draft.financial.rows.map((r, i) => (
                            <tr key={r.id} className={i % 2 === 1 ? 'bg-slate-50' : ''}>
                              <td className="p-2 border border-slate-200 font-medium">{r.item || '—'}</td>
                              <td className="p-2 border border-slate-200 text-slate-600">{r.details || ''}</td>
                              <td className="p-2 border border-slate-200 text-center font-mono">{r.quantity}</td>
                              <td className="p-2 border border-slate-200 text-end font-mono">
                                {formatDocumentMoney(r.unitPrice, draft.financial.currency)}
                              </td>
                              <td className="p-2 border border-slate-200 text-end font-mono font-semibold">
                                {formatDocumentMoney(finTotals.rowTotals[i] || 0, draft.financial.currency)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <div className="flex justify-end">
                        <div className="w-60 rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1 text-[11px]">
                          <div className="flex justify-between">
                            <span>{isRtlPreview ? 'الإجمالي الفرعي' : 'Subtotal'}</span>
                            <span className="font-mono">{formatDocumentMoney(finTotals.subtotal, draft.financial.currency)}</span>
                          </div>
                          {finTotals.discountAmount > 0 && (
                            <div className="flex justify-between text-rose-600">
                              <span>{isRtlPreview ? 'الخصم' : 'Discount'}</span>
                              <span className="font-mono">- {formatDocumentMoney(finTotals.discountAmount, draft.financial.currency)}</span>
                            </div>
                          )}
                          {draft.financial.taxEnabled && (
                            <div className="flex justify-between">
                              <span>{isRtlPreview ? `الضريبة (${draft.financial.taxRatePercent}%)` : `Tax (${draft.financial.taxRatePercent}%)`}</span>
                              <span className="font-mono">{formatDocumentMoney(finTotals.taxAmount, draft.financial.currency)}</span>
                            </div>
                          )}
                          <div className="flex justify-between font-bold text-xs pt-1 border-t border-slate-300">
                            <span>{isRtlPreview ? 'الإجمالي النهائي' : 'Grand Total'}</span>
                            <span className="font-mono">{formatDocumentMoney(finTotals.grandTotal, draft.financial.currency)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {draft.notesTerms && (
                    <div className="text-[11px] text-slate-600 border-t border-slate-200 pt-3 whitespace-pre-line">
                      <strong className="text-slate-800">{isRtlPreview ? 'ملاحظات وشروط:' : 'Notes & Terms:'}</strong>{' '}
                      {draft.notesTerms}
                    </div>
                  )}

                  {(draft.signatoryName || draft.signatoryRole) && (
                    <div className="pt-4 flex justify-end">
                      <div className="text-center w-48 space-y-1">
                        <div className="h-8 border-b border-slate-400" />
                        <div className="font-bold text-slate-900">{draft.signatoryName}</div>
                        <div className="text-[10px] text-slate-500">{draft.signatoryRole}</div>
                      </div>
                    </div>
                  )}

                  {draft.pageSettings.showFooter && (
                    <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
                      <span>{draft.pageSettings.footerText}</span>
                      {draft.pageSettings.showPageNumbers && (
                        <span>{isRtlPreview ? 'صفحة 1 من 1' : 'Page 1 of 1'}</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= SAVED DOCUMENTS ================= */}
      {subTab === 'saved' && (
        <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111726] space-y-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 absolute top-2.5 start-3 text-slate-400" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={ar ? 'بحث برقم المستند أو العنوان أو الجهة...' : 'Search by number, title, recipient...'}
                className="w-full ps-9 pe-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
              />
            </div>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322]"
            >
              <option value="">{ar ? 'كل الأنواع' : 'All Types'}</option>
              {DOCUMENT_TYPES.map((t) => (
                <option key={t.id} value={t.id}>{ar ? t.labelAr : t.labelEn}</option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322]"
            >
              <option value="">{ar ? 'كل الحالات' : 'All Statuses'}</option>
              {Object.entries(DOCUMENT_STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{ar ? v.ar : v.en}</option>
              ))}
            </select>
          </div>

          {filteredDocs.length === 0 ? (
            <p className="text-slate-500 text-center py-10">
              {ar ? 'لا توجد مستندات محفوظة مطابقة حالياً.' : 'No saved documents match your filters.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/10 text-slate-500">
                    <th className="p-2.5 text-start">{ar ? 'الرقم' : 'Number'}</th>
                    <th className="p-2.5 text-start">{ar ? 'النوع' : 'Type'}</th>
                    <th className="p-2.5 text-start">{ar ? 'العنوان / المستلم' : 'Title / Recipient'}</th>
                    <th className="p-2.5 text-start">{ar ? 'الحالة' : 'Status'}</th>
                    <th className="p-2.5 text-start">{ar ? 'التاريخ' : 'Date'}</th>
                    <th className="p-2.5 text-end">{ar ? 'إجراءات' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {filteredDocs.map((doc) => (
                    <tr key={doc.id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                      <td className="p-2.5 font-mono font-semibold">{doc.documentNumber}</td>
                      <td className="p-2.5">{ar ? DOCUMENT_TYPE_MAP[doc.documentType].labelAr : DOCUMENT_TYPE_MAP[doc.documentType].labelEn}</td>
                      <td className="p-2.5">
                        <div className="font-semibold text-slate-900 dark:text-white">{doc.title}</div>
                        <div className="text-[11px] text-slate-500">{doc.recipientName}</div>
                      </td>
                      <td className="p-2.5">{ar ? DOCUMENT_STATUS_LABELS[doc.status].ar : DOCUMENT_STATUS_LABELS[doc.status].en}</td>
                      <td className="p-2.5 font-mono text-[11px]">{doc.issueDate}</td>
                      <td className="p-2.5 text-end whitespace-nowrap space-x-1 rtl:space-x-reverse">
                        <button
                          type="button"
                          onClick={() => { setDraft(doc); setSubTab('builder'); }}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
                        >
                          {ar ? 'فتح' : 'Open'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadPdf(doc)}
                          className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-semibold"
                        >
                          PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicateDoc(doc.id)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 inline-flex"
                          title={ar ? 'نسخ' : 'Duplicate'}
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDoc(doc)}
                          className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-500 inline-flex"
                          title={ar ? 'حذف' : 'Delete'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ================= TEMPLATES ================= */}
      {subTab === 'templates' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                setEditingTemplate({
                  id: '',
                  nameAr: 'قالب جديد',
                  nameEn: 'New Template',
                  documentType: 'official_letter',
                  descriptionAr: '',
                  descriptionEn: '',
                  isDefault: false,
                  pageSettings: createDefaultPageSettings(settings.defaultPageSettings),
                  issuerName: settings.defaultIssuerName,
                  issuerDetails: settings.defaultIssuerDetails,
                  defaultIntroText: '',
                  defaultNotesTerms: '',
                  defaultSignatoryName: '',
                  defaultSignatoryRole: '',
                  enableFinancialByDefault: false,
                  defaultCurrency: 'IQD',
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>{ar ? 'إنشاء قالب جديد' : 'New Template'}</span>
            </button>
          </div>

          {editingTemplate && (
            <div className="p-5 rounded-2xl border-2 border-blue-500/40 bg-white dark:bg-[#111726] space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  value={editingTemplate.nameAr}
                  onChange={(e) => setEditingTemplate({ ...editingTemplate, nameAr: e.target.value })}
                  placeholder={ar ? 'اسم القالب بالعربية' : 'Arabic Name'}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                />
                <select
                  value={editingTemplate.documentType}
                  onChange={(e) =>
                    setEditingTemplate({ ...editingTemplate, documentType: e.target.value as DocumentTypeId })
                  }
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322]"
                >
                  {DOCUMENT_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>{ar ? t.labelAr : t.labelEn}</option>
                  ))}
                </select>
                <textarea
                  rows={2}
                  value={editingTemplate.defaultIntroText}
                  onChange={(e) => setEditingTemplate({ ...editingTemplate, defaultIntroText: e.target.value })}
                  placeholder={ar ? 'مقدمة افتراضية' : 'Default Intro'}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                />
                <textarea
                  rows={2}
                  value={editingTemplate.defaultNotesTerms}
                  onChange={(e) => setEditingTemplate({ ...editingTemplate, defaultNotesTerms: e.target.value })}
                  placeholder={ar ? 'ملاحظات وشروط افتراضية' : 'Default Notes/Terms'}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button type="button" onClick={() => setEditingTemplate(null)} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
                  {ar ? 'إلغاء' : 'Cancel'}
                </button>
                <button type="button" onClick={() => handleSaveTemplate(editingTemplate)} className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">
                  {ar ? 'حفظ القالب' : 'Save Template'}
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {templates.map((tpl) => (
              <div key={tpl.id} className="p-4 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111726] space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-sm text-slate-950 dark:text-white">{ar ? tpl.nameAr : tpl.nameEn}</h4>
                    <div className="text-[11px] text-blue-500">
                      {ar ? DOCUMENT_TYPE_MAP[tpl.documentType].labelAr : DOCUMENT_TYPE_MAP[tpl.documentType].labelEn}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setDraft(
                          createEmptyDocument(
                            tpl.documentType,
                            documents.map((d) => d.documentNumber),
                            settings,
                            tpl
                          )
                        );
                        setSubTab('builder');
                      }}
                      className="px-3 py-1 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white font-semibold text-[11px]"
                    >
                      {ar ? 'استخدام' : 'Use'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingTemplate(tpl)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px]"
                    >
                      {ar ? 'تعديل' : 'Edit'}
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">{ar ? tpl.descriptionAr : tpl.descriptionEn}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ================= SETTINGS ================= */}
      {subTab === 'settings' && (
        <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111726] space-y-4">
          <h3 className="font-bold text-sm text-slate-950 dark:text-white">
            {ar ? 'الإعدادات الافتراضية للمستندات الرسمية' : 'Default Document Settings'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">{ar ? 'الجهة المصدرة الافتراضية' : 'Default Issuer'}</label>
              <input
                value={settings.defaultIssuerName}
                onChange={(e) => setSettings({ ...settings, defaultIssuerName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">{ar ? 'العملة الافتراضية' : 'Default Currency'}</label>
              <select
                value={settings.defaultCurrency}
                onChange={(e) => setSettings({ ...settings, defaultCurrency: e.target.value as DocumentCurrency })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1322]"
              >
                <option value="IQD">IQD</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium mb-1">{ar ? 'تذييل الصفحات الافتراضي' : 'Default Footer'}</label>
              <input
                value={settings.defaultFooterText}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    defaultFooterText: e.target.value,
                    defaultPageSettings: { ...settings.defaultPageSettings, footerText: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={handleSaveSettings}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white font-semibold"
          >
            <Save className="w-4 h-4" />
            <span>{ar ? 'حفظ الإعدادات' : 'Save Settings'}</span>
          </button>
        </div>
      )}

      {/* ================= AUDIT LOG ================= */}
      {subTab === 'logs' && (
        <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111726] space-y-3">
          <h3 className="font-bold text-sm text-slate-950 dark:text-white">
            {ar ? 'سجل التعديلات والاعتمادات (غير قابل للمسح)' : 'Document Revision & Approval Audit Log'}
          </h3>
          {revisions.length === 0 ? (
            <p className="text-slate-500 py-6 text-center">
              {ar ? 'لا توجد عمليات مسجلة بعد.' : 'No document revisions recorded yet.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/5 font-mono text-[11px] max-h-96 overflow-y-auto">
              {revisions.map((r) => (
                <div key={r.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong className="text-[#0F4C81] dark:text-blue-400">[{r.action}]</strong>{' '}
                    {r.documentNumber} — {r.summary} ({r.actor})
                  </span>
                  <span className="text-slate-400">{r.timestamp.slice(0, 19).replace('T', ' ')}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
