import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createServiceRequestUrl,
  parseServiceRequestQuery,
  normalizeArabicDigits,
  normalizeIraqiPhone,
  isValidIraqiPhone,
  mapRawServiceHintToCategory,
  buildServiceRequestWhatsAppMessage,
  buildServiceRequestWhatsAppUrl,
  splitRouteAndSearch,
} from './serviceRequestRouting.ts';

describe('serviceRequestRouting', () => {
  it('builds and parses unified request URLs with full source context', () => {
    const url = createServiceRequestUrl({
      sourceType: 'project',
      sourceId: 'proj-42',
      projectId: 'proj-42',
      projectName: 'نظام المحاسبة الموحد',
      serviceId: 'srv-erp',
      serviceSlug: 'erp-systems',
      serviceCategory: 'erp_systems',
      intent: 'similar_system',
      label: 'نظام المحاسبة',
    });

    assert.ok(url.startsWith('/request-service?'));
    const { pathname, search } = splitRouteAndSearch(url);
    assert.equal(pathname, '/request-service');

    const parsed = parseServiceRequestQuery(search);
    assert.equal(parsed.sourceType, 'project');
    assert.equal(parsed.sourceId, 'proj-42');
    assert.equal(parsed.projectId, 'proj-42');
    assert.equal(parsed.projectParam, 'نظام المحاسبة الموحد');
    assert.equal(parsed.serviceId, 'srv-erp');
    assert.equal(parsed.serviceSlug, 'erp-systems');
    assert.equal(parsed.serviceParam, 'erp_systems');
    assert.equal(parsed.intent, 'similar_system');
    assert.equal(parsed.label, 'نظام المحاسبة');
  });

  it('returns plain /request-service when no params provided', () => {
    assert.equal(createServiceRequestUrl({}), '/request-service');
  });

  it('normalizes Arabic-Indic and Eastern Arabic-Indic digits', () => {
    assert.equal(normalizeArabicDigits('٠٧٨٠٩٨٥٨٦٧٣'), '07809858673');
    assert.equal(normalizeArabicDigits('۰۷۷۱۲۳۴۵۶۷۸'), '07712345678');
  });

  it('normalizes and validates Iraqi mobile and landline numbers', () => {
    assert.equal(normalizeIraqiPhone('+964 780 985 8673'), '07809858673');
    assert.equal(normalizeIraqiPhone('009647701234567'), '07701234567');
    assert.equal(normalizeIraqiPhone('7809858673'), '07809858673');
    assert.equal(normalizeIraqiPhone('٠٧٥٠١٢٣٤٥٦٧'), '07501234567');

    assert.equal(isValidIraqiPhone('07809858673'), true);
    assert.equal(isValidIraqiPhone('٠٧٧٠١٢٣٤٥٦٧'), true);
    assert.equal(isValidIraqiPhone('+9647501234567'), true);
    assert.equal(isValidIraqiPhone('07901234567'), true);
    assert.equal(isValidIraqiPhone('012345678'), true);

    assert.equal(isValidIraqiPhone('12345'), false);
    assert.equal(isValidIraqiPhone('07101234567'), false);
    assert.equal(isValidIraqiPhone(''), false);
  });

  it('maps raw service hints to known categories', () => {
    assert.equal(mapRawServiceHintToCategory('websites'), 'websites');
    assert.equal(mapRawServiceHintToCategory('تطوير موقع إلكتروني'), 'websites');
    assert.equal(mapRawServiceHintToCategory('نظام ERP وإدارة أعمال'), 'erp_systems');
    assert.equal(mapRawServiceHintToCategory('دراسة جدوى اقتصادية'), 'feasibility_studies');
    assert.equal(mapRawServiceHintToCategory('تصميم هوية بصرية'), 'design_branding');
    assert.equal(mapRawServiceHintToCategory('unknown-hint-xyz'), null);
  });

  it('builds the exact approved WhatsApp Click-to-Chat message and URL', () => {
    const input = {
      requestNumber: 'ABRAZ-2026-1001',
      customerName: 'أحمد علي',
      companyName: 'شركة النور',
      phone: '07809858673',
      email: '',
      businessActivity: 'التجارة العامة',
      serviceName: 'المواقع والمنصات',
      relatedReference: 'منصة الأفق',
      description: 'نرغب بتطوير موقع شركة متكامل.',
      budget: '$2,500',
      additionalNotes: 'الإطلاق خلال شهرين.',
    };

    const msg = buildServiceRequestWhatsAppMessage(input);
    assert.ok(msg.includes('مرحباً الأبرز ABRAZ،'));
    assert.ok(msg.includes('رقم الطلب: ABRAZ-2026-1001'));
    assert.ok(msg.includes('الاسم: أحمد علي'));
    assert.ok(msg.includes('الشركة: شركة النور'));
    assert.ok(msg.includes('رقم الهاتف: 07809858673'));
    assert.ok(msg.includes('البريد الإلكتروني: —'));
    assert.ok(msg.includes('النشاط: التجارة العامة'));
    assert.ok(msg.includes('الخدمة المطلوبة: المواقع والمنصات'));
    assert.ok(msg.includes('المشروع أو الشريك المرتبط: منصة الأفق'));
    assert.ok(msg.includes('تفاصيل الطلب:\nنرغب بتطوير موقع شركة متكامل.'));
    assert.ok(msg.includes('الميزانية المتوقعة:\n$2,500'));
    assert.ok(msg.includes('ملاحظات إضافية:\nالإطلاق خلال شهرين.'));
    assert.ok(msg.includes('https://iraqabraz.com/'));

    const waUrl = buildServiceRequestWhatsAppUrl(input, '07809858673');
    assert.ok(waUrl.startsWith('https://wa.me/9647809858673?text='));
    const decoded = decodeURIComponent(waUrl.split('?text=')[1]);
    assert.equal(decoded, msg);
  });

  it('splits pathname and query safely', () => {
    assert.deepEqual(splitRouteAndSearch('/request-service?service=websites&id=1#top'), {
      pathname: '/request-service',
      search: '?service=websites&id=1',
    });
    assert.deepEqual(splitRouteAndSearch('/services/'), {
      pathname: '/services',
      search: '',
    });
    assert.deepEqual(splitRouteAndSearch('/'), {
      pathname: '/',
      search: '',
    });
  });
});
