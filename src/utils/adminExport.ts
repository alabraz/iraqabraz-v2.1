import type {
  ClientAccountPublic,
  CourseEnrollmentRecord,
  CourseItem,
  Language,
  RecruitmentApplication,
  ServiceRequestRecord,
  SiteRequestRecord,
} from '../types/platform';
import {
  canRoleAccess,
  type AdminOverviewPayload,
  type AdminTabId,
} from '../components/admin/adminTypes';
import { formatBytes } from './fileUpload';
import {
  buildStructuredPlainTextReport,
  normalizeSubmissionData,
} from './requestFormatter';

type RowRecord = Record<string, string | number | boolean | null | undefined>;

/**
 * Prevents spreadsheet formula injection (CSV/Excel CWE-1236) by prefixing any
 * string starting with =, +, -, @, Tab, or Carriage Return (including leading whitespace)
 * with a single quote so spreadsheet applications treat it strictly as literal text.
 */
export function sanitizeSpreadsheetCell(value: string | number | boolean | null | undefined): string | number {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return Number.isFinite(value) ? value : '';
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str) || /^[\s\u0000-\u001f]+[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function sanitizeRows(rows: RowRecord[]): Array<Record<string, string | number>> {
  return rows.map((row) => {
    const clean: Record<string, string | number> = {};
    for (const [k, v] of Object.entries(row)) {
      clean[k] = sanitizeSpreadsheetCell(v);
    }
    return clean;
  });
}

function sanitizeSheetName(name: string, used: Set<string>): string {
  const cleaned = name.replace(/[:\\/?*[\]]/g, ' ').trim().slice(0, 28) || 'Sheet';
  let candidate = cleaned;
  let counter = 2;
  while (used.has(candidate)) {
    candidate = `${cleaned.slice(0, 24)} ${counter++}`;
  }
  used.add(candidate);
  return candidate;
}

function buildWorksheet(
  XLSX: typeof import('xlsx'),
  rows: RowRecord[],
  emptyMessage: string,
  isRtl: boolean
) {
  const safeRows = sanitizeRows(
    rows.length > 0 ? rows : [{ [isRtl ? 'ملاحظة' : 'Note']: emptyMessage }]
  );

  const ws = XLSX.utils.json_to_sheet(safeRows);
  const headers = Object.keys(safeRows[0] || {});
  ws['!cols'] = headers.map((h) => {
    const maxCellLen = safeRows.reduce((max, row) => {
      const val = String(row[h] ?? '');
      const firstLineLen = val.split('\n').reduce((m, line) => Math.max(m, line.length), 0);
      return Math.max(max, firstLineLen);
    }, h.length);
    return { wch: Math.min(Math.max(maxCellLen + 4, 14), 48) };
  });
  ws['!views'] = [{ rightToLeft: isRtl }];
  return ws;
}

function appendSheet(
  XLSX: typeof import('xlsx'),
  wb: import('xlsx').WorkBook,
  usedNames: Set<string>,
  rawName: string,
  rows: RowRecord[],
  emptyMessage: string,
  isRtl: boolean
) {
  const sheetName = sanitizeSheetName(rawName, usedNames);
  const ws = buildWorksheet(XLSX, rows, emptyMessage, isRtl);
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
}

function formatIso(value?: string): string {
  if (!value) return '';
  return value.length >= 19 ? value.slice(0, 19).replace('T', ' ') : value;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsvFile(rows: RowRecord[], filePrefix: string, lang: Language): void {
  const ar = lang === 'ar';
  const safeRows = sanitizeRows(
    rows.length > 0 ? rows : [{ [ar ? 'ملاحظة' : 'Note']: ar ? 'لا توجد بيانات' : 'No records' }]
  );
  const headers = Object.keys(safeRows[0] || {});
  const lines = [
    headers.map((h) => escapeCsvCell(h)).join(','),
    ...safeRows.map((row) => headers.map((h) => escapeCsvCell(row[h] ?? '')).join(',')),
  ];
  const bom = '\uFEFF';
  const blob = new Blob([bom + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filePrefix}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function buildUnifiedRequestRows(requests: SiteRequestRecord[], lang: Language): RowRecord[] {
  const ar = lang === 'ar';
  return requests.map((r) => ({
    [ar ? 'رقم الطلب' : 'Request #']: r.requestNumber,
    [ar ? 'نوع الطلب' : 'Request Type']: r.requestType,
    [ar ? 'العنوان' : 'Title']: r.title,
    [ar ? 'العميل' : 'Requester']: r.requesterName,
    [ar ? 'البريد الإلكتروني' : 'Email']: r.contactInfo?.email || '',
    [ar ? 'الهاتف' : 'Phone']: r.contactInfo?.phone || '',
    [ar ? 'الدولة' : 'Country']: r.contactInfo?.country || '',
    [ar ? 'المدينة' : 'City']: r.contactInfo?.city || '',
    [ar ? 'الشركة' : 'Company']: r.contactInfo?.companyName || '',
    [ar ? 'حالة الطلب' : 'Status']: r.status,
    [ar ? 'يتطلب دفع' : 'Payment Required']: r.paymentRequired ? (ar ? 'نعم' : 'Yes') : ar ? 'لا' : 'No',
    [ar ? 'المبلغ' : 'Amount']: r.paymentAmount ?? '',
    [ar ? 'العملة' : 'Currency']: r.paymentCurrency || '',
    [ar ? 'طريقة الدفع' : 'Payment Method']: r.paymentMethod || '',
    [ar ? 'حالة الدفع' : 'Payment Status']: r.paymentStatus,
    [ar ? 'مرجع التحويل' : 'Sender Reference']: r.paymentSenderReference || '',
    [ar ? 'المسؤول المعين' : 'Assigned Member']: r.assignedMemberName || '',
    [ar ? 'الجهاز' : 'Device']: r.deviceInfo?.deviceType || '',
    [ar ? 'المصدر' : 'Source']: r.deviceInfo?.trafficSource || '',
    [ar ? 'ملاحظات الإدارة' : 'Admin Notes']: r.adminNotes || '',
    [ar ? 'مؤرشف' : 'Archived']: r.isArchived ? (ar ? 'نعم' : 'Yes') : ar ? 'لا' : 'No',
    [ar ? 'تاريخ الإنشاء' : 'Created At']: formatIso(r.createdAt),
    [ar ? 'آخر تحديث' : 'Updated At']: formatIso(r.updatedAt),
  }));
}

export function buildRecruitmentRows(apps: RecruitmentApplication[], lang: Language): RowRecord[] {
  const ar = lang === 'ar';
  return apps.map((a) => ({
    [ar ? 'المعرف' : 'ID']: a.id,
    [ar ? 'الاسم بالعربية' : 'Full Name (AR)']: a.fullNameAr,
    [ar ? 'الاسم بالإنجليزية' : 'Full Name (EN)']: a.fullNameEn,
    [ar ? 'البريد الإلكتروني' : 'Email']: a.email,
    [ar ? 'الهاتف' : 'Phone']: a.phone,
    [ar ? 'واتساب' : 'WhatsApp']: a.whatsapp,
    [ar ? 'الدولة' : 'Country']: a.country,
    [ar ? 'المدينة' : 'City']: a.city,
    [ar ? 'المسمى الحالي' : 'Current Job Title']: a.currentJobTitle,
    [ar ? 'التخصص الرئيسي' : 'Main Specialization']: a.mainSpecialization,
    [ar ? 'المستوى المهني' : 'Level']: a.professionalLevel,
    [ar ? 'سنوات الخبرة' : 'Years of Experience']: a.yearsOfExperience,
    [ar ? 'نمط العمل' : 'Work Mode']: a.workLocationPreference,
    [ar ? 'التفرغ' : 'Availability']: a.availability,
    [ar ? 'التعويض المتوقع' : 'Expected Compensation']: a.expectedCompensation || '',
    [ar ? 'الحالة' : 'Status']: a.status,
    [ar ? 'الأدوات والبرامج' : 'Tools & Software']: a.answers?.toolsAndSoftware || '',
    [ar ? 'اللغات' : 'Languages']: a.answers?.languagesProficiency || '',
    [ar ? 'الساعات الأسبوعية' : 'Weekly Hours']: a.answers?.weeklyHoursAvailable || '',
    [ar ? 'موعد المقابلة' : 'Interview Date']: formatIso(a.interviewScheduledAt),
    [ar ? 'تاريخ التقديم' : 'Created At']: formatIso(a.createdAt),
    [ar ? 'ملخص التعليم' : 'Education']: a.educationSummary,
    [ar ? 'الأعمال السابقة' : 'Previous Work']: a.previousWorkSummary || '',
    [ar ? 'الملاحظات الإدارية' : 'Internal Notes']: (a.internalNotes || []).map((n) => n.text).join(' | '),
  }));
}

export function buildServiceRequestRows(requests: ServiceRequestRecord[], lang: Language): RowRecord[] {
  const ar = lang === 'ar';
  return requests.map((r) => {
    const normalized = normalizeSubmissionData(r, 'service_request', lang, { includeInternalNotes: true });
    const summaryText = buildStructuredPlainTextReport(normalized, lang, { includeInternalNotes: false });
    return {
      [ar ? 'المعرف' : 'ID']: r.id,
      [ar ? 'العميل' : 'Client Name']: r.customer.fullName,
      [ar ? 'الشركة / الجهة' : 'Company']: r.customer.companyName || '',
      [ar ? 'الهاتف' : 'Phone']: r.customer.phone,
      [ar ? 'واتساب' : 'WhatsApp']: r.customer.whatsapp,
      [ar ? 'البريد الإلكتروني' : 'Email']: r.customer.email,
      [ar ? 'الدولة' : 'Country']: r.customer.country,
      [ar ? 'المدينة' : 'City']: r.customer.city,
      [ar ? 'وسيلة التواصل المفضلة' : 'Preferred Contact']: r.customer.preferredContact,
      [ar ? 'فئة الخدمة' : 'Service Category']: r.serviceCategory,
      [ar ? 'معرف الخدمة' : 'Service ID']: r.serviceId || '',
      [ar ? 'قناة الإرسال' : 'Submitted Via']: r.submittedVia,
      [ar ? 'الحالة' : 'Status']: r.status,
      [ar ? 'المسؤول المعين' : 'Assigned To']: r.assignedTo || '',
      [ar ? 'الملاحظات الداخلية' : 'Internal Notes']: r.internalNotes || '',
      [ar ? 'تاريخ الطلب' : 'Created At']: formatIso(r.createdAt),
      [ar ? 'تفاصيل الطلب المنسقة' : 'Structured Summary']: summaryText,
    };
  });
}

export function buildClientRows(clients: ClientAccountPublic[], lang: Language): RowRecord[] {
  const ar = lang === 'ar';
  return clients.map((c) => ({
    [ar ? 'المعرف' : 'ID']: c.id,
    [ar ? 'الاسم الكامل' : 'Full Name']: c.fullName,
    [ar ? 'الشركة' : 'Company']: c.companyName || '',
    [ar ? 'البريد الإلكتروني' : 'Email']: c.email,
    [ar ? 'رقم الهاتف' : 'Phone']: c.phone,
    [ar ? 'التصنيف (CRM)' : 'CRM Segment']: c.segment || 'lead',
    [ar ? 'الوسوم' : 'Tags']: (c.tags || []).join(', '),
    [ar ? 'الدولة' : 'Country']: c.country || '',
    [ar ? 'المدينة' : 'City']: c.city || '',
    [ar ? 'العنوان' : 'Address']: c.address || '',
    [ar ? 'الموقع التقريبي' : 'Approx. Location']: c.approximateLocation
      ? c.approximateLocation.label || `${c.approximateLocation.lat}, ${c.approximateLocation.lng}`
      : '',
    [ar ? 'الجهاز' : 'Device']: c.deviceType || '',
    [ar ? 'نظام التشغيل' : 'OS']: c.osName || '',
    [ar ? 'المتصفح' : 'Browser']: c.browserName || '',
    [ar ? 'مصدر الزيارة' : 'Traffic Source']: c.trafficSource || '',
    [ar ? 'أنواع الطلبات' : 'Request Types']: (c.requestTypes || []).join(', '),
    [ar ? 'حالة التحقق' : 'Email Verified']: c.emailVerified ? (ar ? 'موثق' : 'Verified') : ar ? 'بانتظار التحقق' : 'Pending',
    [ar ? 'اشتراك الإشعارات' : 'Push Subscribed']: c.pushSubscribed ? (ar ? 'نعم' : 'Yes') : ar ? 'لا' : 'No',
    [ar ? 'أول زيارة' : 'First Visit']: formatIso(c.firstVisitAt),
    [ar ? 'آخر زيارة' : 'Last Visit']: formatIso(c.lastVisitAt),
    [ar ? 'تاريخ التسجيل' : 'Created At']: formatIso(c.createdAt),
    [ar ? 'ملاحظات الإدارة' : 'Admin Notes']: c.adminNotes || '',
  }));
}

function appendTabSheetsToWorkbook(
  XLSX: typeof import('xlsx'),
  wb: import('xlsx').WorkBook,
  usedNames: Set<string>,
  tab: AdminTabId,
  overview: AdminOverviewPayload,
  lang: Language
) {
  const ar = lang === 'ar';
  const emptyMsg = ar ? 'لا توجد بيانات مسجلة' : 'No records found';

  switch (tab) {
    case 'overview': {
      const kpiRows: RowRecord[] = [
        { [ar ? 'المؤشر' : 'Metric']: ar ? 'الطلبات الموحدة' : 'Unified Site Requests', [ar ? 'القيمة' : 'Value']: (overview.siteRequests || []).length },
        { [ar ? 'المؤشر' : 'Metric']: ar ? 'عملاء CRM' : 'CRM Clients & Leads', [ar ? 'القيمة' : 'Value']: (overview.clients || []).length },
        { [ar ? 'المؤشر' : 'Metric']: ar ? 'طلبات الخدمات' : 'Service Requests', [ar ? 'القيمة' : 'Value']: overview.serviceRequests.length },
        { [ar ? 'المؤشر' : 'Metric']: ar ? 'طلبات التوظيف' : 'Recruitment Applications', [ar ? 'القيمة' : 'Value']: overview.recruitmentApplications.length },
        { [ar ? 'المؤشر' : 'Metric']: ar ? 'أعضاء الفريق' : 'Team Members', [ar ? 'القيمة' : 'Value']: overview.team.length },
        { [ar ? 'المؤشر' : 'Metric']: ar ? 'أعمال وإنجازات الفريق' : 'Team Works & Achievements', [ar ? 'القيمة' : 'Value']: (overview.teamWorks || []).length },
        { [ar ? 'المؤشر' : 'Metric']: ar ? 'مشتركو الإشعارات' : 'Active Push Subscribers', [ar ? 'القيمة' : 'Value']: (overview.pushSubscriptions || []).filter((s) => s.status === 'active').length },
        { [ar ? 'المؤشر' : 'Metric']: ar ? 'الدورات التدريبية' : 'Training Courses', [ar ? 'القيمة' : 'Value']: overview.courses.length },
        { [ar ? 'المؤشر' : 'Metric']: ar ? 'ملفات المكتبة' : 'Library Publications', [ar ? 'القيمة' : 'Value']: overview.libraryItems.length },
        { [ar ? 'المؤشر' : 'Metric']: ar ? 'إجمالي المشاهدات الحقيقية' : 'Total Tracked Views', [ar ? 'القيمة' : 'Value']: overview.analytics.totalSiteViews },
        { [ar ? 'المؤشر' : 'Metric']: ar ? 'حجم التخزين' : 'Storage Footprint', [ar ? 'القيمة' : 'Value']: formatBytes(overview.storageStats.totalBytes) },
      ];
      appendSheet(XLSX, wb, usedNames, ar ? 'نظرة عامة' : 'Overview KPIs', kpiRows, emptyMsg, ar);

      const pageViewsRows: RowRecord[] = Object.entries(overview.analytics.pageViews || {}).map(([path, views]) => ({
        [ar ? 'المسار' : 'Page Route']: path,
        [ar ? 'عدد المشاهدات' : 'Views']: views,
      }));
      appendSheet(XLSX, wb, usedNames, ar ? 'مشاهدات الصفحات' : 'Page Views', pageViewsRows, emptyMsg, ar);
      break;
    }

    case 'unified_requests':
      appendSheet(
        XLSX,
        wb,
        usedNames,
        ar ? 'الطلبات الموحدة' : 'Unified Requests',
        buildUnifiedRequestRows(overview.siteRequests || [], lang),
        emptyMsg,
        ar
      );
      break;

    case 'payments': {
      const methodRows: RowRecord[] = (overview.paymentMethods || []).map((pm) => ({
        [ar ? 'الرمز' : 'Code']: pm.code,
        [ar ? 'الاسم بالعربية' : 'Title (AR)']: pm.titleAr,
        [ar ? 'الاسم بالإنجليزية' : 'Title (EN)']: pm.titleEn,
        [ar ? 'مفعل' : 'Enabled']: pm.isEnabled ? (ar ? 'نعم' : 'Yes') : ar ? 'لا' : 'No',
        [ar ? 'اسم صاحب الحساب' : 'Account Holder']: pm.accountHolderName,
        [ar ? 'رقم المحفظة' : 'Wallet Number']: pm.walletNumber,
        [ar ? 'رابط QR' : 'QR URL']: pm.qrImageUrl,
        [ar ? 'آخر تحديث' : 'Updated At']: formatIso(pm.updatedAt),
      }));
      appendSheet(XLSX, wb, usedNames, ar ? 'بوابات الدفع QR' : 'QR Payment Methods', methodRows, emptyMsg, ar);

      const paidOrders = (overview.siteRequests || []).filter((r) => r.paymentRequired || r.paymentReceiptUrl);
      appendSheet(
        XLSX,
        wb,
        usedNames,
        ar ? 'طلبات وإيصالات الدفع' : 'Payment Receipts',
        buildUnifiedRequestRows(paidOrders, lang),
        emptyMsg,
        ar
      );
      break;
    }

    case 'requests':
      appendSheet(
        XLSX,
        wb,
        usedNames,
        ar ? 'طلبات الخدمات' : 'Service Requests',
        buildServiceRequestRows(overview.serviceRequests, lang),
        emptyMsg,
        ar
      );
      break;

    case 'clients': {
      appendSheet(
        XLSX,
        wb,
        usedNames,
        ar ? 'بيانات العملاء' : 'CRM Clients',
        buildClientRows(overview.clients || [], lang),
        emptyMsg,
        ar
      );

      const visitorRows: RowRecord[] = (overview.visitorProfiles || []).map((v) => ({
        [ar ? 'معرف الزائر' : 'Visitor ID']: v.visitorId,
        [ar ? 'البريد (نموذج)' : 'Email']: v.email || '',
        [ar ? 'الجهاز' : 'Device']: v.deviceType || '',
        [ar ? 'النظام' : 'OS']: v.osName || '',
        [ar ? 'المتصفح' : 'Browser']: v.browserName || '',
        [ar ? 'مصدر الوصول' : 'Traffic Source']: v.trafficSource || 'direct',
        [ar ? 'الدولة' : 'Country']: v.country || '',
        [ar ? 'المدينة' : 'City']: v.city || '',
        [ar ? 'عدد الزيارات' : 'Visits']: v.visitCount || 1,
        [ar ? 'حالة الموافقة' : 'Consent Status']: v.consentStatus || '',
        [ar ? 'أول زيارة' : 'First Visit']: formatIso(v.firstVisitAt),
        [ar ? 'آخر زيارة' : 'Last Visit']: formatIso(v.lastVisitAt),
      }));
      appendSheet(XLSX, wb, usedNames, ar ? 'إحصائيات الزوار' : 'Visitor Profiles', visitorRows, emptyMsg, ar);

      const consentRows: RowRecord[] = (overview.consentRecords || []).map((c) => ({
        [ar ? 'معرف الزائر' : 'Visitor ID']: c.visitorId,
        [ar ? 'البريد' : 'Email']: c.email || '',
        [ar ? 'الحالة' : 'Status']: c.consentStatus || '',
        [ar ? 'الضرورية' : 'Essential']: c.necessary ? 'Yes' : 'No',
        [ar ? 'التحليلات' : 'Analytics']: c.analytics ? 'Yes' : 'No',
        [ar ? 'التفضيلات' : 'Preferences']: c.preferences ? 'Yes' : 'No',
        [ar ? 'التسويق' : 'Marketing']: c.notifications_marketing ? 'Yes' : 'No',
        [ar ? 'تاريخ الموافقة' : 'Consented At']: formatIso(c.consentedAt || c.updatedAt),
        [ar ? 'آخر تحديث' : 'Updated At']: formatIso(c.updatedAt),
      }));
      appendSheet(XLSX, wb, usedNames, ar ? 'سجل موافقات Cookies' : 'Cookie Consents', consentRows, emptyMsg, ar);

      const pushRows: RowRecord[] = (overview.pushSubscriptions || []).map((p) => ({
        [ar ? 'معرف الاشتراك' : 'Subscription ID']: p.subscriptionId,
        [ar ? 'البريد' : 'Email']: p.email || '',
        [ar ? 'معرف الزائر' : 'Visitor ID']: p.visitorId || '',
        [ar ? 'الجهاز' : 'Device']: p.deviceType,
        [ar ? 'النظام' : 'OS']: p.osName,
        [ar ? 'المتصفح' : 'Browser']: p.browserName,
        [ar ? 'الحالة' : 'Status']: p.status,
        [ar ? 'تاريخ الاشتراك' : 'Subscribed At']: formatIso(p.subscribedAt),
      }));
      appendSheet(XLSX, wb, usedNames, ar ? 'اشتراكات الإشعارات' : 'Push Subscriptions', pushRows, emptyMsg, ar);
      break;
    }

    case 'recruitment':
      appendSheet(
        XLSX,
        wb,
        usedNames,
        ar ? 'طلبات التوظيف' : 'Recruitment',
        buildRecruitmentRows(overview.recruitmentApplications, lang),
        emptyMsg,
        ar
      );
      break;

    case 'team': {
      const teamRows: RowRecord[] = overview.team.map((m) => ({
        [ar ? 'الترتيب' : 'Order']: m.displayOrder,
        [ar ? 'الاسم بالعربية' : 'Name (AR)']: m.nameAr,
        [ar ? 'الاسم بالإنجليزية' : 'Name (EN)']: m.nameEn,
        [ar ? 'المسمى بالعربية' : 'Title (AR)']: m.titleAr,
        [ar ? 'المسمى بالإنجليزية' : 'Title (EN)']: m.titleEn,
        [ar ? 'القسم' : 'Department']: m.department,
        [ar ? 'التخصص' : 'Specialization']: ar ? m.specializationAr : m.specializationEn,
        [ar ? 'نوع التعاون' : 'Collaboration Type']: m.collaborationType,
        [ar ? 'المستوى' : 'Level']: m.professionalLevel,
        [ar ? 'سنوات الخبرة' : 'Experience Years']: m.yearsOfExperience ?? '',
        [ar ? 'المدينة' : 'City']: m.city,
        [ar ? 'نمط العمل' : 'Work Mode']: m.workMode,
        [ar ? 'الحالة' : 'Status']: m.status,
        [ar ? 'مؤسس' : 'Founder']: m.isFounder ? (ar ? 'نعم' : 'Yes') : ar ? 'لا' : 'No',
        [ar ? 'بريد العمل' : 'Work Email']: m.contact?.workEmail || '',
        [ar ? 'هاتف العمل' : 'Work Phone']: m.contact?.workPhone || '',
        [ar ? 'المشاهدات' : 'Profile Views']: m.viewsCount,
      }));
      appendSheet(XLSX, wb, usedNames, ar ? 'فريق العمل' : 'Team Members', teamRows, emptyMsg, ar);

      if (overview.teamWorks?.length) {
        const workRows: RowRecord[] = overview.teamWorks.map((w) => {
          const member = overview.team.find((m) => m.id === w.memberId);
          return {
            [ar ? 'المعرف' : 'ID']: w.id,
            [ar ? 'العضو' : 'Member']: member ? (ar ? member.nameAr : member.nameEn) : w.memberId,
            [ar ? 'النوع' : 'Kind']: w.kind,
            [ar ? 'العنوان' : 'Title']: ar ? w.titleAr : w.titleEn,
            [ar ? 'التاريخ' : 'Date']: w.date,
            [ar ? 'ظاهر' : 'Visible']: w.isVisible ? (ar ? 'نعم' : 'Yes') : ar ? 'لا' : 'No',
          };
        });
        appendSheet(XLSX, wb, usedNames, ar ? 'أعمال وإنجازات الفريق' : 'Team Works', workRows, emptyMsg, ar);
      }
      break;
    }

    case 'courses': {
      const courseRows: RowRecord[] = (overview.courses || []).map((c: CourseItem) => ({
        [ar ? 'المعرف' : 'ID']: c.id,
        [ar ? 'العنوان بالعربية' : 'Title (AR)']: c.titleAr,
        [ar ? 'العنوان بالإنجليزية' : 'Title (EN)']: c.titleEn,
        [ar ? 'الفئة' : 'Category']: c.category,
        [ar ? 'المدرب' : 'Instructor']: ar ? c.instructorNameAr : c.instructorNameEn,
        [ar ? 'النمط' : 'Format']: c.format,
        [ar ? 'المدة' : 'Duration']: ar ? c.durationAr : c.durationEn,
        [ar ? 'السعر USD' : 'Price (USD)']: c.priceUSD ?? '',
        [ar ? 'السعر IQD' : 'Price (IQD)']: c.priceIQD ?? '',
        [ar ? 'حالة الموافقة' : 'Approval Status']: c.approvalStatus,
        [ar ? 'ظاهرة بالموقع' : 'Visible']: c.isVisible ? (ar ? 'نعم' : 'Yes') : ar ? 'لا' : 'No',
        [ar ? 'شهادة' : 'Certificate']: c.certificateIncluded ? (ar ? 'نعم' : 'Yes') : ar ? 'لا' : 'No',
        [ar ? 'تاريخ الإنشاء' : 'Created At']: formatIso(c.createdAt),
      }));
      appendSheet(XLSX, wb, usedNames, ar ? 'الدورات التدريبية' : 'Courses', courseRows, emptyMsg, ar);

      const enrollmentRows: RowRecord[] = (overview.courseEnrollments || []).map((e: CourseEnrollmentRecord) => ({
        [ar ? 'المعرف' : 'ID']: e.id,
        [ar ? 'المشتري / المتدرب' : 'Buyer Name']: e.buyerName,
        [ar ? 'الدورة' : 'Course']: e.courseTitle,
        [ar ? 'البريد الإلكتروني' : 'Email']: e.email,
        [ar ? 'الهاتف' : 'Phone']: e.phone,
        [ar ? 'واتساب' : 'WhatsApp']: e.whatsapp,
        [ar ? 'المدينة' : 'City']: e.city,
        [ar ? 'المؤسسة' : 'Organization']: e.organization || '',
        [ar ? 'طريقة الدفع' : 'Payment Method']: e.paymentMethod,
        [ar ? 'المبلغ' : 'Amount']: e.amountQuoted ?? '',
        [ar ? 'العملة' : 'Currency']: e.currency,
        [ar ? 'الحالة' : 'Status']: e.status,
        [ar ? 'الملاحظات' : 'Notes']: e.notes || '',
        [ar ? 'تاريخ الطلب' : 'Created At']: formatIso(e.createdAt),
      }));
      appendSheet(XLSX, wb, usedNames, ar ? 'تسجيلات الدورات' : 'Course Enrollments', enrollmentRows, emptyMsg, ar);
      break;
    }

    case 'library': {
      const catMap = new Map(overview.libraryCategories.map((c) => [c.id, ar ? c.nameAr : c.nameEn]));
      const libRows: RowRecord[] = overview.libraryItems.map((i) => ({
        [ar ? 'المعرف' : 'ID']: i.id,
        [ar ? 'العنوان بالعربية' : 'Title (AR)']: i.titleAr,
        [ar ? 'العنوان بالإنجليزية' : 'Title (EN)']: i.titleEn,
        [ar ? 'التصنيف' : 'Category']: catMap.get(i.categoryId) || i.categoryId,
        [ar ? 'النوع' : 'Content Type']: i.contentType,
        [ar ? 'صيغة الملف' : 'File Type']: i.fileType.toUpperCase(),
        [ar ? 'حجم الملف' : 'Size']: formatBytes(i.fileSizeBytes),
        [ar ? 'المؤلف' : 'Author']: ar ? i.authorNameAr : i.authorNameEn,
        [ar ? 'الإصدار' : 'Version']: i.version,
        [ar ? 'مستوى الوصول' : 'Access Level']: i.accessLevel,
        [ar ? 'حالة الموافقة' : 'Approval']: i.approvalStatus,
        [ar ? 'المشاهدات' : 'Views']: i.views,
        [ar ? 'التنزيلات' : 'Downloads']: i.downloads,
        [ar ? 'تاريخ النشر' : 'Published Date']: i.publicationDate,
      }));
      appendSheet(XLSX, wb, usedNames, ar ? 'المكتبة الرقمية' : 'Digital Library', libRows, emptyMsg, ar);
      break;
    }

    case 'services': {
      const rows: RowRecord[] = overview.services.map((s) => ({
        [ar ? 'الترتيب' : 'Order']: s.order,
        [ar ? 'الاسم بالعربية' : 'Title (AR)']: s.titleAr,
        [ar ? 'الاسم بالإنجليزية' : 'Title (EN)']: s.titleEn,
        [ar ? 'الفئة' : 'Category']: s.category,
        [ar ? 'نموذج التسعير' : 'Pricing Model']: s.pricingModel,
        [ar ? 'تبدأ من USD' : 'Starting USD']: s.startingPriceUSD ?? '',
        [ar ? 'تبدأ من IQD' : 'Starting IQD']: s.startingPriceIQD ?? '',
        [ar ? 'المدة المقدرة' : 'Duration']: ar ? s.estimatedDurationAr : s.estimatedDurationEn,
        [ar ? 'ظاهرة' : 'Visible']: s.isVisible ? (ar ? 'نعم' : 'Yes') : ar ? 'لا' : 'No',
        [ar ? 'مميزة' : 'Featured']: s.isFeatured ? (ar ? 'نعم' : 'Yes') : ar ? 'لا' : 'No',
        [ar ? 'الوصف المختصر' : 'Short Description']: ar ? s.shortDescAr : s.shortDescEn,
      }));
      appendSheet(XLSX, wb, usedNames, ar ? 'الخدمات' : 'Services', rows, emptyMsg, ar);
      break;
    }

    case 'systems': {
      const rows: RowRecord[] = overview.systems.map((s) => ({
        [ar ? 'الترتيب' : 'Order']: s.order,
        [ar ? 'الاسم بالعربية' : 'Name (AR)']: s.nameAr,
        [ar ? 'الاسم بالإنجليزية' : 'Name (EN)']: s.nameEn,
        [ar ? 'النوع' : 'Kind']: s.kind,
        [ar ? 'الفئة' : 'Category']: s.category,
        [ar ? 'الحالة' : 'Status']: s.status,
        [ar ? 'نموذج التسعير' : 'Pricing Model']: s.pricingModel,
        [ar ? 'السعر USD' : 'Starting USD']: s.startingPriceUSD ?? '',
        [ar ? 'السعر IQD' : 'Starting IQD']: s.startingPriceIQD ?? '',
        [ar ? 'ظاهر' : 'Visible']: s.isVisible ? (ar ? 'نعم' : 'Yes') : ar ? 'لا' : 'No',
        [ar ? 'الوصف المختصر' : 'Short Description']: ar ? s.shortDescAr : s.shortDescEn,
      }));
      appendSheet(XLSX, wb, usedNames, ar ? 'الأنظمة' : 'Systems', rows, emptyMsg, ar);
      break;
    }

    case 'portfolio': {
      const rows: RowRecord[] = overview.portfolio.map((p) => ({
        [ar ? 'الترتيب' : 'Order']: p.order,
        [ar ? 'العنوان بالعربية' : 'Title (AR)']: p.titleAr,
        [ar ? 'العنوان بالإنجليزية' : 'Title (EN)']: p.titleEn,
        [ar ? 'التصنيف' : 'Category']: p.category,
        [ar ? 'نوع الجهة' : 'Entity Type']: p.entityType || 'other',
        [ar ? 'العميل' : 'Client']: p.clientName || '',
        [ar ? 'تاريخ المشروع' : 'Project Date']: p.projectDate,
        [ar ? 'الحالة' : 'Status']: p.status,
        [ar ? 'التقنيات' : 'Technologies']: (p.technologies || []).join(', '),
        [ar ? 'ظاهر' : 'Visible']: p.isVisible ? (ar ? 'نعم' : 'Yes') : ar ? 'لا' : 'No',
        [ar ? 'الملخص' : 'Summary']: ar ? p.summaryAr : p.summaryEn,
      }));
      appendSheet(XLSX, wb, usedNames, ar ? 'معرض الأعمال' : 'Portfolio', rows, emptyMsg, ar);
      break;
    }

    case 'pricing': {
      const rows: RowRecord[] = overview.pricingPackages.map((pkg) => ({
        [ar ? 'الترتيب' : 'Order']: pkg.order,
        [ar ? 'الباقة بالعربية' : 'Package (AR)']: pkg.nameAr,
        [ar ? 'الباقة بالإنجليزية' : 'Package (EN)']: pkg.nameEn,
        [ar ? 'الفئة المستهدفة' : 'Target Audience']: ar ? pkg.targetAudienceAr : pkg.targetAudienceEn,
        [ar ? 'النموذج' : 'Pricing Model']: pkg.pricingModel,
        [ar ? 'السعر USD' : 'Price (USD)']: pkg.priceUSD ?? '',
        [ar ? 'السعر IQD' : 'Price (IQD)']: pkg.priceIQD ?? '',
        [ar ? 'إظهار السعر' : 'Show Price']: pkg.showPrice ? (ar ? 'نعم' : 'Yes') : ar ? 'لا' : 'No',
        [ar ? 'مميزة' : 'Featured']: pkg.isHighlighted ? (ar ? 'نعم' : 'Yes') : ar ? 'لا' : 'No',
        [ar ? 'ظاهرة' : 'Visible']: pkg.isVisible ? (ar ? 'نعم' : 'Yes') : ar ? 'لا' : 'No',
        [ar ? 'العملة الافتراضية' : 'Active Currency']: overview.pricingSettings.activeCurrency,
      }));
      appendSheet(XLSX, wb, usedNames, ar ? 'الباقات والأسعار' : 'Pricing', rows, emptyMsg, ar);
      break;
    }

    case 'cms': {
      const cmsRows: RowRecord[] = [
        { [ar ? 'الحقل' : 'Field']: ar ? 'اسم المؤسسة (عربي)' : 'Company Name (AR)', [ar ? 'القيمة' : 'Value']: overview.company.nameAr },
        { [ar ? 'الحقل' : 'Field']: ar ? 'اسم المؤسسة (إنجليزي)' : 'Company Name (EN)', [ar ? 'القيمة' : 'Value']: overview.company.nameEn },
        { [ar ? 'الحقل' : 'Field']: ar ? 'البريد الرسمي' : 'Official Email', [ar ? 'القيمة' : 'Value']: overview.company.email },
        { [ar ? 'الحقل' : 'Field']: ar ? 'الهاتف' : 'Phone', [ar ? 'القيمة' : 'Value']: overview.company.phone },
        { [ar ? 'الحقل' : 'Field']: ar ? 'الموقع' : 'Website', [ar ? 'القيمة' : 'Value']: overview.company.websiteUrl },
        { [ar ? 'الحقل' : 'Field']: ar ? 'العنوان الرئيسي (AR)' : 'Hero Headline (AR)', [ar ? 'القيمة' : 'Value']: overview.homepage.heroHeadlineAr },
        { [ar ? 'الحقل' : 'Field']: ar ? 'العنوان الرئيسي (EN)' : 'Hero Headline (EN)', [ar ? 'القيمة' : 'Value']: overview.homepage.heroHeadlineEn },
        { [ar ? 'الحقل' : 'Field']: ar ? 'الرؤية (AR)' : 'Vision (AR)', [ar ? 'القيمة' : 'Value']: overview.company.visionAr },
        { [ar ? 'الحقل' : 'Field']: ar ? 'الرؤية (EN)' : 'Vision (EN)', [ar ? 'القيمة' : 'Value']: overview.company.visionEn },
      ];
      appendSheet(XLSX, wb, usedNames, ar ? 'محتوى الموقع' : 'Website CMS', cmsRows, emptyMsg, ar);
      break;
    }

    case 'contact': {
      const rows: RowRecord[] = overview.contactMessages.map((m) => ({
        [ar ? 'المعرف' : 'ID']: m.id,
        [ar ? 'المرسل' : 'Full Name']: m.fullName,
        [ar ? 'البريد الإلكتروني' : 'Email']: m.email,
        [ar ? 'الهاتف' : 'Phone']: m.phone || '',
        [ar ? 'الموضوع' : 'Subject']: m.subject,
        [ar ? 'الرسالة' : 'Message']: m.message,
        [ar ? 'الحالة' : 'Status']: m.status,
        [ar ? 'ملاحظة الرد' : 'Admin Note']: m.adminReplyNote || '',
        [ar ? 'تاريخ الإرسال' : 'Created At']: formatIso(m.createdAt),
      }));
      appendSheet(XLSX, wb, usedNames, ar ? 'رسائل التواصل' : 'Contact Messages', rows, emptyMsg, ar);
      break;
    }

    case 'security': {
      const userRows: RowRecord[] = overview.adminUsers.map((u) => ({
        [ar ? 'المعرف' : 'ID']: u.id,
        [ar ? 'اسم المستخدم' : 'Username']: u.username,
        [ar ? 'الاسم' : 'Display Name']: u.displayName,
        [ar ? 'البريد الإلكتروني' : 'Email']: u.email || '',
        [ar ? 'الدور' : 'Role']: u.role,
        [ar ? 'نشط' : 'Active']: u.isActive ? (ar ? 'نعم' : 'Yes') : ar ? 'لا' : 'No',
        [ar ? 'تاريخ الإنشاء' : 'Created At']: formatIso(u.createdAt),
        [ar ? 'آخر دخول' : 'Last Login']: formatIso(u.lastLoginAt),
      }));
      appendSheet(XLSX, wb, usedNames, ar ? 'المشرف العام' : 'Primary Admin', userRows, emptyMsg, ar);

      const logRows: RowRecord[] = overview.activityLogs.map((l) => ({
        [ar ? 'الوقت' : 'Timestamp']: formatIso(l.timestamp),
        [ar ? 'المنفذ' : 'Actor']: l.actorUsername || l.actorEmail,
        [ar ? 'الدور' : 'Role']: l.actorRole,
        [ar ? 'الإجراء' : 'Action']: l.action,
        [ar ? 'الكيان' : 'Entity Type']: l.entityType,
        [ar ? 'التفاصيل' : 'Details']: l.details,
      }));
      appendSheet(XLSX, wb, usedNames, ar ? 'سجل العمليات' : 'Audit Logs', logRows, emptyMsg, ar);
      break;
    }

    case 'social_media': {
      const rows: RowRecord[] = (overview.socialPlatforms || []).map((sp) => ({
        [ar ? 'المفتاح' : 'Key']: sp.key,
        [ar ? 'الاسم (عربي)' : 'Name (AR)']: sp.nameAr,
        [ar ? 'الاسم (إنجليزي)' : 'Name (EN)']: sp.nameEn,
        [ar ? 'مفعل' : 'Active']: sp.isActive ? (ar ? 'نعم' : 'Yes') : ar ? 'لا' : 'No',
        [ar ? 'نوع الرابط' : 'Link Type']: sp.defaultLinkType,
      }));
      appendSheet(XLSX, wb, usedNames, ar ? 'منصات التواصل' : 'Social Platforms', rows, emptyMsg, ar);
      break;
    }

    case 'forms_templates': {
      const rows: RowRecord[] = Object.values(overview.dynamicForms || {}).map((f) => ({
        [ar ? 'النموذج' : 'Form ID']: f.formId,
        [ar ? 'العنوان' : 'Title']: ar ? f.titleAr : f.titleEn,
        [ar ? 'الإصدار' : 'Version']: f.schemaVersion,
        [ar ? 'عدد الحقول' : 'Fields Count']: f.fields.length,
        [ar ? 'آخر تحديث' : 'Updated At']: formatIso(f.updatedAt),
      }));
      appendSheet(XLSX, wb, usedNames, ar ? 'النماذج والقوالب' : 'Dynamic Forms', rows, emptyMsg, ar);
      break;
    }

    case 'visitor_intelligence': {
      const rows: RowRecord[] = (overview.visitorProfiles || []).map((v) => ({
        [ar ? 'معرف الزائر' : 'Visitor ID']: v.visitorId,
        [ar ? 'الجهاز' : 'Device']: v.deviceType,
        [ar ? 'النظام' : 'OS']: v.osName,
        [ar ? 'المتصفح' : 'Browser']: v.browserName,
        [ar ? 'الدولة' : 'Country']: v.country || '',
        [ar ? 'المدينة' : 'City']: v.city || '',
        [ar ? 'المصدر' : 'Source']: v.trafficSource,
        [ar ? 'الزيارات' : 'Visits']: v.visitCount,
        [ar ? 'الموافقة' : 'Consent']: v.consentStatus,
        [ar ? 'آخر زيارة' : 'Last Visit']: formatIso(v.lastVisitAt),
      }));
      appendSheet(XLSX, wb, usedNames, ar ? 'ذكاء الزوار' : 'Visitor Intelligence', rows, emptyMsg, ar);
      break;
    }

    case 'cookie_privacy': {
      const rows: RowRecord[] = (overview.privacyRequests || []).map((p) => ({
        [ar ? 'المرجع' : 'Request #']: p.requestNumber,
        [ar ? 'النوع' : 'Type']: p.requestType,
        [ar ? 'الاسم' : 'Full Name']: p.fullName,
        [ar ? 'البريد' : 'Email']: p.email,
        [ar ? 'الحالة' : 'Status']: p.status,
        [ar ? 'التاريخ' : 'Created At']: formatIso(p.createdAt),
      }));
      appendSheet(XLSX, wb, usedNames, ar ? 'طلبات الخصوصية' : 'Privacy Requests', rows, emptyMsg, ar);
      break;
    }

    case 'rbac_roles': {
      const rows: RowRecord[] = (overview.rbacRoles || []).map((r) => ({
        [ar ? 'الرمز' : 'Code']: r.code,
        [ar ? 'الاسم' : 'Name']: ar ? r.nameAr : r.nameEn,
        [ar ? 'الصلاحيات' : 'Permissions']: r.permissions.join(', '),
      }));
      appendSheet(XLSX, wb, usedNames, ar ? 'الأدوار والصلاحيات' : 'RBAC Matrix', rows, emptyMsg, ar);
      break;
    }

    case 'supabase': {
      const rows: RowRecord[] = [
        {
          [ar ? 'البند' : 'Item']: ar ? 'خادم Node.js و Supabase' : 'Node.js & Supabase Integration',
          [ar ? 'التفاصيل' : 'Details']: ar
            ? 'يستخدم Frontend متغيري VITE_SUPABASE_URL و VITE_SUPABASE_PUBLISHABLE_KEY فقط، بينما تبقى الأسرار على الخادم.'
            : 'Frontend uses only VITE_SUPABASE_URL & VITE_SUPABASE_PUBLISHABLE_KEY; secret keys remain server-only.',
        },
        {
          [ar ? 'البند' : 'Item']: ar ? 'السجلات المحلية الجاهزة للترحيل' : 'Local Records Ready for Migration',
          [ar ? 'التفاصيل' : 'Details']: `${(overview.siteRequests || []).length} requests · ${(overview.clients || []).length} clients · ${overview.services.length} services · ${overview.team.length} team`,
        },
      ];
      appendSheet(XLSX, wb, usedNames, ar ? 'إعدادات Supabase' : 'Supabase Node.js', rows, emptyMsg, ar);
      break;
    }
  }
}

export async function exportAdminTabToExcel(
  tab: AdminTabId,
  overview: AdminOverviewPayload,
  lang: Language
): Promise<void> {
  const XLSX = await import('xlsx');
  const isRtl = lang === 'ar';
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: isRtl }] };
  const usedNames = new Set<string>();
  appendTabSheetsToWorkbook(XLSX, wb, usedNames, tab, overview, lang);
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `abraz-${tab}-${stamp}.xlsx`);
}

