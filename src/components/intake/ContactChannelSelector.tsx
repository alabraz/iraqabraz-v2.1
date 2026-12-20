import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import {
  ABRAZ_EMAIL,
  buildMailtoUrl,
  buildWhatsAppUrl,
  type WhatsAppRequestParams,
} from '../../utils/whatsapp';

interface ContactChannelSelectorProps {
  request: WhatsAppRequestParams;
  emailAddress?: string;
  onSelectChannel?: (channel: 'whatsapp' | 'email') => void;
  titleAr?: string;
  titleEn?: string;
  noteAr?: string;
  noteEn?: string;
  className?: string;
}

export const ContactChannelSelector: React.FC<ContactChannelSelectorProps> = ({
  request,
  emailAddress,
  onSelectChannel,
  titleAr = 'كيف تفضل إرسال طلبك؟',
  titleEn = 'How would you like to send your request?',
  noteAr = 'فتح واتساب أو البريد الإلكتروني يتيح لك مراجعة الرسالة كاملة وإرسالها مباشرة إلى فريق الأبرز.',
  noteEn = 'Opening WhatsApp or Email lets you review the complete prefilled message before sending it to the ABRAZ team.',
  className = '',
}) => {
  const { lang, theme, data } = usePlatform();
  const ar = lang === 'ar';

  const whatsappUrl = buildWhatsAppUrl({
    ...request,
    lang,
    whatsappNumber: request.whatsappNumber || data?.company?.whatsappIntl,
  });

  const targetEmail = emailAddress || data?.company?.email || ABRAZ_EMAIL;
  const mailtoUrl = buildMailtoUrl(request, targetEmail);

  const brand = data?.brandSettings;
  const logoSrc =
    theme === 'dark'
      ? brand?.darkLogoUrl || data?.company?.logoDarkUrl || brand?.primaryLogoUrl || '/assets/brand/abraz-mark-dark-v2.png'
      : brand?.lightLogoUrl || data?.company?.logoLightUrl || brand?.primaryLogoUrl || '/assets/brand/abraz-mark-light-v2.png';

  return (
    <div
      data-testid="contact-channel-selector"
      className={`rounded-2xl border border-slate-200/80 dark:border-white/12 bg-slate-50/90 dark:bg-[#0D1322]/90 p-5 space-y-4 text-start ${className}`}
    >
      <div className="space-y-1">
        <h3 className="text-sm sm:text-base font-bold text-slate-950 dark:text-white">
          {ar ? titleAr : titleEn}
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          {ar ? noteAr : noteEn}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* WhatsApp Option */}
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="channel-whatsapp-btn"
          onClick={() => onSelectChannel?.('whatsapp')}
          className="group flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#16A34A] hover:bg-[#15803D] text-white shadow-sm transition-all active:scale-[0.99]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-white/18 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
                <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm0 18.17h-.01a8.24 8.24 0 0 1-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.23 8.23 0 0 1-1.26-4.4c0-4.55 3.7-8.25 8.26-8.25 2.21 0 4.28.86 5.84 2.42a8.2 8.2 0 0 1 2.41 5.84c0 4.55-3.7 8.25-8.25 8.25Zm4.53-6.18c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.17.04-.31-.02-.44-.06-.12-.56-1.35-.77-1.85-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.87.85-.87 2.08s.89 2.41 1.02 2.57c.12.17 1.76 2.68 4.26 3.76.6.26 1.06.41 1.42.53.6.19 1.14.16 1.57.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29Z" />
              </svg>
            </span>
            <div className="min-w-0 leading-tight">
              <div className="text-xs sm:text-sm font-bold truncate">
                {ar ? 'إرسال الطلب عبر واتساب' : 'Send via WhatsApp'}
              </div>
              <div className="text-[11px] text-white/85 truncate" dir="ltr">
                07809858673
              </div>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 shrink-0 opacity-85 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
        </a>

        {/* Email Option with Official ABRAZ Logo */}
        <a
          href={mailtoUrl}
          data-testid="channel-email-btn"
          onClick={() => onSelectChannel?.('email')}
          className="group flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#141C2F] hover:border-blue-500/50 text-slate-950 dark:text-white shadow-sm transition-all active:scale-[0.99]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-white/8 flex items-center justify-center shrink-0">
              <img src={logoSrc} alt="" className="w-5 h-5 object-contain" />
            </span>
            <div className="min-w-0 leading-tight">
              <div className="text-xs sm:text-sm font-bold truncate">
                {ar ? 'إرسال الطلب عبر البريد الإلكتروني' : 'Send via Email'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate" dir="ltr">
                {targetEmail}
              </div>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 shrink-0 text-slate-400 group-hover:text-blue-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
        </a>
      </div>
    </div>
  );
};
