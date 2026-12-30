import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  MessageCircle,
  Paperclip,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT, t } from '../i18n/translations';
import { formatBytes, uploadFile } from '../utils/fileUpload';
import type { FileAttachmentMeta, VoiceMessageAttachment } from '../types/platform';
import { BrandMark } from '../components/BrandMark';
import { RevealSection } from '../components/MotionPrimitives';
import { PushNotificationsOptIn } from '../components/PushNotificationsOptIn';
import { PaymentCheckoutModal } from '../components/PaymentCheckoutModal';
import { MultiFileDropzone } from '../components/intake/MultiFileDropzone';
import { VoicePill, type VoiceRecordingResult } from '../components/ui/VoicePill';
import { SmartAddressField, type StructuredAddress } from '../components/ui/SmartAddressField';
import { isValidEmailAddress, sanitizeCustomerFacingError } from '../utils/whatsapp';
import {
  ABRAZ_WA_NUMBER,
  buildServiceRequestWhatsAppMessage,
  buildServiceRequestWhatsAppUrl,
  getIntentLabel,
  getSourceTypeLabel,
  isValidIraqiPhone,
  mapRawServiceHintToCategory,
  normalizeIraqiPhone,
  parseServiceRequestQuery,
} from '../utils/serviceRequestRouting';

const SERVICE_OPTIONS = [
  { id: 'websites', ar: 'موقع إلكتروني / منصة ويب', en: 'Website / Digital Platform' },
  { id: 'erp_systems', ar: 'نظام ERP أو نظام إدارة أعمال', en: 'ERP & Business Management System' },
  { id: 'feasibility_studies', ar: 'دراسة جدوى اقتصادية', en: 'Economic Feasibility Study' },
  { id: 'financial', ar: 'استشارة أو هيكلة مالية ومحاسبية', en: 'Financial & Accounting Architecture' },
  { id: 'administrative', ar: 'هيكلة إدارية وأرشفة رقمية', en: 'Administrative Structuring & Archiving' },
  { id: 'consulting', ar: 'استشارة استراتيجية أو تطوير أعمال', en: 'Strategic / Business Consulting' },
  { id: 'design_branding', ar: 'تصميم هوية بصرية أو UI/UX', en: 'Brand Identity or UI/UX Design' },
  { id: 'training', ar: 'برنامج تدريبي مؤسسي أو فردي', en: 'Corporate or Executive Training' },
  { id: 'digital', ar: 'أتمتة أو حلول تقنية مخصصة', en: 'Automation & Custom Tech Solution' },
  { id: 'other', ar: 'خدمة مخصصة أخرى', en: 'Other Custom Service' },
];

const BUDGET_PRESETS = [
  { value: '', ar: 'غير محددة / أرغب باستشارة', en: 'Not specified / Open to quote' },
  { value: 'أقل من $500', ar: 'أقل من $500', en: 'Under $500' },
  { value: '$500 - $1,500', ar: '$500 - $1,500', en: '$500 - $1,500' },
  { value: '$1,500 - $3,500', ar: '$1,500 - $3,500', en: '$1,500 - $3,500' },
  { value: '$3,500 - $8,000', ar: '$3,500 - $8,000', en: '$3,500 - $8,000' },
  { value: 'أكثر من $8,000', ar: 'أكثر من $8,000', en: 'Over $8,000' },
];

const DRAFT_STORAGE_KEY = 'abraz_service_request_draft_v1';
const PENDING_WA_KEY = 'abraz_pending_wa_request_v1';

