'use client';

import React, { useSyncExternalStore } from 'react';
import { SunIcon, MoonIcon } from '@/components/ui/icons';

const emptySubscribe = (callback: () => void) => {
  if (typeof window === 'undefined') return () => {};
  const observer = new MutationObserver(() => callback());
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });
  return () => observer.disconnect();
};

export function ThemeToggle() {
  const isDark = useSyncExternalStore(
    emptySubscribe,
    () => (typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false),
    () => false,
  );

  const toggleTheme = () => {
    if (typeof document === 'undefined') return;
    if (isDark) {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      localStorage.setItem('sams_theme', 'light');
    } else {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
      localStorage.setItem('sams_theme', 'dark');
    }
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
      title={isDark ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
      className="w-9 h-9 rounded-xl flex items-center justify-center border border-slate-200/80 dark:border-slate-800 bg-slate-100/80 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 text-slate-700 dark:text-[#c59b27] transition-all cursor-pointer shadow-2xs shrink-0"
    >
      {isDark ? (
        <SunIcon className="w-4 h-4 text-[#c59b27]" />
      ) : (
        <MoonIcon className="w-4 h-4 text-[#0a2240] dark:text-slate-200" />
      )}
    </button>
  );
}