export async function exportAllAdminToExcel(
  overview: AdminOverviewPayload,
  lang: Language
): Promise<void> {
  const XLSX = await import('xlsx');
  const isRtl = lang === 'ar';
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: isRtl }] };
  const usedNames = new Set<string>();

  const tabScopeMap: Array<{ tab: AdminTabId; scope: string }> = [
    { tab: 'overview', scope: 'analytics' },
    { tab: 'unified_requests', scope: 'requests' },
    { tab: 'payments', scope: 'payments' },
    { tab: 'clients', scope: 'requests' },
    { tab: 'requests', scope: 'requests' },
    { tab: 'recruitment', scope: 'recruitment' },
    { tab: 'team', scope: 'team' },
    { tab: 'courses', scope: 'courses' },
    { tab: 'library', scope: 'library' },
    { tab: 'services', scope: 'services' },
    { tab: 'systems', scope: 'systems' },
    { tab: 'portfolio', scope: 'portfolio' },
    { tab: 'pricing', scope: 'pricing' },
    { tab: 'cms', scope: 'content' },
    { tab: 'social_media', scope: 'content' },
    { tab: 'forms_templates', scope: '*' },
    { tab: 'contact', scope: 'contact' },
    { tab: 'visitor_intelligence', scope: 'analytics' },
    { tab: 'cookie_privacy', scope: '*' },
    { tab: 'rbac_roles', scope: '*' },
    { tab: 'security', scope: '*' },
    { tab: 'supabase', scope: '*' },
  ];

  for (const item of tabScopeMap) {
    if (canRoleAccess(overview.role, item.scope)) {
      appendTabSheetsToWorkbook(XLSX, wb, usedNames, item.tab, overview, lang);
    }
  }

  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `abraz-full-admin-report-${stamp}.xlsx`);
}

