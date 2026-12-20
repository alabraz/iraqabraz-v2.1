import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ABRAZ_WHATSAPP_INTL,
  CUSTOMER_MESSAGES,
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  isValidEmailAddress,
  isValidPhoneNumber,
  normalizeWhatsAppDigits,
  sanitizeCustomerFacingError,
} from './whatsapp.ts';

test('sanitizeCustomerFacingError hides Supabase, SQL, and internal stack traces', () => {
  const technicalSamples = [
    'Supabase insert failed: PGRST204 Could not find column in schema cache',
    'new row violates row-level security policy for table "site_requests"',
    'duplicate key value violates unique constraint "clients_pkey"',
    'Error: connect ECONNREFUSED 127.0.0.1:5432',
    'TypeError: Cannot read properties of undefined (reading "id")',
    'PostgreSQL syntax error near SELECT',
    'Missing SUPABASE_SECRET_KEY in environment',
  ];

  for (const sample of technicalSamples) {
    const ar = sanitizeCustomerFacingError(sample, 'ar', 500);
    const en = sanitizeCustomerFacingError(sample, 'en', 500);
    assert.equal(ar, CUSTOMER_MESSAGES.ar.failure);
    assert.equal(en, CUSTOMER_MESSAGES.en.failure);
    assert.doesNotMatch(ar, /supabase|sql|pgrst|table|error:/i);
    assert.doesNotMatch(en, /supabase|sql|pgrst|table|error:/i);
  }
});

test('sanitizeCustomerFacingError maps rate limits and validation errors cleanly', () => {
  assert.equal(
    sanitizeCustomerFacingError('Too many requests', 'ar', 429),
    CUSTOMER_MESSAGES.ar.rateLimited
  );
  assert.equal(
    sanitizeCustomerFacingError('Name and phone are required.', 'ar', 400),
    CUSTOMER_MESSAGES.ar.validation
  );
  assert.equal(
    sanitizeCustomerFacingError('Please provide a valid email address.', 'en', 400),
    CUSTOMER_MESSAGES.en.invalidEmail
  );
});

test('normalizeWhatsAppDigits handles local Iraqi numbers and defaults safely', () => {
  assert.equal(normalizeWhatsAppDigits('07809858673'), ABRAZ_WHATSAPP_INTL);
  assert.equal(normalizeWhatsAppDigits('+964 780 985 8673'), ABRAZ_WHATSAPP_INTL);
  assert.equal(normalizeWhatsAppDigits(''), ABRAZ_WHATSAPP_INTL);
});

test('email and phone validators catch malformed input', () => {
  assert.equal(isValidEmailAddress('admin@iraqabraz.com'), true);
  assert.equal(isValidEmailAddress('bad-email'), false);
  assert.equal(isValidPhoneNumber('07809858673'), true);
  assert.equal(isValidPhoneNumber('123'), false);
});

test('buildWhatsAppUrl encodes structured Arabic request details and reference number', () => {
  const url = buildWhatsAppUrl({
    lang: 'ar',
    requestType: 'طلب خدمة',
    referenceNumber: 'ABR-2026-0042',
    savedOnPlatform: true,
    customerName: 'علي حسن',
    phone: '07801234567',
    itemName: 'تطوير الأنظمة الرقمية',
    selections: [{ label: 'الميزانية', value: '5000$' }],
    details: 'نرغب بتطوير نظام متكامل لإدارة المبيعات.',
  });

  assert.ok(url.startsWith(`https://wa.me/${ABRAZ_WHATSAPP_INTL}?text=`));
  const decoded = decodeURIComponent(url.split('?text=')[1]);
  assert.match(decoded, /ABR-2026-0042/);
  assert.match(decoded, /علي حسن/);
  assert.match(decoded, /07801234567/);
  assert.match(decoded, /تطوير الأنظمة الرقمية/);
  assert.match(decoded, /5000\$/);
  assert.match(decoded, /نرغب بتطوير نظام متكامل/);
});

test('buildWhatsAppMessage clearly distinguishes unsaved fallback contact', () => {
  const msg = buildWhatsAppMessage({
    lang: 'en',
    requestType: 'Contact Message',
    savedOnPlatform: false,
    customerName: 'Sara',
    details: 'Need consulting support.',
  });
  assert.match(msg, /directly via WhatsApp/i);
  assert.doesNotMatch(msg, /has been submitted/i);
});

test('buildMailtoUrl encodes required English ABRAZ client request template', async () => {
  const { buildMailtoUrl, ABRAZ_EMAIL } = await import('./whatsapp.ts');
  const href = buildMailtoUrl({
    requestType: 'Service Request',
    itemName: 'ERP & Business System',
    customerName: 'Omar Karim',
    phone: '07801112233',
    email: 'omar@example.com',
    budget: '$8,000',
    timeline: '6 weeks',
    additionalRequirements: 'Arabic & English UI',
    details: 'Inventory and accounting integration.',
    referenceNumber: 'REQ-2026-0099',
  });
  assert.ok(href.startsWith(`mailto:${ABRAZ_EMAIL}?subject=`));
  const [, query] = href.split('?');
  const params = new URLSearchParams(query);
  assert.match(params.get('subject') || '', /New Client Request – ABRAZ/);
  const body = params.get('body') || '';
  assert.match(body, /Hello ABRAZ Team,/);
  assert.match(body, /Full Name: Omar Karim/);
  assert.match(body, /Phone: 07801112233/);
  assert.match(body, /Budget: \$8,000/);
  assert.match(body, /Expected Timeline: 6 weeks/);
  assert.match(body, /Reference Number: REQ-2026-0099/);
  assert.match(body, /Best regards\./);
});

