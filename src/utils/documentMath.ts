import type {
  DocumentCurrency,
  DocumentFinancialConfig,
  DocumentPageSettings,
  DocumentRecord,
  DocumentStatus,
  DocumentTypeId,
} from '../types/platform';

export interface DocumentTypeMeta {
  id: DocumentTypeId;
  labelAr: string;
  labelEn: string;
  fileSlug: string;
  codePrefix: string;
  financialDefault: boolean;
  defaultTitleAr: string;
  defaultTitleEn: string;
}

export const DOCUMENT_TYPES: DocumentTypeMeta[] = [
  {
    id: 'official_letter',
    labelAr: 'كتاب رسمي',
    labelEn: 'Official Letter',
    fileSlug: 'Official-Letter',
    codePrefix: 'LTR',
    financialDefault: false,
    defaultTitleAr: 'كتاب رسمي',
    defaultTitleEn: 'Official Letter',
  },
  {
    id: 'quotation',
    labelAr: 'عرض سعر',
    labelEn: 'Quotation',
    fileSlug: 'Quotation',
    codePrefix: 'QT',
    financialDefault: true,
    defaultTitleAr: 'عرض سعر فني ومالي',
    defaultTitleEn: 'Technical & Financial Quotation',
  },
  {
    id: 'invoice',
    labelAr: 'فاتورة',
    labelEn: 'Invoice',
    fileSlug: 'Invoice',
    codePrefix: 'INV',
    financialDefault: true,
    defaultTitleAr: 'فاتورة مالية',
    defaultTitleEn: 'Commercial Invoice',
  },
  {
    id: 'receipt_voucher',
    labelAr: 'سند قبض',
    labelEn: 'Receipt Voucher',
    fileSlug: 'Receipt-Voucher',
    codePrefix: 'RCV',
    financialDefault: true,
    defaultTitleAr: 'سند قبض مالي',
    defaultTitleEn: 'Receipt Voucher',
  },
  {
    id: 'payment_voucher',
    labelAr: 'سند صرف',
    labelEn: 'Payment Voucher',
    fileSlug: 'Payment-Voucher',
    codePrefix: 'PAY',
    financialDefault: true,
    defaultTitleAr: 'سند صرف مالي',
    defaultTitleEn: 'Payment Voucher',
  },
  {
    id: 'purchase_order',
    labelAr: 'أمر شراء',
    labelEn: 'Purchase Order',
    fileSlug: 'Purchase-Order',
    codePrefix: 'PO',
    financialDefault: true,
    defaultTitleAr: 'أمر شراء رسمي',
    defaultTitleEn: 'Purchase Order',
  },
  {
    id: 'service_request',
    labelAr: 'طلب خدمة',
    labelEn: 'Service Request',
    fileSlug: 'Service-Request',
    codePrefix: 'SR',
    financialDefault: false,
    defaultTitleAr: 'نموذج طلب خدمة',
    defaultTitleEn: 'Service Request Form',
  },
  {
    id: 'admin_report',
    labelAr: 'تقرير إداري',
    labelEn: 'Administrative Report',
    fileSlug: 'Admin-Report',
    codePrefix: 'ARPT',
    financialDefault: false,
    defaultTitleAr: 'تقرير إداري دوري',
    defaultTitleEn: 'Administrative Report',
  },
  {
    id: 'financial_report',
    labelAr: 'تقرير مالي',
    labelEn: 'Financial Report',
    fileSlug: 'Financial-Report',
    codePrefix: 'FRPT',
    financialDefault: true,
    defaultTitleAr: 'تقرير مالي تنفيذي',
    defaultTitleEn: 'Executive Financial Report',
  },
  {
    id: 'meeting_minutes',
    labelAr: 'محضر اجتماع',
    labelEn: 'Meeting Minutes',
    fileSlug: 'Meeting-Minutes',
    codePrefix: 'MOM',
    financialDefault: false,
    defaultTitleAr: 'محضر اجتماع رسمي',
    defaultTitleEn: 'Meeting Minutes',
  },
  {
    id: 'internal_memo',
    labelAr: 'مذكرة داخلية',
    labelEn: 'Internal Memo',
    fileSlug: 'Internal-Memo',
    codePrefix: 'MEMO',
    financialDefault: false,
    defaultTitleAr: 'مذكرة داخلية',
    defaultTitleEn: 'Internal Memorandum',
  },
  {
    id: 'custom_blank',
    labelAr: 'مستند فارغ بتنسيق مخصص',
    labelEn: 'Custom Blank Document',
    fileSlug: 'Document',
    codePrefix: 'DOC',
    financialDefault: false,
    defaultTitleAr: 'مستند رسمي',
    defaultTitleEn: 'Custom Document',
  },
];