export async function exportFilteredUnifiedRequestsToExcel(
  requests: SiteRequestRecord[],
  lang: Language
): Promise<void> {
  const XLSX = await import('xlsx');
  const isRtl = lang === 'ar';
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: isRtl }] };
  const usedNames = new Set<string>();
  appendSheet(
    XLSX,
    wb,
    usedNames,
    isRtl ? 'الطلبات الموحدة' : 'Unified Requests',
    buildUnifiedRequestRows(requests, lang),
    isRtl ? 'لا توجد طلبات مطابقة' : 'No matching requests',
    isRtl
  );
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `abraz-unified-requests-${stamp}.xlsx`);
}

export function exportFilteredUnifiedRequestsToCsv(
  requests: SiteRequestRecord[],
  lang: Language
): void {
  downloadCsvFile(buildUnifiedRequestRows(requests, lang), 'abraz-unified-requests', lang);
}

export async function exportFilteredRecruitmentToExcel(
  apps: RecruitmentApplication[],
  lang: Language
): Promise<void> {
  const XLSX = await import('xlsx');
  const isRtl = lang === 'ar';
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: isRtl }] };
  const usedNames = new Set<string>();
  appendSheet(
    XLSX,
    wb,
    usedNames,
    isRtl ? 'طلبات التوظيف' : 'Recruitment',
    buildRecruitmentRows(apps, lang),
    isRtl ? 'لا توجد طلبات مطابقة' : 'No matching applications',
    isRtl
  );
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `abraz-recruitment-${stamp}.xlsx`);
}

