'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import type { AdminUser } from '@/features/admin/lib/admin-api';
import {
  AnalyticsRange,
  BranchScorecard,
  fetchBranchScorecard,
} from '@/features/analytics/lib/analytics-api';
import { BranchScorecardPanel } from '@/features/analytics/components/branch-scorecard-panel';
import { SamsLoader } from '@/components/ui/sams-loader';
import { useMinimumLoading } from '@/hooks/use-minimum-loading';
import {
  BuildingIcon,
  ClockIcon,
  PrinterIcon,
  RefreshIcon,
  UserIcon,
} from '@/components/ui/icons';

const RANGE_OPTIONS: Array<{ value: AnalyticsRange; label: string }> = [
  { value: '7d', label: 'آخر 7 أيام' },
  { value: '30d', label: 'آخر 30 يوماً' },
  { value: '90d', label: 'آخر 90 يوماً' },
  { value: 'all', label: 'كل الفترات' },
];

export default function BranchDeanScorecardPage() {
  const router = useRouter();

  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);

  const [selectedRange, setSelectedRange] = useState<AnalyticsRange>('all');
  const [scorecard, setScorecard] = useState<BranchScorecard | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0);

  const showAuthLoader = useMinimumLoading(isAuthChecking, 600);
  const showDataLoader = useMinimumLoading(isLoading, 600);

  useEffect(() => {
    let ignore = false;
    void Promise.resolve().then(() => {
      if (ignore) return;
      const storedToken = sessionStorage.getItem('sams_token');
      const storedAdmin = sessionStorage.getItem('sams_admin');

      if (storedToken && storedAdmin) {
        try {
          const parsedAdmin: AdminUser = JSON.parse(storedAdmin);
          if (parsedAdmin.role === 'SUPER_ADMIN' || parsedAdmin.role === 'SuperAdmin') {
            router.push('/admin/system');
            return;
          }
          setToken(storedToken);
          setAdminUser(parsedAdmin);
        } catch {
          setToken(null);
          setAdminUser(null);
        }
      } else {
        setToken(null);
        setAdminUser(null);
      }
      setIsAuthChecking(false);
    });

    return () => {
      ignore = true;
    };
  }, [router]);

  const isBranchDean =
    adminUser?.role === 'BRANCH_DEAN' || adminUser?.role === 'BranchComplaintsStaff';

  useEffect(() => {
    let ignore = false;
    if (!token || !isBranchDean || !adminUser?.branchId) return;

    fetchBranchScorecard(token, adminUser.branchId, selectedRange)
      .then((data) => {
        if (!ignore) {
          setScorecard(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!ignore) {
          setError(err instanceof Error ? err.message : 'فشل تحميل بطاقة أداء الفرع');
        }
      })
      .finally(() => {
        if (!ignore) {
          setIsLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [token, isBranchDean, adminUser?.branchId, selectedRange, refreshTrigger]);

  if (showAuthLoader) {
    return (
      <SamsLoader
        variant="fullpage"
        label="جاري التحقق من صلاحيات عميد الفرع..."
        subLabel="بوابة الشكاوى الأكاديمية"
      />
    );
  }

  if (!token || !adminUser || !isBranchDean || !adminUser.branchId) {
    return (
      <div className="container mx-auto px-4 py-16 text-center max-w-lg">
        <div className="p-8 rounded-2xl bg-white dark:bg-[#0c1c30] border border-[#E2E8F0] dark:border-slate-800 shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-4">
            <BuildingIcon className="w-7 h-7 text-[#0F2942] dark:text-[#c59b27]" />
          </div>
          <h2 className="text-xl font-bold text-[#0F2942] dark:text-slate-100 mb-2">
            مؤشرات أداء الفرع
          </h2>
          <p className="text-sm text-[#64748B] dark:text-slate-400 mb-6">
            هذه الصفحة مخصصة لعمداء الفروع لمتابعة أداء أقسام فروعهم ومؤشرات الاستجابة اليومية.
          </p>
          <Link
            href="/admin/dashboard"
            className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#0F2942] hover:bg-[#173B5E] rounded-[6px] transition-colors"
          >
            العودة إلى لوحة التحكم
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-w-0 pb-16">
      {/* Printable Official Header */}
      <div className="hidden print:block mb-8 pb-6 border-b-2 border-slate-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="relative w-14 h-14">
              <Image
                src="/images/SAMS شعار الاكاديمية.jpeg"
                alt="شعار الأكاديمية"
                fill
                className="object-contain"
              />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                أكاديمية السادات للعلوم الإدارية
              </h1>
              <h2 className="text-base font-semibold text-slate-800">
                بطاقة أداء فرع {scorecard?.branch.name || ''} ({scorecard?.branch.code || ''})
              </h2>
            </div>
          </div>
          <div className="text-left text-xs text-slate-600">
            <div>تاريخ التقرير: {new Date().toLocaleDateString('ar-EG')}</div>
            <div>
              الفترة: {RANGE_OPTIONS.find((r) => r.value === selectedRange)?.label}
            </div>
          </div>
        </div>
      </div>

      {/* Screen Header */}
      <section className="print:hidden bg-[#0F2942] text-white py-8 px-4 border-b-2 border-[#B4975A]/50">
        <div className="container mx-auto max-w-7xl">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#dfb136] font-semibold mb-1">
                <BuildingIcon className="w-4 h-4 text-[#dfb136]" />
                <span>بوابة عميد الفرع</span>
                <span>•</span>
                <span>متابعة أداء الأقسام والالتزام بمستوى الخدمة (SLA)</span>
              </div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
                {scorecard
                  ? `بطاقة أداء فرع ${scorecard.branch.name} (${scorecard.branch.code})`
                  : 'بطاقة أداء الفرع والأقسام'}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-[6px] transition-colors cursor-pointer"
              >
                <PrinterIcon className="w-4 h-4" />
                <span>طباعة التقرير</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsLoading(true);
                  setRefreshTrigger((prev) => prev + 1);
                }}
                disabled={isLoading}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-[6px] transition-colors cursor-pointer disabled:opacity-50"
                title="تحديث المؤشرات"
              >
                <RefreshIcon className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                <span>تحديث</span>
              </button>

              <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-[6px] border border-white/15 text-xs">
                <UserIcon className="w-3.5 h-3.5 text-[#dfb136]" />
                <span className="font-semibold text-white">{adminUser.fullName}</span>
                <span className="text-white/70">(عميد الفرع)</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="container mx-auto max-w-7xl px-4 mt-8 space-y-6">
        {/* Time Period Filter Bar */}
        <div className="print:hidden flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-[#0c1c30] border border-[#E2E8F0] dark:border-slate-800 shadow-xs">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#0F2942] dark:text-slate-100">
            <ClockIcon className="w-4 h-4 text-[#0F2942] dark:text-[#c59b27]" />
            <span>الفترة الزمنية:</span>
          </div>
          <div className="inline-flex flex-wrap items-center gap-1.5">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  if (opt.value === selectedRange) return;
                  setIsLoading(true);
                  setSelectedRange(opt.value);
                }}
                className={`px-3.5 py-1.5 rounded-[6px] text-[12px] font-semibold transition-colors cursor-pointer ${
                  selectedRange === opt.value
                    ? 'bg-[#0F2942] text-white dark:bg-[#c59b27] dark:text-[#07182c]'
                    : 'bg-white dark:bg-slate-900 text-[#334155] dark:text-slate-300 border border-[#CBD5E1] dark:border-slate-700 hover:bg-[#F8FAFC] dark:hover:bg-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm">
            {error}
          </div>
        )}

        {showDataLoader ? (
          <div className="rounded-xl bg-white dark:bg-[#0c1c30] border border-[#E2E8F0] dark:border-slate-800">
            <SamsLoader
              variant="inline"
              label="جاري تحميل بطاقة أداء الفرع والأقسام..."
              subLabel="بوابة الشكاوى الأكاديمية"
            />
          </div>
        ) : scorecard ? (
          <BranchScorecardPanel scorecard={scorecard} />
        ) : null}
      </main>
    </div>
  );
}
