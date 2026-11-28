'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  LockClosedIcon,
  EyeIcon,
  EyeSlashIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';

export function StaffLoginSection() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // If already authenticated, redirect to appropriate portal
  useEffect(() => {
    const stored = sessionStorage.getItem('sams_admin');
    if (stored) {
      try {
        const user = JSON.parse(stored);
        if (user.role === 'SUPER_ADMIN' || user.role === 'SuperAdmin') {
          router.push('/admin/system');
        } else if (user.role === 'AcademyPresident' || user.role === 'ACADEMY_PRESIDENT') {
          router.push('/admin/president');
        } else {
          router.push('/admin/dashboard');
        }
      } catch {
        // invalid session
      }
    }
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setLoginError('');

    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3000';
      const res = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'بيانات الدخول غير صحيحة، يرجى التحقق وإعادة المحاولة');
      }

      // Store credentials safely in session storage
      sessionStorage.setItem('sams_token', data.accessToken);
      sessionStorage.setItem('sams_admin', JSON.stringify(data.admin));

      // Notify header and storage listeners
      window.dispatchEvent(new Event('storage'));

      // Role-based routing
      if (data.admin?.role === 'SUPER_ADMIN' || data.admin?.role === 'SuperAdmin') {
        router.push('/admin/system');
      } else if (data.admin?.role === 'AcademyPresident' || data.admin?.role === 'ACADEMY_PRESIDENT') {
        router.push('/admin/president');
      } else {
        router.push('/admin/dashboard');
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'البريد الإلكتروني أو كلمة المرور غير صحيحة';
      setLoginError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="flex-1 flex items-center justify-center py-16 px-4 bg-gradient-to-b from-slate-50 via-white to-slate-50 dark:from-[#06111f] dark:via-[#07182c] dark:to-[#06111f] min-h-[calc(100vh-160px)]">
      <div className="w-full max-w-md bg-white dark:bg-[#0c1c30] rounded-2xl shadow-xl shadow-slate-900/5 dark:shadow-none border border-slate-300 dark:border-slate-800 p-6 sm:p-8 animate-in fade-in zoom-in-95 duration-200">
        {/* Academy Crest & Title */}
        <div className="text-center mb-6">
          <div className="relative w-16 h-16 mx-auto mb-3 overflow-hidden rounded-full ring-2 ring-[#c59b27]/60 bg-white p-0.5 shadow-xs">
            <Image
              src="/images/SAMS شعار الاكاديمية.jpeg"
              alt="شعار أكاديمية السادات للعلوم الإدارية"
              width={64}
              height={64}
              className="w-full h-full object-contain"
              priority
            />
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-[#0a2240] dark:text-slate-100">
            تسجيل دخول الكادر الإداري
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            أكاديمية السادات للعلوم الإدارية • بوابة المنظومة الموحدة
          </p>
        </div>

        {/* Error Alert */}
        {loginError && (
          <div className="mb-4 p-3 text-xs sm:text-sm font-semibold text-red-700 bg-red-50 dark:bg-red-950/60 dark:text-red-300 rounded-xl border border-red-200 dark:border-red-900 animate-in fade-in">
            {loginError}
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="staff-login-email"
              className="block text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 mb-1"
            >
              البريد الإلكتروني الجامعي
            </label>
            <input
              id="staff-login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@academy.edu"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/80 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#c59b27] transition-all"
            />
          </div>

          <div>
            <label
              htmlFor="staff-login-password"
              className="block text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 mb-1"
            >
              كلمة المرور
            </label>
            <div className="relative">
              <input
                id="staff-login-password"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/80 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#c59b27] transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
              >
                {showPassword ? (
                  <EyeSlashIcon className="w-4 h-4" />
                ) : (
                  <EyeIcon className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 px-4 font-bold text-white bg-[#0a2240] hover:bg-[#12335c] dark:bg-[#c59b27] dark:hover:bg-[#dfb136] dark:text-[#07182c] rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <LockClosedIcon className="w-4 h-4" />
              <span>{isSubmitting ? 'جاري التحقق...' : 'تسجيل الدخول'}</span>
            </button>
          </div>
        </form>

        {/* Security Notice */}
        <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
          <ShieldCheckIcon className="w-3.5 h-3.5 text-[#c59b27]" />
          <span>منظومة دخول مؤمنة ومخصصة لكوادر أكاديمية السادات فقط</span>
        </div>

        {/* Return to Public Student Portal Link */}
        <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 text-center">
          <Link
            href="/"
            className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-[#1e50a2] dark:hover:text-[#c59b27] transition-colors inline-flex items-center gap-1.5"
          >
            <span>←</span>
            <span>العودة إلى بوابة تقديم ومتابعة الشكاوى للطلاب</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