export async function exportFilteredServiceRequestsToExcel(
  requests: ServiceRequestRecord[],
  lang: Language
): Promise<void> {
  const XLSX = await import('xlsx');
  const isRtl = lang === 'ar';
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: isRtl }] };
  const usedNames = new Set<string>();
  appendSheet(
    XLSX,
    wb,
    usedNames,
    isRtl ? 'طلبات الخدمات' : 'Service Requests',
    buildServiceRequestRows(requests, lang),
    isRtl ? 'لا توجد طلبات مطابقة' : 'No matching requests',
    isRtl
  );
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `abraz-service-requests-${stamp}.xlsx`);
}

export async function exportFilteredClientsToExcel(
  clients: ClientAccountPublic[],
  lang: Language
): Promise<void> {
  const XLSX = await import('xlsx');
  const isRtl = lang === 'ar';
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: isRtl }] };
  const usedNames = new Set<string>();
  appendSheet(
    XLSX,
    wb,
    usedNames,
    isRtl ? 'إدارة العملاء CRM' : 'CRM Clients',
    buildClientRows(clients, lang),
    isRtl ? 'لا يوجد عملاء مطابقون' : 'No matching clients',
    isRtl
  );
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `abraz-crm-clients-${stamp}.xlsx`);
}

export function exportFilteredClientsToCsv(clients: ClientAccountPublic[], lang: Language): void {
  downloadCsvFile(buildClientRows(clients, lang), 'abraz-crm-clients', lang);
}

