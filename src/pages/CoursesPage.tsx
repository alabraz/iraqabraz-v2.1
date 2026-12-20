import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  GraduationCap,
  PlusCircle,
  Search,
  Send,
  ShoppingBag,
  X,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT, t } from '../i18n/translations';
import type { CourseCategory, CourseFormat, CourseItem } from '../types/platform';
import { MediaImage } from '../components/MediaImage';
import {
  CUSTOMER_MESSAGES,
  sanitizeCustomerFacingError,
} from '../utils/whatsapp';
import { ContactChannelSelector } from '../components/intake/ContactChannelSelector';
import {
  MagneticButton,
  MagneticLink,
  ParallaxMediaFrame,
  RevealSection,
  StaggerCard,
  StaggerGrid,
} from '../components/MotionPrimitives';
import { formatBytes } from '../utils/fileUpload';
import { PaymentCheckoutModal } from '../components/PaymentCheckoutModal';
import { PushNotificationsOptIn } from '../components/PushNotificationsOptIn';

interface CoursesPageProps {
  slug?: string;
}

export const CoursesPage: React.FC<CoursesPageProps> = ({ slug }) => {
  const { lang, currency, setCurrency, data, navigate, showToast, visitorId, consentPrefs, trafficSource, approxLocation } = usePlatform();
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [query, setQuery] = useState('');

  // Purchase / Enrollment Modal State
  const [buyingCourse, setBuyingCourse] = useState<CourseItem | null>(() => {
    if (!slug || !data?.courses) return null;
    return data.courses.find((c) => c.slug === slug) || null;
  });
  const [enrollForm, setEnrollForm] = useState({
    buyerName: '',
    email: '',
    phone: '',
    whatsapp: '',
    city: 'Baghdad',
    organization: '',
    paymentMethod: 'zaincash' as 'zaincash' | 'superqi' | 'qicard' | 'bank_transfer' | 'cash_baghdad' | 'corporate_invoice',
    notes: '',
  });
  const [enrolling, setEnrolling] = useState(false);
  const [enrollSuccessId, setEnrollSuccessId] = useState<string | null>(null);
  const [paymentOrder, setPaymentOrder] = useState<{
    requestNumber: string;
    proofUploadToken: string;
    title: string;
    amount?: number | null;
    currency: 'USD' | 'IQD';
  } | null>(null);

  // Propose Course from Website to Admin Modal State
  const [proposeOpen, setProposeOpen] = useState(false);
  const [proposing, setProposing] = useState(false);
  const [proposeSuccessId, setProposeSuccessId] = useState<string | null>(null);
  const [proposalForm, setProposalForm] = useState({
    titleAr: '',
    titleEn: '',
    instructorName: '',
    category: 'excel' as CourseCategory,
    format: 'live_online' as CourseFormat,
    durationAr: '',
    durationEn: '',
    shortDescAr: '',
    shortDescEn: '',
    curriculumText: '',
    priceUSD: '',
    priceIQD: '',
  });

  const courses = useMemo(() => data?.courses || [], [data?.courses]);
  const booklets = useMemo(
    () =>
      (data?.libraryItems || []).filter(
        (item) =>
          ['lib-management-booklet', 'lib-expenses-booklet', 'lib-accounting-booklet'].includes(item.id) ||
          item.contentType === 'template' ||
          item.contentType === 'training'
      ),
    [data?.libraryItems]
  );

  if (!data) return null;
  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  const categories: Array<{ id: string; ar: string; en: string }> = [
    { id: 'all', ar: 'جميع الدورات', en: 'All Courses' },
    { id: 'excel', ar: 'الإكسل والبيانات', en: 'Excel & Analytics' },
    { id: 'management', ar: 'الإدارة والعمليات', en: 'Management' },
    { id: 'accounting', ar: 'المحاسبة والمالية', en: 'Accounting & Finance' },
    { id: 'supply_chain', ar: 'سلاسل الإمداد', en: 'Supply Chain' },
  ];

  const formatLabel = (fmt: CourseFormat) => {
    const map: Record<CourseFormat, { ar: string; en: string }> = {
      live_online: { ar: 'مباشر أونلاين', en: 'Live Online' },
      recorded: { ar: 'مسجل تفاعلي', en: 'Self-Paced' },
      onsite_baghdad: { ar: 'حضوري — بغداد', en: 'Onsite — Baghdad' },
      hybrid: { ar: 'مدمج (حضوري + أونلاين)', en: 'Hybrid Format' },
      corporate_workshop: { ar: 'تدريب مؤسسي للشركات', en: 'Corporate Workshop' },
    };
    return lang === 'ar' ? map[fmt]?.ar || fmt : map[fmt]?.en || fmt;
  };

  const formatPrice = (course: CourseItem) => {
    if (!course.showPrice) return t(UI_TEXT.pricing.quoteFallback, lang);
    if (currency === 'IQD' && course.priceIQD) {
      return `${course.priceIQD.toLocaleString()} ${lang === 'ar' ? 'د.ع' : 'IQD'}`;
    }
    if (currency === 'USD' && course.priceUSD) {
      return `$${course.priceUSD.toLocaleString()}`;
    }
    if (course.priceUSD) return `$${course.priceUSD.toLocaleString()}`;
    if (course.priceIQD) return `${course.priceIQD.toLocaleString()} IQD`;
    return t(UI_TEXT.pricing.quoteFallback, lang);
  };

  const filteredCourses = courses.filter((c) => {
    const matchCat = categoryFilter === 'all' || c.category === categoryFilter;
    const q = query.trim().toLowerCase();
    const matchQ =
      !q ||
      c.titleAr.toLowerCase().includes(q) ||
      c.titleEn.toLowerCase().includes(q) ||
      c.shortDescAr.toLowerCase().includes(q) ||
      c.shortDescEn.toLowerCase().includes(q) ||
      c.instructorNameAr.toLowerCase().includes(q) ||
      c.instructorNameEn.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const handleEnrollSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyingCourse) return;
    setEnrolling(true);
    try {
      const res = await fetch('/api/public/course-enrollments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId: buyingCourse.id,
          currency,
          ...enrollForm,
          visitorId,
          analyticsConsent: consentPrefs.analytics,
          trafficSource,
          approxLocation,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(sanitizeCustomerFacingError(payload?.error, lang, res.status), 'error');
        return;
      }
      setEnrollSuccessId(payload.requestNumber || payload.id);
      if (payload.requestNumber && payload.proofUploadToken) {
        setPaymentOrder({
          requestNumber: payload.requestNumber,
          proofUploadToken: payload.proofUploadToken,
          title: lang === 'ar' ? buyingCourse.titleAr : buyingCourse.titleEn,
          amount: payload.paymentAmount,
          currency: payload.paymentCurrency || currency,
        });
      }
      showToast(CUSTOMER_MESSAGES[lang].success, 'success');
    } catch (err) {
      showToast(sanitizeCustomerFacingError(err, lang), 'error');
    } finally {
      setEnrolling(false);
    }
  };

  const handleProposalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProposing(true);
    try {
      const curriculumLines = proposalForm.curriculumText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch('/api/public/course-proposals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titleAr: proposalForm.titleAr,
          titleEn: proposalForm.titleEn || proposalForm.titleAr,
          instructorName: proposalForm.instructorName,
          category: proposalForm.category,
          format: proposalForm.format,
          durationAr: proposalForm.durationAr || 'حسب الجدول',
          durationEn: proposalForm.durationEn || 'Flexible schedule',
          shortDescAr: proposalForm.shortDescAr,
          shortDescEn: proposalForm.shortDescEn || proposalForm.shortDescAr,
          curriculumAr: curriculumLines,
          curriculumEn: curriculumLines,
          priceUSD: proposalForm.priceUSD ? Number(proposalForm.priceUSD) : null,
          priceIQD: proposalForm.priceIQD ? Number(proposalForm.priceIQD) : null,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(sanitizeCustomerFacingError(payload?.error, lang, res.status), 'error');
        return;
      }
      setProposeSuccessId(payload.id);
      showToast(CUSTOMER_MESSAGES[lang].success, 'success');
    } catch (err) {
      showToast(sanitizeCustomerFacingError(err, lang), 'error');
    } finally {
      setProposing(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-16">
      {/* Header & Controls */}
      <RevealSection className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl space-y-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81] dark:text-blue-400">
            {lang === 'ar' ? 'أكاديمية الأبرز للتدريب والمعرفة' : 'ABRAZ Executive Training & Handbooks'}
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-950 dark:text-white">
            {lang === 'ar'
              ? 'الدورات الاحترافية وكتيبات الإدارة والمحاسبة'
              : 'Professional Courses & Business Booklets'}
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            {lang === 'ar'
              ? 'برامج تدريبية عملية في الإكسل المؤسسي، الإدارة الحديثة، ومبادئ المحاسبة والمصاريف مع إمكانية الشراء المباشر أو إرسال دورة جديدة إلى لوحة الإدارة.'
              : 'Applied courses in Financial Excel, Executive Management, and Accounting Principles with direct enrollment and downloadable practical booklets.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Currency Switcher */}
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111726] p-1 text-xs font-semibold">
            {(['USD', 'IQD'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCurrency(c)}
                className={`px-3 py-1.5 rounded-md transition-colors ${
                  currency === c
                    ? 'bg-[#0A0F1A] dark:bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <MagneticButton
            type="button"
            onClick={() => {
              setProposeSuccessId(null);
              setProposeOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 hover:bg-[#0F4C81] text-white text-xs font-semibold whitespace-nowrap transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{lang === 'ar' ? 'أضف دورة من الموقع للإدارة' : 'Submit Course to Admin'}</span>
          </MagneticButton>
        </div>
      </RevealSection>

      {/* Filters & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-slate-100 dark:bg-[#111726] border border-slate-200 dark:border-slate-800 w-fit">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                categoryFilter === cat.id
                  ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {lang === 'ar' ? cat.ar : cat.en}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={lang === 'ar' ? 'ابحث عن دورة أو مدرب...' : 'Search course or instructor...'}
            className="w-full ps-9 pe-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111726]"
          />
        </div>
      </div>

      {/* Courses Catalog Grid */}
      {filteredCourses.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] text-sm text-slate-500">
          {t(UI_TEXT.states.empty, lang)}
        </div>
      ) : (
        <StaggerGrid key={`${categoryFilter}-${query}`} immediate className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredCourses.map((course) => (
            <StaggerCard
              key={course.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-md transition-shadow"
            >
              <div>
                <div className="aspect-[16/7] w-full overflow-hidden bg-slate-900 relative">
                  <ParallaxMediaFrame immediate parallaxDistance={12} className="w-full h-full">
                    <MediaImage
                      src={course.coverImageUrl}
                      alt={lang === 'ar' ? course.titleAr : course.titleEn}
                      className="w-full h-full object-cover"
                      fallbackTitle={lang === 'ar' ? course.titleAr : course.titleEn}
                    />
                  </ParallaxMediaFrame>
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent p-5 flex items-end justify-between pointer-events-none">
                    <div className="text-xs text-white/90 font-medium flex items-center gap-2">
                      <GraduationCap className="w-4 h-4 text-blue-300" />
                      <span>{formatLabel(course.format)}</span>
                      <span>·</span>
                      <span>{lang === 'ar' ? course.durationAr : course.durationEn}</span>
                    </div>
                    <div className="text-sm font-bold text-white tabular-nums bg-slate-950/80 px-3 py-1 rounded-lg border border-white/15">
                      {formatPrice(course)}
                    </div>
                  </div>
                </div>

                <div className="p-6 space-y-4">
                  <div className="space-y-1.5">
                    <div className="text-xs font-mono text-[#0F4C81] dark:text-blue-400">
                      {lang === 'ar' ? course.levelAr : course.levelEn} ·{' '}
                      {lang === 'ar' ? course.instructorNameAr : course.instructorNameEn}
                    </div>
                    <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                      {lang === 'ar' ? course.titleAr : course.titleEn}
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {lang === 'ar' ? course.descriptionAr : course.descriptionEn}
                    </p>
                  </div>

                  {/* Curriculum Modules */}
                  {(lang === 'ar' ? course.curriculumAr : course.curriculumEn).length > 0 && (
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        {lang === 'ar' ? 'محاور الدورة العملية:' : 'Practical Curriculum:'}
                      </div>
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                        {(lang === 'ar' ? course.curriculumAr : course.curriculumEn).slice(0, 6).map((mod, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="font-mono text-[#0F4C81] dark:text-blue-400 shrink-0">0{i + 1}.</span>
                            <span>{mod}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>

              <div className="px-6 py-4 bg-slate-50/70 dark:bg-slate-900/40 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  {course.certificateIncluded && (
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                      <Award className="w-3.5 h-3.5" />
                      <span>{lang === 'ar' ? 'شهادة إتمام موثقة' : 'Certified Completion'}</span>
                    </span>
                  )}
                </div>
                <MagneticButton
                  type="button"
                  onClick={() => {
                    setEnrollSuccessId(null);
                    setBuyingCourse(course);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 hover:bg-[#0F4C81] text-white text-xs font-semibold transition-colors"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'شراء / تسجيل في الدورة' : 'Purchase & Enroll'}</span>
                  <ArrowIcon className="w-3.5 h-3.5" />
                </MagneticButton>
              </div>
            </StaggerCard>
          ))}
        </StaggerGrid>
      )}

      {/* Executive Management, Expenses & Accounting Booklets Section */}
      <section className="pt-8 border-t border-slate-200 dark:border-slate-800 space-y-8">
        <RevealSection className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81] dark:text-blue-400">
              {lang === 'ar' ? 'إصدارات الأبرز التطبيقية (PDF)' : 'ABRAZ Practical Booklets (PDF)'}
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white">
              {lang === 'ar'
                ? 'كتيبات الإدارة وإدارة المصاريف ومبادئ المحاسبة'
                : 'Management, Expense Control & Accounting Principles Booklets'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {lang === 'ar'
                ? 'أدلة تطبيقية معتمدة في العمل اليومي متاحة للمعاينة والتحميل المباشر للطلاب وأصحاب المشاريع.'
                : 'Field-tested reference booklets prepared by ABRAZ specialists for direct preview and PDF download.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/library')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F4C81] dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            <span>{lang === 'ar' ? 'كافة إصدارات المكتبة' : 'Full Digital Library'}</span>
            <ArrowIcon className="w-4 h-4" />
          </button>
        </RevealSection>

        <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {booklets.map((bk) => (
            <StaggerCard
              key={bk.id}
              className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] flex flex-col justify-between gap-5"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono">
                  <span className="inline-flex items-center gap-1.5 text-[#0F4C81] dark:text-blue-400 font-semibold uppercase">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{bk.fileType}</span>
                  </span>
                  <span className="tabular-nums">{formatBytes(bk.fileSizeBytes)}</span>
                </div>
                <h3 className="text-lg font-bold text-slate-950 dark:text-white">
                  {lang === 'ar' ? bk.titleAr : bk.titleEn}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {lang === 'ar' ? bk.shortDescAr : bk.shortDescEn}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => navigate(`/library/${bk.slug}`)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:text-[#0F4C81]"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{t(UI_TEXT.actions.preview, lang)}</span>
                </button>
                {bk.allowDownload && (
                  <MagneticLink
                    href={`${bk.fileUrl}${bk.fileUrl.includes('?') ? '&' : '?'}download=1`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 hover:bg-[#0F4C81] text-white text-xs font-semibold transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'تحميل الكتيب' : 'Download PDF'}</span>
                  </MagneticLink>
                )}
              </div>
            </StaggerCard>
          ))}
        </StaggerGrid>
      </section>

      {/* Course Purchase / Enrollment Modal */}
      {buyingCourse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] shadow-xl overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-[#0F4C81] dark:text-blue-400">
                  {lang === 'ar' ? 'شراء وحجز مقعد في الدورة' : 'Course Purchase & Registration'}
                </div>
                <h3 className="font-bold text-base text-slate-950 dark:text-white">
                  {lang === 'ar' ? buyingCourse.titleAr : buyingCourse.titleEn}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setBuyingCourse(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {enrollSuccessId ? (
              <div className="p-8 text-center space-y-4">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                <h4 className="text-lg font-bold text-slate-950 dark:text-white">
                  {lang === 'ar' ? 'تم استلام طلب التسجيل والشراء' : 'Purchase Request Registered'}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {lang === 'ar'
                    ? 'تم حفظ طلبك في نظام الأبرز برقم الطلب أدناه. يمكنك الدفع عبر رمز QR ورفع وصل التحويل مباشرة أو التواصل عبر واتساب.'
                    : 'Your course enrollment is logged. Scan the wallet QR to pay and upload your receipt directly or coordinate via WhatsApp.'}
                </p>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900 font-mono text-xs text-slate-700 dark:text-slate-200">
                  Ref: {enrollSuccessId} · {formatPrice(buyingCourse)}
                </div>
                <ContactChannelSelector
                  request={{
                    lang,
                    whatsappNumber: data.company.whatsappIntl,
                    requestType: lang === 'ar' ? 'تسجيل دورة تدريبية' : 'Course Enrollment',
                    referenceNumber: enrollSuccessId,
                    savedOnPlatform: true,
                    customerName: enrollForm.buyerName,
                    phone: enrollForm.phone,
                    email: enrollForm.email,
                    organization: enrollForm.organization,
                    city: enrollForm.city,
                    itemName: lang === 'ar' ? buyingCourse.titleAr : buyingCourse.titleEn,
                    budget: formatPrice(buyingCourse),
                    selections: [
                      { label: lang === 'ar' ? 'طريقة الدفع' : 'Payment Method', value: enrollForm.paymentMethod },
                    ],
                    details: enrollForm.notes,
                    submissionDate: new Date().toISOString().slice(0, 10),
                  }}
                />
                <div className="flex flex-wrap justify-center gap-3 pt-1">
                  {paymentOrder && (
                    <button
                      type="button"
                      onClick={() => setBuyingCourse(null)}
                      className="px-4 py-2.5 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-xs font-semibold"
                    >
                      {lang === 'ar' ? 'إتمام الدفع عبر QR' : 'Pay via QR Now'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setBuyingCourse(null)}
                    className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                  >
                    {lang === 'ar' ? 'إغلاق' : 'Close'}
                  </button>
                </div>
                <div className="pt-2 text-start">
                  <PushNotificationsOptIn email={enrollForm.email} showLocationOptIn={false} />
                </div>
              </div>
            ) : (
              <form onSubmit={handleEnrollSubmit} className="p-6 space-y-4 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    {lang === 'ar' ? 'رسوم الدورة المختارة:' : 'Course Fee:'}
                  </span>
                  <span className="font-bold text-sm text-slate-950 dark:text-white tabular-nums">
                    {formatPrice(buyingCourse)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium mb-1">{lang === 'ar' ? 'الاسم الكامل *' : 'Full Name *'}</label>
                    <input
                      required
                      value={enrollForm.buyerName}
                      onChange={(e) => setEnrollForm({ ...enrollForm, buyerName: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{lang === 'ar' ? 'البريد الإلكتروني الرسمي *' : 'Official Email *'}</label>
                    <input
                      required
                      type="email"
                      value={enrollForm.email}
                      onChange={(e) => setEnrollForm({ ...enrollForm, email: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{lang === 'ar' ? 'رقم الهاتف *' : 'Phone *'}</label>
                    <input
                      required
                      value={enrollForm.phone}
                      onChange={(e) => setEnrollForm({ ...enrollForm, phone: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{lang === 'ar' ? 'المدينة / المحافظة' : 'City'}</label>
                    <input
                      value={enrollForm.city}
                      onChange={(e) => setEnrollForm({ ...enrollForm, city: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-medium mb-1.5 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-[#0F4C81]" />
                    <span>{lang === 'ar' ? 'وسيلة الدفع المفضلة' : 'Preferred Payment Method'}</span>
                  </label>
                  <select
                    value={enrollForm.paymentMethod}
                    onChange={(e) =>
                      setEnrollForm({
                        ...enrollForm,
                        paymentMethod: e.target.value as typeof enrollForm.paymentMethod,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    <option value="zaincash">ZainCash (زين كاش — QR)</option>
                    <option value="superqi">SuperQi (سوبر كي — QR)</option>
                    <option value="qicard">QiCard / MasterCard</option>
                    <option value="bank_transfer">{lang === 'ar' ? 'تحويل مصرفي مباشر' : 'Bank Transfer'}</option>
                    <option value="cash_baghdad">{lang === 'ar' ? 'نقدي — مكتب بغداد' : 'Cash — Baghdad Office'}</option>
                    <option value="corporate_invoice">{lang === 'ar' ? 'فاتورة شركات / تدريب مؤسسي' : 'Corporate Invoice'}</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium mb-1">
                    {lang === 'ar' ? 'الجهة / الشركة وملاحظات إضافية (اختياري)' : 'Organization & Notes (Optional)'}
                  </label>
                  <textarea
                    rows={2}
                    value={enrollForm.notes}
                    onChange={(e) => setEnrollForm({ ...enrollForm, notes: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setBuyingCourse(null)}
                    className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
                  >
                    {t(UI_TEXT.actions.cancel, lang)}
                  </button>
                  <button
                    type="submit"
                    disabled={enrolling}
                    className="px-5 py-2.5 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 hover:bg-[#0F4C81] text-white font-semibold"
                  >
                    {enrolling
                      ? '...'
                      : lang === 'ar'
                      ? 'تأكيد طلب شراء الدورة'
                      : 'Confirm Course Enrollment'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Propose Course from Website to Admin Modal */}
      {proposeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] shadow-xl overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-[#0F4C81] dark:text-blue-400">
                  {lang === 'ar' ? 'إضافة دورة إلى قائمة مراجعة الإدارة' : 'Submit Course Proposal to Admin'}
                </div>
                <h3 className="font-bold text-base text-slate-950 dark:text-white">
                  {lang === 'ar' ? 'اقترح أو أضف دورة تدريبية احترافية' : 'Propose a Professional Course'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setProposeOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {proposeSuccessId ? (
              <div className="p-8 text-center space-y-4">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                <h4 className="text-lg font-bold text-slate-950 dark:text-white">
                  {lang === 'ar' ? 'وصلت الدورة إلى صفحة الإدارة بنجاح' : 'Course Sent to Admin Queue'}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {lang === 'ar'
                    ? 'تم حفظ الدورة في لوحة الإدارة بحالة (بانتظار المراجعة). يمكن للمشرف مراجعتها والموافقة على نشرها فوراً.'
                    : 'Your course submission is now queued inside the Admin Console under pending review for approval and publishing.'}
                </p>
                <div className="text-xs font-mono text-slate-400">ID: {proposeSuccessId}</div>
                <button
                  type="button"
                  onClick={() => setProposeOpen(false)}
                  className="px-5 py-2 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white text-xs font-semibold"
                >
                  {lang === 'ar' ? 'حسناً' : 'Done'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleProposalSubmit} className="p-6 space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium mb-1">{lang === 'ar' ? 'عنوان الدورة (عربي) *' : 'Course Title (AR) *'}</label>
                    <input
                      required
                      value={proposalForm.titleAr}
                      onChange={(e) => setProposalForm({ ...proposalForm, titleAr: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{lang === 'ar' ? 'عنوان الدورة (إنجليزي)' : 'Course Title (EN)'}</label>
                    <input
                      value={proposalForm.titleEn}
                      onChange={(e) => setProposalForm({ ...proposalForm, titleEn: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{lang === 'ar' ? 'اسم المدرب / مقدم الدورة *' : 'Instructor Name *'}</label>
                    <input
                      required
                      value={proposalForm.instructorName}
                      onChange={(e) => setProposalForm({ ...proposalForm, instructorName: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{lang === 'ar' ? 'التصنيف' : 'Category'}</label>
                    <select
                      value={proposalForm.category}
                      onChange={(e) => setProposalForm({ ...proposalForm, category: e.target.value as CourseCategory })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                    >
                      <option value="excel">Excel & Financial Modeling</option>
                      <option value="management">Management & Leadership</option>
                      <option value="accounting">Accounting Principles</option>
                      <option value="supply_chain">Supply Chain & Procurement</option>
                      <option value="digital_skills">Digital Skills</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{lang === 'ar' ? 'صيغة التقديم' : 'Format'}</label>
                    <select
                      value={proposalForm.format}
                      onChange={(e) => setProposalForm({ ...proposalForm, format: e.target.value as CourseFormat })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                    >
                      <option value="live_online">Live Online</option>
                      <option value="hybrid">Hybrid</option>
                      <option value="onsite_baghdad">Onsite — Baghdad</option>
                      <option value="recorded">Recorded</option>
                      <option value="corporate_workshop">Corporate Workshop</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{lang === 'ar' ? 'المدة والساعات' : 'Duration'}</label>
                    <input
                      placeholder="مثال: 16 ساعة · 4 أسابيع"
                      value={proposalForm.durationAr}
                      onChange={(e) => setProposalForm({ ...proposalForm, durationAr: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{lang === 'ar' ? 'السعر المقترح (USD)' : 'Suggested Price (USD)'}</label>
                    <input
                      type="number"
                      min={0}
                      value={proposalForm.priceUSD}
                      onChange={(e) => setProposalForm({ ...proposalForm, priceUSD: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{lang === 'ar' ? 'السعر المقترح (IQD)' : 'Suggested Price (IQD)'}</label>
                    <input
                      type="number"
                      min={0}
                      value={proposalForm.priceIQD}
                      onChange={(e) => setProposalForm({ ...proposalForm, priceIQD: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-medium mb-1">{lang === 'ar' ? 'وصف مختصر للدورة' : 'Short Summary'}</label>
                  <textarea
                    rows={2}
                    value={proposalForm.shortDescAr}
                    onChange={(e) => setProposalForm({ ...proposalForm, shortDescAr: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>

                <div>
                  <label className="block font-medium mb-1">{lang === 'ar' ? 'محاور المنهج (سطر لكل محور)' : 'Curriculum Modules (one per line)'}</label>
                  <textarea
                    rows={3}
                    value={proposalForm.curriculumText}
                    onChange={(e) => setProposalForm({ ...proposalForm, curriculumText: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setProposeOpen(false)}
                    className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
                  >
                    {t(UI_TEXT.actions.cancel, lang)}
                  </button>
                  <button
                    type="submit"
                    disabled={proposing}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 hover:bg-[#0F4C81] text-white font-semibold"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{proposing ? '...' : lang === 'ar' ? 'إرسال للإدارة للمراجعة' : 'Send to Admin'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
      {/* QR Payment Checkout Modal (ZainCash / SuperQi Receipt Upload) */}
      {paymentOrder && !buyingCourse && (
        <PaymentCheckoutModal
          requestNumber={paymentOrder.requestNumber}
          proofUploadToken={paymentOrder.proofUploadToken}
          title={paymentOrder.title}
          amount={paymentOrder.amount}
          currency={paymentOrder.currency}
          onClose={() => setPaymentOrder(null)}
        />
      )}
    </div>
  );
};
