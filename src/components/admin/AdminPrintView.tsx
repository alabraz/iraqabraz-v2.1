import React from 'react';
import type {
  Language,
  RecruitmentApplication,
  ServiceRequestRecord,
  SiteRequestRecord,
} from '../../types/platform';
import { formatBytes } from '../../utils/fileUpload';
import { normalizeSubmissionData } from '../../utils/requestFormatter';
import { StructuredSubmissionView } from '../StructuredSubmissionView';
import {
  canRoleAccess,
  type AdminOverviewPayload,
  type AdminPrintTarget,
  type AdminTabId,
} from './adminTypes';

interface AdminPrintViewProps {
  lang: Language;
  overview: AdminOverviewPayload;
  adminUser: { displayName: string; email?: string; username?: string };
  target: AdminPrintTarget;
  previewMode?: boolean;
  containerId?: string;
}

const TAB_LABELS: Record<AdminTabId, { ar: string; en: string }> = {
  overview: { ar: 'التقرير العام والتحليلات', en: 'Overview & Analytics Report' },
  unified_requests: { ar: 'سجل الطلبات الموحد', en: 'Unified Requests Report' },
  payments: { ar: 'بوابات الدفع وإيصالات التحويل', en: 'QR Payments & Receipts Report' },
  clients: { ar: 'تقرير إدارة العملاء (CRM)', en: 'CRM Clients & Leads Report' },
  requests: { ar: 'تقرير طلبات الخدمات التفصيلية', en: 'Detailed Service Requests Report' },
  recruitment: { ar: 'تقرير طلبات التوظيف والانضمام', en: 'Recruitment Pipeline Report' },
  team: { ar: 'دليل فريق العمل والأعمال', en: 'Team Members & Works Report' },
  courses: { ar: 'تقرير الدورات التدريبية والتسجيلات', en: 'Courses & Enrollments Report' },
  library: { ar: 'فهرس المكتبة الرقمية', en: 'Digital Library Catalog Report' },
  services: { ar: 'دليل الخدمات', en: 'Services Catalog Report' },
  methodology: { ar: 'تقرير منهجية العمل والمراحل', en: 'Methodology & Stages Report' },
  insights: { ar: 'المقالات والرؤى والمنتجات الرقمية', en: 'Insights & Digital Products Report' },
  systems: { ar: 'دليل الأنظمة والمنتجات', en: 'Systems & Products Report' },
  portfolio: { ar: 'سجل معرض الأعمال', en: 'Portfolio Projects Report' },
  pricing: { ar: 'تقرير الباقات والتسعير', en: 'Pricing & Packages Report' },
  cms: { ar: 'بيانات المؤسسة ومحتوى الموقع', en: 'Company & Website CMS Report' },
  social_media: { ar: 'سجل المنصات وروابط التواصل', en: 'Social Platforms & Links Report' },
  forms_templates: { ar: 'بناء النماذج وقوالب الطباعة', en: 'Dynamic Forms & Print Templates' },
  documents: { ar: 'إدارة المستندات وتصدير PDF', en: 'Document Management & PDF Export' },
  branding: { ar: 'الهوية البصرية وإدارة الشعار', en: 'Branding & Logo Management' },
  contact: { ar: 'سجل رسائل التواصل', en: 'Contact Messages Report' },
  visitor_intelligence: { ar: 'تقرير ذكاء الزوار والتحليلات', en: 'Visitor Intelligence Report' },
  cookie_privacy: { ar: 'حوكمة ملفات الارتباط وطلبات الخصوصية', en: 'Cookie Consent & Privacy Requests' },
  data_quality: { ar: 'تقرير جودة وحوكمة البيانات', en: 'Data Quality & Governance Report' },
  rbac_roles: { ar: 'مصفوفة الصلاحيات والأدوار', en: 'RBAC Roles & Permissions Report' },
  security: { ar: 'تقرير الأمان وسجل العمليات', en: 'Security & Audit Log Report' },
  supabase: { ar: 'إعدادات الربط مع Supabase', en: 'Supabase Node.js Configuration' },
};

