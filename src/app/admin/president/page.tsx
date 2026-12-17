'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  AdminUser,
  AdminTicket,
} from '@/features/admin/lib/admin-api';
import {
  AnalyticsRange,
  ExecutiveSummary,
  BranchAnalytics,
  BranchScorecard,
  StaffReopenAnalytics,
  CategoryAnalytics,
  fetchExecutiveSummary,
  fetchBranchBreakdown,
  fetchBranchScorecard,
  fetchStaffReopenMetrics,
  fetchCategoryBreakdown,
  fetchPresidentEscalations,
  downloadCsvReport,
} from '@/features/analytics/lib/analytics-api';
import {
  BranchScorecardPanel,
  getHealthBadgeStyle,
} from '@/features/analytics/components/branch-scorecard-panel';
import { ResolveModal } from '@/features/admin/components/resolve-modal';
import { SamsLoader } from '@/components/ui/sams-loader';
import { useMinimumLoading } from '@/hooks/use-minimum-loading';
import {
  ScaleIcon,
  PrinterIcon,
  DownloadIcon,
  UserIcon,
  ClockIcon,
  CloseIcon,
} from '@/components/ui/icons';

type BranchSortKey =
  | 'name'
  | 'total'
  | 'inProgress'
  | 'overdueCount'
  | 'resolutionRate'
  | 'rejectionRate'
  | 'avgResponseHours'
  | 'slaComplianceRate'
  | 'reopenRate';

const RANGE_OPTIONS: Array<{ value: AnalyticsRange; label: string }> = [
  { value: '7d', label: 'آخر 7 أيام' },
  { value: '30d', label: 'آخر 30 يوماً' },
  { value: '90d', label: 'آخر 90 يوماً' },
  { value: 'all', label: 'كل الفترات' },
];

const MONOCHROME_CATEGORY_PALETTE = [
  'bg-[#0F2942] dark:bg-slate-200',
  'bg-[#334155] dark:bg-slate-300',
  'bg-[#475569] dark:bg-slate-400',
  'bg-[#64748B] dark:bg-slate-500',
  'bg-[#94A3B8] dark:bg-slate-600',
];

function getCategoryBarColor(category: string, idx: number): string {
  switch (category) {
    case 'أكاديمي':
      return MONOCHROME_CATEGORY_PALETTE[0];
    case 'إداري':
      return MONOCHROME_CATEGORY_PALETTE[1];
    case 'مالي':
      return MONOCHROME_CATEGORY_PALETTE[2];
    case 'خدمات وتجهيزات':
    case 'خدمات ومرافق':
      return MONOCHROME_CATEGORY_PALETTE[3];
    case 'أخرى':
      return MONOCHROME_CATEGORY_PALETTE[4];
    default:
      return MONOCHROME_CATEGORY_PALETTE[idx % MONOCHROME_CATEGORY_PALETTE.length];
  }
}

function getEscalationStatusStyle(status: string): { badgeClass: string; dotClass: string } {
  switch (status) {
    case 'تم الحل':
      return {
        badgeClass: 'bg-[#DCFCE7] text-[#166534] dark:bg-emerald-950/70 dark:text-emerald-200',
        dotClass: 'bg-[#166534] dark:bg-emerald-400',
      };
    case 'مغلقة نهائياً':
      return {
        badgeClass: 'bg-[#F1F5F9] text-[#334155] dark:bg-slate-800 dark:text-slate-200',
        dotClass: 'bg-[#475569] dark:bg-slate-400',
      };
    case 'مُعاد فتحها':
    case 'مرفوضة':
      return {
        badgeClass: 'bg-[#FEE2E2] text-[#991B1B] dark:bg-rose-950/70 dark:text-rose-200',
        dotClass: 'bg-[#991B1B] dark:bg-rose-400',
      };
    default:
      return {
        badgeClass: 'bg-[#FEF3C7] text-[#92400E] dark:bg-amber-950/70 dark:text-amber-200',
        dotClass: 'bg-[#92400E] dark:bg-amber-400',
      };
  }
}

