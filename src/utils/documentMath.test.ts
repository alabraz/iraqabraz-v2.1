import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DOCUMENT_TYPES,
  buildPdfFileName,
  computeFinancialTotals,
  formatDocumentMoney,
  generateDocumentNumber,
} from './documentMath';

test('DOCUMENT_TYPES includes all 12 required document categories', () => {
  assert.equal(DOCUMENT_TYPES.length, 12);
  const ids = new Set(DOCUMENT_TYPES.map((t) => t.id));
  [
    'official_letter',
    'quotation',
    'invoice',
    'receipt_voucher',
    'payment_voucher',
    'purchase_order',
    'service_request',
    'admin_report',
    'financial_report',
    'meeting_minutes',
    'internal_memo',
    'custom_blank',
  ].forEach((requiredId) => assert.ok(ids.has(requiredId as never), `Missing ${requiredId}`));
});

test('computeFinancialTotals handles IQD integer rounding, percent discount, and tax', () => {
  const totals = computeFinancialTotals({
    enabled: true,
    currency: 'IQD',
    itemLabel: 'البند',
    detailLabel: 'التفاصيل',
    qtyLabel: 'الكمية',
    unitPriceLabel: 'سعر الوحدة',
    totalLabel: 'الإجمالي',
    extraColumns: [],
    rows: [
      { id: 'r1', item: 'تصميم نظام ERP', details: 'تحليل وتنفيذ', quantity: 1, unitPrice: 2500000 },
      { id: 'r2', item: 'تدريب الفريق', details: '3 جلسات', quantity: 3, unitPrice: 150000 },
    ],
    discountType: 'percent',
    discountValue: 10,
    taxEnabled: true,
    taxRatePercent: 5,
  });

  assert.deepEqual(totals.rowTotals, [2500000, 450000]);
  assert.equal(totals.subtotal, 2950000);
  assert.equal(totals.discountAmount, 295000);
  assert.equal(totals.taxableAmount, 2655000);
  assert.equal(totals.taxAmount, 132750);
  assert.equal(totals.grandTotal, 2787750);
  assert.equal(formatDocumentMoney(totals.grandTotal, 'IQD'), '2,787,750 IQD');
});

test('computeFinancialTotals clamps negative values and caps fixed discount at subtotal in USD', () => {
  const totals = computeFinancialTotals({
    enabled: true,
    currency: 'USD',
    itemLabel: 'Item',
    detailLabel: 'Details',
    qtyLabel: 'Qty',
    unitPriceLabel: 'Unit Price',
    totalLabel: 'Total',
    extraColumns: [],
    rows: [{ id: 'r1', item: 'Audit', details: '', quantity: 2, unitPrice: 125.5 }],
    discountType: 'fixed',
    discountValue: 999,
    taxEnabled: true,
    taxRatePercent: 15,
  });
  assert.equal(totals.subtotal, 251);
  assert.equal(totals.discountAmount, 251);
  assert.equal(totals.grandTotal, 0);
  assert.equal(formatDocumentMoney(251, 'USD'), '251.00 USD');
});

test('buildPdfFileName and generateDocumentNumber produce clean standardized strings', () => {
  assert.equal(
    buildPdfFileName({ documentType: 'quotation', documentNumber: '2026-001' }),
    'ABRAZ-Quotation-2026-001.pdf'
  );
  assert.equal(
    buildPdfFileName({ documentType: 'official_letter', documentNumber: 'أ/2026 04' }),
    'ABRAZ-Official-Letter-2026-04.pdf'
  );
  const year = new Date().getFullYear();
  assert.equal(
    generateDocumentNumber('invoice', [`${year}-INV-001`, `${year}-INV-007`]),
    `${year}-INV-008`
  );
});