export const DOCUMENT_TYPE_MAP: Record<DocumentTypeId, DocumentTypeMeta> = Object.fromEntries(
  DOCUMENT_TYPES.map((t) => [t.id, t])
) as Record<DocumentTypeId, DocumentTypeMeta>;

export const DOCUMENT_STATUS_LABELS: Record<DocumentStatus, { ar: string; en: string }> = {
  draft: { ar: 'مسودة', en: 'Draft' },
  review: { ar: 'قيد المراجعة', en: 'In Review' },
  approved: { ar: 'معتمد', en: 'Approved' },
  issued: { ar: 'صادر', en: 'Issued' },
  archived: { ar: 'مؤرشف', en: 'Archived' },
};

export interface FinancialTotals {
  rowTotals: number[];
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  grandTotal: number;
}

export function roundMoney(amount: number, currency: DocumentCurrency): number {
  if (!Number.isFinite(amount)) return 0;
  if (currency === 'IQD') return Math.round(amount);
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function computeFinancialTotals(financial: DocumentFinancialConfig): FinancialTotals {
  const currency = financial.currency || 'IQD';
  const rowTotals = (financial.rows || []).map((row) => {
    const qty = Number(row.quantity) || 0;
    const price = Number(row.unitPrice) || 0;
    return roundMoney(Math.max(0, qty) * Math.max(0, price), currency);
  });

  const subtotal = roundMoney(
    rowTotals.reduce((acc, v) => acc + v, 0),
    currency
  );

  let discountAmount = 0;
  const rawDisc = Math.max(0, Number(financial.discountValue) || 0);
  if (financial.discountType === 'percent') {
    const pct = Math.min(100, rawDisc);
    discountAmount = roundMoney((subtotal * pct) / 100, currency);
  } else if (financial.discountType === 'fixed') {
    discountAmount = roundMoney(Math.min(subtotal, rawDisc), currency);
  }

  const taxableAmount = roundMoney(Math.max(0, subtotal - discountAmount), currency);
  const taxRate = Math.max(0, Math.min(100, Number(financial.taxRatePercent) || 0));
  const taxAmount = financial.taxEnabled
    ? roundMoney((taxableAmount * taxRate) / 100, currency)
    : 0;
  const grandTotal = roundMoney(taxableAmount + taxAmount, currency);

  return {
    rowTotals,
    subtotal,
    discountAmount,
    taxableAmount,
    taxAmount,
    grandTotal,
  };
}

export function formatDocumentMoney(amount: number, currency: DocumentCurrency): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const digits = currency === 'IQD' ? 0 : 2;
  const formatted = safe.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${formatted} ${currency}`;
}

export function buildPdfFileName(doc: Pick<DocumentRecord, 'documentType' | 'documentNumber'>): string {
  const meta = DOCUMENT_TYPE_MAP[doc.documentType] || DOCUMENT_TYPE_MAP.custom_blank;
  const safeNum = (doc.documentNumber || '001')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || '001';
  return `ABRAZ-${meta.fileSlug}-${safeNum}.pdf`;
}

export function createDefaultPageSettings(
  overrides: Partial<DocumentPageSettings> = {}
): DocumentPageSettings {
  return {
    pageSize: 'A4',
    orientation: 'portrait',
    direction: 'rtl',
    marginTopMm: 16,
    marginRightMm: 16,
    marginBottomMm: 18,
    marginLeftMm: 16,
    fontSizePt: 10,
    fontFamily: 'NotoSansArabic',
    accentColor: '#0F4C81',
    showLogo: true,
    showHeader: true,
    showFooter: true,
    showPageNumbers: true,
    headerTitle: 'الأبرز | ABRAZ',
    headerSubtitle: 'للحلول الإدارية والمالية والتقنية وتطوير الأعمال',
    footerText: 'iraqabraz.com  |  admin@iraqabraz.com  |  07809858673',
    ...overrides,
  };
}

export function generateDocumentNumber(type: DocumentTypeId, existingNumbers: string[]): string {
  const year = new Date().getFullYear();
  const meta = DOCUMENT_TYPE_MAP[type] || DOCUMENT_TYPE_MAP.custom_blank;
  const prefix = `${year}-${meta.codePrefix}-`;
  let maxSeq = 0;
  for (const num of existingNumbers) {
    if (num && num.includes(`${year}-`)) {
      const m = num.match(/(\d{3,})$/);
      if (m) {
        const val = parseInt(m[1], 10);
        if (val > maxSeq) maxSeq = val;
      }
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}
