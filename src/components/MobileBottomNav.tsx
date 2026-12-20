import React from 'react';
import {
  Home,
  Briefcase,
  FolderKanban,
  Users,
  MoreHorizontal,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';

interface MobileBottomNavProps {
  onOpenMore: () => void;
  moreOpen: boolean;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  onOpenMore,
  moreOpen,
}) => {
  const { route, navigate, lang } = usePlatform();
  const ar = lang === 'ar';

  const items = [
    {
      id: 'home',
      path: '/',
      label: ar ? 'الرئيسية' : 'Home',
      icon: Home,
      active: route === '/',
    },
    {
      id: 'services',
      path: '/services',
      label: ar ? 'خدماتنا' : 'Services',
      icon: Briefcase,
      active: route.startsWith('/services') || route.startsWith('/request-service'),
    },
    {
      id: 'portfolio',
      path: '/portfolio',
      label: ar ? 'أعمالنا' : 'Work',
      icon: FolderKanban,
      active: route.startsWith('/portfolio'),
    },
    {
      id: 'team',
      path: '/team',
      label: ar ? 'فريقنا' : 'Team',
      icon: Users,
      active: route.startsWith('/team'),
    },
  ];

  const isMoreRoute =
    moreOpen ||
    route.startsWith('/systems') ||
    route.startsWith('/courses') ||
    route.startsWith('/library') ||
    route.startsWith('/pricing') ||
    route.startsWith('/about') ||
    route.startsWith('/join') ||
    route.startsWith('/contact') ||
    route.startsWith('/privacy') ||
    route.startsWith('/cookies');

  return (
    <nav
      data-testid="mobile-bottom-nav"
      aria-label={ar ? 'شريط التنقل السريع' : 'Mobile Navigation'}
      className="print:hidden lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200/80 dark:border-white/12 bg-white/88 dark:bg-[#090E1A]/90 backdrop-blur-xl shadow-[0_-10px_32px_rgba(2,6,23,0.16)]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="grid grid-cols-5 h-16 px-1">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.path)}
              aria-current={item.active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-all active:scale-95 ${
                item.active
                  ? 'text-[#0F4C81] dark:text-blue-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.active && (
                <span className="absolute top-1 w-6 h-0.5 rounded-full bg-[#0F4C81] dark:bg-blue-400" />
              )}
              <Icon className={`w-5 h-5 ${item.active ? 'stroke-[2.3]' : 'stroke-[1.8]'}`} />
              <span className="leading-none truncate max-w-full px-0.5">{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onOpenMore}
          aria-expanded={moreOpen}
          className={`relative flex flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-all active:scale-95 ${
            isMoreRoute
              ? 'text-[#0F4C81] dark:text-blue-400 font-semibold'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          {isMoreRoute && (
            <span className="absolute top-1 w-6 h-0.5 rounded-full bg-[#0F4C81] dark:bg-blue-400" />
          )}
          <MoreHorizontal className="w-5 h-5" />
          <span className="leading-none">{ar ? 'المزيد' : 'More'}</span>
        </button>
      </div>
    </nav>
  );
};
