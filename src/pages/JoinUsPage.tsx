import React, { useRef, useState } from 'react';
import { CheckCircle2, Check, Upload, ArrowRight, ArrowLeft, Trash2 } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { formatBytes, uploadFile } from '../utils/fileUpload';
import type { FileAttachmentMeta, VoiceMessageAttachment } from '../types/platform';
import { BrandMark } from '../components/BrandMark';
import { MagneticButton, RevealSection } from '../components/MotionPrimitives';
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

const SPECIALIZATIONS = [
  'Administration & Operations',
  'Accounting & Finance',
  'Financial Analysis',
  'Business Development',
  'Project Management',
  'Human Resources',
  'Marketing',
  'Sales',
  'Graphic Design',
  'Branding',
  'UI/UX',
  'Web Development',
  'Mobile Development',
  'Software Engineering',
  'AI & Automation',
  'Data Analysis',
  'Cybersecurity',
  'ERP & Business Systems',
  'Supply Chain',
  'Procurement',
  'Training',
  'Public Relations',
  'Content Creation',
  'Photography',
  'Video Editing',
  'Legal & Compliance',
  'Consulting',
  'Other',
];

const WORK_TYPES = [
  'Full-time',
  'Part-time',
  'Freelance',
  'Project-based',
  'Internship',
  'Consulting',
  'Strategic partnership',
  'Future opportunities',
];

