import React, { useMemo, useState } from 'react';
import { Mail, Phone, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { UI_TEXT, t } from '../i18n/translations';
import { BrandMark } from '../components/BrandMark';
import { SocialPlatformIcon } from '../components/SocialPlatformIcon';
import { DynamicFieldsRenderer } from '../components/intake/DynamicFieldsRenderer';
import { UnifiedMessageComposer } from '../components/intake/UnifiedMessageComposer';
import type { FileAttachmentMeta, VoiceMessageAttachment } from '../types/platform';
import {
  MagneticButton,
  RevealSection,
  SpotlightCard,
} from '../components/MotionPrimitives';
import { PushNotificationsOptIn } from '../components/PushNotificationsOptIn';
import { ContactMotionScene } from '../components/motion/ContactMotionScene';
import {
  CUSTOMER_MESSAGES,
  isValidEmailAddress,
  sanitizeCustomerFacingError,
  type WhatsAppRequestParams,
} from '../utils/whatsapp';
import { ContactChannelSelector } from '../components/intake/ContactChannelSelector';

export const ContactPage: React.FC = () => {
  const { lang, data, navigate, showToast, visitorId, consentPrefs, trafficSource, approxLocation } = usePlatform();
  const [form, setForm] = useState({
    fullName: '',
    companyName: '',
    email: '',
    phone: '',
    requestType: 'contact_message' as 'contact_message' | 'partnership' | 'quote_request',
    subject: '',
    message: '',
  });
  const [dynamicDetails, setDynamicDetails] = useState<Record<string, string | string[] | boolean>>({});
  const [attachments, setAttachments] = useState<FileAttachmentMeta[]>([]);
  const [voiceMessages, setVoiceMessages] = useState<VoiceMessageAttachment[]>([]);
  const [sending, setSending] = useState(false);
  const [submitError, setSubmitError] = useState<{ message: string; request: WhatsAppRequestParams } | null>(null);
  const [sentInfo, setSentInfo] = useState<{
    requestNumber?: string;
    email: string;
    request: WhatsAppRequestParams;
  } | null>(null);

  const structuredSummaryText = useMemo(() => {
    const ar = lang === 'ar';
    const lines = [
      ar ? 'ABRAZ+ | رسالة تواصل' : 'ABRAZ+ | Contact Inquiry',
      `${ar ? 'الاسم' : 'Name'}: ${form.fullName || '—'}`,
      form.companyName ? `${ar ? 'المؤسسة' : 'Organization'}: ${form.companyName}` : '',
      `${ar ? 'البريد' : 'Email'}: ${form.email || '—'}`,
      form.phone ? `${ar ? 'الهاتف' : 'Phone'}: ${form.phone}` : '',
      `${ar ? 'نوع الطلب' : 'Type'}: ${form.requestType}`,
      `${ar ? 'الموضوع' : 'Subject'}: ${form.subject || '—'}`,
      ...Object.entries(dynamicDetails)
        .filter(([, v]) => v !== '' && v !== undefined)
        .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`),
      form.message ? `\n${form.message}` : '',
    ].filter(Boolean);
    return lines.join('\n');
  }, [dynamicDetails, form, lang]);

  if (!data) return null;
  const { company } = data;
  const ar = lang === 'ar';

  const visibleSocialLinks = (company.socialLinks || [])
    .filter((s) => s.isVisible !== false && (!s.displayLocations || s.displayLocations.length === 0 || s.displayLocations.includes('contact')))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const submitContact = async (): Promise<boolean> => {
    setSubmitError(null);
    if (!form.fullName.trim() || !form.email.trim() || !form.subject.trim() || (!form.message.trim() && voiceMessages.length === 0)) {
      showToast(CUSTOMER_MESSAGES[lang].validation, 'error');
      return false;
    }
    if (!isValidEmailAddress(form.email)) {
      showToast(CUSTOMER_MESSAGES[lang].invalidEmail, 'error');
      return false;
    }

    const requestTypeLabel =
      form.requestType === 'partnership'
        ? ar ? 'طلب شراكة' : 'Partnership Request'
        : form.requestType === 'quote_request'
        ? ar ? 'طلب عرض سعر' : 'Quote Request'
        : ar ? 'رسالة تواصل' : 'Contact Message';

    const effectiveMessage =
      form.message.trim() ||
      (voiceMessages.length > 0 ? (ar ? '[مرفق رسالة صوتية]' : '[Voice message attached]') : '');

    setSending(true);
    try {
      const res = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          message: effectiveMessage,
          dynamicDetails,
          attachments,
          voiceMessages,
          visitorId,
          analyticsConsent: consentPrefs.analytics,
          trafficSource,
          approxLocation,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        const safeMsg = sanitizeCustomerFacingError(payload?.error, lang, res.status);
        setSubmitError({
          message: safeMsg,
          request: {
            lang,
            whatsappNumber: company.whatsappIntl,
            requestType: requestTypeLabel,
            savedOnPlatform: false,
            customerName: form.fullName,
            phone: form.phone,
            email: form.email,
            organization: form.companyName,
            itemName: form.subject,
            details: effectiveMessage,
            submissionDate: new Date().toISOString().slice(0, 10),
          },
        });
        showToast(safeMsg, 'error');
        return false;
      }
      setSentInfo({
        requestNumber: payload.requestNumber,
        email: form.email,
        request: {
          lang,
          whatsappNumber: company.whatsappIntl,
          requestType: requestTypeLabel,
          referenceNumber: payload.requestNumber,
          savedOnPlatform: true,
          customerName: form.fullName,
          phone: form.phone,
          email: form.email,
          organization: form.companyName,
          itemName: form.subject,
          details: effectiveMessage,
          submissionDate: new Date().toISOString().slice(0, 10),
        },
      });
      setForm({
        fullName: '',
        companyName: '',
        email: '',
        phone: '',
        requestType: 'contact_message',
        subject: '',
        message: '',
      });
      setDynamicDetails({});
      setAttachments([]);
      setVoiceMessages([]);
      showToast(CUSTOMER_MESSAGES[lang].success, 'success');
      return true;
    } catch (err) {
      const safeMsg = sanitizeCustomerFacingError(err, lang);
      setSubmitError({
        message: safeMsg,
        request: {
          lang,
          whatsappNumber: company.whatsappIntl,
          requestType: requestTypeLabel,
          savedOnPlatform: false,
          customerName: form.fullName,
          phone: form.phone,
          email: form.email,
          organization: form.companyName,
          itemName: form.subject,
          details: effectiveMessage,
          submissionDate: new Date().toISOString().slice(0, 10),
        },
      });
      showToast(safeMsg, 'error');
      return false;
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitContact();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
      <RevealSection immediate className="max-w-2xl space-y-3">
        <div className="flex items-center gap-3">
          <BrandMark size="md" framed />
          <span className="text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
            {t(UI_TEXT.nav.contact, lang)}
          </span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-950 dark:text-white">
          {ar ? 'تواصل مع الأبرز' : 'Connect With ABRAZ'}
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300">
          {ar
            ? 'للاستفسارات المؤسسية والشراكات وطلبات العروض، يسعدنا تواصلك عبر القنوات الرسمية أو إرسال رسالة نصية أو صوتية مباشرة.'
            : 'Reach out via our official channels or send a structured message, documents, and voice brief below.'}
        </p>
      </RevealSection>

      {/* Interactive 10s Contact Motion Sequence */}
      <ContactMotionScene />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-6">
          <SpotlightCard immediate className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] space-y-5">
            <h2 className="text-base font-bold text-slate-950 dark:text-white">
              {ar ? 'بيانات التواصل الرسمية' : 'Official Contact Details'}
            </h2>
            <div className="space-y-3 text-sm">
              <a href={`mailto:${company.email}`} className="flex items-center gap-3 text-slate-700 dark:text-slate-300 hover:text-cyan-600 dark:hover:text-cyan-400">
                <Mail className="w-4 h-4 shrink-0 text-cyan-500" />
                <span>{company.email}</span>
              </a>
              <a
                href={`https://wa.me/${company.whatsappIntl.replace(/[^0-9]/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 text-slate-700 dark:text-slate-300 hover:text-cyan-600 dark:hover:text-cyan-400 tabular-nums"
              >
                <Phone className="w-4 h-4 shrink-0 text-cyan-500" />
                <span dir="ltr">{company.phone}</span>
              </a>
            </div>
            <div className="text-xs text-slate-500 space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>{ar ? company.locationAr : company.locationEn}</div>
              <div>{ar ? company.businessHoursAr : company.businessHoursEn}</div>
            </div>
            {visibleSocialLinks.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2">
                {visibleSocialLinks.map((soc) => (
                  <a
                    key={soc.id}
                    href={soc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:border-cyan-500/40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    <SocialPlatformIcon
                      platform={soc.platform}
                      customSvg={soc.customSvg}
                      platforms={data.socialPlatforms}
                      className="w-3.5 h-3.5 text-cyan-500"
                    />
                    <span>{soc.label || soc.platform}</span>
                    <ArrowUpRight className="w-3 h-3 opacity-60" />
                  </a>
                ))}
              </div>
            )}
          </SpotlightCard>

          <RevealSection className="p-6 rounded-2xl bg-[#070B14] border border-slate-800 text-white space-y-3">
            <BrandMark size="sm" tone="dark" framed />
            <h3 className="text-base font-bold">
              {ar ? 'تحتاج تسعير نظام أو خدمة محددة؟' : 'Need a scoped service or system quote?'}
            </h3>
            <p className="text-xs text-slate-300">
              {ar ? 'استخدم نموذج طلب الخدمة الذكي المصمم حسب نوع مشروعك.' : 'Use our adaptive Smart Service Request workflow tailored to your project type.'}
            </p>
            <MagneticButton
              type="button"
              onClick={() => navigate('/request-service')}
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-xs font-semibold"
            >
              {t(UI_TEXT.actions.requestService, lang)}
            </MagneticButton>
          </RevealSection>
        </div>

        <RevealSection immediate className="lg:col-span-7 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322]">
          {sentInfo ? (
            <div className="py-8 text-center space-y-4">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                {ar ? 'شكراً لتواصلك معنا' : 'Message Logged'}
              </h2>
              {sentInfo.requestNumber && (
                <div className="text-xs font-mono text-cyan-600 dark:text-cyan-400 font-bold">
                  {sentInfo.requestNumber}
                </div>
              )}
              <p className="text-sm text-slate-500">
                {CUSTOMER_MESSAGES[lang].success}
              </p>
              <ContactChannelSelector request={sentInfo.request} />
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setSentInfo(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  {ar ? 'إرسال رسالة أخرى' : 'Send Another Message'}
                </button>
              </div>
              <div className="pt-4 text-start">
                <PushNotificationsOptIn email={sentInfo.email} showLocationOptIn={false} />
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="text-lg font-bold text-slate-950 dark:text-white mb-2">
                {ar ? 'أرسل رسالة أو طلب تعاون' : 'Send an Inquiry or Partnership Request'}
              </h2>
              {submitError && (
                <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-xs space-y-3">
                  <div className="font-semibold text-rose-700 dark:text-rose-300">
                    {submitError.message}
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">
                    {ar
                      ? 'لم يتم حفظ الطلب في النظام بعد. يمكنك إرساله مباشرة عبر إحدى القنوات التالية:'
                      : 'Your message was not saved yet. You can send it directly via one of the channels below:'}
                  </div>
                  <ContactChannelSelector request={submitError.request} />
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">{ar ? 'الاسم الكامل *' : 'Full Name *'}</label>
                  <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{ar ? 'البريد الإلكتروني الرسمي *' : 'Official Email *'}</label>
                  <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{ar ? 'الشركة / المؤسسة (اختياري)' : 'Company / Organization'}</label>
                  <input value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{ar ? 'الهاتف / واتساب' : 'Phone / WhatsApp'}</label>
                  <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">{ar ? 'نوع الطلب' : 'Inquiry Type'}</label>
                  <select
                    value={form.requestType}
                    onChange={(e) => setForm({ ...form, requestType: e.target.value as typeof form.requestType })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="contact_message">{ar ? 'طلب تواصل واستفسار' : 'General Contact'}</option>
                    <option value="partnership">{ar ? 'طلب تعاون وشراكة' : 'Partnership / Cooperation'}</option>
                    <option value="quote_request">{ar ? 'طلب عرض سعر' : 'Quotation Request'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{ar ? 'الموضوع *' : 'Subject *'}</label>
                  <input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
                </div>
              </div>

              <DynamicFieldsRenderer
                lang={lang}
                fields={data.dynamicForms?.contact?.fields}
                values={dynamicDetails}
                onChange={(k, v) => setDynamicDetails((prev) => ({ ...prev, [k]: v }))}
              />

              <UnifiedMessageComposer
                lang={lang}
                subject={form.subject || form.requestType}
                notes={form.message}
                onNotesChange={(val) => setForm((p) => ({ ...p, message: val }))}
                attachments={attachments}
                onAttachmentsChange={setAttachments}
                voiceMessages={voiceMessages}
                onVoiceMessagesChange={setVoiceMessages}
                purpose="contact_attachment"
                submitting={sending}
                onSubmitPlatform={submitContact}
                whatsappNumber={company.whatsappIntl}
                officialEmail={company.email}
                structuredSummaryText={structuredSummaryText}
                showToast={showToast}
                notesRequired={voiceMessages.length === 0}
              />
            </form>
          )}
        </RevealSection>
      </div>
    </div>
  );
};

