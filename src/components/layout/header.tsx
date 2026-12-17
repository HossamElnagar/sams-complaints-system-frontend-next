'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, usePathname } from 'next/navigation';
import {
  BarChartIcon,
  BuildingIcon,
  ScaleIcon,
  UserIcon,
  ShieldCheckIcon,
  KeyIcon,
  CogIcon,
  LogoutIcon,
} from '@/components/ui/icons';
import { ThemeToggle } from './ThemeToggle';
import { ChangePasswordModal } from '@/features/admin/components/change-password-modal';

export function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [isSettingsMenuOpen, setIsSettingsMenuOpen] = useState(false);
  const settingsMenuRef = useRef<HTMLDivElement>(null);
  const [adminUser, setAdminUser] = useState<{ fullName: string; role: string } | null>(null);

  // Close settings dropdown on click outside or escape
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (settingsMenuRef.current && !settingsMenuRef.current.contains(event.target as Node)) {
        setIsSettingsMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsSettingsMenuOpen(false);
      }
    };

    if (isSettingsMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSettingsMenuOpen]);

  // Check auth state on client mount
  useEffect(() => {
    const checkAuth = () => {
      const stored = sessionStorage.getItem('sams_admin');
      if (stored) {
        try {
          setAdminUser(JSON.parse(stored));
        } catch {
          setAdminUser(null);
        }
      } else {
        setAdminUser(null);
      }
    };

    checkAuth();
    window.addEventListener('storage', checkAuth);
    return () => window.removeEventListener('storage', checkAuth);
  }, []);

  const handleLogout = () => {
    sessionStorage.removeItem('sams_token');
    sessionStorage.removeItem('sams_admin');
    setAdminUser(null);
    router.push('/');
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#07182c]/95 backdrop-blur supports-[backdrop-filter]:bg-white/80 shadow-xs">
        <div className="container mx-auto px-4 lg:px-8 h-20 flex items-center justify-between">
          {/* Logo & Academy Name */}
          <Link href="/" className="flex items-center gap-3 group">
            <div className="relative w-14 h-14 overflow-hidden rounded-full ring-2 ring-[#c59b27]/60 group-hover:ring-[#c59b27] transition-all bg-white p-0.5 shrink-0">
              <Image
                src="/images/SAMS شعار الاكاديمية.jpeg"
                alt="شعار أكاديمية السادات للعلوم الإدارية"
                width={56}
                height={56}
                className="w-full h-full object-contain"
                priority
              />
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-lg md:text-xl text-[#0a2240] dark:text-slate-100 leading-tight">
                أكاديمية السادات للعلوم الإدارية
              </span>
              <span className="text-xs md:text-sm text-[#c59b27] font-medium">
                بوابة الشكاوى الأكاديمية والتوجيه الذكي
              </span>
            </div>
          </Link>

          {/* Navigation Links */}
          <nav
            className={
              adminUser
                ? 'hidden md:flex items-stretch h-full gap-2 m-0 font-bold'
                : 'hidden md:flex items-center gap-6 font-medium text-slate-700 dark:text-slate-200'
            }
          >
            {!adminUser ? (
              <>
                <Link href="/" className="hover:text-[#c59b27] transition-colors">
                  الرئيسية
                </Link>
                <Link href="/#submit-ticket" className="hover:text-[#c59b27] transition-colors">
                  تقديم شكوى
                </Link>
                <Link href="/tickets/track" className="hover:text-[#c59b27] transition-colors">
                  متابعة شكوى
                </Link>
              </>
            ) : (
              <>
                {adminUser?.role !== 'SUPER_ADMIN' && adminUser?.role !== 'SuperAdmin' && (
                  <Link
                    href="/admin/dashboard"
                    data-active={
                      pathname === '/admin/dashboard' || pathname?.startsWith('/admin/dashboard/')
                        ? 'true'
                        : undefined
                    }
                    className="sams-portal-nav-link inline-flex items-center justify-center gap-2 px-5 text-[13px] font-bold whitespace-nowrap"
                  >
                    <BarChartIcon filled className="w-4 h-4 shrink-0" />
                    <span>لوحة التحكم</span>
                  </Link>
                )}
                {(adminUser?.role === 'SUPER_ADMIN' || adminUser?.role === 'SuperAdmin') && (
                  <Link
                    href="/admin/system"
                    data-active={
                      pathname === '/admin/system' || pathname?.startsWith('/admin/system/')
                        ? 'true'
                        : undefined
                    }
                    className="sams-portal-nav-link inline-flex items-center justify-center gap-2 px-5 text-[13px] font-bold whitespace-nowrap"
                  >
                    <ShieldCheckIcon filled className="w-4 h-4 shrink-0" />
                    <span>إدارة المنظومة والكوادر</span>
                  </Link>
                )}
                {(adminUser?.role === 'BRANCH_DEAN' || adminUser?.role === 'BranchComplaintsStaff') && (
                  <Link
                    href="/admin/branch-scorecard"
                    data-active={
                      pathname === '/admin/branch-scorecard' ||
                      pathname?.startsWith('/admin/branch-scorecard/')
                        ? 'true'
                        : undefined
                    }
                    className="sams-portal-nav-link inline-flex items-center justify-center gap-2 px-5 text-[13px] font-bold whitespace-nowrap"
                  >
                    <BuildingIcon filled className="w-4 h-4 shrink-0" />
                    <span>مؤشرات فرعي</span>
                  </Link>
                )}
                {(adminUser?.role === 'AcademyPresident' || adminUser?.role === 'ACADEMY_PRESIDENT' || adminUser?.role === 'CentralComplaintsHead' || adminUser?.role === 'CENTRAL_COMPLAINTS_HEAD') && (
                  <Link
                    href="/admin/president"
                    data-active={
                      pathname === '/admin/president' || pathname?.startsWith('/admin/president/')
                        ? 'true'
                        : undefined
                    }
                    className="sams-portal-nav-link inline-flex items-center justify-center gap-2 px-5 text-[13px] font-bold whitespace-nowrap"
                  >
                    <ScaleIcon filled className="w-4 h-4 shrink-0" />
                    <span>
                      {adminUser?.role === 'AcademyPresident' || adminUser?.role === 'ACADEMY_PRESIDENT'
                        ? 'بوابة الرئاسة (BI)'
                        : 'إحصائيات الأداء (BI)'}
                    </span>
                  </Link>
                )}
              </>
            )}
          </nav>

          {/* Staff Login / Profile Trigger & Theme Toggle */}
          <div className="flex items-center gap-3">
            <ThemeToggle />
            {adminUser ? (
              <div className="flex items-center gap-2">
                <Link
                  href={adminUser.role === 'SUPER_ADMIN' || adminUser.role === 'SuperAdmin' ? '/admin/system' : '/admin/dashboard'}
                  className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold bg-[#1e50a2] hover:bg-[#163f80] text-white border border-blue-400/40 rounded-xl shadow-xs dark:bg-white dark:hover:bg-slate-100 dark:text-[#1e50a2] dark:border-white transition-all cursor-pointer"
                >
                  <UserIcon className="w-3.5 h-3.5 text-white dark:text-[#1e50a2]" />
                  <span>{adminUser.fullName}</span>
                </Link>
                {/* Settings Dropdown Menu (Gear Icon) */}
                <div className="relative" ref={settingsMenuRef}>
                  <button
                    type="button"
                    onClick={() => setIsSettingsMenuOpen((prev) => !prev)}
                    className="inline-flex items-center justify-center w-9 h-9 bg-[#1e50a2] hover:bg-[#163f80] text-white border border-blue-400/40 rounded-xl shadow-xs dark:bg-white dark:hover:bg-slate-100 dark:text-[#1e50a2] dark:border-white transition-all cursor-pointer"
                    title="إعدادات الحساب"
                    aria-label="إعدادات الحساب"
                    aria-expanded={isSettingsMenuOpen}
                  >
                    <CogIcon className="w-4.5 h-4.5 text-white dark:text-[#1e50a2]" />
                  </button>

                  {isSettingsMenuOpen && (
                    <div className="absolute left-0 mt-2 w-48 py-1.5 bg-white dark:bg-[#0c1c30] rounded-xl shadow-xl border border-slate-200 dark:border-slate-700/80 z-50 animate-in fade-in zoom-in-95 duration-100">
                      <button
                        type="button"
                        onClick={() => {
                          setIsSettingsMenuOpen(false);
                          setIsChangePasswordOpen(true);
                        }}
                        className="flex items-center gap-2.5 w-full px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer text-right"
                      >
                        <KeyIcon className="w-4 h-4 text-[#1e50a2] dark:text-[#c59b27]" />
                        <span>تعديل كلمة المرور</span>
                      </button>

                      <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                      <button
                        type="button"
                        onClick={() => {
                          setIsSettingsMenuOpen(false);
                          handleLogout();
                        }}
                        className="flex items-center gap-2.5 w-full px-3.5 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer text-right"
                      >
                        <LogoutIcon className="w-4 h-4 text-rose-500" />
                        <span>خروج</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <Link
                href="/?login=true"
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-bold bg-[#1e50a2] hover:bg-[#163f80] text-white border border-blue-400/40 rounded-xl shadow-xs dark:bg-white dark:hover:bg-slate-100 dark:text-[#1e50a2] dark:border-white transition-all cursor-pointer"
              >
                <svg className="w-4 h-4 text-white dark:text-[#1e50a2]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
                </svg>
                <span>دخول الكادر الإداري</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Staff Self-Service Change Password Modal */}
      {isChangePasswordOpen && (
        <ChangePasswordModal
          isOpen={isChangePasswordOpen}
          onClose={() => setIsChangePasswordOpen(false)}
        />
      )}
    </>
  );
}