export const JoinUsPage: React.FC = () => {
  const { lang, data, showToast, visitorId, consentPrefs, trafficSource, approxLocation } = usePlatform();
  const [step, setStep] = useState<number>(1);
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [uploadingCv, setUploadingCv] = useState(false);
  const [uploadingVoice, setUploadingVoice] = useState(false);
  const [certFiles, setCertFiles] = useState<FileAttachmentMeta[]>([]);
  const [sampleFiles, setSampleFiles] = useState<FileAttachmentMeta[]>([]);
  const [voiceMessages, setVoiceMessages] = useState<VoiceMessageAttachment[]>([]);
  const [dynamicDetails, setDynamicDetails] = useState<Record<string, string | string[] | boolean>>({});
  const [accuracyConfirmed, setAccuracyConfirmed] = useState(false);
  const topRef = useRef<HTMLDivElement | null>(null);

  const [form, setForm] = useState({
    fullNameAr: '',
    fullNameEn: '',
    email: '',
    phone: '',
    whatsapp: '',
    country: 'Iraq',
    city: '',
    dateOfBirth: '',
    gender: '',
    maritalStatus: '',
    currentJobTitle: '',
    mainSpecialization: '',
    additionalSpecializationsText: '',
    professionalLevel: 'Mid-Senior',
    yearsOfExperience: 2,
    educationSummary: '',
    previousWorkSummary: '',
    skillsText: '',
    certificationsSummary: '',
    bio: '',
    careerGoals: '',
    specializationsSelected: [] as string[],
    workTypes: ['Freelance'] as string[],
    workLocationPreference: 'hybrid' as 'remote' | 'onsite' | 'hybrid',
    availability: 'Immediate / Flexible',
    expectedCompensation: '',
    linkedin: '',
    x: '',
    instagram: '',
    github: '',
    behance: '',
    portfolio: '',
    website: '',
    otherLink: '',
    whyJoin: '',
    valueContribution: '',
    desiredProjects: '',
    differentiator: '',
    professionalGoals: '',
    proudestAchievement: '',
    problemSolvingExample: '',
    teamworkStyle: '',
    toolsAndSoftware: '',
    languagesProficiency: '',
    weeklyHoursAvailable: '',
    referralSource: '',
    cvUrl: '',
    cvFileName: '',
    portfolioUrl: '',
  });

  const steps = [
    { num: 1, ar: 'المعلومات الشخصية', en: 'Personal Info' },
    { num: 2, ar: 'الملف المهني والأدوات', en: 'Profile & Tools' },
    { num: 3, ar: 'التخصصات والطموح', en: 'Skills & Goals' },
    { num: 4, ar: 'أسئلة التقييم والعمل', en: 'Assessment & Work' },
    { num: 5, ar: 'السيرة والروابط', en: 'CV & Links' },
    { num: 6, ar: 'مراجعة البيانات', en: 'Review' },
  ];

  const goToStep = (next: number) => {
    setStep(next);
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toggleItem = (list: string[], val: string, key: 'specializationsSelected' | 'workTypes') => {
    const next = list.includes(val) ? list.filter((i) => i !== val) : [...list, val];
    setForm((prev) => ({ ...prev, [key]: next }));
  };

  const handleCvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCv(true);
    try {
      const saved = await uploadFile(file, {
        endpoint: '/api/public/upload-submission',
        isPrivate: true,
        purpose: 'resume',
        generateShareToken: false,
      });
      setForm((prev) => ({ ...prev, cvUrl: saved.fileUrl, cvFileName: file.name }));
      showToast(lang === 'ar' ? 'تم رفع السيرة الذاتية بأمان.' : 'CV uploaded securely.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed', 'error');
    } finally {
      setUploadingCv(false);
    }
  };

  const handleVoiceIntroRecorded = async (rec: VoiceRecordingResult) => {
    setUploadingVoice(true);
    try {
      const saved = await uploadFile(rec.file, {
        endpoint: '/api/public/upload-submission',
        isPrivate: true,
        purpose: 'voice_message',
        generateShareToken: false,
        maxBytes: 25 * 1024 * 1024,
      });
      const entry: VoiceMessageAttachment = {
        id: `voice-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: rec.filename,
        url: saved.fileUrl,
        mimeType: saved.mimeType || rec.mimeType,
        size: saved.fileSizeBytes || rec.size,
        durationSeconds: rec.durationSeconds,
        createdAt: new Date().toISOString(),
      };
      setVoiceMessages((prev) => [...prev, entry]);
      showToast(lang === 'ar' ? 'تم إرفاق التعريف الصوتي بأمان.' : 'Voice introduction uploaded.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Voice upload failed', 'error');
    } finally {
      setUploadingVoice(false);
    }
  };

  const handleSubmit = async () => {
    if ((!form.fullNameAr.trim() && !form.fullNameEn.trim()) || !form.email.trim() || !form.phone.trim()) {
      showToast(CUSTOMER_MESSAGES[lang].validation, 'error');
      goToStep(1);
      return;
    }
    if (!isValidEmailAddress(form.email)) {
      showToast(CUSTOMER_MESSAGES[lang].invalidEmail, 'error');
      goToStep(1);
      return;
    }
    if (!accuracyConfirmed) {
      showToast(
        lang === 'ar' ? 'يرجى تأكيد دقة المعلومات قبل الإرسال.' : 'Please confirm accuracy using the slider first.',
        'error'
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/public/recruitment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          dynamicDetails,
          visitorId,
          analyticsConsent: consentPrefs.analytics,
          trafficSource,
          approxLocation,
          additionalSpecializations: form.additionalSpecializationsText.split(',').map((s) => s.trim()).filter(Boolean),
          skills: form.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
          links: {
            linkedin: form.linkedin,
            x: form.x,
            instagram: form.instagram,
            github: form.github,
            behance: form.behance,
            portfolio: form.portfolio,
            website: form.website,
            other: form.otherLink,
          },
          answers: {
            whyJoin: form.whyJoin,
            valueContribution: form.valueContribution,
            desiredProjects: form.desiredProjects,
            differentiator: form.differentiator,
            professionalGoals: form.professionalGoals,
            proudestAchievement: form.proudestAchievement,
            problemSolvingExample: form.problemSolvingExample,
            teamworkStyle: form.teamworkStyle,
            toolsAndSoftware: form.toolsAndSoftware,
            languagesProficiency: form.languagesProficiency,
            weeklyHoursAvailable: form.weeklyHoursAvailable,
            referralSource: form.referralSource,
          },
          attachments: {
            cvUrl: form.cvUrl,
            cvFileName: form.cvFileName,
            portfolioUrl: form.portfolioUrl,
            certificatesUrls: certFiles.map((f) => f.url),
            workSampleUrls: sampleFiles.map((f) => f.url),
          },
          voiceMessages,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(sanitizeCustomerFacingError(payload?.error, lang, res.status), 'error');
        return;
      }
      setSubmittedId(payload.requestNumber || payload.id);
      showToast(CUSTOMER_MESSAGES[lang].success, 'success');
    } catch (err) {
      showToast(sanitizeCustomerFacingError(err, lang), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const NextIcon = lang === 'ar' ? ArrowLeft : ArrowRight;
  const PrevIcon = lang === 'ar' ? ArrowRight : ArrowLeft;

  if (submittedId) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-5">
        <BrandMark size="xl" framed className="mx-auto" />
        <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
        <h1 className="text-2xl font-bold text-slate-950 dark:text-white">
          {lang === 'ar' ? 'تم تسجيل طلب انضمامك بنجاح' : 'Your Application Has Been Received'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {CUSTOMER_MESSAGES[lang].success}
        </p>
        <div className="text-xs font-mono text-slate-400">Reference ID: {submittedId}</div>
        <ContactChannelSelector
          request={{
            lang,
            whatsappNumber: data?.company?.whatsappIntl,
            requestType: lang === 'ar' ? 'طلب انضمام للفريق' : 'Team Application',
            referenceNumber: submittedId,
            savedOnPlatform: true,
            customerName: form.fullNameAr || form.fullNameEn,
            phone: form.phone,
            email: form.email,
            city: form.city,
            itemName: form.mainSpecialization,
            selections: [
              { label: lang === 'ar' ? 'سنوات الخبرة' : 'Experience', value: String(form.yearsOfExperience || '') },
              { label: lang === 'ar' ? 'نمط العمل' : 'Work Mode', value: form.workLocationPreference || '' },
            ],
            details: form.whyJoin,
            submissionDate: new Date().toISOString().slice(0, 10),
          }}
        />
      </div>
    );
  }

  return (
    <div ref={topRef} className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <RevealSection immediate className="space-y-4">
        <div className="flex items-center gap-3">
          <BrandMark size="md" framed />
          <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81] dark:text-blue-400">
            {lang === 'ar' ? 'الانضمام إلى فريق الأبرز' : 'Join ABRAZ'}
          </span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-950 dark:text-white text-balance">
          {lang === 'ar' ? 'شاركنا بناء الحلول وصناعة القيمة' : 'Build Value With the ABRAZ Network'}
        </h1>
        <blockquote className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
          {lang === 'ar'
            ? '"في الأبرز، لا نبحث فقط عن موظفين، بل عن عقول وأشخاص قادرين على صناعة قيمة، تطوير الأفكار، وبناء حلول تحدث فرقاً. إذا كنت ترى أن لديك ما تضيفه، فإن الباب مفتوح."'
            : '"We are not simply looking for employees. We are looking for talented minds, ambitious individuals, and professionals who can create value, develop ideas, and build solutions that make a difference. If you believe you have something meaningful to contribute, our door is open."'}
        </blockquote>
      </RevealSection>

      {/* Step Progress Indicator */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
        {steps.map((s) => (
          <button
            key={s.num}
            type="button"
            onClick={() => goToStep(s.num)}
            className={`p-2.5 rounded-lg border text-start transition-colors ${
              step === s.num
                ? 'border-[#0F4C81] dark:border-blue-500 bg-[#0F4C81]/5 dark:bg-blue-500/10'
                : step > s.num
                ? 'border-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-950/20'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726]'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 tabular-nums">
              <span>0{s.num}</span>
              {step > s.num && <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />}
            </div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {lang === 'ar' ? s.ar : s.en}
            </div>
          </button>
        ))}
      </div>

      {/* Form Card */}
      <RevealSection immediate className="p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] space-y-6 shadow-xs">
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              {lang === 'ar' ? '1. المعلومات الشخصية والتواصل' : '1. Personal & Contact Details'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'الاسم الكامل (عربي)' : 'Full Name (Arabic)'}</label>
                <input value={form.fullNameAr} onChange={(e) => setForm({ ...form, fullNameAr: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'الاسم الكامل (إنجليزي) *' : 'Full Name (English) *'}</label>
                <input value={form.fullNameEn} onChange={(e) => setForm({ ...form, fullNameEn: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'البريد الإلكتروني *' : 'Email *'}</label>
                <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'رقم الهاتف *' : 'Phone *'}</label>
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'واتساب' : 'WhatsApp'}</label>
                <input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'الدولة' : 'Country'}</label>
                  <input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'المدينة' : 'City'}</label>
                  <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'الحالة الاجتماعية' : 'Marital Status'}</label>
                <select
                  value={form.maritalStatus}
                  onChange={(e) => setForm({ ...form, maritalStatus: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111726]"
                >
                  <option value="">{lang === 'ar' ? 'اختر الحالة الاجتماعية...' : 'Select marital status...'}</option>
                  <option value="Single">{lang === 'ar' ? 'أعزب / عزباء' : 'Single'}</option>
                  <option value="Married">{lang === 'ar' ? 'متزوج / متزوجة' : 'Married'}</option>
                  <option value="Prefer not to say">{lang === 'ar' ? 'أفضل عدم التحديد' : 'Prefer not to say'}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">
                  {lang === 'ar' ? 'اللغات ومستوى الإتقان' : 'Languages & Proficiency'}
                </label>
                <input
                  value={form.languagesProficiency}
                  onChange={(e) => setForm({ ...form, languagesProficiency: e.target.value })}
                  placeholder={lang === 'ar' ? 'العربية (أم)، الإنجليزية (متقدم)...' : 'Arabic (Native), English (Fluent)...'}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1.5">
                  {lang === 'ar' ? 'كيف تعرّفت على شبكة الأبرز؟' : 'How did you hear about ABRAZ?'}
                </label>
                <select
                  value={form.referralSource}
                  onChange={(e) => setForm({ ...form, referralSource: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111726]"
                >
                  <option value="">{lang === 'ar' ? 'اختر...' : 'Select...'}</option>
                  <option value="LinkedIn">LinkedIn</option>
                  <option value="Instagram">Instagram</option>
                  <option value="Team Member Referral">{lang === 'ar' ? 'توصية من أحد أعضاء الفريق' : 'Team Member Referral'}</option>
                  <option value="Website / Search">{lang === 'ar' ? 'الموقع الرسمي أو محرك بحث' : 'Website / Search'}</option>
                  <option value="Courses / Library">{lang === 'ar' ? 'الدورات أو المكتبة الرقمية' : 'Courses or Library'}</option>
                  <option value="Other">{lang === 'ar' ? 'أخرى' : 'Other'}</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              {lang === 'ar' ? '2. الخلفية المهنية والأدوات العملية' : '2. Professional Background & Tools'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'المسمى الوظيفي الحالي' : 'Current Job Title'}</label>
                <input value={form.currentJobTitle} onChange={(e) => setForm({ ...form, currentJobTitle: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'التخصص الرئيسي' : 'Main Specialization'}</label>
                <input value={form.mainSpecialization} onChange={(e) => setForm({ ...form, mainSpecialization: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'المستوى المهني' : 'Professional Level'}</label>
                <select value={form.professionalLevel} onChange={(e) => setForm({ ...form, professionalLevel: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111726]">
                  <option value="Junior">Junior / Entry</option>
                  <option value="Mid-Senior">Mid-Level / Specialist</option>
                  <option value="Senior">Senior / Lead</option>
                  <option value="Consultant">Executive / Consultant</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'سنوات الخبرة' : 'Years of Experience'}</label>
                <input type="number" min={0} max={50} value={form.yearsOfExperience} onChange={(e) => setForm({ ...form, yearsOfExperience: Number(e.target.value) })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent tabular-nums" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'التعليم والمؤهل الأكاديمي' : 'Education & Degree'}</label>
                <input value={form.educationSummary} onChange={(e) => setForm({ ...form, educationSummary: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'الشهادات المهنية والدورات المعتمدة' : 'Certifications & Licenses'}</label>
                <input value={form.certificationsSummary} onChange={(e) => setForm({ ...form, certificationsSummary: e.target.value })} placeholder="PMP, CPA, CMA, AWS..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1.5">
                  {lang === 'ar' ? 'ما أهم البرامج والأدوات والأنظمة التي تتقن العمل عليها؟' : 'Which software tools, systems, or frameworks do you use daily?'}
                </label>
                <input
                  value={form.toolsAndSoftware}
                  onChange={(e) => setForm({ ...form, toolsAndSoftware: e.target.value })}
                  placeholder={lang === 'ar' ? 'مثل: Excel متقدم، Power BI، Odoo، Figma، React، Notion...' : 'e.g. Advanced Excel, Power BI, Odoo, Figma, React, Notion'}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'نبذة مهنية موجزة' : 'Professional Biography'}</label>
                <textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1.5">
                  {lang === 'ar' ? 'الأعمال والمشاريع السابقة (اذكر أبرز ما عملت عليه)' : 'Previous Work & Key Projects Summary'}
                </label>
                <textarea
                  rows={3}
                  value={form.previousWorkSummary}
                  onChange={(e) => setForm({ ...form, previousWorkSummary: e.target.value })}
                  placeholder={lang === 'ar' ? 'اذكر المشاريع، الأنظمة، الدراسات، أو المهام التي أنجزتها سابقاً...' : 'Summarize previous companies, systems, deliverables, or client projects...'}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              {lang === 'ar' ? '3. التخصصات والمهارات والأهداف' : '3. Specializations, Skills & Direction'}
            </h2>
            <div>
              <label className="block text-xs font-semibold mb-3">
                {lang === 'ar' ? 'اختر مجالات التخصص (متعدد)' : 'Select Specializations (Multiple)'}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {SPECIALIZATIONS.map((spec) => (
                  <label key={spec} className="flex items-center gap-2 text-xs p-2 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer hover:border-[#0F4C81]/60 transition-colors">
                    <input
                      type="checkbox"
                      checked={form.specializationsSelected.includes(spec)}
                      onChange={() => toggleItem(form.specializationsSelected, spec, 'specializationsSelected')}
                    />
                    <span className="truncate">{spec}</span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5">
                {lang === 'ar' ? 'المهارات الرئيسية (مفصولة بفاصلة)' : 'Core Skills (comma-separated)'}
              </label>
              <input value={form.skillsText} onChange={(e) => setForm({ ...form, skillsText: e.target.value })} placeholder="Financial Modeling, Excel, React, Project Management" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1.5">
                  {lang === 'ar' ? 'ما نوع المشاريع التي تستمتع بالعمل عليها أكثر؟' : 'What types of projects do you enjoy working on most?'}
                </label>
                <textarea
                  rows={3}
                  value={form.desiredProjects}
                  onChange={(e) => setForm({ ...form, desiredProjects: e.target.value })}
                  placeholder={lang === 'ar' ? 'مشاريع التحول الرقمي، إعادة الهيكلة، بناء أنظمة...' : 'Digital transformation, feasibility studies, ERP systems...'}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">
                  {lang === 'ar' ? 'ما أهدافك المهنية خلال السنتين القادمتين؟' : 'What are your professional goals for the next 2 years?'}
                </label>
                <textarea
                  rows={3}
                  value={form.professionalGoals}
                  onChange={(e) => setForm({ ...form, professionalGoals: e.target.value })}
                  placeholder={lang === 'ar' ? 'القيادة التخصصية، بناء مشاريع استراتيجية، التطوير...' : 'Leading projects, expanding technical/advisory impact...'}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              {lang === 'ar' ? '4. تفضيلات التعاون وأسئلة التقييم المهني' : '4. Collaboration & Candidate Assessment'}
            </h2>
            <div>
              <label className="block text-xs font-semibold mb-2">{lang === 'ar' ? 'صيغة التعاون المفضلة' : 'Collaboration Types'}</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {WORK_TYPES.map((wt) => (
                  <label key={wt} className="flex items-center gap-2 text-xs p-2 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer hover:border-[#0F4C81]/60 transition-colors">
                    <input
                      type="checkbox"
                      checked={form.workTypes.includes(wt)}
                      onChange={() => toggleItem(form.workTypes, wt, 'workTypes')}
                    />
                    <span>{wt}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'موقع العمل' : 'Work Mode'}</label>
                <select value={form.workLocationPreference} onChange={(e) => setForm({ ...form, workLocationPreference: e.target.value as 'remote' | 'onsite' | 'hybrid' })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111726]">
                  <option value="remote">Remote</option>
                  <option value="onsite">Onsite</option>
                  <option value="hybrid">Hybrid</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'وقت التفرغ والبدء' : 'Availability'}</label>
                <input value={form.availability} onChange={(e) => setForm({ ...form, availability: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'الساعات المتاحة أسبوعياً' : 'Weekly Hours Available'}</label>
                <input
                  value={form.weeklyHoursAvailable}
                  onChange={(e) => setForm({ ...form, weeklyHoursAvailable: e.target.value })}
                  placeholder={lang === 'ar' ? 'مثلاً: 15 - 40 ساعة' : 'e.g. 15 - 40 hrs/week'}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? 'التعويض المتوقع (اختياري)' : 'Expected Compensation'}</label>
                <input value={form.expectedCompensation} onChange={(e) => setForm({ ...form, expectedCompensation: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {lang === 'ar' ? 'أسئلة المقابلة المبدئية' : 'Initial Assessment Questions'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'ar'
                    ? 'تساعدنا إجاباتك الصريحة على تقييم طريقة تفكيرك وإيجاد المساحة الأنسب لك داخل الأبرز.'
                    : 'Thoughtful answers help our leadership understand your mindset and match you with meaningful engagements.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? '1. لماذا ترغب بالانضمام إلى الأبرز؟' : '1. Why do you want to join ABRAZ?'}</label>
                  <textarea rows={2} value={form.whyJoin} onChange={(e) => setForm({ ...form, whyJoin: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">{lang === 'ar' ? '2. ما القيمة العملية التي يمكنك إضافتها؟' : '2. What practical value can you contribute?'}</label>
                  <textarea rows={2} value={form.valueContribution} onChange={(e) => setForm({ ...form, valueContribution: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">
                    {lang === 'ar' ? '3. ما الذي يميز أسلوب عملك وخبرتك عن غيرك؟' : '3. What differentiates your work ethic & expertise?'}
                  </label>
                  <textarea rows={2} value={form.differentiator} onChange={(e) => setForm({ ...form, differentiator: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">
                    {lang === 'ar' ? '4. ما أبرز إنجاز أو مشروع تفتخر به وما كانت نتيجته؟' : '4. What is your proudest professional achievement & result?'}
                  </label>
                  <textarea rows={2} value={form.proudestAchievement} onChange={(e) => setForm({ ...form, proudestAchievement: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">
                    {lang === 'ar' ? '5. صف تحدياً عملياً صعباً واجهته وكيف حللته؟' : '5. Describe a complex problem you faced and how you solved it'}
                  </label>
                  <textarea rows={2} value={form.problemSolvingExample} onChange={(e) => setForm({ ...form, problemSolvingExample: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">
                    {lang === 'ar' ? '6. كيف تتعامل مع العمل الجماعي وضغط المواعيد؟' : '6. How do you handle team collaboration & tight deadlines?'}
                  </label>
                  <textarea rows={2} value={form.teamworkStyle} onChange={(e) => setForm({ ...form, teamworkStyle: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
              </div>

              {(data?.dynamicForms?.join_us?.fields?.length ?? 0) > 0 && (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <DynamicFieldsRenderer
                    lang={lang}
                    fields={data?.dynamicForms?.join_us?.fields}
                    values={dynamicDetails}
                    onChange={(k, v) => setDynamicDetails((prev) => ({ ...prev, [k]: v }))}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-5">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              {lang === 'ar' ? '5. الروابط المهنية والسيرة الذاتية والمرفقات' : '5. Professional Links, CV & Attachments'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1.5">LinkedIn URL</label>
                <input value={form.linkedin} onChange={(e) => setForm({ ...form, linkedin: e.target.value })} placeholder="https://www.linkedin.com/in/..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">
                  {lang === 'ar' ? 'صفحة الانستا (Instagram)' : 'Instagram Profile URL / @handle'}
                </label>
                <input value={form.instagram} onChange={(e) => setForm({ ...form, instagram: e.target.value })} placeholder="https://instagram.com/..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">
                  {lang === 'ar' ? 'صفحة GitHub (إن وجدت)' : 'GitHub Profile URL (if available)'}
                </label>
                <input value={form.github} onChange={(e) => setForm({ ...form, github: e.target.value })} placeholder="https://github.com/..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">
                  {lang === 'ar' ? 'معرض الأعمال / Behance' : 'Portfolio / Behance URL'}
                </label>
                <input value={form.portfolio} onChange={(e) => setForm({ ...form, portfolio: e.target.value })} placeholder="https://..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">
                  {lang === 'ar' ? 'الموقع الإلكتروني الشخصي (إن وجد)' : 'Personal Website (if available)'}
                </label>
                <input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">
                  {lang === 'ar' ? 'حساب منصة X (إن وجد)' : 'X Profile (if available)'}
                </label>
                <input value={form.x} onChange={(e) => setForm({ ...form, x: e.target.value })} placeholder="https://x.com/..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
              </div>
            </div>

            <div className="p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3">
              <Upload className="w-6 h-6 mx-auto text-cyan-500" />
              <div className="text-sm font-medium text-slate-900 dark:text-white">
                {lang === 'ar' ? 'رفع السيرة الذاتية (PDF / DOCX — بحد أقصى 25MB، تُحفظ بسرية للإدارة فقط)' : 'Upload CV (PDF / DOCX — Max 25MB, stored privately)'}
              </div>
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingCv ? (lang === 'ar' ? 'جاري الرفع...' : 'Uploading...') : lang === 'ar' ? 'اختيار ملف السيرة الذاتية' : 'Select CV File'}</span>
                <input type="file" accept=".pdf,.doc,.docx" onChange={handleCvUpload} className="hidden" />
              </label>
              {form.cvFileName && (
                <div className="text-xs font-semibold text-emerald-500">
                  ✓ {form.cvFileName}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <MultiFileDropzone
                lang={lang}
                files={certFiles}
                onChange={setCertFiles}
                purpose="resume"
                isPrivate={true}
                generateShareToken={false}
                maxFiles={5}
                showToast={showToast}
                label={lang === 'ar' ? 'الشهادات المعتمدة (اختياري، خاص)' : 'Certificates (Optional, Private)'}
              />
              <MultiFileDropzone
                lang={lang}
                files={sampleFiles}
                onChange={setSampleFiles}
                purpose="resume"
                isPrivate={true}
                generateShareToken={false}
                maxFiles={5}
                showToast={showToast}
                label={lang === 'ar' ? 'نماذج أعمال سابقة (اختياري، خاص)' : 'Work Samples (Optional, Private)'}
              />
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D1322]/80 space-y-3">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {lang === 'ar' ? 'تعريف صوتي مختصر (اختياري — يُحفظ بسرية لفريق التوظيف)' : 'Optional Voice Introduction (Private for HR Review)'}
              </div>
              <VoicePill
                lang={lang}
                reactive="mic"
                disabled={uploadingVoice}
                onRecorded={handleVoiceIntroRecorded}
              />
              {voiceMessages.map((v, idx) => (
                <div
                  key={v.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090D18]"
                >
                  <audio controls src={v.url} className="h-8 flex-1 min-w-[180px]" />
                  <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono">
                    <span>{v.durationSeconds}s</span>
                    <span>{formatBytes(v.size)}</span>
                    <button
                      type="button"
                      onClick={() => setVoiceMessages((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1 rounded text-rose-500 hover:bg-rose-500/10"
                      aria-label={lang === 'ar' ? 'حذف التسجيل' : 'Delete recording'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4 text-sm">
            <h2 className="font-bold text-slate-950 dark:text-white">
              {lang === 'ar' ? '6. مراجعة الطلب قبل الإرسال' : '6. Review Application Summary'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-xs">
              <div><span className="text-slate-400">{lang === 'ar' ? 'الاسم:' : 'Name:'}</span> {form.fullNameEn || form.fullNameAr}</div>
              <div><span className="text-slate-400">{lang === 'ar' ? 'البريد:' : 'Email:'}</span> {form.email}</div>
              <div><span className="text-slate-400">{lang === 'ar' ? 'الهاتف:' : 'Phone:'}</span> {form.phone}</div>
              <div><span className="text-slate-400">{lang === 'ar' ? 'الموقع:' : 'Location:'}</span> {[form.city, form.country].filter(Boolean).join(', ')}</div>
              <div><span className="text-slate-400">{lang === 'ar' ? 'التخصص:' : 'Specialization:'}</span> {form.mainSpecialization || '—'}</div>
              <div><span className="text-slate-400">{lang === 'ar' ? 'اللغات:' : 'Languages:'}</span> {form.languagesProficiency || '—'}</div>
              <div><span className="text-slate-400">{lang === 'ar' ? 'الساعات الأسبوعية:' : 'Weekly Hours:'}</span> {form.weeklyHoursAvailable || '—'}</div>
              <div><span className="text-slate-400">{lang === 'ar' ? 'السيرة الذاتية:' : 'CV Attached:'}</span> {form.cvFileName || (lang === 'ar' ? 'لا يوجد' : 'None')}</div>
              <div><span className="text-slate-400">{lang === 'ar' ? 'الشهادات ونماذج الأعمال:' : 'Certificates & Samples:'}</span> {certFiles.length + sampleFiles.length}</div>
              <div><span className="text-slate-400">{lang === 'ar' ? 'تسجيلات صوتية:' : 'Voice Intros:'}</span> {voiceMessages.length}</div>
              <div className="sm:col-span-2"><span className="text-slate-400">{lang === 'ar' ? 'المجالات:' : 'Selected Areas:'}</span> {form.specializationsSelected.join(', ') || '—'}</div>
              <div className="sm:col-span-2"><span className="text-slate-400">{lang === 'ar' ? 'الأدوات والبرامج:' : 'Tools & Software:'}</span> {form.toolsAndSoftware || '—'}</div>
              <div className="sm:col-span-2"><span className="text-slate-400">{lang === 'ar' ? 'الأعمال السابقة:' : 'Previous Work:'}</span> {form.previousWorkSummary || '—'}</div>
              {form.whyJoin && <div className="sm:col-span-2"><span className="text-slate-400">{lang === 'ar' ? 'سبب الانضمام:' : 'Why Join ABRAZ:'}</span> {form.whyJoin}</div>}
              {form.proudestAchievement && <div className="sm:col-span-2"><span className="text-slate-400">{lang === 'ar' ? 'أبرز إنجاز:' : 'Proudest Achievement:'}</span> {form.proudestAchievement}</div>}
            </div>

            <SlideCommit
              label={
                lang === 'ar'
                  ? 'اسحب أو اضغط لتأكيد صحة ودقة جميع البيانات المرفقة'
                  : 'Slide or tap to confirm accuracy of all submitted details'
              }
              confirmedLabel={
                lang === 'ar'
                  ? 'تم تأكيد صحة البيانات — جاهز لإرسال طلب الانضمام'
                  : 'Accuracy confirmed — ready to submit application'
              }
              confirmed={accuracyConfirmed}
              onConfirmChange={setAccuracyConfirmed}
            />
          </div>
        )}

        {/* Navigation Controls */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => goToStep(Math.max(1, step - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40"
          >
            <PrevIcon className="w-4 h-4" />
            <span>{lang === 'ar' ? 'السابق' : 'Previous'}</span>
          </button>

          {step < 6 ? (
            <MagneticButton
              type="button"
              onClick={() => {
                if (step === 1 && ((!form.fullNameAr.trim() && !form.fullNameEn.trim()) || !form.email.trim() || !form.phone.trim())) {
                  showToast(lang === 'ar' ? 'يرجى إدخال الاسم والبريد ورقم الهاتف.' : 'Please enter your name, email, and phone.', 'error');
                  return;
                }
                goToStep(Math.min(6, step + 1));
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#0A0F1A] dark:bg-cyan-600 hover:bg-[#0F4C81] text-white text-xs font-semibold"
            >
              <span>{lang === 'ar' ? 'التالي' : 'Next Step'}</span>
              <NextIcon className="w-4 h-4" />
            </MagneticButton>
          ) : (
            <div className="flex items-center gap-3">
              <MagneticButton
                type="button"
                disabled={submitting || !accuracyConfirmed}
                onClick={handleSubmit}
                className="px-6 py-2.5 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-semibold disabled:opacity-50"
              >
                {submitting ? (lang === 'ar' ? 'جاري الإرسال...' : 'Submitting...') : (lang === 'ar' ? 'تأكيد وإرسال الطلب' : 'Submit Application')}
              </MagneticButton>
              <SlingButton
                size={48}
                disabled={submitting || !accuracyConfirmed}
                isSubmitting={submitting}
                onSend={handleSubmit}
                ariaLabel={lang === 'ar' ? 'إرسال طلب الانضمام' : 'Submit Application'}
              />
            </div>
          )}
        </div>
      </RevealSection>
    </div>
  );
};
