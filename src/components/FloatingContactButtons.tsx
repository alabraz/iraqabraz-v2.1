import React from 'react';
import { usePlatform } from '../context/PlatformContext';
import { ABRAZ_EMAIL, ABRAZ_WHATSAPP_INTL, buildSimpleWhatsAppUrl } from '../utils/whatsapp';

export const FloatingContactButtons: React.FC = () => {
  const { lang, theme, data } = usePlatform();
  const ar = lang === 'ar';

  const whatsappHref = buildSimpleWhatsAppUrl(
    data?.company?.whatsappIntl || ABRAZ_WHATSAPP_INTL,
    ar
      ? 'مرحباً فريق الأبرز (ABRAZ)، أرغب بالتواصل معكم والاستفسار عن خدماتكم.'
      : 'Hello ABRAZ team, I would like to get in touch and inquire about your services.'
  );
  const emailAddress = data?.company?.email || ABRAZ_EMAIL;
  const mailHref = `mailto:${emailAddress}?subject=${encodeURIComponent(
    ar ? 'استفسار عبر موقع الأبرز' : 'Inquiry via ABRAZ Website'
  )}`;

  const brand = data?.brandSettings;
  const logoSrc =
    theme === 'dark'
      ? brand?.darkLogoUrl || data?.company?.logoDarkUrl || brand?.primaryLogoUrl || '/assets/brand/abraz-mark-dark-v2.png'
      : brand?.lightLogoUrl || data?.company?.logoLightUrl || brand?.primaryLogoUrl || '/assets/brand/abraz-mark-light-v2.png';

  const whatsappTooltip = ar ? 'تواصل معنا عبر واتساب' : 'Chat on WhatsApp';
  const emailTooltip = ar ? 'راسلنا عبر البريد الإلكتروني' : 'Email Us';

  return (
    <div
      data-testid="floating-contact-buttons"
      className="print:hidden fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] lg:bottom-5 start-3 lg:start-5 z-40 flex flex-col gap-2 lg:gap-3"
    >
      {/* Floating Email Button with Official ABRAZ Logo */}
      <a
        href={mailHref}
        aria-label={emailTooltip}
        data-testid="floating-email-btn"
        className="group relative flex items-center justify-center w-11 h-11 lg:w-12 lg:h-12 rounded-full bg-white/95 dark:bg-[#111726]/95 border border-slate-200/90 dark:border-white/15 shadow-[0_10px_28px_rgba(15,23,42,0.18)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.45)] backdrop-blur-md transition-transform duration-200 hover:-translate-y-0.5 hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <img
          src={logoSrc}
          alt={ar ? 'شعار الأبرز - مراسلة عبر البريد الإلكتروني' : 'ABRAZ Email'}
          className="w-5 h-5 lg:w-6 lg:h-6 object-contain select-none"
          referrerPolicy="no-referrer"
        />
        <span className="pointer-events-none hidden sm:block absolute start-full ms-3 px-3 py-1.5 rounded-lg bg-slate-950/92 dark:bg-white/95 text-white dark:text-slate-950 text-xs font-medium whitespace-nowrap shadow-lg opacity-0 translate-x-1 rtl:-translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0 transition-all duration-150">
          {emailTooltip}
        </span>
      </a>

      {/* Floating Official WhatsApp Button */}
      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={whatsappTooltip}
        data-testid="floating-whatsapp-btn"
        className="group relative flex items-center justify-center w-11 h-11 lg:w-12 lg:h-12 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white shadow-[0_10px_28px_rgba(22,163,74,0.34)] border border-white/25 transition-transform duration-200 hover:-translate-y-0.5 hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
      >
        <svg
          viewBox="0 0 24 24"
          className="w-5 h-5 lg:w-6 lg:h-6 fill-current"
          aria-hidden="true"
        >
          <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm0 18.17h-.01a8.24 8.24 0 0 1-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.23 8.23 0 0 1-1.26-4.4c0-4.55 3.7-8.25 8.26-8.25 2.21 0 4.28.86 5.84 2.42a8.2 8.2 0 0 1 2.41 5.84c0 4.55-3.7 8.25-8.25 8.25Zm4.53-6.18c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.17.04-.31-.02-.44-.06-.12-.56-1.35-.77-1.85-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.87.85-.87 2.08s.89 2.41 1.02 2.57c.12.17 1.76 2.68 4.26 3.76.6.26 1.06.41 1.42.53.6.19 1.14.16 1.57.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29Z" />
        </svg>
        <span className="pointer-events-none hidden sm:block absolute start-full ms-3 px-3 py-1.5 rounded-lg bg-slate-950/92 dark:bg-white/95 text-white dark:text-slate-950 text-xs font-medium whitespace-nowrap shadow-lg opacity-0 translate-x-1 rtl:-translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0 transition-all duration-150">
          {whatsappTooltip}
        </span>
      </a>
    </div>
  );
};
