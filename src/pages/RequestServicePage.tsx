import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Globe,
  Trash2,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT, t } from '../i18n/translations';
import { formatBytes, uploadFile } from '../utils/fileUpload';
import type { FileAttachmentMeta, VoiceMessageAttachment } from '../types/platform';
import { BrandMark } from '../components/BrandMark';
import { MagneticButton, RevealSection } from '../components/MotionPrimitives';
import { PushNotificationsOptIn } from '../components/PushNotificationsOptIn';
import { PaymentCheckoutModal } from '../components/PaymentCheckoutModal';
import { MultiFileDropzone } from '../components/intake/MultiFileDropzone';
import { DynamicFieldsRenderer } from '../components/intake/DynamicFieldsRenderer';
import { VoicePill, type VoiceRecordingResult } from '../components/ui/VoicePill';
import { SlingButton } from '../components/ui/SlingButton';
import { SlideCommit } from '../components/fx/ReactBitsEquivalents';
import {
  CUSTOMER_MESSAGES,
  isValidEmailAddress,
  sanitizeCustomerFacingError,
} from '../utils/whatsapp';
import { ContactChannelSelector } from '../components/intake/ContactChannelSelector';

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

const DETAIL_LABELS: Record<string, string> = {
  businessStage: 'Business Stage',
  urgencyLevel: 'Priority & Urgency',
  websiteType: 'Website Type',
  estimatedPages: 'Estimated Pages',
  languages: 'Required Languages',
  hostingStatus: 'Domain & Hosting',
  hasExistingContent: 'Brand Identity & Content Readiness',
  industry: 'Business Industry',
  usersAndBranches: 'Users & Branches',
  requiredModules: 'Required Modules',
  deploymentModel: 'Deployment Model',
  integrationNeeds: 'Integration Requirements',
  projectSector: 'Project Sector & Type',
  projectStage: 'Project Stage',
  estimatedCapital: 'Estimated Capital',
  studyScope: 'Study Components',
  financialObjective: 'Financial Deliverable Objective',
  coreChallenge: 'Core Challenge / Objective',
  teamSize: 'Team / Organization Size',
  expectedOutcome: 'Expected Operational Impact',
  designScope: 'Design Deliverables',
  targetAudience: 'Target Audience',
  brandDirection: 'Visual Direction & References',
  primaryGoal: 'Primary Business Goal',
  currentChallenges: 'Key Bottlenecks / Challenges',
  targetMarket: 'Target Market / Audience Scope',
  currentTools: 'Current Systems & Tools Used',
  successMetrics: 'Success Criteria',
  decisionTimeline: 'Decision Timeline',
  referralSource: 'How They Found ABRAZ',
  budgetRange: 'Estimated Budget',
  timeline: 'Target Timeline',
  projectNotes: 'Additional Scope & Notes',
};