export function downloadPrintableHtmlReport(
  sourceElement: HTMLElement,
  filePrefix: string,
  lang: Language
): void {
  const isRtl = lang === 'ar';
  const clone = sourceElement.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src');
    if (src && src.startsWith('/')) {
      img.setAttribute('src', `${window.location.origin}${src}`);
    }
  });

  const html = `<!doctype html>
<html lang="${isRtl ? 'ar' : 'en'}" dir="${isRtl ? 'rtl' : 'ltr'}">
<head>
  <meta charset="utf-8" />
  <title>${isRtl ? 'تقرير الأبرز للطباعة' : 'ABRAZ Printable Report'}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: 'IBM Plex Sans Arabic', 'Tajawal', 'DM Sans', system-ui, -apple-system, sans-serif;
      color: #0a0f1a;
      background: #ffffff;
      font-size: 12px;
      line-height: 1.5;
    }
    .sheet { max-width: 960px; margin: 0 auto; }
    img { max-width: 48px; max-height: 48px; object-fit: contain; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; margin-bottom: 14px; font-size: 11px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: start; vertical-align: top; }
    th { background: #f1f5f9; font-weight: 700; }
    tr:nth-child(even) td { background: #f8fafc; }
    h1 { font-size: 18px; margin: 2px 0 0; }
    h2 { font-size: 14px; margin: 16px 0 6px; }
    h3 { font-size: 13px; margin: 10px 0 4px; }
    pre { white-space: pre-wrap; font-family: inherit; margin: 0; }
    .flex { display: flex; }
    .items-center { align-items: center; }
    .justify-between { justify-content: space-between; }
    .gap-3 { gap: 12px; }
    .grid { display: grid; gap: 10px; }
    .grid-cols-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    .grid-cols-3, .sm\\:grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .grid-cols-2, .sm\\:grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .border, .border-slate-300, .border-slate-200 { border: 1px solid #cbd5e1; }
    .border-b-2 { border-bottom: 2px solid #0f172a; }
    .border-t { border-top: 1px solid #cbd5e1; }
    .rounded-lg, .rounded { border-radius: 6px; }
    .p-3, .p-4 { padding: 10px; }
    .pb-4 { padding-bottom: 12px; }
    .pt-4 { padding-top: 12px; }
    .space-y-5 > * + * { margin-top: 16px; }
    .space-y-4 > * + * { margin-top: 12px; }
    .space-y-2 > * + * { margin-top: 8px; }
    .text-slate-500 { color: #64748b; }
    .text-end { text-align: end; }
    .block { display: block; }
    .no-print-bar {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-bottom: 16px;
      padding-bottom: 12px;
      border-bottom: 1px dashed #cbd5e1;
    }
    .print-btn {
      padding: 8px 16px;
      background: #0a0f1a;
      color: #fff;
      border: none;
      border-radius: 8px;
      cursor: pointer;
      font-weight: 600;
      font-size: 12px;
    }
    @media print {
      body { padding: 0; }
      .no-print-bar { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="no-print-bar">
      <button class="print-btn" onclick="window.print()">${isRtl ? 'طباعة / حفظ كملف PDF' : 'Print / Save as PDF'}</button>
    </div>
    ${clone.innerHTML}
  </div>
  <script>
    window.addEventListener('load', function () {
      setTimeout(function () { window.print(); }, 250);
    });
  </script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filePrefix}-${new Date().toISOString().slice(0, 10)}.html`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