export default function PresidentBiDashboardPage() {
  const router = useRouter();

  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);

  // Analytics states
  const [selectedRange, setSelectedRange] = useState<AnalyticsRange>('all');
  const [branchSortKey, setBranchSortKey] = useState<BranchSortKey>('overdueCount');
  const [branchSortDir, setBranchSortDir] = useState<'asc' | 'desc'>('desc');
  const [summary, setSummary] = useState<ExecutiveSummary | null>(null);
  const [branches, setBranches] = useState<BranchAnalytics[]>([]);
  const [staffReopenMetrics, setStaffReopenMetrics] = useState<StaffReopenAnalytics[]>([]);
  const [categories, setCategories] = useState<CategoryAnalytics[]>([]);
  const [escalatedTickets, setEscalatedTickets] = useState<AdminTicket[]>([]);
  const [escalationsCursor, setEscalationsCursor] = useState<string | null>(null);
  const [hasMoreEscalations, setHasMoreEscalations] = useState<boolean>(false);
  const [isLoadingMoreEscalations, setIsLoadingMoreEscalations] = useState<boolean>(false);

  // Branch Scorecard Drill-Down Modal state
  const [selectedBranchTarget, setSelectedBranchTarget] = useState<BranchAnalytics | null>(null);
  const [branchScorecard, setBranchScorecard] = useState<BranchScorecard | null>(null);
  const [isScorecardLoading, setIsScorecardLoading] = useState<boolean>(false);
  const [scorecardError, setScorecardError] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  // Modal resolution for President
  const [resolvingTicket, setResolvingTicket] = useState<AdminTicket | null>(null);

  const showAuthLoader = useMinimumLoading(isAuthChecking, 600);
  const showAnalyticsLoader = useMinimumLoading(isLoading, 600);
  const showScorecardLoader = useMinimumLoading(isScorecardLoading, 600);

  const isAcademyPresident =
    adminUser?.role === 'AcademyPresident' || adminUser?.role === 'ACADEMY_PRESIDENT';
  const isCentralHead =
    adminUser?.role === 'CentralComplaintsHead' || adminUser?.role === 'CENTRAL_COMPLAINTS_HEAD';
  const isAuthorized = isAcademyPresident || isCentralHead;

  // Load session auth asynchronously (React 19 compliant)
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

  // Fetch all analytics datasets asynchronously
  useEffect(() => {
    let ignore = false;
    if (!token) return;

    // Only authorized roles (AcademyPresident, CentralComplaintsHead) should fetch
    if (!isAuthorized) return;

    const escalationsPromise = isAcademyPresident
      ? fetchPresidentEscalations(token, 20, null)
      : Promise.resolve({ items: [], nextCursor: null, hasMore: false, limit: 20 });

    Promise.all([
      fetchExecutiveSummary(token, selectedRange),
      fetchBranchBreakdown(token, selectedRange),
      fetchStaffReopenMetrics(token, selectedRange),
      fetchCategoryBreakdown(token, selectedRange),
      escalationsPromise,
    ])
      .then(([summaryData, branchData, staffData, categoryData, escalationsData]) => {
        if (!ignore) {
          setSummary(summaryData);
          setBranches(branchData);
          setStaffReopenMetrics(staffData);
          setCategories(categoryData);
          setEscalatedTickets(escalationsData.items);
          setEscalationsCursor(escalationsData.nextCursor);
          setHasMoreEscalations(escalationsData.hasMore);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!ignore) {
          const message = err instanceof Error ? err.message : 'فشل تحميل بيانات التحليلات';
          setError(message);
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
  }, [token, isAuthorized, isAcademyPresident, selectedRange, refreshTrigger]);

  // Fetch detailed branch scorecard when a branch is selected in the leaderboard
  useEffect(() => {
    let ignore = false;
    if (!token || !selectedBranchTarget) return;

    fetchBranchScorecard(token, selectedBranchTarget.branchId, selectedRange)
      .then((data) => {
        if (!ignore) {
          setBranchScorecard(data);
          setScorecardError(null);
        }
      })
      .catch((err: unknown) => {
        if (!ignore) {
          setScorecardError(err instanceof Error ? err.message : 'فشل تحميل بطاقة الفرع');
          setBranchScorecard(null);
        }
      })
      .finally(() => {
        if (!ignore) {
          setIsScorecardLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [token, selectedBranchTarget, selectedRange]);

  // Close branch scorecard modal on Escape
  useEffect(() => {
    if (!selectedBranchTarget) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedBranchTarget(null);
        setBranchScorecard(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [selectedBranchTarget]);

  const handleOpenBranchScorecard = (branch: BranchAnalytics) => {
    setIsScorecardLoading(true);
    setScorecardError(null);
    setBranchScorecard(null);
    setSelectedBranchTarget(branch);
  };

  const handleBranchSort = (key: BranchSortKey) => {
    if (branchSortKey === key) {
      setBranchSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setBranchSortKey(key);
      setBranchSortDir(key === 'name' ? 'asc' : 'desc');
    }
  };

  const sortedBranches = [...branches].sort((a, b) => {
    const mult = branchSortDir === 'asc' ? 1 : -1;
    if (branchSortKey === 'name') {
      return a.name.localeCompare(b.name, 'ar') * mult;
    }
    const valA = a[branchSortKey] ?? -1;
    const valB = b[branchSortKey] ?? -1;
    if (valA !== valB) return (valA - valB) * mult;
    return b.total - a.total;
  });

  const renderSortChevron = (key: BranchSortKey) => (
    <svg
      className="w-3 h-3 shrink-0 text-white/60"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3.5 4.5L6 2L8.5 4.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={branchSortKey === key && branchSortDir === 'asc' ? 'text-white' : 'text-white/50'}
      />
      <path
        d="M8.5 7.5L6 10L3.5 7.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={branchSortKey === key && branchSortDir === 'desc' ? 'text-white' : 'text-white/50'}
      />
    </svg>
  );

  const handleManualRefresh = () => {
    setIsLoading(true);
    setEscalationsCursor(null)
    setHasMoreEscalations(false)
    setRefreshTrigger((prev) => prev + 1);
  };

  const handleLoadMoreEscalations = async () => {
    if (!isAcademyPresident || !token || !escalationsCursor || isLoadingMoreEscalations) return;
    setIsLoadingMoreEscalations(true);
    try {
      const data = await fetchPresidentEscalations(token, 20, escalationsCursor);
      setEscalatedTickets((prev) => {
        const seen = new Set(prev.map((t) => t._id));
        const fresh = data.items.filter((t) => !seen.has(t._id));
        return [...prev, ...fresh];
      });
      setEscalationsCursor(data.nextCursor);
      setHasMoreEscalations(data.hasMore);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'فشل تحميل المزيد من الحالات المصعدة';
      setError(message);
    } finally {
      setIsLoadingMoreEscalations(false);
    }
  };

  const handleCsvDownload = async () => {
    if (!token) return;
    setIsExporting(true);
    try {
      await downloadCsvReport(token, selectedRange);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'فشل تصدير التقرير');
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // Auth checking state
  if (showAuthLoader) {
    return (
      <SamsLoader
        variant="fullpage"
        label="جاري التحقق من الصلاحيات التنفيذية..."
        subLabel="بوابة الشكاوى الأكاديمية"
      />
    );
  }

  // Access validation (President & CentralHead)
  if (!token || !adminUser || !isAuthorized) {
    return (
      <div className="container mx-auto px-4 py-16 text-center max-w-lg">
        <div className="p-8 rounded-2xl bg-white dark:bg-[#0c1c30] border border-slate-200 dark:border-slate-800 shadow-xl">
          <div className="w-14 h-14 rounded-2xl bg-[#c59b27]/15 flex items-center justify-center mx-auto mb-4">
            <ScaleIcon className="w-8 h-8 text-[#c59b27]" />
          </div>
          <h2 className="text-2xl font-bold text-[#0a2240] dark:text-slate-100 mb-2">
            بوابة الإدارة العليا ورئاسة الأكاديمية
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
            هذه البوابة مخصصة حصرياً لرئاسة الأكاديمية والإدارة المركزية للاطلاع على المؤشرات الوطنية واتخاذ القرارات السيادية.
          </p>
          <Link
            href={adminUser?.role === 'SUPER_ADMIN' || adminUser?.role === 'SuperAdmin' ? '/admin/system' : '/'}
            className="inline-flex items-center gap-2 px-6 py-2.5 font-bold text-white bg-[#0a2240] hover:bg-[#12335c] dark:bg-[#c59b27] dark:hover:bg-[#dfb136] dark:text-[#07182c] rounded-xl shadow-md transition-all"
          >
            {adminUser?.role === 'SUPER_ADMIN' || adminUser?.role === 'SuperAdmin' ? 'الانتقال إلى بوابة إدارة المنظومة' : 'العودة للرئيسية وتسجيل الدخول'}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-w-0 pb-16">
      {/* ─────────────────────────────────────────────────────────────
          1. Printable Official Header (Visible ONLY during print)
      ───────────────────────────────────────────────────────────── */}
      <div className="hidden print:block mb-8 pb-6 border-b-2 border-slate-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="relative w-16 h-16">
              <Image
                src="/images/SAMS شعار الاكاديمية.jpeg"
                alt="شعار الأكاديمية"
                fill
                className="object-contain"
              />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900">
                جمهورية مصر العربية - وزارة التخطيط والتنمية الاقتصادية
              </h1>
              <h2 className="text-lg font-bold text-slate-800">
                أكاديمية السادات للعلوم الإدارية - {isAcademyPresident ? 'مكتب رئيس الأكاديمية' : 'الإدارة المركزية للشكاوى'}
              </h2>
              <p className="text-xs text-slate-600">
                التقرير التنفيذي الشامل للشكاوى والتظلمات الطلابية والإدارية
              </p>
            </div>
          </div>
          <div className="text-left text-xs text-slate-600 space-y-1">
            <div>تاريخ الاستخراج: {new Date().toLocaleDateString('ar-EG')}</div>
            <div>المصدر: المنظومة الوطنية الموحدة للشكاوى</div>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          2. Screen Top Banner & Actions Header (Hidden in Print)
      ───────────────────────────────────────────────────────────── */}
      <section className="print:hidden bg-gradient-to-r from-[#07182c] via-[#0a2240] to-[#0d2e57] text-white py-8 px-4 border-b border-[#c59b27]/30 shadow-lg">
        <div className="container mx-auto max-w-7xl">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#c59b27] font-bold mb-1">
                <ScaleIcon className="w-4 h-4 text-[#c59b27]" />
                <span>{isAcademyPresident ? 'مكتب رئيس الأكاديمية' : 'الإدارة المركزية للشكاوى'}</span>
                <span>•</span>
                <span>بوابة ذكاء الأعمال والتحليلات  (Executive BI)</span>
              </div>
              <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
                لوحة الرقابة التنفيذية ومؤشرات الأداء 
              </h1>
            </div>

            {/* Actions & Profile Pill */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-[#1e50a2] hover:bg-[#163f80] border border-blue-400/40 rounded-xl shadow-xs transition-all cursor-pointer"
              >
                <PrinterIcon className="w-4 h-4 text-white" />
                <span className="font-bold text-white">طباعة تقرير الإيجاز</span>
              </button>

              <button
                type="button"
                onClick={handleCsvDownload}
                disabled={isExporting}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-[#1e50a2] hover:bg-[#163f80] border border-blue-400/40 rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
              >
                <DownloadIcon className="w-4 h-4 text-white" />
                <span className="font-bold text-white">{isExporting ? 'جاري التصدير...' : 'تصدير البيانات (CSV)'}</span>
              </button>

              <button
                type="button"
                onClick={handleManualRefresh}
                disabled={isLoading}
                className="p-2.5 bg-[#1e50a2] hover:bg-[#163f80] text-white rounded-xl border border-blue-400/40 shadow-xs transition-all cursor-pointer"
                title="تحديث البيانات"
              >
                <svg className={`w-4 h-4 text-white ${isLoading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              </button>

              <div className="mr-2 flex items-center gap-2 bg-white/10 backdrop-blur-xs px-3 py-1.5 rounded-xl border border-white/10 text-xs">
                <span className="font-bold text-[#c59b27] flex items-center gap-1.5">
                  <UserIcon className="w-3.5 h-3.5" />
                  <span>{adminUser.fullName}</span>
                </span>
                <span className="text-slate-300">
                  (
                  {isAcademyPresident
                    ? 'رئيس الأكاديمية'
                    : isCentralHead
                      ? 'رئيسة الإدارة المركزية للشكاوى'
                      : adminUser.role}
                  )
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          3. Main Executive Content
      ───────────────────────────────────────────────────────────── */}
      <main className="container mx-auto max-w-7xl px-4 mt-8 space-y-8">
        {/* Time Period Filter Bar */}
        <div className="print:hidden flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 rounded-[8px] bg-white dark:bg-[#0c1c30] border border-[#E2E8F0] dark:border-slate-800">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#0F2942] dark:text-slate-100">
            <ClockIcon className="w-4 h-4 text-[#64748B] dark:text-slate-400" />
            <span>نطاق الفترة الزمنية للتحليلات:</span>
          </div>
          <div
            role="group"
            aria-label="نطاق الفترة الزمنية للتحليلات"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-[8px] bg-[#F1F5F9] dark:bg-slate-800/80"
          >
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={selectedRange === opt.value}
                onClick={() => {
                  if (opt.value === selectedRange) return;
                  setIsLoading(true);
                  setSelectedRange(opt.value);
                }}
                className={`px-3.5 py-1.5 rounded-[6px] text-[12px] font-semibold transition-colors cursor-pointer ${
                  selectedRange === opt.value
                    ? 'bg-[#0F2942] text-white dark:bg-[#B4975A] dark:text-[#07182c]'
                    : 'bg-transparent text-[#475569] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-4 rounded-[8px] bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm">
            {error}
          </div>
        )}

        {/* Institutional Loader during Executive BI fetch */}
        {showAnalyticsLoader ? (
          <div className="rounded-[8px] bg-white dark:bg-[#0c1c30] border border-[#E2E8F0] dark:border-slate-800">
            <SamsLoader
              variant="inline"
              label="جاري تحميل المؤشرات التنفيذية..."
              subLabel="بوابة الشكاوى الأكاديمية"
            />
          </div>
        ) : (
        <>

        {/* ── KPI Summary Cards ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {/* Card 1: Total Volume */}
          <div className="p-5 rounded-[8px] bg-white dark:bg-[#0c1c30] border border-[#E2E8F0] dark:border-slate-800 flex flex-col justify-between">
            <div className="text-[13px] font-bold text-[#475569] dark:text-slate-300 mb-3">
              إجمالي الشكاوى
            </div>
            <div className="text-[28px] leading-tight font-bold text-[#0F172A] dark:text-white tabular-nums">
              {summary?.totalTickets ?? '—'}
            </div>
            <p className="text-[12px] text-[#475569] dark:text-slate-400 mt-3 tabular-nums">
              مغلقة نهائياً: {summary?.closedTickets ?? 0} • بانتظار التأكيد: {summary?.pendingConfirmationTickets ?? 0}
            </p>
          </div>

          {/* Card 2: Resolution SLA Rate */}
          <div className="p-5 rounded-[8px] bg-white dark:bg-[#0c1c30] border border-[#E2E8F0] dark:border-slate-800 flex flex-col justify-between">
            <div className="text-[13px] font-bold text-[#166534] dark:text-emerald-400 mb-3">
              معدل الإنجاز والحل المعتمد
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-[28px] leading-tight font-bold text-[#15803D] dark:text-emerald-400 tabular-nums">
                  {summary ? `${summary.resolutionRate}%` : '—'}
                </span>
                <span className="text-[12px] text-[#166534] dark:text-emerald-300 tabular-nums">
                  ({summary?.resolvedTickets || 0} حالة)
                </span>
              </div>
              <div className="w-full bg-[#DCFCE7] dark:bg-emerald-950/60 h-[4px] rounded-full mt-3.5 overflow-hidden">
                <div
                  className="bg-[#15803D] dark:bg-emerald-400 h-full rounded-full transition-all duration-500"
                  style={{ width: `${summary?.resolutionRate || 0}%` }}
                />
              </div>
            </div>
          </div>

          {/* Card 3: Reopen Rate KPI (Fake Closure Detector) */}
          <div className="p-5 rounded-[8px] bg-white dark:bg-[#0c1c30] border border-[#E2E8F0] dark:border-slate-800 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-[13px] font-bold text-[#991B1B] dark:text-rose-400">
                نسبة إعادة الفتح
              </span>
              {(summary?.reopenRate ?? 0) > 15 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B91C1C] dark:text-rose-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#B91C1C] dark:bg-rose-400" />
                  مرتفع
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-[28px] leading-tight font-bold text-[#B91C1C] dark:text-rose-400 tabular-nums">
                {summary ? `${summary.reopenRate}%` : '—'}
              </span>
              <span className="text-[12px] text-[#991B1B] dark:text-rose-300 tabular-nums">
                ({summary?.everReopenedTickets ?? 0} أُعيد فتحها)
              </span>
            </div>
            <p className="text-[12px] text-[#991B1B] dark:text-rose-300 mt-3 tabular-nums">
              {summary?.averageStudentRating !== null && summary?.averageStudentRating !== undefined
                ? `متوسط تقييم الطلاب: ${summary.averageStudentRating}/5 (${summary.ratedTicketsCount})`
                : `مُعاد فتحها حالياً: ${summary?.reopenedTickets ?? 0}`}
            </p>
          </div>

          {/* Card 4: Presidential Escalations (President only) / Central Reopen Escalations (Central Head) */}
          {isAcademyPresident ? (
            <div className="p-5 rounded-[8px] bg-white dark:bg-[#0c1c30] border border-[#E2E8F0] dark:border-slate-800 flex flex-col justify-between">
              <div className="text-[13px] font-bold text-[#475569] dark:text-slate-300 mb-3">
                الحالات المعروضة على الرئيس
              </div>
              <div className="text-[28px] leading-tight font-bold text-[#0F172A] dark:text-white tabular-nums">
                {summary?.escalatedCount ?? escalatedTickets.length}
              </div>
              <p className="text-[12px] text-[#475569] dark:text-slate-400 mt-3 tabular-nums">
                مصعدة مركزياً لتكرار الفتح: {summary?.centralEscalatedReopens ?? 0}
              </p>
            </div>
          ) : (
            <div className="p-5 rounded-[8px] bg-white dark:bg-[#0c1c30] border border-[#E2E8F0] dark:border-slate-800 flex flex-col justify-between">
              <div className="text-[13px] font-bold text-[#475569] dark:text-slate-300 mb-3">
                مصعدة مركزياً لتكرار الفتح
              </div>
              <div className="text-[28px] leading-tight font-bold text-[#0F172A] dark:text-white tabular-nums">
                {summary?.centralEscalatedReopens ?? 0}
              </div>
              <p className="text-[12px] text-[#475569] dark:text-slate-400 mt-3">
                شكاوى أُعيد فتحها مرتين بانتظار البت المركزي
              </p>
            </div>
          )}

          {/* Card 5: Average SLA Hours */}
          <div className="p-5 rounded-[8px] bg-white dark:bg-[#0c1c30] border border-[#E2E8F0] dark:border-slate-800 flex flex-col justify-between">
            <div className="text-[13px] font-bold text-[#475569] dark:text-slate-300 mb-3">
              متوسط زمن البت (SLA)
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[28px] leading-tight font-bold text-[#0F172A] dark:text-white tabular-nums">
                {summary?.averageResolutionHours ?? '0'}
              </span>
              <span className="text-[13px] text-[#64748B] dark:text-slate-400 font-medium">ساعة</span>
            </div>
            <p className="text-[12px] text-[#475569] dark:text-slate-400 mt-3">
              من لحظة التسجيل وحتى اعتماد قرار البت
            </p>
          </div>
        </div>

        {/* ── Enhanced Sortable Branch Comparison Leaderboard Table (Solution 1 + 2) ── */}
        <div className="rounded-[8px] bg-white dark:bg-[#0c1c30] border border-[#E2E8F0] dark:border-slate-800 overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-[15px] font-bold text-[#0F2942] dark:text-slate-100">
                جدول مقارنة أداء الفروع على مستوى الجمهورية
              </h3>
              <p className="text-[12px] text-[#64748B] dark:text-slate-400 mt-0.5">
                اضغط على أي عمود للترتيب، أو اضغط على أي فرع لعرض بطاقة الأداء التفصيلية وتفكيك الأقسام
              </p>
            </div>
            <span className="text-[12px] font-semibold text-[#334155] dark:text-slate-300 bg-[#F1F5F9] dark:bg-slate-800 px-3 py-1 rounded-[6px] tabular-nums">
              {branches.length} فروع مفعلة
            </span>
          </div>

          {sortedBranches.length === 0 ? (
            <p className="text-[13px] text-[#64748B] text-center py-10">
              لا توجد بيانات متاحة للفروع في هذه الفترة الزمنية
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-[13px] border-collapse">
                <thead className="bg-[#0F2942] text-white">
                  <tr>
                    <th scope="col" className="py-3.5 px-4 whitespace-nowrap text-[12px] font-semibold">
                      <button
                        type="button"
                        onClick={() => handleBranchSort('name')}
                        className="inline-flex items-center gap-1.5 text-white hover:text-white/85 cursor-pointer"
                      >
                        <span>الفرع</span>
                        {renderSortChevron('name')}
                      </button>
                    </th>
                    <th scope="col" className="py-3.5 px-3 text-center whitespace-nowrap text-[12px] font-semibold">
                      <button
                        type="button"
                        onClick={() => handleBranchSort('total')}
                        className="inline-flex items-center gap-1 text-white hover:text-white/85 cursor-pointer"
                      >
                        <span>الإجمالي</span>
                        {renderSortChevron('total')}
                      </button>
                    </th>
                    <th scope="col" className="py-3.5 px-3 text-center whitespace-nowrap text-[12px] font-semibold">
                      <button
                        type="button"
                        onClick={() => handleBranchSort('inProgress')}
                        className="inline-flex items-center gap-1 text-white hover:text-white/85 cursor-pointer"
                      >
                        <span>قيد المعالجة</span>
                        {renderSortChevron('inProgress')}
                      </button>
                    </th>
                    <th scope="col" className="py-3.5 px-3 text-center whitespace-nowrap text-[12px] font-semibold">
                      <button
                        type="button"
                        onClick={() => handleBranchSort('overdueCount')}
                        className="inline-flex items-center gap-1 text-white hover:text-white/85 cursor-pointer"
                      >
                        <span>متأخرة (&gt;48س)</span>
                        {renderSortChevron('overdueCount')}
                      </button>
                    </th>
                    <th scope="col" className="py-3.5 px-3 text-center whitespace-nowrap text-[12px] font-semibold">
                      <button
                        type="button"
                        onClick={() => handleBranchSort('resolutionRate')}
                        className="inline-flex items-center gap-1 text-white hover:text-white/85 cursor-pointer"
                      >
                        <span>نسبة الحل</span>
                        {renderSortChevron('resolutionRate')}
                      </button>
                    </th>
                    <th scope="col" className="py-3.5 px-3 text-center whitespace-nowrap text-[12px] font-semibold">
                      <button
                        type="button"
                        onClick={() => handleBranchSort('rejectionRate')}
                        className="inline-flex items-center gap-1 text-white hover:text-white/85 cursor-pointer"
                      >
                        <span>نسبة الرفض</span>
                        {renderSortChevron('rejectionRate')}
                      </button>
                    </th>
                    <th scope="col" className="py-3.5 px-3 text-center whitespace-nowrap text-[12px] font-semibold">
                      <button
                        type="button"
                        onClick={() => handleBranchSort('avgResponseHours')}
                        className="inline-flex items-center gap-1 text-white hover:text-white/85 cursor-pointer"
                      >
                        <span>متوسط زمن الفرع</span>
                        {renderSortChevron('avgResponseHours')}
                      </button>
                    </th>
                    <th scope="col" className="py-3.5 px-3 text-center whitespace-nowrap text-[12px] font-semibold">
                      <button
                        type="button"
                        onClick={() => handleBranchSort('slaComplianceRate')}
                        className="inline-flex items-center gap-1 text-white hover:text-white/85 cursor-pointer"
                      >
                        <span>التزام SLA%</span>
                        {renderSortChevron('slaComplianceRate')}
                      </button>
                    </th>
                    <th scope="col" className="py-3.5 px-3 text-center whitespace-nowrap text-[12px] font-semibold">
                      <button
                        type="button"
                        onClick={() => handleBranchSort('reopenRate')}
                        className="inline-flex items-center gap-1 text-white hover:text-white/85 cursor-pointer"
                      >
                        <span>إعادة الفتح</span>
                        {renderSortChevron('reopenRate')}
                      </button>
                    </th>
                    <th scope="col" className="py-3.5 px-3 text-center whitespace-nowrap text-[12px] font-semibold">
                      تقييم عام
                    </th>
                    <th scope="col" className="py-3.5 px-4 text-center whitespace-nowrap text-[12px] font-semibold print:hidden">
                      التفاصيل
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800 bg-white dark:bg-[#0c1c30]">
                  {sortedBranches.map((b) => {
                    const health = getHealthBadgeStyle(b.healthStatus);
                    return (
                      <tr
                        key={b.branchId}
                        onClick={() => handleOpenBranchScorecard(b)}
                        className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-semibold text-[#0F172A] dark:text-slate-100">
                            {b.name}
                          </div>
                          <div className="text-[11px] font-mono text-[#64748B] dark:text-slate-400">
                            {b.code}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-center font-mono font-semibold text-[#0F172A] dark:text-slate-200">
                          {b.total}
                        </td>
                        <td className="py-3.5 px-3 text-center font-mono text-[#334155] dark:text-slate-300">
                          {b.inProgress + b.reopened}
                        </td>
                        <td className="py-3.5 px-3 text-center">
                          {b.overdueCount > 0 ? (
                            <span className="inline-flex px-2 py-0.5 rounded-[6px] text-[12px] font-semibold font-mono bg-[#FEE2E2] text-[#991B1B] dark:bg-rose-950/70 dark:text-rose-200">
                              {b.overdueCount}
                            </span>
                          ) : (
                            <span className="font-mono text-[#64748B]">0</span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-center font-mono font-semibold text-[#065F46] dark:text-emerald-300">
                          {b.resolutionRate}%
                        </td>
                        <td className="py-3.5 px-3 text-center font-mono text-[#334155] dark:text-slate-300">
                          {b.rejectionRate}%
                        </td>
                        <td className="py-3.5 px-3 text-center font-mono text-[#0F172A] dark:text-slate-200">
                          {b.avgResponseHours !== null ? `${b.avgResponseHours}س` : '—'}
                        </td>
                        <td className="py-3.5 px-3 text-center font-mono tabular-nums">
                          {b.slaComplianceRate !== null ? (
                            <span
                              className={`text-[13px] font-semibold ${
                                b.slaComplianceRate >= 85
                                  ? 'text-[#166534] dark:text-emerald-400'
                                  : b.slaComplianceRate >= 65
                                    ? 'text-[#92400E] dark:text-amber-300'
                                    : 'text-[#991B1B] dark:text-rose-400'
                              }`}
                            >
                              {b.slaComplianceRate}%
                            </span>
                          ) : (
                            <span className="text-[#64748B]">—</span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-center font-mono tabular-nums">
                          <span
                            className={`text-[13px] ${
                              b.reopenRate >= 25
                                ? 'font-bold text-[#991B1B] dark:text-rose-400'
                                : b.reopenRate > 0
                                  ? 'font-semibold text-[#92400E] dark:text-amber-300'
                                  : 'font-medium text-[#64748B] dark:text-slate-400'
                            }`}
                          >
                            {b.reopenRate}%
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-center whitespace-nowrap">
                          <span className={`inline-flex px-2.5 py-1 rounded-[6px] text-[12px] font-semibold ${health.className}`}>
                            {health.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center whitespace-nowrap print:hidden">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenBranchScorecard(b);
                            }}
                            className="px-3 py-1.5 text-[12px] font-medium text-[#334155] dark:text-slate-200 bg-white dark:bg-transparent hover:bg-[#F8FAFC] dark:hover:bg-slate-800 border border-[#CBD5E1] dark:border-slate-600 rounded-[6px] transition-colors cursor-pointer"
                          >
                            بطاقة الفرع
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ── Category Distribution Breakdown ── */}
        <div className="p-6 rounded-[8px] bg-white dark:bg-[#0c1c30] border border-[#E2E8F0] dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E2E8F0] dark:border-slate-800 mb-5">
            <h3 className="text-[15px] font-bold text-[#0F2942] dark:text-slate-100">
              توزيع الشكاوى حسب الاختصاص والنوع
            </h3>
            <span className="text-[12px] text-[#64748B] dark:text-slate-400">
              تحليل نسبي على مستوى الأكاديمية
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
            {categories.length === 0 ? (
              <p className="text-[13px] text-[#64748B] text-center py-4 md:col-span-2">
                لا توجد تصنيفات مسجلة
              </p>
            ) : (
              categories.map((c, idx) => {
                const barColor = getCategoryBarColor(c.category, idx);

                return (
                  <div key={c.category} className="space-y-2">
                    <div className="flex items-center justify-between gap-4 text-[13px]">
                      <span className="font-semibold text-[#0F172A] dark:text-slate-200">
                        {c.category}
                      </span>
                      <span className="text-[12px] font-medium text-[#475569] dark:text-slate-400 tabular-nums">
                        {c.count} شكوى ({c.percentage}%)
                      </span>
                    </div>
                    <div className="w-full bg-[#F1F5F9] dark:bg-slate-800 h-[6px] rounded-[4px] overflow-hidden">
                      <div
                        className={`h-full rounded-[4px] transition-all duration-500 ${barColor}`}
                        style={{ width: `${c.percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ─────────────────────────────────────────────────────────────
            3B. Staff Reopen Rate Table (Premature / Fake Closure Detection)
        ───────────────────────────────────────────────────────────── */}
        <div className="rounded-[8px] bg-white dark:bg-[#0c1c30] border border-[#E2E8F0] dark:border-slate-800 overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E8F0] dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-[15px] font-bold text-[#0F2942] dark:text-slate-100">
                مؤشر نسبة إعادة الفتح لكل موظف (Reopen Rate — كشف الإغلاق الشكلي)
              </h3>
              <p className="text-[12px] text-[#64748B] dark:text-slate-400 mt-0.5">
                يرصد الموظفين الذين يعترض الطلاب على قرارات إغلاقهم للشكاوى ويعيدون فتحها، مرتبين من الأعلى خطورة للأقل
              </p>
            </div>
            <span className="px-3 py-1 rounded-[6px] text-[12px] font-semibold bg-[#F1F5F9] text-[#334155] dark:bg-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
              {staffReopenMetrics.length} كوادر مسجل لهم قرارات حل
            </span>
          </div>

          {staffReopenMetrics.length === 0 ? (
            <p className="text-[13px] text-[#64748B] text-center py-10">
              لا توجد بيانات كافية لحساب مؤشر إعادة الفتح للموظفين حالياً
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-[13px] border-collapse">
                <thead className="bg-[#0F2942] text-white">
                  <tr>
                    <th scope="col" className="py-3 px-4 text-[12px] font-semibold whitespace-nowrap">
                      الموظف / المسؤول
                    </th>
                    <th scope="col" className="py-3 px-4 text-[12px] font-semibold whitespace-nowrap">
                      الفرع
                    </th>
                    <th scope="col" className="py-3 px-4 text-center text-[12px] font-semibold whitespace-nowrap">
                      إجمالي الحلول
                    </th>
                    <th scope="col" className="py-3 px-4 text-center text-[12px] font-semibold whitespace-nowrap">
                      حالات أُعيد فتحها
                    </th>
                    <th scope="col" className="py-3 px-4 text-center text-[12px] font-semibold whitespace-nowrap">
                      نسبة إعادة الفتح
                    </th>
                    <th scope="col" className="py-3 px-4 text-center text-[12px] font-semibold whitespace-nowrap">
                      تقييم الطلاب
                    </th>
                    <th scope="col" className="py-3 px-4 text-center text-[12px] font-semibold whitespace-nowrap">
                      مؤشر الجودة
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800 bg-white dark:bg-[#0c1c30]">
                  {staffReopenMetrics.map((s) => {
                    const roleText =
                      s.role === 'ACADEMY_PRESIDENT'
                        ? 'رئيس الأكاديمية'
                        : s.role === 'CENTRAL_COMPLAINTS_HEAD'
                          ? 'الإدارة المركزية'
                          : s.role === 'BRANCH_DEAN'
                            ? 'عميد الفرع'
                            : 'موظف قسم';
                    const qualityBadgeClass =
                      s.reopenRate >= 25
                        ? 'bg-[#FEE2E2] text-[#991B1B] dark:bg-rose-950/70 dark:text-rose-200'
                        : s.reopenRate > 0
                          ? 'bg-[#FEF3C7] text-[#92400E] dark:bg-amber-950/70 dark:text-amber-200'
                          : 'bg-[#DCFCE7] text-[#166534] dark:bg-emerald-950/70 dark:text-emerald-200';
                    const reopenTextClass =
                      s.reopenRate >= 25
                        ? 'font-bold text-[#991B1B] dark:text-rose-400'
                        : s.reopenRate > 0
                          ? 'font-semibold text-[#92400E] dark:text-amber-300'
                          : 'font-medium text-[#166534] dark:text-emerald-400';
                    const severityLabel =
                      s.reopenRate >= 25
                        ? 'تحذير إغلاق شكلي'
                        : s.reopenRate > 0
                          ? 'بحاجة للمتابعة'
                          : 'جودة حل ممتازة';

                    return (
                      <tr
                        key={s.staffId}
                        className="bg-white dark:bg-[#0c1c30] hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-semibold text-[#0F172A] dark:text-slate-100">
                            {s.fullName}
                          </div>
                          <div className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
                            {roleText}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-[#334155] dark:text-slate-300">
                          {s.branchName}
                        </td>
                        <td className="py-3.5 px-4 text-center tabular-nums font-medium text-[#0F172A] dark:text-slate-200">
                          {s.totalResolutions}
                        </td>
                        <td
                          className={`py-3.5 px-4 text-center tabular-nums ${
                            s.reopenedCount > 0
                              ? 'font-semibold text-[#991B1B] dark:text-rose-400'
                              : 'text-[#64748B] dark:text-slate-400'
                          }`}
                        >
                          {s.reopenedCount}
                        </td>
                        <td className={`py-3.5 px-4 text-center tabular-nums ${reopenTextClass}`}>
                          {s.reopenRate}%
                        </td>
                        <td className="py-3.5 px-4 text-center tabular-nums whitespace-nowrap">
                          {s.averageRating !== null ? (
                            <span className="font-medium text-[#334155] dark:text-slate-200">
                              <span className="text-[#B4975A] ml-1" aria-hidden="true">•</span>
                              {s.averageRating}/5 ({s.ratedCount})
                            </span>
                          ) : (
                            <span className="text-[#94A3B8]">—</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-[6px] text-[12px] font-semibold ${qualityBadgeClass}`}
                          >
                            {severityLabel}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ─────────────────────────────────────────────────────────────
            4. Presidential Escalation Action Table (Strictly ACADEMY_PRESIDENT only)
        ───────────────────────────────────────────────────────────── */}
        {isAcademyPresident && (
        <div className="rounded-[8px] bg-white dark:bg-[#0c1c30] border border-[#E2E8F0] dark:border-slate-800 overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E8F0] dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-[15px] font-bold text-[#0F2942] dark:text-slate-100">
                الحالات والقضايا المعروضة للبت الرئاسي المباشر
              </h3>
              <p className="text-[12px] text-[#64748B] dark:text-slate-400 mt-0.5">
                تم تصعيدها من إدارة الشكاوى المركزية لتقدير رئاسة الأكاديمية
              </p>
            </div>

            <span className="px-3 py-1 rounded-[6px] text-[12px] font-semibold bg-[#F1F5F9] text-[#334155] dark:bg-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
              {escalatedTickets.length} حالات في الانتظار
            </span>
          </div>

          {escalatedTickets.length === 0 ? (
            <div className="text-center py-12 px-4">
              <p className="text-[14px] font-semibold text-[#0F172A] dark:text-slate-200">
                لا توجد أي قضايا مصعدة حالياً لمكتب رئيس الأكاديمية
              </p>
              <p className="text-[12px] text-[#64748B] dark:text-slate-400 mt-1">
                كافة الحالات قيد المتابعة والمعالجة في الفروع والإدارات المختصة
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-[13px] border-collapse">
                <thead className="bg-[#0F2942] text-white">
                  <tr>
                    <th scope="col" className="py-3 px-4 text-[12px] font-semibold whitespace-nowrap">
                      رقم الشكوى
                    </th>
                    <th scope="col" className="py-3 px-4 text-[12px] font-semibold whitespace-nowrap">
                      مقدم الشكوى
                    </th>
                    <th scope="col" className="py-3 px-4 text-[12px] font-semibold whitespace-nowrap">
                      الفرع / الكلية
                    </th>
                    <th scope="col" className="py-3 px-4 text-[12px] font-semibold whitespace-nowrap">
                      التصنيف
                    </th>
                    <th scope="col" className="py-3 px-4 text-[12px] font-semibold min-w-[220px]">
                      موجب ومبرر التصعيد للرئيس
                    </th>
                    <th scope="col" className="py-3 px-4 text-[12px] font-semibold whitespace-nowrap">
                      الحالة
                    </th>
                    <th scope="col" className="py-3 px-4 text-center text-[12px] font-semibold whitespace-nowrap print:hidden">
                      الإجراء الرئاسي
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800 bg-white dark:bg-[#0c1c30]">
                  {escalatedTickets.map((t) => {
                    const statusStyle = getEscalationStatusStyle(t.status);
                    return (
                      <tr
                        key={t._id}
                        className="bg-white dark:bg-[#0c1c30] hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[13px] font-semibold text-[#0F2942] dark:text-slate-100 tabular-nums">
                          #{t.ticketNumber || t._id.slice(-6)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-semibold text-[#0F172A] dark:text-slate-100">
                            {t.studentName}
                          </div>
                          {t.studentId && (
                            <div className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5 tabular-nums">
                              {t.studentId}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-[#334155] dark:text-slate-300">
                          {t.assignedBranch?.name || t.routing?.assignedBranchId?.name || 'غير محدد'}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap font-medium text-[#334155] dark:text-slate-200">
                          {t.category}
                        </td>
                        <td className="py-3.5 px-4 text-[#334155] dark:text-slate-300 leading-relaxed">
                          {t.escalationReason || t.routing?.escalationReason || 'تم التصعيد للنظر الرئاسي'}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-[12px] font-semibold ${statusStyle.badgeClass}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusStyle.dotClass}`} />
                            <span>{t.status}</span>
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center whitespace-nowrap print:hidden">
                          {isAcademyPresident &&
                          t.status !== 'تم الحل' &&
                          t.status !== 'مغلقة نهائياً' &&
                          t.status !== 'مرفوضة' ? (
                            <button
                              type="button"
                              onClick={() => setResolvingTicket(t)}
                              className="inline-flex items-center justify-center h-8 px-3.5 text-[12px] font-semibold text-white bg-[#0F2942] hover:bg-[#173B5E] dark:bg-[#1E4068] dark:hover:bg-[#275182] rounded-[6px] transition-colors cursor-pointer whitespace-nowrap"
                            >
                              البت السيادي
                            </button>
                          ) : t.status === 'تم الحل' || t.status === 'مغلقة نهائياً' || t.status === 'مرفوضة' ? (
                            <span className="text-[12px] font-medium text-[#64748B] dark:text-slate-400">
                              تم البت
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {hasMoreEscalations && (
                <div className="py-4 px-6 border-t border-[#E2E8F0] dark:border-slate-800 flex justify-center print:hidden">
                  <button
                    type="button"
                    onClick={handleLoadMoreEscalations}
                    disabled={isLoadingMoreEscalations}
                    className="inline-flex items-center justify-center h-9 px-5 text-[12px] font-semibold text-[#334155] dark:text-slate-200 bg-white dark:bg-transparent hover:bg-[#F8FAFC] dark:hover:bg-slate-800 border border-[#CBD5E1] dark:border-slate-600 rounded-[6px] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isLoadingMoreEscalations ? 'جاري التحميل...' : 'عرض المزيد من الحالات المصعدة'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
        )}

        {/* ─────────────────────────────────────────────────────────────
            5. Printable Institutional Signature Section
        ───────────────────────────────────────────────────────────── */}
        <div className="hidden print:block pt-12 mt-12 border-t-2 border-slate-300">
          <div className="grid grid-cols-2 text-center text-xs text-slate-800">
            <div>
              <p className="font-bold mb-12">مدير إدارة الشكاوى وخدمة المواطنين</p>
              <p>................................................</p>
            </div>
            <div>
              <p className="font-bold mb-12">يعتمد، رئيس أكاديمية السادات للعلوم الإدارية</p>
              <p>................................................</p>
            </div>
          </div>
        </div>
        </>
        )}
      </main>

      {/* ─────────────────────────────────────────────────────────────
          Branch Scorecard Drill-Down Modal (Department Breakdown & Stalled Cases)
      ───────────────────────────────────────────────────────────── */}
      {selectedBranchTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs print:hidden">
          <button
            type="button"
            aria-label="إغلاق بطاقة أداء الفرع"
            onClick={() => {
              setSelectedBranchTarget(null);
              setBranchScorecard(null);
            }}
            className="absolute inset-0 w-full h-full cursor-default"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="branch-scorecard-modal-title"
            className="relative z-10 w-full max-w-6xl max-h-[88vh] bg-[#F8FAFC] dark:bg-[#06111f] rounded-2xl shadow-2xl border border-[#0F2942]/30 dark:border-slate-700 flex flex-col overflow-hidden"
          >
            {/* Institutional Navy Header */}
            <div className="px-6 py-4 bg-[#0F2942] text-white border-b-2 border-[#B4975A]/60 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div>
                <span className="block text-[11px] font-medium text-[#dfb136]">
                  بطاقة أداء الفرع التفصيلية — التعمق على مستوى الأقسام
                </span>
                <h2
                  id="branch-scorecard-modal-title"
                  className="text-lg sm:text-xl font-bold text-white"
                >
                  فرع {selectedBranchTarget.name} ({selectedBranchTarget.code})
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-[6px] text-[12px] font-medium bg-white/10 text-white/90 border border-white/15">
                  {RANGE_OPTIONS.find((r) => r.value === selectedRange)?.label}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBranchTarget(null);
                    setBranchScorecard(null);
                  }}
                  aria-label="إغلاق نافذة بطاقة الفرع"
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-white/80 hover:text-white bg-white/10 hover:bg-white/20 border border-white/15 transition-colors cursor-pointer"
                >
                  <CloseIcon className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6">
              {showScorecardLoader ? (
                <div className="rounded-xl bg-white dark:bg-[#0a192c] border border-[#E2E8F0] dark:border-slate-800">
                  <SamsLoader
                    variant="inline"
                    label={`جاري تحميل بطاقة أداء فرع ${selectedBranchTarget.name}...`}
                    subLabel="بوابة الشكاوى الأكاديمية"
                  />
                </div>
              ) : scorecardError ? (
                <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm">
                  {scorecardError}
                </div>
              ) : branchScorecard ? (
                <BranchScorecardPanel scorecard={branchScorecard} />
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          Modal for President Sovereign Resolution
      ───────────────────────────────────────────────────────────── */}
      {isAcademyPresident && resolvingTicket && (
        <ResolveModal
          ticket={resolvingTicket}
          isOpen={true}
          token={token || ''}
          onClose={() => setResolvingTicket(null)}
          onSuccess={() => {
            setResolvingTicket(null);
            handleManualRefresh();
          }}
        />
      )}
    </div>
  );
}