export const RequestServicePage: React.FC = () => {
  const {
    lang,
    data,
    preselectedService,
    setPreselectedService,
    showToast,
    visitorId,
    consentPrefs,
    trafficSource,
    approxLocation,
  } = usePlatform();
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [savedRecordId, setSavedRecordId] = useState<string | null>(null);
  const [savedOrderMeta, setSavedOrderMeta] = useState<{
    requestNumber: string;
    proofUploadToken?: string;
  } | null>(null);
  const [showQrModal, setShowQrModal] = useState(false);
  const [uploadingVoice, setUploadingVoice] = useState(false);
  const formTopRef = useRef<HTMLDivElement | null>(null);

  const [customer, setCustomer] = useState({
    fullName: '',
    companyName: '',
    phone: '',
    whatsapp: '',
    email: '',
    country: 'Iraq',
    city: 'Baghdad',
    address: '',
    preferredContact: 'whatsapp' as 'whatsapp' | 'email' | 'phone',
    websiteUrl: '',
    instagramUrl: '',
    xUrl: '',
    facebookUrl: '',
    whatsappChannelUrl: '',
    tiktokUrl: '',
    linkedinUrl: '',
  });

  const [serviceCategory, setServiceCategory] = useState<string>(preselectedService || 'websites');
  const [dynamicDetails, setDynamicDetails] = useState<Record<string, string | string[] | boolean>>({});
  const [uploadedFiles, setUploadedFiles] = useState<FileAttachmentMeta[]>([]);
  const [voiceMessages, setVoiceMessages] = useState<VoiceMessageAttachment[]>([]);
  const [privacyConfirmed, setPrivacyConfirmed] = useState(false);
  const [customSummaryOverride, setCustomSummaryOverride] = useState('');

  useEffect(() => {
    if (preselectedService) {
      setServiceCategory(preselectedService);
      setPreselectedService('');
    }
  }, [preselectedService, setPreselectedService]);

  const goToStep = (next: number) => {
    setStep(next);
    formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const setField = (key: string, val: string | string[] | boolean) => {
    setDynamicDetails((prev) => ({ ...prev, [key]: val }));
  };

  const strDetail = (key: string) => {
    const val = dynamicDetails[key];
    return typeof val === 'string' ? val : '';
  };

  const selectedLabel = useMemo(() => {
    const match = SERVICE_OPTIONS.find((o) => o.id === serviceCategory);
    return match ? (lang === 'ar' ? match.ar : match.en) : serviceCategory;
  }, [serviceCategory, lang]);

  const generatedMessage = useMemo(() => {
    if (customSummaryOverride.trim()) return customSummaryOverride;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const digitalLines = [
      customer.websiteUrl ? `Website: ${customer.websiteUrl}` : '',
      customer.instagramUrl ? `Instagram: ${customer.instagramUrl}` : '',
      customer.xUrl ? `X (Twitter): ${customer.xUrl}` : '',
      customer.facebookUrl ? `Facebook: ${customer.facebookUrl}` : '',
      customer.whatsappChannelUrl ? `WhatsApp Channel/Page: ${customer.whatsappChannelUrl}` : '',
      customer.tiktokUrl ? `TikTok: ${customer.tiktokUrl}` : '',
      customer.linkedinUrl ? `LinkedIn: ${customer.linkedinUrl}` : '',
    ].filter(Boolean);

    const fileShareLines = uploadedFiles.map((f) =>
      f.shareUrl ? `- ${f.name}: ${origin}${f.shareUrl}` : `- ${f.name}`
    );
    const voiceShareLines = voiceMessages.map((v) =>
      v.shareUrl ? `- Voice Note (${v.durationSeconds}s): ${origin}${v.shareUrl}` : `- Voice Note (${v.durationSeconds}s)`
    );

    const lines = [
      `ABRAZ+ | Service Inquiry`,
      `Service Category: ${selectedLabel}`,
      `Client Name: ${customer.fullName}`,
      customer.companyName ? `Company / Project: ${customer.companyName}` : '',
      `Phone / WhatsApp: ${customer.phone} / ${customer.whatsapp || customer.phone}`,
      `Email: ${customer.email}`,
      `Location: ${customer.city}, ${customer.country}${customer.address ? ` · ${customer.address}` : ''}`,
      `Preferred Contact: ${customer.preferredContact}`,
      ...(digitalLines.length > 0 ? ['--- Company Website & Digital Channels ---', ...digitalLines] : []),
      `--- Strategic Discovery & Project Scope ---`,
      ...Object.entries(dynamicDetails)
        .filter(([, v]) => (Array.isArray(v) ? v.length > 0 : Boolean(String(v || '').trim())))
        .map(([k, v]) => `${DETAIL_LABELS[k] || k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`),
      ...(fileShareLines.length > 0 ? ['--- Attached Files ---', ...fileShareLines] : []),
      ...(voiceShareLines.length > 0 ? ['--- Voice Briefs ---', ...voiceShareLines] : []),
    ].filter(Boolean);
    return lines.join('\n');
  }, [customSummaryOverride, selectedLabel, customer, dynamicDetails, uploadedFiles, voiceMessages]);

  if (!data) return null;

  const NextIcon = lang === 'ar' ? ArrowLeft : ArrowRight;
  const PrevIcon = lang === 'ar' ? ArrowRight : ArrowLeft;

  const extraAdminFields = (data.dynamicForms?.service_request?.fields || []).filter(
    (f) => !['serviceScope', 'organizationSize', 'preferredReplyChannel'].includes(f.key) || !Object.prototype.hasOwnProperty.call(DETAIL_LABELS, f.key)
  );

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
        lang === 'ar' ? 'تم حفظ الرسالة الصوتية وتوليد رابط آمن.' : 'Voice note saved securely.',
        'success'
      );
    } catch (err) {
      showToast(sanitizeCustomerFacingError(err, lang), 'error');
    } finally {
      setUploadingVoice(false);
    }
  };

  const persistRequest = async (submittedVia: 'whatsapp' | 'email' | 'platform') => {
    if (!customer.fullName || !customer.email || !customer.phone) {
      showToast(CUSTOMER_MESSAGES[lang].validation, 'error');
      return null;
    }
    if (!isValidEmailAddress(customer.email)) {
      showToast(CUSTOMER_MESSAGES[lang].invalidEmail, 'error');
      return null;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/public/service-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitorId,
          customer,
          serviceCategory,
          dynamicDetails,
          attachments: uploadedFiles,
          attachmentUrls: uploadedFiles.map((f) => f.url),
          voiceMessages,
          submittedVia,
          generatedMessage,
          analyticsConsent: consentPrefs.analytics,
          trafficSource,
          approxLocation,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        const safeMsg = sanitizeCustomerFacingError(payload?.error, lang, res.status);
        showToast(safeMsg, 'error');
        return null;
      }
      setSavedRecordId(payload.id);
      if (payload.requestNumber) {
        setSavedOrderMeta({
          requestNumber: payload.requestNumber,
          proofUploadToken: payload.proofUploadToken,
        });
      }

      showToast(CUSTOMER_MESSAGES[lang].success, 'success');
      return payload.id as string;
    } catch (err) {
      showToast(sanitizeCustomerFacingError(err, lang), 'error');
      return null;
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div ref={formTopRef} className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <RevealSection immediate className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex items-center gap-3">
            <BrandMark size="md" framed />
            <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81] dark:text-blue-400">
              {t(UI_TEXT.nav.request, lang)}
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-950 dark:text-white text-balance">
            {lang === 'ar' ? 'بوابة طلب الخدمة الذكية' : 'Adaptive Service Request'}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl">
            {lang === 'ar'
              ? 'تتكيف الحقول والاستفسارات تلقائياً حسب نوع الخدمة وطبيعة عملكم لتجهيز عرض فني ومالي دقيق.'
              : 'Questions adapt dynamically based on your selected service discipline and company stage to prepare a precise technical & financial proposal.'}
          </p>
        </div>
      </RevealSection>

      {/* Step Indicator */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        {[
          { n: 1, ar: 'بيانات العميل والقنوات', en: 'Client & Channels' },
          { n: 2, ar: 'أسئلة النطاق والاحتياج', en: 'Discovery & Scope' },
          { n: 3, ar: 'المرفقات والتأكيد', en: 'Files & Consent' },
          { n: 4, ar: 'المراجعة والإرسال', en: 'Review & Send' },
        ].map((s) => (
          <button
            key={s.n}
            type="button"
            onClick={() => s.n < step && goToStep(s.n)}
            className={`p-3 rounded-xl border text-start transition-colors ${
              step === s.n
                ? 'border-[#0F4C81] dark:border-blue-500 bg-[#0F4C81]/5 dark:bg-blue-500/10 text-slate-950 dark:text-white font-semibold'
                : step > s.n
                ? 'border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 cursor-pointer hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20'
                : 'border-slate-200 dark:border-slate-800 text-slate-400 cursor-default'
            }`}
          >
            <div className="flex items-center justify-between font-mono text-[11px] tabular-nums mb-0.5">
              <span>0{s.n}</span>
              {step > s.n && <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
            </div>
            <div className="truncate">{lang === 'ar' ? s.ar : s.en}</div>
          </button>
        ))}
      </div>

      <RevealSection immediate className="p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-6 shadow-xs">
        {step === 1 && (
          <div className="space-y-5">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              {lang === 'ar' ? 'أولاً: معلومات التواصل الأساسية' : '1. Primary Client Details'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'الاسم الكامل *' : 'Full Name *'}</label>
                <input
                  required
                  type="text"
                  value={customer.fullName}
                  onChange={(e) => setCustomer((p) => ({ ...p, fullName: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  {lang === 'ar' ? 'الشركة / المؤسسة (اختياري)' : 'Company / Organization'}
                </label>
                <input
                  type="text"
                  value={customer.companyName}
                  onChange={(e) => setCustomer((p) => ({ ...p, companyName: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'رقم الهاتف *' : 'Phone Number *'}</label>
                <input
                  required
                  type="tel"
                  value={customer.phone}
                  onChange={(e) => setCustomer((p) => ({ ...p, phone: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'رقم واتساب' : 'WhatsApp Number'}</label>
                <input
                  type="tel"
                  value={customer.whatsapp}
                  onChange={(e) => setCustomer((p) => ({ ...p, whatsapp: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'البريد الإلكتروني *' : 'Email *'}</label>
                <input
                  required
                  type="email"
                  value={customer.email}
                  onChange={(e) => setCustomer((p) => ({ ...p, email: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  {lang === 'ar' ? 'الوسيلة المفضلة للتواصل' : 'Preferred Contact Channel'}
                </label>
                <select
                  value={customer.preferredContact}
                  onChange={(e) =>
                    setCustomer((p) => ({ ...p, preferredContact: e.target.value as 'whatsapp' | 'email' | 'phone' }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                >
                  <option value="whatsapp">WhatsApp</option>
                  <option value="email">Email</option>
                  <option value="phone">{lang === 'ar' ? 'اتصال هاتفي' : 'Phone Call'}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'الدولة' : 'Country'}</label>
                <input
                  type="text"
                  value={customer.country}
                  onChange={(e) => setCustomer((p) => ({ ...p, country: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'المدينة' : 'City'}</label>
                <input
                  type="text"
                  value={customer.city}
                  onChange={(e) => setCustomer((p) => ({ ...p, city: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1">
                  {lang === 'ar' ? 'العنوان (اختياري)' : 'Street Address (Optional)'}
                </label>
                <input
                  type="text"
                  value={customer.address}
                  onChange={(e) => setCustomer((p) => ({ ...p, address: e.target.value }))}
                  placeholder={lang === 'ar' ? 'المحافظة، المنطقة، الشارع أو أقرب نقطة دالة' : 'City, district, street address'}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </div>
            </div>

            {/* Company / Client Website & Social Channels */}
            <div className="pt-5 border-t border-slate-100 dark:border-slate-800 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {lang === 'ar'
                    ? 'الموقع الإلكتروني وحسابات شركتكم أو مشروعكم (اختياري)'
                    : 'Your Company Website & Digital Channels (Optional)'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'ar'
                    ? 'تساعدنا هذه الروابط على دراسة موقعكم وحضوركم الرقمي قبل التواصل وتقديم المقترح.'
                    : 'Sharing your official website and channels helps us review your current digital footprint before our consultation.'}
                </p>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium mb-1">
                  <Globe className="w-3.5 h-3.5 text-[#0F4C81] dark:text-blue-400" />
                  <span>
                    {lang === 'ar'
                      ? 'الموقع الإلكتروني للشركة أو المشروع (إن وُجد)'
                      : 'Company or Project Website (if available)'}
                  </span>
                </label>
                <input
                  type="url"
                  dir="ltr"
                  value={customer.websiteUrl}
                  onChange={(e) => setCustomer((p) => ({ ...p, websiteUrl: e.target.value }))}
                  placeholder="https://example.com"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar'
                      ? 'صفحة شركتكم أو الحساب الخاص بكم على الإنستغرام'
                      : 'Company or Personal Instagram Page'}
                  </label>
                  <input
                    type="text"
                    value={customer.instagramUrl}
                    onChange={(e) => setCustomer((p) => ({ ...p, instagramUrl: e.target.value }))}
                    placeholder="https://instagram.com/..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar' ? 'صفحة منصة إكس (X)' : 'X (Twitter) Page'}
                  </label>
                  <input
                    type="text"
                    value={customer.xUrl}
                    onChange={(e) => setCustomer((p) => ({ ...p, xUrl: e.target.value }))}
                    placeholder="https://x.com/..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar' ? 'صفحة الفيسبوك' : 'Facebook Page'}
                  </label>
                  <input
                    type="text"
                    value={customer.facebookUrl}
                    onChange={(e) => setCustomer((p) => ({ ...p, facebookUrl: e.target.value }))}
                    placeholder="https://facebook.com/..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar' ? 'صفحة أو قناة الواتساب' : 'WhatsApp Page or Channel'}
                  </label>
                  <input
                    type="text"
                    value={customer.whatsappChannelUrl}
                    onChange={(e) => setCustomer((p) => ({ ...p, whatsappChannelUrl: e.target.value }))}
                    placeholder="https://whatsapp.com/channel/..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar' ? 'التيك توك (إن وُجدت)' : 'TikTok (if available)'}
                  </label>
                  <input
                    type="text"
                    value={customer.tiktokUrl}
                    onChange={(e) => setCustomer((p) => ({ ...p, tiktokUrl: e.target.value }))}
                    placeholder="https://tiktok.com/@..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar' ? 'لينكدإن (إن وُجدت)' : 'LinkedIn (if available)'}
                  </label>
                  <input
                    type="text"
                    value={customer.linkedinUrl}
                    onChange={(e) => setCustomer((p) => ({ ...p, linkedinUrl: e.target.value }))}
                    placeholder="https://linkedin.com/company/..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              {lang === 'ar' ? 'ثانياً: أسئلة نطاق الخدمة والتحليل المبدئي' : '2. Service Scope & Strategic Discovery'}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-1">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {lang === 'ar' ? 'تصنيف الخدمة المطلوبة' : 'Service Category'}
                </label>
                <select
                  value={serviceCategory}
                  onChange={(e) => setServiceCategory(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-semibold"
                >
                  {SERVICE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {lang === 'ar' ? opt.ar : opt.en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">
                  {lang === 'ar' ? 'مرحلة المشروع أو الشركة' : 'Business / Project Stage'}
                </label>
                <select
                  value={strDetail('businessStage')}
                  onChange={(e) => setField('businessStage', e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                >
                  <option value="">{lang === 'ar' ? 'اختر المرحلة...' : 'Select stage...'}</option>
                  <option value="Startup / New Idea">{lang === 'ar' ? 'فكرة أو مشروع ناشئ' : 'Startup / New Idea'}</option>
                  <option value="Growing SME">{lang === 'ar' ? 'شركة أو مشروع قائم في مرحلة نمو' : 'Operating SME / Growth Phase'}</option>
                  <option value="Established Enterprise">{lang === 'ar' ? 'مؤسسة كبرى أو متعددة الفروع' : 'Established Enterprise / Multi-branch'}</option>
                  <option value="Individual Initiative">{lang === 'ar' ? 'مبادرة أو عمل فردي' : 'Individual / Independent Project'}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">
                  {lang === 'ar' ? 'درجة الأولوية والاستعجال' : 'Urgency & Priority'}
                </label>
                <select
                  value={strDetail('urgencyLevel')}
                  onChange={(e) => setField('urgencyLevel', e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                >
                  <option value="">{lang === 'ar' ? 'اختر الأولوية...' : 'Select priority...'}</option>
                  <option value="Urgent (Immediate)">{lang === 'ar' ? 'عاجل — نحتاج البدء فوراً' : 'Urgent — Immediate Kickoff'}</option>
                  <option value="Standard (2-4 Weeks)">{lang === 'ar' ? 'قياسي — خلال 2 إلى 4 أسابيع' : 'Standard — Within 2 to 4 Weeks'}</option>
                  <option value="Exploratory / Planning">{lang === 'ar' ? 'استكشافي — مرحلة تخطيط وبحث' : 'Exploratory — Planning Phase'}</option>
                </select>
              </div>
            </div>

            {/* Dynamic Adaptive Fields by Category */}
            {serviceCategory === 'websites' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'نوع الموقع المطلوب' : 'Website Type'}</label>
                  <select
                    value={strDetail('websiteType')}
                    onChange={(e) => setField('websiteType', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    <option value="">{lang === 'ar' ? 'اختر...' : 'Select...'}</option>
                    <option value="Corporate">Corporate / Company</option>
                    <option value="E-Commerce">E-Commerce</option>
                    <option value="Portfolio">Portfolio / Personal</option>
                    <option value="Web Portal">Web Application / Portal</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'عدد الصفحات التقديري' : 'Estimated Pages'}</label>
                  <input
                    type="text"
                    value={strDetail('estimatedPages')}
                    onChange={(e) => setField('estimatedPages', e.target.value)}
                    placeholder="e.g. 5 - 12 pages"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'اللغات المطلوبة' : 'Required Languages'}</label>
                  <input
                    type="text"
                    value={strDetail('languages')}
                    onChange={(e) => setField('languages', e.target.value)}
                    placeholder="Arabic + English"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'الدومين والاستضافة' : 'Domain & Hosting Status'}</label>
                  <input
                    type="text"
                    value={strDetail('hostingStatus')}
                    onChange={(e) => setField('hostingStatus', e.target.value)}
                    placeholder={lang === 'ar' ? 'أمتلك استضافة هوستنجر / أحتاج استشارة' : 'Own Hostinger / Need setup'}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar' ? 'هل تتوفر لديكم الهوية البصرية والمحتوى والصور جاهزة أم تحتاجون إعدادها؟' : 'Do you already have brand assets, copy, and photography ready?'}
                  </label>
                  <input
                    type="text"
                    value={strDetail('hasExistingContent')}
                    onChange={(e) => setField('hasExistingContent', e.target.value)}
                    placeholder={lang === 'ar' ? 'نعم جاهزة / نحتاج إعداد المحتوى والهوية' : 'Ready / Need copywriting & visual identity'}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
              </div>
            )}

            {(serviceCategory === 'erp_systems' || serviceCategory === 'digital') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'طبيعة النشاط التجاري' : 'Business Industry'}</label>
                  <input
                    type="text"
                    value={strDetail('industry')}
                    onChange={(e) => setField('industry', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'عدد المستخدمين والفروع' : 'Users & Branches'}</label>
                  <input
                    type="text"
                    value={strDetail('usersAndBranches')}
                    onChange={(e) => setField('usersAndBranches', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'الوحدات المطلوبة (محاسبة/مخزون/مبيعات/HR)' : 'Required Modules'}</label>
                  <input
                    type="text"
                    value={strDetail('requiredModules')}
                    onChange={(e) => setField('requiredModules', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'تفضيل النشر (سحابي / محلي)' : 'Deployment Model'}</label>
                  <input
                    type="text"
                    value={strDetail('deploymentModel')}
                    onChange={(e) => setField('deploymentModel', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar' ? 'هل يوجد ربط مطلوب مع أنظمة أخرى (نقاط بيع، واتساب، Excel، متجر إلكتروني)؟' : 'Do you need integrations with POS, WhatsApp, accounting, or Excel workflows?'}
                  </label>
                  <input
                    type="text"
                    value={strDetail('integrationNeeds')}
                    onChange={(e) => setField('integrationNeeds', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
              </div>
            )}

            {(serviceCategory === 'feasibility_studies' || serviceCategory === 'financial') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'نوع المشروع الاستثماري' : 'Project Sector & Type'}</label>
                  <input
                    type="text"
                    value={strDetail('projectSector')}
                    onChange={(e) => setField('projectSector', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'مرحلة المشروع' : 'Project Stage'}</label>
                  <select
                    value={strDetail('projectStage')}
                    onChange={(e) => setField('projectStage', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    <option value="">{lang === 'ar' ? 'اختر...' : 'Select...'}</option>
                    <option value="Idea">{lang === 'ar' ? 'فكرة جديدة' : 'Concept / Pre-seed'}</option>
                    <option value="Existing">{lang === 'ar' ? 'مشروع قائم للتوسعة' : 'Existing Venture Expansion'}</option>
                    <option value="Funding">{lang === 'ar' ? 'موجه للتمويل / المستثمرين' : 'Investor / Financing Ready'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'رأس المال المتوقع' : 'Estimated Capital'}</label>
                  <input
                    type="text"
                    value={strDetail('estimatedCapital')}
                    onChange={(e) => setField('estimatedCapital', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'نطاق الدراسة المطلوب' : 'Required Study Components'}</label>
                  <input
                    type="text"
                    value={strDetail('studyScope')}
                    onChange={(e) => setField('studyScope', e.target.value)}
                    placeholder="Market + Financial + Technical"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar' ? 'هل الغرض من المخرج تقديمه لمستثمر/مصرف أم لاتخاذ قرار داخلي؟' : 'Is the deliverable intended for investors/banks or internal executive decision-making?'}
                  </label>
                  <input
                    type="text"
                    value={strDetail('financialObjective')}
                    onChange={(e) => setField('financialObjective', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
              </div>
            )}

            {(serviceCategory === 'consulting' || serviceCategory === 'administrative' || serviceCategory === 'training') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'التحدي الرئيسي أو الهدف' : 'Core Challenge / Objective'}</label>
                  <input
                    type="text"
                    value={strDetail('coreChallenge')}
                    onChange={(e) => setField('coreChallenge', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'حجم الفريق المستهدف' : 'Organization / Team Size'}</label>
                  <input
                    type="text"
                    value={strDetail('teamSize')}
                    onChange={(e) => setField('teamSize', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar' ? 'ما الأثر التشغيلي أو الإداري المرجو تحقيقه بعد التنفيذ أو التدريب؟' : 'What measurable operational or team outcome do you want to achieve?'}
                  </label>
                  <input
                    type="text"
                    value={strDetail('expectedOutcome')}
                    onChange={(e) => setField('expectedOutcome', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
              </div>
            )}

            {serviceCategory === 'design_branding' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'نطاق التصميم المطلوب' : 'Design Deliverables Needed'}</label>
                  <input
                    type="text"
                    value={strDetail('designScope')}
                    onChange={(e) => setField('designScope', e.target.value)}
                    placeholder="Logo, Brand Guidelines, UI/UX"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'الجمهور المستهدف' : 'Target Audience'}</label>
                  <input
                    type="text"
                    value={strDetail('targetAudience')}
                    onChange={(e) => setField('targetAudience', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar' ? 'هل هناك أمثلة أو توجه بصري تفضلونه؟' : 'Any visual style preferences or reference brands?'}
                  </label>
                  <input
                    type="text"
                    value={strDetail('brandDirection')}
                    onChange={(e) => setField('brandDirection', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
              </div>
            )}

            {/* Strategic Discovery Questions for Every Service Requester */}
            <div className="pt-5 border-t border-slate-100 dark:border-slate-800 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {lang === 'ar' ? 'أسئلة التشخيص وفهم الاحتياج' : 'Strategic Project Discovery Questions'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'ar'
                    ? 'إجاباتك تساعد فريق الأبرز على اقتراح الحل الأنسب زمنياً ومالياً دون إضاعة وقتك.'
                    : 'Your answers allow ABRAZ specialists to recommend the right solution scope and investment structure.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar'
                      ? '1. ما الهدف الرئيسي الذي ترغب بتحقيقه من هذه الخدمة؟'
                      : '1. What is the single most important outcome you want from this project?'}
                  </label>
                  <input
                    type="text"
                    value={strDetail('primaryGoal')}
                    onChange={(e) => setField('primaryGoal', e.target.value)}
                    placeholder={lang === 'ar' ? 'مثال: تنظيم الحسابات، زيادة المبيعات، أتمتة الطلبات، إطلاق منصة...' : 'e.g. streamline accounting, scale sales, automate workflows, launch platform'}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar'
                      ? '2. ما أبرز التحديات أو المشاكل الحالية التي تواجهونها وتريدون معالجتها؟'
                      : '2. What current operational or business bottlenecks are you trying to solve?'}
                  </label>
                  <textarea
                    rows={2}
                    value={strDetail('currentChallenges')}
                    onChange={(e) => setField('currentChallenges', e.target.value)}
                    placeholder={lang === 'ar' ? 'اشرح لنا التحديات التي تعيق العمل حالياً...' : 'Describe the pain points slowing down your current operations...'}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar'
                      ? '3. من هم عملاؤكم أو الفئة المستهدفة؟'
                      : '3. Who is your target audience / market scope?'}
                  </label>
                  <input
                    type="text"
                    value={strDetail('targetMarket')}
                    onChange={(e) => setField('targetMarket', e.target.value)}
                    placeholder={lang === 'ar' ? 'شركات B2B / أفراد / بغداد / عموم العراق' : 'B2B, Retail consumers, Iraq, Regional'}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar'
                      ? '4. ما الأنظمة أو الأدوات المستخدمة لديكم حالياً؟'
                      : '4. What systems or tools are you currently using?'}
                  </label>
                  <input
                    type="text"
                    value={strDetail('currentTools')}
                    onChange={(e) => setField('currentTools', e.target.value)}
                    placeholder={lang === 'ar' ? 'Excel، نظام محاسبي، متجر إلكتروني، لا يوجد...' : 'Excel, QuickBooks, Shopify, manual tracking...'}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar'
                      ? '5. كيف ستقيسون نجاح هذا المشروع؟'
                      : '5. How will you measure the success of this engagement?'}
                  </label>
                  <input
                    type="text"
                    value={strDetail('successMetrics')}
                    onChange={(e) => setField('successMetrics', e.target.value)}
                    placeholder={lang === 'ar' ? 'مثال: تقليل الوقت بنسبة 50%، تقارير دقيقة...' : 'e.g. Faster reporting, higher conversion, clear KPIs'}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar' ? '6. متى تتوقعون اتخاذ قرار التنفيذ؟' : '6. Expected Decision Timeline'}
                  </label>
                  <select
                    value={strDetail('decisionTimeline')}
                    onChange={(e) => setField('decisionTimeline', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    <option value="">{lang === 'ar' ? 'اختر...' : 'Select...'}</option>
                    <option value="Immediate">{lang === 'ar' ? 'فوراً خلال هذا الأسبوع' : 'Immediately this week'}</option>
                    <option value="Within 2 Weeks">{lang === 'ar' ? 'خلال أسبوعين' : 'Within 2 weeks'}</option>
                    <option value="Within 1 Month">{lang === 'ar' ? 'خلال شهر' : 'Within 1 month'}</option>
                    <option value="Gathering Quotes">{lang === 'ar' ? 'جمع عروض ومقارنة حالياً' : 'Gathering quotes & benchmarking'}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'الميزانية التقديرية' : 'Estimated Budget Range'}</label>
                  <input
                    type="text"
                    value={strDetail('budgetRange')}
                    onChange={(e) => setField('budgetRange', e.target.value)}
                    placeholder={lang === 'ar' ? 'اختياري (بالدولار أو الدينار)' : 'Optional (USD or IQD)'}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'الجدول الزمني المطلوب للتسليم' : 'Target Delivery Timeline'}</label>
                  <input
                    type="text"
                    value={strDetail('timeline')}
                    onChange={(e) => setField('timeline', e.target.value)}
                    placeholder="e.g. 3 - 6 weeks"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">
                    {lang === 'ar' ? 'كيف تعرّفت على منصة الأبرز؟' : 'How did you hear about ABRAZ?'}
                  </label>
                  <select
                    value={strDetail('referralSource')}
                    onChange={(e) => setField('referralSource', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    <option value="">{lang === 'ar' ? 'اختر (اختياري)...' : 'Select (Optional)...'}</option>
                    <option value="Instagram">Instagram (@iqabraz)</option>
                    <option value="LinkedIn">LinkedIn</option>
                    <option value="Client Referral">{lang === 'ar' ? 'توصية من عميل أو صديق' : 'Referral / Word of Mouth'}</option>
                    <option value="Training Course / Library">{lang === 'ar' ? 'الدورات التدريبية أو المكتبة الرقمية' : 'Courses or Digital Library'}</option>
                    <option value="Search Engine">{lang === 'ar' ? 'بحث Google' : 'Google Search'}</option>
                    <option value="Other">{lang === 'ar' ? 'مصدر آخر' : 'Other'}</option>
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                {lang === 'ar' ? 'تفاصيل وملاحظات إضافية حول المشروع' : 'Additional Project Scope & Notes'}
              </label>
              <textarea
                rows={4}
                value={strDetail('projectNotes')}
                onChange={(e) => setField('projectNotes', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              />
            </div>

            {extraAdminFields.length > 0 && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                  {lang === 'ar' ? 'حقول إضافية مخصصة للطلب' : 'Additional Form Fields'}
                </h3>
                <DynamicFieldsRenderer
                  lang={lang}
                  fields={extraAdminFields}
                  values={dynamicDetails}
                  onChange={setField}
                />
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              {lang === 'ar' ? 'ثالثاً: المرفقات، الرسالة الصوتية، والموافقة' : '3. Reference Files, Voice Brief & Consent'}
            </h2>

            <MultiFileDropzone
              lang={lang}
              files={uploadedFiles}
              onChange={setUploadedFiles}
              purpose="service_attachment"
              isPrivate={true}
              generateShareToken={true}
              showToast={showToast}
              label={
                lang === 'ar'
                  ? 'ملفات المواصفات أو الهوية أو الجداول (حتى 25MB، متعدد)'
                  : 'Supporting Briefs, Spreadsheets, PDFs or Archives (Max 25MB, multi-file)'
              }
            />

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D1322]/80 space-y-3">
              <VoicePill
                lang={lang}
                reactive="mic"
                disabled={uploadingVoice}
                onRecorded={handleVoiceRecorded}
              />
              {uploadingVoice && (
                <div className="text-xs text-cyan-600 dark:text-cyan-400">
                  {lang === 'ar' ? 'جاري رفع التسجيل الصوتي...' : 'Uploading voice brief...'}
                </div>
              )}
              {voiceMessages.length > 0 && (
                <div className="space-y-2">
                  {voiceMessages.map((v, idx) => (
                    <div
                      key={v.id}
                      className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090D18]"
                    >
                      <audio controls src={v.shareUrl || v.url} className="h-8 flex-1 min-w-[180px]" />
                      <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono">
                        <span>{v.durationSeconds}s</span>
                        <span>{formatBytes(v.size)}</span>
                        <button
                          type="button"
                          onClick={() => setVoiceMessages((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 rounded text-rose-500 hover:bg-rose-500/10"
                          aria-label={lang === 'ar' ? 'حذف التسجيل' : 'Delete voice brief'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <SlideCommit
              label={
                lang === 'ar'
                  ? 'اسحب أو اضغط لتأكيد الموافقة على معالجة البيانات'
                  : 'Slide or tap to confirm privacy consent'
              }
              confirmedLabel={
                lang === 'ar'
                  ? 'تم تأكيد الموافقة على معالجة الطلب والخصوصية'
                  : 'Privacy consent confirmed — ready for review'
              }
              confirmed={privacyConfirmed}
              onConfirmChange={setPrivacyConfirmed}
            />
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                {lang === 'ar' ? 'رابعاً: مراجعة ملخص الطلب والإرسال' : '4. Review Summary & Dispatch'}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(generatedMessage);
                      showToast(lang === 'ar' ? 'تم نسخ التقرير الكامل.' : 'Report copied to clipboard.', 'success');
                    } catch {
                      showToast(lang === 'ar' ? 'تعذر النسخ.' : 'Copy failed.', 'error');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Copy className="w-3.5 h-3.5 text-cyan-500" />
                  <span>{lang === 'ar' ? 'نسخ الملخص' : 'Copy Summary'}</span>
                </button>
                {savedRecordId && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'مسجل في النظام' : 'Saved'}</span>
                  </span>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">
                {lang === 'ar' ? 'نص الطلب المنظم (يتضمن روابط المرفقات والصوتيات)' : 'Formatted Brief (includes secure links for files & voice notes)'}
              </label>
              <textarea
                rows={11}
                value={generatedMessage}
                onChange={(e) => setCustomSummaryOverride(e.target.value)}
                dir="auto"
                className="w-full p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs leading-relaxed"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl border border-cyan-500/25 bg-cyan-500/[0.04]">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => persistRequest('platform')}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  {savedRecordId
                    ? lang === 'ar'
                      ? 'تم حفظ الطلب بنجاح'
                      : 'Request Saved'
                    : submitting
                    ? lang === 'ar'
                      ? 'جاري الحفظ...'
                      : 'Saving...'
                    : lang === 'ar'
                    ? 'حفظ الطلب في المنصة'
                    : 'Submit to Platform'}
                </button>
              </div>

              <SlingButton
                size={52}
                disabled={submitting}
                isSubmitting={submitting}
                onSend={async () => {
                  await persistRequest('platform');
                }}
                ariaLabel={lang === 'ar' ? 'إرسال طلب الخدمة' : 'Submit Service Request'}
              />
            </div>

            <ContactChannelSelector
              request={{
                lang,
                whatsappNumber: data.company.whatsappIntl,
                requestType: lang === 'ar' ? 'طلب خدمة' : 'Service Request',
                referenceNumber: savedOrderMeta?.requestNumber,
                savedOnPlatform: Boolean(savedOrderMeta?.requestNumber),
                customerName: customer.fullName,
                phone: customer.phone,
                email: customer.email,
                organization: customer.companyName,
                city: `${customer.city}${customer.country ? `, ${customer.country}` : ''}`,
                itemName: selectedLabel,
                budget: strDetail('budgetRange'),
                timeline: strDetail('timeline') || strDetail('decisionTimeline'),
                additionalRequirements: strDetail('projectNotes'),
                details: generatedMessage,
                submissionDate: new Date().toISOString().slice(0, 10),
              }}
              onSelectChannel={(channel) => {
                if (!savedRecordId) {
                  void persistRequest(channel);
                }
              }}
            />

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {lang === 'ar'
                ? 'ملاحظة: عند اختيار واتساب أو البريد الإلكتروني، يتم تضمين روابط آمنة للمرفقات والتسجيلات الصوتية وفتح تطبيق المراسلة بالملخص المنظم.'
                : 'Note: WhatsApp and Email dispatches include secure tokenized links for uploaded documents and voice notes alongside your structured brief.'}
            </p>

            {savedOrderMeta && (
              <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="text-slate-400">{lang === 'ar' ? 'رقم الطلب الموحد:' : 'Order Reference:'}</div>
                    <div className="font-mono font-bold text-sm text-[#0F4C81] dark:text-blue-400">
                      {savedOrderMeta.requestNumber}
                    </div>
                  </div>
                  {savedOrderMeta.proofUploadToken && (data.paymentMethods || []).some((m) => m.isEnabled) && (
                    <button
                      type="button"
                      onClick={() => setShowQrModal(true)}
                      className="px-4 py-2 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 text-white font-semibold"
                    >
                      {lang === 'ar' ? 'إرفاق إثبات دفع (ZainCash / SuperQi)' : 'Attach QR Transfer Receipt'}
                    </button>
                  )}
                </div>
                <PushNotificationsOptIn email={customer.email} showLocationOptIn />
              </div>
            )}
          </div>
        )}

        {/* Navigation Footer */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => goToStep(Math.max(1, step - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40"
          >
            <PrevIcon className="w-3.5 h-3.5" />
            <span>{t(UI_TEXT.actions.previous, lang)}</span>
          </button>

          {step < 4 && (
            <MagneticButton
              type="button"
              onClick={() => {
                if (step === 1) {
                  if (!customer.fullName.trim() || !customer.email.trim() || !customer.phone.trim()) {
                    showToast(
                      lang === 'ar' ? 'يرجى إدخال الاسم والبريد ورقم الهاتف.' : 'Please enter name, email, and phone.',
                      'error'
                    );
                    return;
                  }
                }
                if (step === 3 && !privacyConfirmed) {
                  showToast(
                    lang === 'ar' ? 'يرجى تأكيد الموافقة على الخصوصية للمتابعة.' : 'Please confirm privacy consent.',
                    'error'
                  );
                  return;
                }
                goToStep(Math.min(4, step + 1));
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#0A0F1A] dark:bg-blue-600 hover:bg-[#0F4C81] text-white text-xs font-semibold"
            >
              <span>{t(UI_TEXT.actions.next, lang)}</span>
              <NextIcon className="w-3.5 h-3.5" />
            </MagneticButton>
          )}
        </div>
      </RevealSection>

      {showQrModal && savedOrderMeta?.proofUploadToken && (
        <PaymentCheckoutModal
          requestNumber={savedOrderMeta.requestNumber}
          proofUploadToken={savedOrderMeta.proofUploadToken}
          title={selectedLabel}
          onClose={() => setShowQrModal(false)}
        />
      )}
    </div>
  );
};