const DataTable: React.FC<{
  headers: string[];
  rows: Array<Array<string | number>>;
  emptyText: string;
}> = ({ headers, rows, emptyText }) => {
  if (rows.length === 0) {
    return (
      <div className="p-4 border border-slate-200 rounded-lg text-xs text-slate-500 text-center">
        {emptyText}
      </div>
    );
  }
  return (
    <table className="w-full text-[11px] border border-slate-300 text-start">
      <thead>
        <tr className="bg-slate-100 text-slate-900">
          {headers.map((h, i) => (
            <th key={i} className="border border-slate-300 px-2.5 py-2 font-bold text-start">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, rIdx) => (
          <tr key={rIdx} className={rIdx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
            {row.map((cell, cIdx) => (
              <td key={cIdx} className="border border-slate-200 px-2.5 py-1.5 align-top text-slate-800">
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
};

export const AdminPrintView: React.FC<AdminPrintViewProps> = ({
  lang,
  overview,
  adminUser,
  target,
  previewMode = false,
  containerId,
}) => {
  const ar = lang === 'ar';
  const emptyText = ar ? 'لا توجد سجلات مسجلة في هذا القسم.' : 'No records available in this section.';
  const printedAt = new Date().toLocaleString(ar ? 'ar-IQ' : 'en-US');

  const getHeaderTitle = () => {
    if (target.kind === 'all') {
      return ar ? 'التقرير الإداري الشامل لمنصة الأبرز' : 'ABRAZ Comprehensive Administrative Report';
    }
    if (target.kind === 'unified_request') {
      return ar
        ? `ملف طلب موحد (${target.request.requestNumber}): ${target.request.requesterName}`
        : `Unified Request (${target.request.requestNumber}): ${target.request.requesterName}`;
    }
    if (target.kind === 'filtered_unified_requests') {
      return ar
        ? `تقرير الطلبات الموحدة (${target.filterLabel})`
        : `Unified Requests Report (${target.filterLabel})`;
    }
    if (target.kind === 'applicant') {
      return ar
        ? `ملف متقدم للتوظيف: ${target.applicant.fullNameAr || target.applicant.fullNameEn}`
        : `Recruitment Applicant Dossier: ${target.applicant.fullNameEn}`;
    }
    if (target.kind === 'filtered_recruitment') {
      return ar
        ? `تقرير طلبات التوظيف (${target.filterLabel})`
        : `Recruitment Report (${target.filterLabel})`;
    }
    if (target.kind === 'service_request') {
      return ar
        ? `تفاصيل طلب خدمة: ${target.request.customer.fullName}`
        : `Service Request Dossier: ${target.request.customer.fullName}`;
    }
    if (target.kind === 'filtered_requests') {
      return ar
        ? `تقرير طلبات الخدمات (${target.filterLabel})`
        : `Service Requests Report (${target.filterLabel})`;
    }
    if (target.kind === 'filtered_clients') {
      return ar
        ? `تقرير إدارة العملاء CRM (${target.filterLabel})`
        : `CRM Clients Report (${target.filterLabel})`;
    }
    return ar ? TAB_LABELS[target.tab].ar : TAB_LABELS[target.tab].en;
  };

  const tpl = overview.documentTemplate;
  const includeNotes = tpl ? tpl.showInternalNotesInAdminPrint : true;

  const renderUnifiedRequestDossier = (r: SiteRequestRecord) => {
    const normalized = normalizeSubmissionData(r, 'site_request', lang, {
      dynamicForms: overview.dynamicForms,
      includeInternalNotes: includeNotes,
    });
    return (
      <div className="space-y-4 text-xs">
        <div className="p-3.5 border border-slate-300 rounded-lg grid grid-cols-2 sm:grid-cols-4 gap-3 print-avoid-break">
          {normalized.metaCards.map((card) => (
            <div key={card.label}>
              <span className="text-slate-500 block text-[10px]">{card.label}</span>
              <strong className={card.mono ? 'font-mono' : ''}>{card.value}</strong>
            </div>
          ))}
        </div>

        <StructuredSubmissionView
          report={normalized}
          lang={lang}
          printMode={true}
          showCopyActions={false}
          template={tpl}
          company={overview.company}
        />

        {includeNotes && r.adminNotes && (
          <div className="p-3.5 border border-slate-300 rounded-lg space-y-1 print-avoid-break">
            <h3 className="font-bold text-slate-950">{ar ? 'ملاحظات الإدارة' : 'Admin Notes'}</h3>
            <p className="whitespace-pre-wrap">{r.adminNotes}</p>
          </div>
        )}
      </div>
    );
  };

  const renderApplicantDossier = (a: RecruitmentApplication) => {
    const normalized = normalizeSubmissionData(a, 'recruitment', lang, {
      dynamicForms: overview.dynamicForms,
      includeInternalNotes: includeNotes,
    });
    return (
      <div className="space-y-4 text-xs">
        <div className="p-3.5 border border-slate-300 rounded-lg grid grid-cols-2 sm:grid-cols-4 gap-3 print-avoid-break">
          {normalized.metaCards.map((card) => (
            <div key={card.label}>
              <span className="text-slate-500 block text-[10px]">{card.label}</span>
              <strong>{card.value}</strong>
            </div>
          ))}
        </div>

        <StructuredSubmissionView
          report={normalized}
          lang={lang}
          printMode={true}
          showCopyActions={false}
          template={tpl}
          company={overview.company}
        />
      </div>
    );
  };

  const renderServiceRequestDossier = (r: ServiceRequestRecord) => {
    const normalized = normalizeSubmissionData(r, 'service_request', lang, {
      dynamicForms: overview.dynamicForms,
      includeInternalNotes: includeNotes,
    });
    return (
      <div className="space-y-4 text-xs">
        <div className="p-3.5 border border-slate-300 rounded-lg grid grid-cols-2 sm:grid-cols-4 gap-3 print-avoid-break">
          {normalized.metaCards.map((card) => (
            <div key={card.label}>
              <span className="text-slate-500 block text-[10px]">{card.label}</span>
              <strong>{card.value}</strong>
            </div>
          ))}
        </div>

        <StructuredSubmissionView
          report={normalized}
          lang={lang}
          printMode={true}
          showCopyActions={false}
          template={tpl}
          company={overview.company}
        />

        {includeNotes && r.internalNotes && (
          <div className="p-3.5 border border-slate-300 rounded-lg space-y-1 print-avoid-break">
            <h3 className="font-bold text-slate-950">{ar ? 'ملاحظات الإدارة' : 'Admin Notes'}</h3>
            <p className="whitespace-pre-wrap">{r.internalNotes}</p>
          </div>
        )}
      </div>
    );
  };

  const renderTabSection = (tab: AdminTabId) => {
    switch (tab) {
      case 'overview':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-3 print-avoid-break">
              {[
                { l: ar ? 'الطلبات الموحدة' : 'Unified Requests', v: (overview.siteRequests || []).length },
                { l: ar ? 'عملاء CRM' : 'CRM Clients', v: (overview.clients || []).length },
                { l: ar ? 'طلبات التوظيف' : 'Recruitment', v: overview.recruitmentApplications.length },
                { l: ar ? 'إجمالي المشاهدات' : 'Tracked Views', v: overview.analytics.totalSiteViews },
              ].map((kpi) => (
                <div key={kpi.l} className="p-3 border border-slate-300 rounded-lg">
                  <div className="text-[11px] text-slate-500">{kpi.l}</div>
                  <div className="text-lg font-bold tabular-nums">{kpi.v}</div>
                </div>
              ))}
            </div>
            <div className="text-xs text-slate-700">
              <strong>{ar ? 'مساحة التخزين:' : 'Storage Footprint:'}</strong>{' '}
              {overview.storageStats.publicCount} {ar ? 'عام' : 'public'} · {overview.storageStats.privateCount}{' '}
              {ar ? 'خاص' : 'private'} · {formatBytes(overview.storageStats.totalBytes)}
            </div>
            <DataTable
              headers={[ar ? 'المسار' : 'Route', ar ? 'المشاهدات' : 'Views']}
              rows={Object.entries(overview.analytics.pageViews || {}).map(([path, count]) => [path, count])}
              emptyText={emptyText}
            />
          </div>
        );

      case 'unified_requests':
        return (
          <DataTable
            headers={[
              ar ? 'رقم الطلب' : 'Request #',
              ar ? 'النوع' : 'Type',
              ar ? 'العنوان' : 'Title',
              ar ? 'العميل' : 'Requester',
              ar ? 'البريد' : 'Email',
              ar ? 'الحالة' : 'Status',
              ar ? 'الدفع' : 'Payment',
            ]}
            rows={(overview.siteRequests || []).map((r) => [
              r.requestNumber,
              r.requestType,
              r.title,
              r.requesterName,
              r.contactInfo?.email || '—',
              r.status,
              r.paymentRequired ? `${r.paymentAmount ?? '—'} ${r.paymentCurrency || ''} (${r.paymentStatus})` : '—',
            ])}
            emptyText={emptyText}
          />
        );

      case 'payments':
        return (
          <div className="space-y-4">
            <DataTable
              headers={[
                ar ? 'البوابة' : 'Method',
                ar ? 'الحالة' : 'Enabled',
                ar ? 'صاحب الحساب' : 'Holder',
                ar ? 'رقم المحفظة' : 'Wallet',
              ]}
              rows={(overview.paymentMethods || []).map((pm) => [
                ar ? pm.titleAr : pm.titleEn,
                pm.isEnabled ? (ar ? 'مفعل' : 'Yes') : ar ? 'معطل' : 'No',
                pm.accountHolderName || '—',
                pm.walletNumber || '—',
              ])}
              emptyText={emptyText}
            />
            <DataTable
              headers={[ar ? 'رقم الطلب' : 'Order #', ar ? 'العميل' : 'Buyer', ar ? 'المبلغ' : 'Amount', ar ? 'حالة الدفع' : 'Payment Status']}
              rows={(overview.siteRequests || [])
                .filter((r) => r.paymentRequired || r.paymentReceiptUrl)
                .map((r) => [
                  r.requestNumber,
                  r.requesterName,
                  `${r.paymentAmount ?? '—'} ${r.paymentCurrency || ''}`,
                  r.paymentStatus,
                ])}
              emptyText={emptyText}
            />
          </div>
        );

      case 'requests':
        return (
          <DataTable
            headers={[
              ar ? 'التاريخ' : 'Date',
              ar ? 'العميل' : 'Client',
              ar ? 'الشركة' : 'Company',
              ar ? 'الهاتف' : 'Phone',
              ar ? 'فئة الخدمة' : 'Category',
              ar ? 'القناة' : 'Via',
              ar ? 'الحالة' : 'Status',
            ]}
            rows={overview.serviceRequests.map((r) => [
              r.createdAt.slice(0, 10),
              r.customer.fullName,
              r.customer.companyName || '—',
              r.customer.phone,
              r.serviceCategory,
              r.submittedVia,
              r.status,
            ])}
            emptyText={emptyText}
          />
        );

      case 'clients':
        return (
          <DataTable
            headers={[
              ar ? 'الاسم' : 'Full Name',
              ar ? 'البريد الإلكتروني' : 'Email',
              ar ? 'الهاتف' : 'Phone',
              ar ? 'الدولة / المدينة' : 'Country / City',
              ar ? 'التصنيف' : 'Segment',
              ar ? 'الإشعارات' : 'Push',
              ar ? 'الجهاز / المصدر' : 'Device / Source',
            ]}
            rows={(overview.clients || []).map((c) => [
              c.fullName,
              c.email,
              c.phone || '—',
              [c.country, c.city].filter(Boolean).join(' · ') || '—',
              c.segment || 'lead',
              c.pushSubscribed ? (ar ? 'مشترك' : 'Active') : '—',
              [c.deviceType, c.trafficSource].filter(Boolean).join(' · ') || '—',
            ])}
            emptyText={emptyText}
          />
        );

      case 'recruitment':
        return (
          <DataTable
            headers={[
              ar ? 'التاريخ' : 'Date',
              ar ? 'الاسم' : 'Name',
              ar ? 'البريد والهاتف' : 'Contact',
              ar ? 'التخصص' : 'Specialization',
              ar ? 'المستوى والخبرة' : 'Level / Exp',
              ar ? 'نمط العمل' : 'Mode',
              ar ? 'الحالة' : 'Status',
            ]}
            rows={overview.recruitmentApplications.map((a) => [
              a.createdAt.slice(0, 10),
              ar ? `${a.fullNameAr} (${a.fullNameEn})` : a.fullNameEn,
              `${a.email} · ${a.phone}`,
              a.mainSpecialization,
              `${a.professionalLevel} (${a.yearsOfExperience}y)`,
              a.workLocationPreference,
              a.status,
            ])}
            emptyText={emptyText}
          />
        );

      case 'team':
        return (
          <div className="space-y-4">
            <DataTable
              headers={[
                '#',
                ar ? 'الاسم' : 'Name',
                ar ? 'المسمى الوظيفي' : 'Title',
                ar ? 'القسم' : 'Department',
                ar ? 'التعاون' : 'Type',
                ar ? 'المدينة' : 'City',
                ar ? 'الحالة' : 'Status',
              ]}
              rows={overview.team.map((m) => [
                m.displayOrder,
                ar ? m.nameAr : m.nameEn,
                ar ? m.titleAr : m.titleEn,
                m.department,
                m.collaborationType,
                m.city,
                m.status,
              ])}
              emptyText={emptyText}
            />
            {(overview.teamWorks || []).length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold">{ar ? 'أعمال وإنجازات الفريق' : 'Team Works & Achievements'}</h3>
                <DataTable
                  headers={[ar ? 'النوع' : 'Kind', ar ? 'العنوان' : 'Title', ar ? 'التاريخ' : 'Date', ar ? 'الظهور' : 'Visible']}
                  rows={overview.teamWorks.map((w) => [
                    w.kind,
                    ar ? w.titleAr : w.titleEn,
                    w.date,
                    w.isVisible ? (ar ? 'ظاهر' : 'Yes') : ar ? 'مخفي' : 'No',
                  ])}
                  emptyText={emptyText}
                />
              </div>
            )}
          </div>
        );

      case 'courses':
        return (
          <div className="space-y-5">
            <DataTable
              headers={[
                ar ? 'الدورة' : 'Course Title',
                ar ? 'المدرب' : 'Instructor',
                ar ? 'الفئة' : 'Category',
                ar ? 'النمط' : 'Format',
                'USD / IQD',
                ar ? 'الحالة' : 'Approval',
              ]}
              rows={(overview.courses || []).map((c) => [
                ar ? c.titleAr : c.titleEn,
                ar ? c.instructorNameAr : c.instructorNameEn,
                c.category,
                c.format,
                `${c.priceUSD ?? '—'} USD / ${c.priceIQD?.toLocaleString() ?? '—'} IQD`,
                c.approvalStatus,
              ])}
              emptyText={emptyText}
            />
          </div>
        );

      case 'library':
        return (
          <DataTable
            headers={[
              ar ? 'العنوان' : 'Title',
              ar ? 'المؤلف' : 'Author',
              ar ? 'النوع' : 'File',
              ar ? 'الحجم' : 'Size',
              ar ? 'الوصول' : 'Access',
              ar ? 'الموافقة' : 'Approval',
              ar ? 'المشاهدات / التنزيل' : 'Views / DL',
            ]}
            rows={overview.libraryItems.map((i) => [
              ar ? i.titleAr : i.titleEn,
              ar ? i.authorNameAr : i.authorNameEn,
              i.fileType.toUpperCase(),
              formatBytes(i.fileSizeBytes),
              i.accessLevel,
              i.approvalStatus,
              `${i.views} / ${i.downloads}`,
            ])}
            emptyText={emptyText}
          />
        );

      case 'services':
        return (
          <DataTable
            headers={['#', ar ? 'الخدمة' : 'Service', ar ? 'الفئة' : 'Category', ar ? 'التسعير' : 'Pricing', ar ? 'الظهور' : 'Visible']}
            rows={overview.services.map((s) => [
              s.order,
              ar ? s.titleAr : s.titleEn,
              s.category,
              s.pricingModel,
              s.isVisible ? (ar ? 'ظاهر' : 'Yes') : ar ? 'مخفي' : 'No',
            ])}
            emptyText={emptyText}
          />
        );

      case 'systems':
        return (
          <DataTable
            headers={['#', ar ? 'النظام' : 'System', ar ? 'النوع' : 'Kind', ar ? 'الحالة' : 'Status', ar ? 'الظهور' : 'Visible']}
            rows={overview.systems.map((s) => [
              s.order,
              ar ? s.nameAr : s.nameEn,
              s.kind,
              s.status,
              s.isVisible ? (ar ? 'ظاهر' : 'Yes') : ar ? 'مخفي' : 'No',
            ])}
            emptyText={emptyText}
          />
        );

      case 'portfolio':
        return (
          <DataTable
            headers={['#', ar ? 'المشروع' : 'Project', ar ? 'التصنيف' : 'Category', ar ? 'الجهة' : 'Entity', ar ? 'التاريخ' : 'Date', ar ? 'الحالة' : 'Status']}
            rows={overview.portfolio.map((p) => [
              p.order,
              ar ? p.titleAr : p.titleEn,
              p.category,
              p.entityType || 'other',
              p.projectDate,
              p.status,
            ])}
            emptyText={emptyText}
          />
        );

      case 'pricing':
        return (
          <DataTable
            headers={[ar ? 'الباقة' : 'Package', ar ? 'النموذج' : 'Model', 'USD', 'IQD', ar ? 'ظاهرة' : 'Visible']}
            rows={overview.pricingPackages.map((p) => [
              ar ? p.nameAr : p.nameEn,
              p.pricingModel,
              p.priceUSD ?? '—',
              p.priceIQD?.toLocaleString() ?? '—',
              p.isVisible ? (ar ? 'نعم' : 'Yes') : ar ? 'لا' : 'No',
            ])}
            emptyText={emptyText}
          />
        );

      case 'cms':
        return (
          <DataTable
            headers={[ar ? 'البند' : 'Field', ar ? 'القيمة' : 'Value']}
            rows={[
              [ar ? 'اسم المؤسسة' : 'Company Name', ar ? overview.company.nameAr : overview.company.nameEn],
              [ar ? 'البريد الرسمي' : 'Email', overview.company.email],
              [ar ? 'الهاتف' : 'Phone', overview.company.phone],
              [ar ? 'الموقع' : 'Website', overview.company.websiteUrl],
              [ar ? 'العنوان الرئيسي' : 'Hero Headline', ar ? overview.homepage.heroHeadlineAr : overview.homepage.heroHeadlineEn],
              [ar ? 'الرؤية' : 'Vision', ar ? overview.company.visionAr : overview.company.visionEn],
            ]}
            emptyText={emptyText}
          />
        );

      case 'contact':
        return (
          <DataTable
            headers={[ar ? 'التاريخ' : 'Date', ar ? 'المرسل' : 'Sender', ar ? 'التواصل' : 'Contact', ar ? 'الموضوع' : 'Subject', ar ? 'الحالة' : 'Status']}
            rows={overview.contactMessages.map((m) => [
              m.createdAt.slice(0, 10),
              m.fullName,
              `${m.email} ${m.phone ? `· ${m.phone}` : ''}`,
              m.subject,
              m.status,
            ])}
            emptyText={emptyText}
          />
        );

      case 'security':
        return (
          <div className="space-y-4">
            <DataTable
              headers={[ar ? 'اسم المستخدم' : 'Username', ar ? 'الاسم' : 'Display Name', ar ? 'الدور' : 'Role', ar ? 'آخر دخول' : 'Last Login']}
              rows={overview.adminUsers.map((u) => [
                u.username,
                u.displayName,
                u.role,
                u.lastLoginAt ? u.lastLoginAt.slice(0, 16).replace('T', ' ') : '—',
              ])}
              emptyText={emptyText}
            />
            <DataTable
              headers={[ar ? 'الوقت' : 'Time', ar ? 'المنفذ' : 'Actor', ar ? 'الإجراء' : 'Action', ar ? 'التفاصيل' : 'Details']}
              rows={overview.activityLogs.slice(0, 40).map((l) => [
                l.timestamp.slice(0, 19).replace('T', ' '),
                l.actorUsername || l.actorEmail,
                l.action,
                l.details,
              ])}
              emptyText={emptyText}
            />
          </div>
        );

      case 'social_media':
        return (
          <DataTable
            headers={[ar ? 'المنصة' : 'Platform', ar ? 'مفعل' : 'Active', ar ? 'النوع' : 'Kind']}
            rows={(overview.socialPlatforms || []).map((sp) => [
              ar ? sp.nameAr : sp.nameEn,
              sp.isActive ? (ar ? 'نعم' : 'Yes') : ar ? 'لا' : 'No',
              sp.defaultLinkType,
            ])}
            emptyText={emptyText}
          />
        );

      case 'forms_templates':
        return (
          <DataTable
            headers={[ar ? 'النموذج' : 'Form', ar ? 'الإصدار' : 'Version', ar ? 'الحقول' : 'Fields']}
            rows={Object.values(overview.dynamicForms || {}).map((f) => [
              ar ? f.titleAr : f.titleEn,
              f.schemaVersion,
              f.fields.length,
            ])}
            emptyText={emptyText}
          />
        );

      case 'visitor_intelligence':
        return (
          <DataTable
            headers={[
              ar ? 'المعرف' : 'Visitor',
              ar ? 'الجهاز' : 'Device',
              ar ? 'الموقع' : 'Location',
              ar ? 'المصدر' : 'Source',
              ar ? 'الزيارات' : 'Visits',
            ]}
            rows={(overview.visitorProfiles || []).map((v) => [
              v.visitorId,
              `${v.deviceType} / ${v.osName}`,
              [v.country, v.city].filter(Boolean).join(', ') || '—',
              v.trafficSource || 'direct',
              v.visitCount,
            ])}
            emptyText={emptyText}
          />
        );

      case 'cookie_privacy':
        return (
          <DataTable
            headers={[
              ar ? 'المرجع' : 'Request #',
              ar ? 'النوع' : 'Type',
              ar ? 'الاسم' : 'Name',
              ar ? 'البريد' : 'Email',
              ar ? 'الحالة' : 'Status',
            ]}
            rows={(overview.privacyRequests || []).map((p) => [
              p.requestNumber,
              p.requestType,
              p.fullName,
              p.email,
              p.status,
            ])}
            emptyText={emptyText}
          />
        );

      case 'rbac_roles':
        return (
          <DataTable
            headers={[ar ? 'الدور' : 'Role', ar ? 'الرمز' : 'Code', ar ? 'الصلاحيات' : 'Permissions']}
            rows={(overview.rbacRoles || []).map((r) => [
              ar ? r.nameAr : r.nameEn,
              r.code,
              r.permissions.join(', '),
            ])}
            emptyText={emptyText}
          />
        );

      case 'supabase':
        return (
          <DataTable
            headers={[ar ? 'الخطوة' : 'Step', ar ? 'الإجراء المطلوب' : 'Required Configuration']}
            rows={[
              [
                ar ? '1. تأسيس الجداول (SQL)' : '1. Database Schema',
                'Execute supabase/migrations/001..011 in Supabase SQL Editor',
              ],
              [
                ar ? '2. متغيرات Frontend' : '2. Vite Frontend Env',
                'VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY (2 public vars only)',
              ],
            ]}
            emptyText={emptyText}
          />
        );
    }
  };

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

  const accentColor = tpl?.accentColorHex || '#0F172A';

  return (
    <div
      id={containerId}
      dir={ar ? 'rtl' : 'ltr'}
      className={
        previewMode
          ? 'bg-white text-slate-950 p-6 sm:p-8 space-y-5 rounded-xl border border-slate-200 shadow-sm'
          : 'hidden print:block bg-white text-slate-950 p-2 space-y-5'
      }
    >
      <div
        className="flex items-center justify-between pb-4"
        style={{ borderBottom: `2px solid ${accentColor}` }}
      >
        <div className="flex items-center gap-3">
          {(tpl?.showLogo ?? true) && (
            <img
              src={overview.company?.logoLightUrl || '/assets/brand/abraz-mark-light-v2.png'}
              alt="ABRAZ"
              className="w-12 h-12 object-contain"
            />
          )}
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">
              {ar ? tpl?.headerTitleAr || 'مؤسسة الأبرز | ABRAZ+' : tpl?.headerTitleEn || 'ABRAZ+ PLATFORM'}
            </div>
            <h1 className="text-lg font-extrabold text-slate-950">{getHeaderTitle()}</h1>
            {(tpl?.headerSubtitleAr || tpl?.headerSubtitleEn) && (
              <div className="text-[10px] text-slate-500">
                {ar ? tpl.headerSubtitleAr : tpl.headerSubtitleEn}
              </div>
            )}
          </div>
        </div>
        <div className="text-end text-[11px] text-slate-600 space-y-0.5">
          <div>
            <strong>{ar ? 'المسؤول:' : 'Admin:'}</strong> {adminUser.displayName} ({overview.role})
          </div>
          <div>
            <strong>{ar ? 'تاريخ الطباعة:' : 'Printed:'}</strong> {printedAt}
          </div>
        </div>
      </div>

      {target.kind === 'unified_request' && renderUnifiedRequestDossier(target.request)}
      {target.kind === 'filtered_unified_requests' && (
        <DataTable
          headers={[
            ar ? 'رقم الطلب' : 'Request #',
            ar ? 'النوع' : 'Type',
            ar ? 'العنوان' : 'Title',
            ar ? 'العميل' : 'Requester',
            ar ? 'الحالة' : 'Status',
            ar ? 'الدفع' : 'Payment',
          ]}
          rows={target.requests.map((r) => [
            r.requestNumber,
            r.requestType,
            r.title,
            r.requesterName,
            r.status,
            r.paymentRequired ? `${r.paymentAmount ?? '—'} ${r.paymentCurrency || ''} (${r.paymentStatus})` : '—',
          ])}
          emptyText={emptyText}
        />
      )}
      {target.kind === 'applicant' && renderApplicantDossier(target.applicant)}
      {target.kind === 'service_request' && renderServiceRequestDossier(target.request)}
      {target.kind === 'filtered_recruitment' && (
        <DataTable
          headers={[
            ar ? 'التاريخ' : 'Date',
            ar ? 'الاسم' : 'Name',
            ar ? 'البريد والهاتف' : 'Contact',
            ar ? 'التخصص' : 'Specialization',
            ar ? 'المستوى والخبرة' : 'Level / Exp',
            ar ? 'الحالة' : 'Status',
          ]}
          rows={target.apps.map((a) => [
            a.createdAt.slice(0, 10),
            ar ? `${a.fullNameAr} (${a.fullNameEn})` : a.fullNameEn,
            `${a.email} · ${a.phone}`,
            a.mainSpecialization,
            `${a.professionalLevel} (${a.yearsOfExperience}y)`,
            a.status,
          ])}
          emptyText={emptyText}
        />
      )}
      {target.kind === 'filtered_requests' && (
        <DataTable
          headers={[
            ar ? 'التاريخ' : 'Date',
            ar ? 'العميل' : 'Client',
            ar ? 'الشركة' : 'Company',
            ar ? 'الهاتف' : 'Phone',
            ar ? 'فئة الخدمة' : 'Category',
            ar ? 'الحالة' : 'Status',
          ]}
          rows={target.requests.map((r) => [
            r.createdAt.slice(0, 10),
            r.customer.fullName,
            r.customer.companyName || '—',
            r.customer.phone,
            r.serviceCategory,
            r.status,
          ])}
          emptyText={emptyText}
        />
      )}
      {target.kind === 'filtered_clients' && (
        <DataTable
          headers={[
            ar ? 'الاسم' : 'Full Name',
            ar ? 'البريد الإلكتروني' : 'Email',
            ar ? 'الهاتف' : 'Phone',
            ar ? 'الدولة / المدينة' : 'Country / City',
            ar ? 'التصنيف' : 'Segment',
            ar ? 'الإشعارات' : 'Push',
            ar ? 'الجهاز / المصدر' : 'Device / Source',
          ]}
          rows={target.clients.map((c) => [
            c.fullName,
            c.email,
            c.phone || '—',
            [c.country, c.city].filter(Boolean).join(' · ') || '—',
            c.segment || 'lead',
            c.pushSubscribed ? (ar ? 'مشترك' : 'Active') : '—',
            [c.deviceType, c.trafficSource].filter(Boolean).join(' · ') || '—',
          ])}
          emptyText={emptyText}
        />
      )}
      {target.kind === 'tab' && renderTabSection(target.tab)}
      {target.kind === 'all' && (
        <div className="space-y-6">
          {tabScopeMap
            .filter((item) => canRoleAccess(overview.role, item.scope))
            .map((item, idx) => (
              <section key={item.tab} className={idx > 0 ? 'pt-4 border-t border-slate-300 space-y-2' : 'space-y-2'}>
                <h2 className="text-sm font-extrabold text-slate-950">
                  {ar ? TAB_LABELS[item.tab].ar : TAB_LABELS[item.tab].en}
                </h2>
                {renderTabSection(item.tab)}
              </section>
            ))}
        </div>
      )}

      {tpl?.showSignatureBlock && (
        <div className="pt-4 mt-4 border-t border-dashed border-slate-300 flex items-center justify-between text-[11px] text-slate-600 print-avoid-break">
          <span>{ar ? tpl.signatureLabelAr : tpl.signatureLabelEn}</span>
          <span className="w-40 border-b border-slate-400 inline-block" />
        </div>
      )}

      <div className="pt-4 border-t border-slate-300 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
        <span>{(ar ? tpl?.footerNoticeAr : tpl?.footerNoticeEn) || overview.company.websiteUrl || 'https://iraqabraz.com/'}</span>
        <span>{overview.company.email || 'admin@iraqabraz.com'}</span>
      </div>
    </div>
  );
};
