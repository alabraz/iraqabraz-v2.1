import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { usePlatform } from '../../context/PlatformContext';

const SESSION_KEY = 'abraz_pwa_splash_seen_v1';

export const SplashIntro: React.FC = () => {
  const { theme, lang, data } = usePlatform();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    try {
      if (sessionStorage.getItem(SESSION_KEY) === '1') return;
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      // sessionStorage unavailable
    }
    setVisible(true);
    const timer = window.setTimeout(() => setVisible(false), 720);
    return () => window.clearTimeout(timer);
  }, []);

  const logoSrc =
    theme === 'dark'
      ? data?.brandSettings?.darkLogoUrl ||
        data?.company?.logoDarkUrl ||
        '/assets/brand/abraz-mark-dark-v2.png'
      : data?.brandSettings?.lightLogoUrl ||
        data?.company?.logoLightUrl ||
        '/assets/brand/abraz-mark-light-v2.png';

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="abraz-splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] } }}
          className="fixed inset-0 z-[120] flex flex-col items-center justify-center gap-5 bg-[#FAFBFD] dark:bg-[#070B14] pointer-events-none select-none"
          aria-hidden="true"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.86 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="w-24 h-24 rounded-[1.75rem] border border-slate-200/80 dark:border-white/15 bg-white dark:bg-[#111726] shadow-xl flex items-center justify-center"
          >
            <img src={logoSrc} alt="" className="w-14 h-14 object-contain" />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, delay: 0.12 }}
            className="flex flex-col items-center gap-3"
          >
            <span className="font-display text-lg font-extrabold tracking-tight text-slate-950 dark:text-white">
              {lang === 'ar' ? 'الأبرز | ABRAZ' : 'ABRAZ | الأبرز'}
            </span>
            <div className="w-24 h-1 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: '100%' }}
                transition={{ duration: 0.65, ease: 'easeInOut' }}
                className="w-full h-full rounded-full bg-[#0F4C81] dark:bg-blue-500"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