interface SavedConfirmationState {
  id: string;
  requestNumber: string;
  proofUploadToken?: string;
  serviceNameSnapshot: string;
  relatedReference?: string;
  whatsappMessage: string;
  whatsappUrl: string;
  redirecting: boolean;
  savedAt: string;
}

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function loadDraft(): Partial<{
  fullName: string;
  companyName: string;
  phone: string;
  email: string;
  businessActivity: string;
  serviceCategory: string;
  description: string;
  additionalNotes: string;
  expectedBudget: string;
  city: string;
  idempotencyKey: string;
}> | null {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function loadPendingConfirmation(): SavedConfirmationState | null {
  try {
    const raw = sessionStorage.getItem(PENDING_WA_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedConfirmationState;
    if (!parsed?.requestNumber || !parsed?.whatsappUrl) return null;
    return { ...parsed, redirecting: false };
  } catch {
    return null;
  }
}

export const RequestServicePage: React.FC = () => {
  const {
    lang,
    routeSearch,
    data,
    navigate,
    preselectedService,
    setPreselectedService,
    showToast,
    visitorId,
    consentPrefs,
    trafficSource,
    approxLocation,
  } = usePlatform();

  const ar = lang === 'ar';
  const BackIcon = ar ? ArrowRight : ArrowLeft;
  const submittingRef = useRef(false);
  const redirectTimerRef = useRef<number | null>(null);
  const formTopRef = useRef<HTMLDivElement | null>(null);

  const queryContext = useMemo(
    () => parseServiceRequestQuery(routeSearch || (typeof window !== 'undefined' ? window.location.search : '')),
    [routeSearch]
  );

  const matchedService = useMemo(() => {
    if (!data?.services?.length) return undefined;
    return data.services.find(
      (s) =>
        (queryContext.serviceId && s.id === queryContext.serviceId) ||
        (queryContext.serviceSlug && s.slug === queryContext.serviceSlug) ||
        (queryContext.serviceParam && (s.slug === queryContext.serviceParam || s.id === queryContext.serviceParam))
    );
  }, [data?.services, queryContext]);

  const matchedProject = useMemo(() => {
    if (!data?.portfolio?.length) return undefined;
    return data.portfolio.find(
      (p) =>
        (queryContext.projectId && p.id === queryContext.projectId) ||
        (queryContext.projectParam &&
          (p.titleAr === queryContext.projectParam ||
            p.titleEn === queryContext.projectParam ||
            p.slug === queryContext.projectParam))
    );
  }, [data?.portfolio, queryContext]);

  const matchedPartner = useMemo(() => {
    if (!data?.portfolioClients?.length) return undefined;
    return data.portfolioClients.find(
      (c) =>
        (queryContext.partnerId && c.id === queryContext.partnerId) ||
        (queryContext.partnerParam &&
          (c.nameAr === queryContext.partnerParam ||
            c.nameEn === queryContext.partnerParam ||
            c.slug === queryContext.partnerParam))
    );
  }, [data?.portfolioClients, queryContext]);

  const matchedArticle = useMemo(() => {
    if (!data?.articles?.length || !queryContext.articleId) return undefined;
    return data.articles.find(
      (a) => a.id === queryContext.articleId || a.slug === queryContext.articleId
    );
  }, [data?.articles, queryContext.articleId]);

  const initialDraft = useMemo(() => loadDraft(), []);

  const [fullName, setFullName] = useState(initialDraft?.fullName || '');
  const [companyName, setCompanyName] = useState(initialDraft?.companyName || '');
  const [phone, setPhone] = useState(initialDraft?.phone || '');
  const [email, setEmail] = useState(initialDraft?.email || '');
  const [businessActivity, setBusinessActivity] = useState(initialDraft?.businessActivity || '');
  const [serviceCategory, setServiceCategory] = useState(
    initialDraft?.serviceCategory || preselectedService || 'websites'
  );
  const [description, setDescription] = useState(initialDraft?.description || '');
  const [additionalNotes, setAdditionalNotes] = useState(initialDraft?.additionalNotes || '');
  const [expectedBudget, setExpectedBudget] = useState(initialDraft?.expectedBudget || '');
  const [city, setCity] = useState(initialDraft?.city || 'Baghdad');
  const [idempotencyKey, setIdempotencyKey] = useState(
    initialDraft?.idempotencyKey || generateIdempotencyKey()
  );

  const [uploadedFiles, setUploadedFiles] = useState<FileAttachmentMeta[]>([]);
  const [voiceMessages, setVoiceMessages] = useState<VoiceMessageAttachment[]>([]);
  const [structuredAddress, setStructuredAddress] = useState<StructuredAddress | null>(null);
  const [addressText, setAddressText] = useState('');
  const [showOptionalExtras, setShowOptionalExtras] = useState(false);
  const [uploadingVoice, setUploadingVoice] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [showQrModal, setShowQrModal] = useState(false);
  const [savedConfirmation, setSavedConfirmation] = useState<SavedConfirmationState | null>(() =>
    loadPendingConfirmation()
  );
  const [contextDismissed, setContextDismissed] = useState(false);

  // Sync context from route query params whenever user navigates from a service/project/partner/article/reel
  useEffect(() => {
    setContextDismissed(false);

    const mappedCategory =
      (matchedService ? mapRawServiceHintToCategory(matchedService.category) || matchedService.category : null) ||
      mapRawServiceHintToCategory(queryContext.serviceSlug) ||
      mapRawServiceHintToCategory(queryContext.serviceParam) ||
      mapRawServiceHintToCategory(preselectedService);

    if (mappedCategory && SERVICE_OPTIONS.some((o) => o.id === mappedCategory)) {
      setServiceCategory(mappedCategory);
    }
    if (preselectedService) {
      setPreselectedService('');
    }

    const refTitle =
      (matchedProject ? (ar ? matchedProject.titleAr : matchedProject.titleEn) : queryContext.projectParam) ||
      (matchedPartner ? (ar ? matchedPartner.nameAr : matchedPartner.nameEn || matchedPartner.nameAr) : queryContext.partnerParam) ||
      (matchedArticle ? (ar ? matchedArticle.titleAr : matchedArticle.titleEn) : undefined) ||
      queryContext.label;

    if (refTitle && queryContext.sourceType !== 'direct' && queryContext.sourceType !== 'home') {
      setDescription((prev) => {
        if (prev.trim()) return prev;
        return ar
          ? `أرغب في طلب خدمة مشابهة أو مرتبطة بـ: ${refTitle}`
          : `I would like to request a service similar or related to: ${refTitle}`;
      });
    }
  }, [
    queryContext,
    matchedService,
    matchedProject,
    matchedPartner,
    matchedArticle,
    preselectedService,
    setPreselectedService,
    ar,
  ]);

  // Autosave draft to localStorage while composing
  useEffect(() => {
    if (savedConfirmation) return;
    try {
      const payload = {
        fullName,
        companyName,
        phone,
        email,
        businessActivity,
        serviceCategory,
        description,
        additionalNotes,
        expectedBudget,
        city,
        idempotencyKey,
      };
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [
    fullName,
    companyName,
    phone,
    email,
    businessActivity,
    serviceCategory,
    description,
    additionalNotes,
    expectedBudget,
    city,
    idempotencyKey,
    savedConfirmation,
  ]);

  // Cleanup any redirect timer on unmount
  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const selectedServiceOption = useMemo(
    () => SERVICE_OPTIONS.find((o) => o.id === serviceCategory) || SERVICE_OPTIONS[0],
    [serviceCategory]
  );

  const resolvedServiceName = useMemo(() => {
    if (matchedService && (matchedService.category === serviceCategory || mapRawServiceHintToCategory(matchedService.category) === serviceCategory)) {
      return ar ? matchedService.titleAr : matchedService.titleEn;
    }
    return ar ? selectedServiceOption.ar : selectedServiceOption.en;
  }, [matchedService, serviceCategory, selectedServiceOption, ar]);

  const resolvedProjectName = matchedProject
    ? ar
      ? matchedProject.titleAr
      : matchedProject.titleEn
    : queryContext.projectParam || undefined;

  const resolvedPartnerName = matchedPartner
    ? ar
      ? matchedPartner.nameAr
      : matchedPartner.nameEn || matchedPartner.nameAr
    : queryContext.partnerParam || undefined;

  const relatedReferenceLabel = useMemo(() => {
    const parts = [resolvedProjectName, resolvedPartnerName].filter(Boolean);
    if (parts.length > 0) return parts.join(' / ');
    if (matchedArticle) return ar ? matchedArticle.titleAr : matchedArticle.titleEn;
    if (queryContext.label) return queryContext.label;
    return '';
  }, [resolvedProjectName, resolvedPartnerName, matchedArticle, queryContext.label, ar]);

  const hasContextBanner =
    !contextDismissed &&
    ((queryContext.sourceType &&
      queryContext.sourceType !== 'direct' &&
      queryContext.sourceType !== 'home') ||
      Boolean(relatedReferenceLabel));

  const previewWhatsAppMessage = useMemo(
    () =>
      buildServiceRequestWhatsAppMessage({
        requestNumber: savedConfirmation?.requestNumber || (ar ? 'سيصدر تلقائياً عند الحفظ' : 'Assigned upon save'),
        customerName: fullName,
        companyName,
        phone: normalizeIraqiPhone(phone) || phone,
        email,
        businessActivity,
        serviceName: resolvedServiceName,
        relatedReference: relatedReferenceLabel,
        description,
        budget: expectedBudget,
        additionalNotes,
      }),
    [
      savedConfirmation?.requestNumber,
      fullName,
      companyName,
      phone,
      email,
      businessActivity,
      resolvedServiceName,
      relatedReferenceLabel,
      description,
      expectedBudget,
      additionalNotes,
      ar,
    ]
  );

  if (!data) return null;

  const validateForm = (): boolean => {
    const errs: Record<string, string> = {};
    if (!fullName.trim()) {
      errs.fullName = ar ? 'يرجى إدخال الاسم الكامل.' : 'Full name is required.';
    }
    if (!phone.trim()) {
      errs.phone = ar ? 'يرجى إدخال رقم الهاتف.' : 'Phone number is required.';
    } else if (!isValidIraqiPhone(phone)) {
      errs.phone = ar
        ? 'يرجى إدخال رقم هاتف عراقي صحيح (مثال: 07809858673 أو ٠٧٨٠٩٨٥٨٦٧٣).'
        : 'Please enter a valid Iraqi phone number (e.g. 07809858673).';
    }
    if (email.trim() && !isValidEmailAddress(email.trim())) {
      errs.email = ar ? 'صيغة البريد الإلكتروني غير صحيحة.' : 'Please enter a valid email address.';
    }
    if (!businessActivity.trim()) {
      errs.businessActivity = ar ? 'يرجى تحديد مجال أو نشاط العمل.' : 'Business activity is required.';
    }
    if (!serviceCategory.trim()) {
      errs.serviceCategory = ar ? 'يرجى اختيار الخدمة المطلوبة.' : 'Please select a service.';
    }
    if (!description.trim() || description.trim().length < 6) {
      errs.description = ar
        ? 'يرجى كتابة وصف مختصر للطلب أو المشروع.'
        : 'Please provide a brief description of your request.';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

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
      setVoiceMessages((prev) => [...prev, entry]);
      showToast(
        ar ? 'تم حفظ التسجيل الصوتي بنجاح.' : 'Voice note saved securely.',
        'success'
      );
    } catch (err) {
      showToast(sanitizeCustomerFacingError(err, lang), 'error');
    } finally {
      setUploadingVoice(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    if (!validateForm()) {
      showToast(
        ar ? 'يرجى مراجعة الحقول المميزة أدناه.' : 'Please review the highlighted fields.',
        'error'
      );
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    const normalizedPhone = normalizeIraqiPhone(phone) || phone.trim();

    try {
      const res = await fetch('/api/public/service-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitorId,
          idempotencyKey,
          customer: {
            fullName: fullName.trim(),
            companyName: companyName.trim(),
            phone: normalizedPhone,
            whatsapp: normalizedPhone,
            email: email.trim(),
            country: 'Iraq',
            city: city.trim() || 'Baghdad',
            address: structuredAddress?.displayName || undefined,
            businessActivity: businessActivity.trim(),
            preferredContact: 'whatsapp',
          },
          serviceCategory,
          serviceId: matchedService?.id || queryContext.serviceId || undefined,
          serviceNameSnapshot: resolvedServiceName,
          projectId: matchedProject?.id || queryContext.projectId || undefined,
          projectNameSnapshot: resolvedProjectName,
          partnerId: matchedPartner?.id || queryContext.partnerId || undefined,
          partnerNameSnapshot: resolvedPartnerName,
          sourceType: queryContext.sourceType,
          sourceId: queryContext.sourceId || matchedArticle?.id || undefined,
          sourceLabelSnapshot: relatedReferenceLabel || undefined,
          requestIntent: queryContext.intent,
          businessActivity: businessActivity.trim(),
          description: description.trim(),
          expectedBudget: expectedBudget.trim(),
          additionalNotes: additionalNotes.trim(),
          dynamicDetails: {
            projectDescription: description.trim(),
            businessActivity: businessActivity.trim(),
            ...(expectedBudget.trim() ? { budgetRange: expectedBudget.trim() } : {}),
            ...(additionalNotes.trim() ? { additionalNotes: additionalNotes.trim() } : {}),
            ...(structuredAddress
              ? {
                  verifiedAddress: structuredAddress.displayName,
                  addressCoordinates: `${structuredAddress.latitude},${structuredAddress.longitude}`,
                }
              : {}),
          },
          attachments: uploadedFiles,
          attachmentUrls: uploadedFiles.map((f) => f.url),
          voiceMessages,
          submittedVia: 'whatsapp',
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

      const requestNumber = String(payload.requestNumber || payload.id || '');
      const waMessage =
        typeof payload.whatsappMessage === 'string' && payload.whatsappMessage.trim()
          ? payload.whatsappMessage
          : buildServiceRequestWhatsAppMessage({
              requestNumber,
              customerName: fullName.trim(),
              companyName: companyName.trim(),
              phone: normalizedPhone,
              email: email.trim(),
              businessActivity: businessActivity.trim(),
              serviceName: String(payload.serviceNameSnapshot || resolvedServiceName),
              relatedReference: relatedReferenceLabel,
              description: description.trim(),
              budget: expectedBudget.trim(),
              additionalNotes: additionalNotes.trim(),
            });

      const waUrl =
        typeof payload.whatsappUrl === 'string' && payload.whatsappUrl.startsWith('https://wa.me/')
          ? payload.whatsappUrl
          : buildServiceRequestWhatsAppUrl(
              {
                requestNumber,
                customerName: fullName.trim(),
                companyName: companyName.trim(),
                phone: normalizedPhone,
                email: email.trim(),
                businessActivity: businessActivity.trim(),
                serviceName: String(payload.serviceNameSnapshot || resolvedServiceName),
                relatedReference: relatedReferenceLabel,
                description: description.trim(),
                budget: expectedBudget.trim(),
                additionalNotes: additionalNotes.trim(),
              },
              data.company?.whatsappIntl || ABRAZ_WA_NUMBER
            );

      const confirmation: SavedConfirmationState = {
        id: String(payload.id || ''),
        requestNumber,
        proofUploadToken: payload.proofUploadToken,
        serviceNameSnapshot: String(payload.serviceNameSnapshot || resolvedServiceName),
        relatedReference: relatedReferenceLabel || undefined,
        whatsappMessage: waMessage,
        whatsappUrl: waUrl,
        redirecting: true,
        savedAt: new Date().toISOString(),
      };

      // Clear draft & store pending confirmation so returning from WhatsApp shows honest state
      try {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
        sessionStorage.setItem(PENDING_WA_KEY, JSON.stringify(confirmation));
      } catch {
        // ignore storage errors
      }

      setSavedConfirmation(confirmation);
      formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

      // Brief readable banner before direct same-tab click-to-chat redirect (NO popup)
      redirectTimerRef.current = window.setTimeout(() => {
        setSavedConfirmation((prev) => (prev ? { ...prev, redirecting: false } : prev));
        window.location.assign(waUrl);
      }, 750);
    } catch (err) {
      showToast(sanitizeCustomerFacingError(err, lang), 'error');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleStartNewRequest = () => {
    try {
      sessionStorage.removeItem(PENDING_WA_KEY);
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // ignore
    }
    setSavedConfirmation(null);
    setFullName('');
    setCompanyName('');
    setPhone('');
    setEmail('');
    setBusinessActivity('');
    setDescription('');
    setAdditionalNotes('');
    setExpectedBudget('');
    setUploadedFiles([]);
    setVoiceMessages([]);
    setFieldErrors({});
    setIdempotencyKey(generateIdempotencyKey());
  };

  return (
    <div ref={formTopRef} className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <RevealSection immediate className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandMark size="md" framed />
            <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81]">
              {t(UI_TEXT.nav.request, lang)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/services')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0F294A]"
          >
            <BackIcon className="w-3.5 h-3.5" />
            <span>{ar ? 'استعراض الخدمات' : 'Browse Services'}</span>
          </button>
        </div>

        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F294A] text-balance">
          {ar ? 'نموذج طلب الخدمة الذكي' : 'Smart Service Request'}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-2xl leading-relaxed">
          {ar
            ? 'أكمل البيانات الأساسية أدناه؛ سيتم تسجيل طلبك في نظام الأبرز برقم مرجعي موحد وتحويلك مباشرة إلى WhatsApp لإكمال إرسال التفاصيل.'
            : 'Complete the details below. Your request is logged in ABRAZ with a unique reference number and redirected directly to WhatsApp to finish sending the details.'}
        </p>
      </RevealSection>

      {/* Post-save / WhatsApp Redirect & Honest Return Confirmation */}
      {savedConfirmation ? (
        <RevealSection immediate className="rounded-2xl border border-emerald-200 bg-white p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6 text-emerald-600" />
            </div>
            <div className="space-y-1.5 min-w-0">
              <h2 className="text-xl font-bold text-[#0F294A]">
                {savedConfirmation.redirecting
                  ? ar
                    ? 'تم تسجيل طلبك بنجاح، جارٍ تحويلك إلى WhatsApp لإكمال إرسال التفاصيل'
                    : 'Your request has been saved. Redirecting you to WhatsApp to complete sending the details.'
                  : ar
                  ? 'تم تسجيل طلبك في موقع الأبرز. لإكمال تقديم الطلب، تأكد من إرسال الرسالة داخل WhatsApp'
                  : 'Your request is logged on ABRAZ. To finish submitting, please confirm sending the message inside WhatsApp.'}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {ar
                  ? 'نحن لا نرسل رسائل WhatsApp تلقائياً بالنيابة عنك؛ يرجى الضغط على زر الإرسال داخل محادثة WhatsApp بعد مراجعة نص الطلب.'
                  : 'We do not automatically send WhatsApp messages on your behalf. Please press Send inside the WhatsApp chat after reviewing the message.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-[#FAFBFD] border border-slate-200 text-xs">
            <div>
              <div className="text-slate-500">{ar ? 'رقم الطلب المرجعي' : 'Reference Number'}</div>
              <div className="font-mono font-bold text-sm text-[#0F4C81] mt-0.5 tabular-nums">
                {savedConfirmation.requestNumber}
              </div>
            </div>
            <div>
              <div className="text-slate-500">{ar ? 'الخدمة المطلوبة' : 'Requested Service'}</div>
              <div className="font-bold text-[#0F294A] mt-0.5">{savedConfirmation.serviceNameSnapshot}</div>
            </div>
            {savedConfirmation.relatedReference && (
              <div>
                <div className="text-slate-500">{ar ? 'المرجع المرتبط' : 'Linked Reference'}</div>
                <div className="font-bold text-[#0F294A] mt-0.5">{savedConfirmation.relatedReference}</div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={savedConfirmation.whatsappUrl}
              onClick={() => {
                // Reuses the exact saved order & message without creating a duplicate request
                setSavedConfirmation((prev) => (prev ? { ...prev, redirecting: false } : prev));
              }}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{ar ? 'الانتقال إلى WhatsApp' : 'Open WhatsApp'}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(savedConfirmation.whatsappMessage);
                  showToast(ar ? 'تم نسخ نص الطلب بنجاح.' : 'Message copied to clipboard.', 'success');
                } catch {
                  showToast(ar ? 'تعذر النسخ التلقائي.' : 'Could not copy automatically.', 'error');
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F294A]"
            >
              <Copy className="w-4 h-4 text-[#0F4C81]" />
              <span>{ar ? 'نسخ نص الرسالة' : 'Copy Message'}</span>
            </button>

            <button
              type="button"
              onClick={handleStartNewRequest}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{ar ? 'تقديم طلب جديد' : 'New Request'}</span>
            </button>

            {savedConfirmation.proofUploadToken &&
              (data.paymentMethods || []).some((m) => m.isEnabled) && (
                <button
                  type="button"
                  onClick={() => setShowQrModal(true)}
                  className="px-4 py-3 rounded-xl bg-[#0F294A] text-white text-xs font-semibold"
                >
                  {ar ? 'إرفاق إثبات دفع (ZainCash / SuperQi)' : 'Attach QR Payment Receipt'}
                </button>
              )}
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-500">
              {ar ? 'معاينة الرسالة المُجهزة لـ WhatsApp:' : 'Prepared WhatsApp Message Preview:'}
            </div>
            <pre
              dir="auto"
              className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-700 whitespace-pre-wrap leading-relaxed font-sans max-h-72 overflow-y-auto"
            >
              {savedConfirmation.whatsappMessage}
            </pre>
          </div>

          <PushNotificationsOptIn email={email} showLocationOptIn />
        </RevealSection>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-5">
            {/* Context Banner */}
            {hasContextBanner && (
              <div className="rounded-2xl border border-[#0F4C81]/25 bg-[#F4F8FC] p-4 sm:p-5 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0F4C81]">
                    {getSourceTypeLabel(queryContext.sourceType, lang)} · {getIntentLabel(queryContext.intent, lang)}
                  </div>
                  <div className="text-sm font-bold text-[#0F294A]">
                    {relatedReferenceLabel || resolvedServiceName}
                  </div>
                  <p className="text-xs text-slate-600">
                    {ar
                      ? 'تم ربط هذا المرجع تلقائياً بطلبك ليظهر لفريق الأبرز، ويمكنك تغيير نوع الخدمة بحرية أدناه.'
                      : 'This reference is linked to your request automatically. You can still change the requested service below.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setContextDismissed(true)}
                  className="text-xs font-semibold text-slate-500 hover:text-[#0F294A]"
                >
                  {ar ? 'إخفاء' : 'Hide'}
                </button>
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6 shadow-xs">
              {/* 10 Core Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="req-full-name" className="block text-xs font-semibold text-[#0F294A] mb-1.5">
                    {ar ? '1. الاسم الكامل *' : '1. Full Name *'}
                  </label>
                  <input
                    id="req-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (fieldErrors.fullName) setFieldErrors((p) => ({ ...p, fullName: '' }));
                    }}
                    placeholder={ar ? 'الاسم الثلاثي أو الكامل' : 'Your full name'}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 ${
                      fieldErrors.fullName ? 'border-rose-400' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.fullName && (
                    <p className="mt-1 text-xs text-rose-600 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {fieldErrors.fullName}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="req-company" className="block text-xs font-semibold text-[#0F294A] mb-1.5">
                    {ar ? '2. الشركة / المؤسسة (اختياري)' : '2. Company / Organization (Optional)'}
                  </label>
                  <input
                    id="req-company"
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder={ar ? 'اسم الشركة أو المكتب' : 'Company or office name'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                  />
                </div>

                <div>
                  <label htmlFor="req-phone" className="block text-xs font-semibold text-[#0F294A] mb-1.5">
                    {ar ? '3. رقم الهاتف العراقي *' : '3. Iraqi Phone Number *'}
                  </label>
                  <input
                    id="req-phone"
                    type="tel"
                    inputMode="tel"
                    dir="ltr"
                    required
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (fieldErrors.phone) setFieldErrors((p) => ({ ...p, phone: '' }));
                    }}
                    placeholder="07809858673"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white text-start focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 ${
                      fieldErrors.phone ? 'border-rose-400' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.phone ? (
                    <p className="mt-1 text-xs text-rose-600 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {fieldErrors.phone}
                    </p>
                  ) : (
                    <p className="mt-1 text-[11px] text-slate-400">
                      {ar ? 'يدعم الأرقام العربية والإنجليزية (077 / 078 / 075 / +964).' : 'Supports Arabic & English digits (077 / 078 / 075 / +964).'}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="req-email" className="block text-xs font-semibold text-[#0F294A] mb-1.5">
                    {ar ? '4. البريد الإلكتروني (اختياري)' : '4. Email Address (Optional)'}
                  </label>
                  <input
                    id="req-email"
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
                    }}
                    placeholder="name@company.com"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white text-start focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 ${
                      fieldErrors.email ? 'border-rose-400' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.email && (
                    <p className="mt-1 text-xs text-rose-600 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="req-activity" className="block text-xs font-semibold text-[#0F294A] mb-1.5">
                    {ar ? '5. مجال أو نشاط العمل *' : '5. Business Activity *'}
                  </label>
                  <input
                    id="req-activity"
                    type="text"
                    required
                    value={businessActivity}
                    onChange={(e) => {
                      setBusinessActivity(e.target.value);
                      if (fieldErrors.businessActivity) {
                        setFieldErrors((p) => ({ ...p, businessActivity: '' }));
                      }
                    }}
                    placeholder={ar ? 'مثال: تجارة، مقاولات، عيادة، مكتب محاسبة...' : 'e.g. Retail, Construction, Clinic...'}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 ${
                      fieldErrors.businessActivity ? 'border-rose-400' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.businessActivity && (
                    <p className="mt-1 text-xs text-rose-600 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {fieldErrors.businessActivity}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="req-service" className="block text-xs font-semibold text-[#0F294A] mb-1.5">
                    {ar ? '6. الخدمة المطلوبة *' : '6. Requested Service *'}
                  </label>
                  <select
                    id="req-service"
                    required
                    value={serviceCategory}
                    onChange={(e) => setServiceCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                  >
                    {SERVICE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {ar ? opt.ar : opt.en}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="req-description" className="block text-xs font-semibold text-[#0F294A] mb-1.5">
                  {ar ? '7. وصف الطلب وتفاصيل المشروع *' : '7. Request Description *'}
                </label>
                <textarea
                  id="req-description"
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    if (fieldErrors.description) setFieldErrors((p) => ({ ...p, description: '' }));
                  }}
                  placeholder={
                    ar
                      ? 'اشرح بإيجاز ما الذي تحتاج تنفيذه، أو الهدف الرئيسي من المشروع...'
                      : 'Briefly describe what you need built or achieved...'
                  }
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 ${
                    fieldErrors.description ? 'border-rose-400' : 'border-slate-200'
                  }`}
                />
                {fieldErrors.description && (
                  <p className="mt-1 text-xs text-rose-600 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {fieldErrors.description}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="req-notes" className="block text-xs font-semibold text-[#0F294A] mb-1.5">
                    {ar ? '8. ملاحظات إضافية (اختياري)' : '8. Additional Notes (Optional)'}
                  </label>
                  <textarea
                    id="req-notes"
                    rows={2}
                    value={additionalNotes}
                    onChange={(e) => setAdditionalNotes(e.target.value)}
                    placeholder={ar ? 'أي توقيت مفضل أو ملاحظة مهمة...' : 'Preferred timeline or extra context...'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                  />
                </div>

                <div>
                  <label htmlFor="req-budget" className="block text-xs font-semibold text-[#0F294A] mb-1.5">
                    {ar ? '9. الميزانية المتوقعة (اختياري)' : '9. Expected Budget (Optional)'}
                  </label>
                  <select
                    id="req-budget"
                    value={expectedBudget}
                    onChange={(e) => setExpectedBudget(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                  >
                    {BUDGET_PRESETS.map((b) => (
                      <option key={b.value} value={b.value}>
                        {ar ? b.ar : b.en}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 10. Optional Attachments / Voice / Address */}
              <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowOptionalExtras((v) => !v)}
                  className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold text-[#0F294A]"
                >
                  <span className="inline-flex items-center gap-2">
                    <Paperclip className="w-4 h-4 text-[#0F4C81]" />
                    <span>
                      {ar
                        ? '10. المرفقات والملفات والتسجيل الصوتي والعنوان (اختياري)'
                        : '10. Attachments, Voice Brief & Location (Optional)'}
                    </span>
                    {(uploadedFiles.length > 0 || voiceMessages.length > 0) && (
                      <span className="px-2 py-0.5 rounded-full bg-[#0F4C81]/10 text-[#0F4C81] tabular-nums">
                        {uploadedFiles.length + voiceMessages.length}
                      </span>
                    )}
                  </span>
                  {showOptionalExtras ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>

                {showOptionalExtras && (
                  <div className="p-4 pt-2 border-t border-slate-200 space-y-5 bg-white">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          {ar ? 'المدينة / المحافظة' : 'City / Governorate'}
                        </label>
                        <input
                          type="text"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                        />
                      </div>
                      <SmartAddressField
                        lang={lang}
                        value={addressText}
                        selectedAddress={structuredAddress}
                        onChange={(nextText, nextAddr) => {
                          setAddressText(nextText);
                          setStructuredAddress(nextAddr);
                          if (nextAddr?.city) setCity(nextAddr.city);
                        }}
                      />
                    </div>

                    <MultiFileDropzone
                      lang={lang}
                      files={uploadedFiles}
                      onChange={setUploadedFiles}
                    />

                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-700">
                        {ar ? 'رسالة صوتية مختصرة (اختياري)' : 'Short Voice Note (Optional)'}
                      </div>
                      <VoicePill
                        lang={lang}
                        disabled={uploadingVoice}
                        onRecorded={handleVoiceRecorded}
                      />
                      {voiceMessages.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          {voiceMessages.map((v, idx) => (
                            <div
                              key={v.id}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs"
                            >
                              <span className="truncate">
                                {v.name} ({v.durationSeconds}s · {formatBytes(v.size)})
                              </span>
                              <button
                                type="button"
                                onClick={() => setVoiceMessages((prev) => prev.filter((_, i) => i !== idx))}
                                className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                                aria-label={ar ? 'حذف التسجيل' : 'Remove voice note'}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting || uploadingVoice}
                className="w-full py-3.5 px-6 rounded-xl bg-[#0F294A] hover:bg-[#0F4C81] text-white text-sm font-bold transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>
                  {submitting
                    ? ar
                      ? 'جارٍ تسجيل الطلب...'
                      : 'Saving request...'
                    : ar
                    ? 'تسجيل الطلب والانتقال إلى WhatsApp'
                    : 'Submit Request & Continue to WhatsApp'}
                </span>
              </button>

              <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                {ar
                  ? 'يُحفظ طلبك تلقائياً في سجل الأبرز أولاً، ثم يتم فتح محادثة WhatsApp برسالة جاهزة لتؤكد إرسالها بنفسك.'
                  : 'Your request is saved in ABRAZ first, then WhatsApp opens with a pre-filled message for you to review and send.'}
              </p>
            </div>
          </div>

          {/* Live Summary Sidebar */}
          <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs">
              <div className="space-y-0.5">
                <h2 className="text-sm font-bold text-[#0F294A]">
                  {ar ? 'ملخص الطلب قبل الإرسال' : 'Pre-Submit Summary'}
                </h2>
                <p className="text-[11px] font-medium text-emerald-700">
                  {ar ? 'مسودة محفوظة تلقائياً' : 'Autosaved draft'}
                </p>
              </div>

              <dl className="space-y-2.5 text-xs border-t border-slate-100 pt-3">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">{ar ? 'الخدمة:' : 'Service:'}</dt>
                  <dd className="font-semibold text-[#0F294A] text-end">{resolvedServiceName}</dd>
                </div>
                {relatedReferenceLabel && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">{ar ? 'المرجع:' : 'Reference:'}</dt>
                    <dd className="font-semibold text-[#0F4C81] text-end">{relatedReferenceLabel}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">{ar ? 'الاسم:' : 'Name:'}</dt>
                  <dd className="font-medium text-[#0F294A] text-end">{fullName.trim() || '—'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">{ar ? 'الهاتف:' : 'Phone:'}</dt>
                  <dd dir="ltr" className="font-mono font-medium text-[#0F294A] text-end">
                    {normalizeIraqiPhone(phone) || '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">{ar ? 'الميزانية:' : 'Budget:'}</dt>
                  <dd className="font-medium text-[#0F294A] text-end">{expectedBudget || '—'}</dd>
                </div>
              </dl>

              <div className="pt-3 border-t border-slate-100 space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-500">
                  {ar ? 'معاينة رسالة WhatsApp:' : 'WhatsApp Message Preview:'}
                </div>
                <pre
                  dir="auto"
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-600 whitespace-pre-wrap leading-[1.45] font-sans max-h-72 overflow-y-auto"
                >
                  {previewWhatsAppMessage}
                </pre>
              </div>
            </div>
          </aside>
        </form>
      )}

      {showQrModal && savedConfirmation?.proofUploadToken && (
        <PaymentCheckoutModal
          requestNumber={savedConfirmation.requestNumber}
          proofUploadToken={savedConfirmation.proofUploadToken}
          title={savedConfirmation.serviceNameSnapshot}
          onClose={() => setShowQrModal(false)}
        />
      )}
    </div>
  );
};
