'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  AdminUser,
  AdminTicket,
  BranchItem,
  DepartmentItem,
  ScopedTicketStats,
  TicketPriority,
  fetchBranches,
  fetchDepartments,
  fetchScopedTickets,
  fetchScopedTicketStats,
  dispatchTicket,
} from '@/features/admin/lib/admin-api';
import { DispatchModal } from '@/features/admin/components/dispatch-modal';
import { ResolveModal } from '@/features/admin/components/resolve-modal';
import { AiAdvisoryCard } from '@/features/tickets/components/ai-advisory-card';
import { SamsLoader } from '@/components/ui/sams-loader';
import { useMinimumLoading } from '@/hooks/use-minimum-loading';
import {
  ScaleIcon,
  RefreshIcon,
  ShieldCheckIcon,
  SearchIcon,
  InboxIcon,
  CompassIcon,
  CloseIcon,
} from '@/components/ui/icons';

const STATUS_TABS = [
  'الكل',
  'قيد الانتظار',
  'قيد المعالجة',
  'مُعاد فتحها',
  'تم الحل',
  'مغلقة نهائياً',
  'مرفوضة',
  'مصعدة مركزياً لتكرار الفتح',
  'مصعدة للرئيس',
];

const CATEGORIES = [
  'الكل',
  'أكاديمي',
  'إداري',
  'مالي',
  'خدمات وتجهيزات',
  'أخرى',
];

const PRIORITIES = [
  'الكل',
  'عاجلة',
  'عالية',
  'متوسطة',
  'منخفضة',
];

export default function AdminDashboardPage() {
  const router = useRouter();

  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [tickets, setTickets] = useState<AdminTicket[]>([]);
  const [scopedStats, setScopedStats] = useState<ScopedTicketStats | null>(null);

  const [selectedStatus, setSelectedStatus] = useState<string>('الكل');
  const [selectedCategory, setSelectedCategory] = useState<string>('الكل');
  const [selectedPriority, setSelectedPriority] = useState<string>('الكل');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'priority'>('newest');

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0);

  // Bulk actions state
  const [selectedTicketIds, setSelectedTicketIds] = useState<string[]>([]);
  const [isBulkDispatchOpen, setIsBulkDispatchOpen] = useState<boolean>(false);
  const [bulkBranchId, setBulkBranchId] = useState<string>('');
  const [bulkDepartments, setBulkDepartments] = useState<DepartmentItem[]>([]);
  const [bulkDeptId, setBulkDeptId] = useState<string>('');
  const [bulkPriority, setBulkPriority] = useState<TicketPriority | ''>('');
  const [bulkDispatchNote, setBulkDispatchNote] = useState<string>('');
  const [isBulkSubmitting, setIsBulkSubmitting] = useState<boolean>(false);
  const [bulkError, setBulkError] = useState<string | null>(null);

  // Modals state
  const [dispatchTicketTarget, setDispatchTicketTarget] = useState<AdminTicket | null>(null);
  const [resolveTicketTarget, setResolveTicketTarget] = useState<AdminTicket | null>(null);
  const [expandedAiTicketId, setExpandedAiTicketId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [drawerTicket, setDrawerTicket] = useState<AdminTicket | null>(null);

  //pagination state
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);

  const showAuthLoader = useMinimumLoading(isAuthChecking, 600);
  const showTicketsLoader = useMinimumLoading(isLoading, 600);

  // Load session auth asynchronously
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

          // Central Complaints Head defaults to pending triage tab
          if (
            parsedAdmin.role === 'CentralComplaintsHead' ||
            parsedAdmin.role === 'CENTRAL_COMPLAINTS_HEAD'
          ) {
            setSelectedStatus('قيد الانتظار');
          }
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

  // Fetch branches asynchronously once
  useEffect(() => {
    let ignore = false;
    void fetchBranches().then((data) => {
      if (!ignore) {
        setBranches(data);
        if (data.length > 0) {
          setBulkBranchId(data[0]._id);
        }
      }
    });
    return () => {
      ignore = true;
    };
  }, []);

  // Fetch departments when bulk target branch changes
  useEffect(() => {
    let ignore = false;
    if (!bulkBranchId) return;

    fetchDepartments(bulkBranchId)
      .then((data) => {
        if (!ignore) {
          setBulkDepartments(data);
          setBulkDeptId(data.length > 0 ? data[0]._id : '');
        }
      })
      .catch(() => {
        if (!ignore) {
          setBulkDepartments([]);
          setBulkDeptId('');
        }
      });

    return () => {
      ignore = true;
    };
  }, [bulkBranchId]);

  const handleBulkDispatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !bulkBranchId || selectedTicketIds.length === 0) return;
    setIsBulkSubmitting(true);
    setBulkError(null);

    try {
      await Promise.all(
        selectedTicketIds.map((id) =>
          dispatchTicket(token, id, {
            assignedBranchId: bulkBranchId,
            assignedDepartmentId: bulkDeptId || undefined,
            priority: bulkPriority || undefined,
            dispatchNote: bulkDispatchNote || 'توجيه مركزي جماعي',
          })
        )
      );

      setSelectedTicketIds([]);
      setIsBulkDispatchOpen(false);
      setBulkPriority('');
      setBulkDispatchNote('');
      handleManualRefresh();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'فشل التوجيه الجماعي للشكاوى';
      setBulkError(message);
    } finally {
      setIsBulkSubmitting(false);
    }
  };

  const apiSortBy: 'newest' | 'oldest' = sortBy === 'oldest' ? 'oldest' : 'newest';

  // Debounce search query before querying backend
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed === debouncedSearch) return;
    const timer = setTimeout(() => {
      setIsLoading(true);
      setNextCursor(null);
      setHasMore(false);
      setSelectedTicketIds([]);
      setDebouncedSearch(trimmed);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, debouncedSearch]);

  // Fetch database-wide scoped metrics (independent of pagination or active table filters)
  useEffect(() => {
    let ignore = false;
    if (!token) return;

    fetchScopedTicketStats(token)
      .then((stats) => {
        if (!ignore) {
          setScopedStats(stats);
        }
      })
      .catch(() => {
        // Non-blocking: metrics fall back cleanly if temporarily unavailable
      });

    return () => {
      ignore = true;
    };
  }, [token, refreshTrigger]);

  // Fetch scoped tickets asynchronously whenever token, filters, sorting, or refreshTrigger changes
  useEffect(() => {
    let ignore = false;
    if (!token) return;

    fetchScopedTickets(token, {
      status: selectedStatus,
      category: selectedCategory,
      priority: selectedPriority,
      search: debouncedSearch,
      sortBy: apiSortBy,
      limit: 20,
    })
      .then((data) => {
        if (!ignore) {
          setTickets(data.items);
          setNextCursor(data.nextCursor);
          setHasMore(data.hasMore);
          setError(null);
          setIsLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!ignore) {
          const message = err instanceof Error ? err.message : 'فشل تحميل الشكاوى';
          setError(message);
          setIsLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [token, selectedStatus, selectedCategory, selectedPriority, debouncedSearch, apiSortBy, refreshTrigger]);

  const resetPaginationBeforeFilter = () => {
    setIsLoading(true);
    setNextCursor(null);
    setHasMore(false);
    setSelectedTicketIds([]);
  };

  const handleManualRefresh = () => {
    resetPaginationBeforeFilter();
    setRefreshTrigger((prev) => prev + 1);
  };

  const handleLoadMore = async () => {
    if (!token || !nextCursor || isLoadingMore) return;

    setIsLoadingMore(true);
    setError(null);

    try {
      const data = await fetchScopedTickets(token, {
        status: selectedStatus,
        category: selectedCategory,
        priority: selectedPriority,
        search: debouncedSearch,
        sortBy: apiSortBy,
        cursor: nextCursor,
        limit: 20,
      });

      setTickets((prevTickets) => {
        const existingIds = new Set(prevTickets.map((t) => t._id));
        const newItems = data.items.filter((t) => !existingIds.has(t._id));
        return [...prevTickets, ...newItems];
      });
      setNextCursor(data.nextCursor);
      setHasMore(data.hasMore);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'فشل تحميل المزيد من الشكاوى';
      setError(message);
    } finally {
      setIsLoadingMore(false);
    }
  };
  
  // Close ticket details modal on Escape key
  useEffect(() => {
    if (!drawerTicket) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDrawerTicket(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [drawerTicket]);

  // Helper for role permissions
  const canDispatch =
    adminUser?.role === 'CentralComplaintsHead' ||
    adminUser?.role === 'CENTRAL_COMPLAINTS_HEAD';

  const canResolve =
    adminUser?.role === 'DepartmentStaff' ||
    adminUser?.role === 'DEPARTMENT_STAFF' ||
    adminUser?.role === 'BranchComplaintsStaff' ||
    adminUser?.role === 'BRANCH_DEAN' ||
    adminUser?.role === 'AcademyPresident' ||
    adminUser?.role === 'ACADEMY_PRESIDENT';

  const getTicketBranch = (t: AdminTicket) => t.assignedBranch || t.routing?.assignedBranchId || null;
  const getTicketDepartment = (t: AdminTicket) => t.assignedDepartment || t.routing?.assignedDepartmentId || null;
  const isTicketEscalatedToPresident = (t: AdminTicket) =>
    Boolean(t.isEscalatedToPresident ?? t.routing?.isEscalatedToPresident);
  const isTicketEscalatedToCentralHead = (t: AdminTicket) =>
    Boolean(t.routing?.isEscalatedToCentralHead);

  const canDispatchTicket = (t: AdminTicket): boolean => {
    if (!canDispatch) return false;
    if (t.status === 'قيد الانتظار' || t.status === 'مفتوحة') return true;
    return t.status === 'مُعاد فتحها' && isTicketEscalatedToCentralHead(t);
  };

  const canResolveTicket = (t: AdminTicket): boolean => {
    if (t.status === 'تم الحل' || t.status === 'مغلقة نهائياً' || t.status === 'مرفوضة') {
      return false;
    }
    if (isTicketEscalatedToCentralHead(t)) {
      return canDispatch;
    }
    return canResolve;
  };

  const getRoleLabel = (role?: string) => {
    switch (role) {
      case 'SUPER_ADMIN':
      case 'SuperAdmin':
        return 'مدير النظام العام';
      case 'ACADEMY_PRESIDENT':
      case 'AcademyPresident':
        return 'رئيس الأكاديمية';
      case 'CENTRAL_COMPLAINTS_HEAD':
      case 'CentralComplaintsHead':
        return 'مدير إدارة الشكاوى المركزية';
      case 'BRANCH_DEAN':
      case 'BranchComplaintsStaff':
        return 'عميد الفرع';
      case 'DEPARTMENT_STAFF':
      case 'DepartmentStaff':
        return 'كادر الإدارة / القسم المختص';
      default:
        return 'كادر إداري';
    }
  };

  const getPersonBranchName = (
    person?: AdminTicket['resolution'] extends infer R
      ? R extends { resolvedBy?: infer B }
        ? B
        : never
      : never,
  ): string | null => {
    if (person && typeof person === 'object' && person.branchId && typeof person.branchId === 'object') {
      return person.branchId.name?.trim() || null;
    }
    return null;
  };

  const getAdminPersonDisplay = (
    person?: AdminTicket['resolution'] extends infer R
      ? R extends { resolvedBy?: infer B }
        ? B
        : never
      : never,
    fallbackBranchName?: string | null,
  ): string => {
    if (person && typeof person === 'object') {
      const name = person.fullName?.trim();
      const roleText = person.role ? getRoleLabel(person.role) : '';
      const branchName = getPersonBranchName(person) || fallbackBranchName || null;
      const branchSuffix = branchName ? ` (فرع ${branchName})` : '';
      if (name && roleText) return `${name} — ${roleText}${branchSuffix}`;
      if (name) return `${name}${branchSuffix}`;
      if (roleText) return `${roleText}${branchSuffix}`;
    }
    return fallbackBranchName ? `المسؤول (فرع ${fallbackBranchName})` : 'المسؤول';
  };

  const getResolverDisplay = (
    resolution?: AdminTicket['resolution'],
    fallbackBranchName?: string | null,
  ): string => {
    if (!resolution) return 'المسؤول';
    if (resolution.resolvedBy && typeof resolution.resolvedBy === 'object') {
      return getAdminPersonDisplay(resolution.resolvedBy, fallbackBranchName);
    }
    if (resolution.resolvedByRole) {
      return getRoleLabel(resolution.resolvedByRole);
    }
    return 'المسؤول';
  };

  const getShortAdminName = (
    person?: AdminTicket['resolution'] extends infer R
      ? R extends { resolvedBy?: infer B }
        ? B
        : never
      : never,
    fallbackBranchName?: string | null,
  ): string => {
    if (person && typeof person === 'object') {
      const name = person.fullName?.trim();
      const branchName = getPersonBranchName(person) || fallbackBranchName || null;
      const branchSuffix = branchName ? ` (فرع ${branchName})` : '';
      if (name) return `${name}${branchSuffix}`;
      if (person.role) return `${getRoleLabel(person.role)}${branchSuffix}`;
    }
    return fallbackBranchName ? `المسؤول (فرع ${fallbackBranchName})` : 'المسؤول';
  };

  const getShortResolverName = (
    resolution?: AdminTicket['resolution'],
    fallbackBranchName?: string | null,
  ): string => {
    if (!resolution) return 'المسؤول';
    if (resolution.resolvedBy && typeof resolution.resolvedBy === 'object') {
      return getShortAdminName(resolution.resolvedBy, fallbackBranchName);
    }
    if (resolution.resolvedByRole) {
      return getRoleLabel(resolution.resolvedByRole);
    }
    return 'المسؤول';
  };

  const renderPriorityInline = (priority: string) => {
    switch (priority) {
      case 'عاجلة':
      case 'حرج':
        return (
          <>
            أولوية{' '}
            <span className="font-bold text-red-900 dark:text-red-500">عاجلة</span>
          </>
        );
      case 'عالية':
      case 'عاجل':
        return (
          <>
            أولوية{' '}
            <span className="font-semibold text-red-500 dark:text-red-300">عالية</span>
          </>
        );
      case 'متوسطة':
        return <>أولوية متوسطة</>;
      default:
        return <>أولوية منخفضة</>;
    }
  };

  const getLatestReopenEntry = (t: AdminTicket) =>
    t.reopenHistory && t.reopenHistory.length > 0
      ? t.reopenHistory[t.reopenHistory.length - 1]
      : null;

  const getStatusBadge = (
    status: string,
    isEscalated?: boolean,
    isEscalatedToCentral?: boolean,
    reopenCount?: number,
  ) => {
    if (isEscalated) {
      return (
        <span className="inline-flex items-center px-2.5 py-1 rounded-[6px] text-[12px] font-semibold bg-[#EEF2FF] text-[#3730A3] dark:bg-indigo-950/70 dark:text-indigo-200">
          مصعدة لرئاسة الأكاديمية
        </span>
      );
    }

    if (status === 'مُعاد فتحها') {
      return (
        <span
          className={`inline-flex items-center px-2.5 py-1 rounded-[6px] text-[12px] font-semibold ${
            isEscalatedToCentral
              ? 'bg-[#FEE2E2] text-[#991B1B] dark:bg-rose-950/70 dark:text-rose-200'
              : 'bg-[#FEF3C7] text-[#92400E] dark:bg-amber-950/70 dark:text-amber-200'
          }`}
        >
          {isEscalatedToCentral
            ? `مُعاد فتحها (#${reopenCount || 2}) — مصعدة مركزياً لتكرار الفتح`
            : `مُعاد فتحها (#${reopenCount || 1}) — تنبيه لعميد الفرع`}
        </span>
      );
    }

    switch (status) {
      case 'قيد الانتظار':
      case 'مفتوحة':
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-[6px] text-[12px] font-semibold bg-[#EFF6FF] text-[#1E40AF] dark:bg-blue-950/70 dark:text-blue-200">
            قيد الانتظار (بانتظار التوجيه)
          </span>
        );
      case 'قيد المعالجة':
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-[6px] text-[12px] font-semibold bg-[#FEF9C3] text-[#854D0E] dark:bg-amber-950/60 dark:text-amber-200">
            قيد المعالجة والتنفيذ
          </span>
        );
      case 'تم الحل':
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-[6px] text-[12px] font-semibold bg-[#ECFDF5] text-[#065F46] dark:bg-emerald-950/70 dark:text-emerald-200">
            تم الحل (بانتظار تأكيد الطالب)
          </span>
        );
      case 'مغلقة نهائياً':
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-[6px] text-[12px] font-semibold bg-[#F0FDFA] text-[#115E59] dark:bg-teal-950/70 dark:text-teal-200">
            مغلقة نهائياً
          </span>
        );
      case 'مرفوضة':
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-[6px] text-[12px] font-semibold bg-[#FFF1F2] text-[#9F1239] dark:bg-rose-950/70 dark:text-rose-200">
            مرفوضة
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-[6px] text-[12px] font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {status}
          </span>
        );
    }
  };

  const renderHeaderSortIcon = (active?: 'asc' | 'desc' | 'priority') => (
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
        className={active === 'asc' ? 'text-white' : 'text-white/55'}
      />
      <path
        d="M8.5 7.5L6 10L3.5 7.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={active === 'desc' || active === 'priority' ? 'text-white' : 'text-white/55'}
      />
    </svg>
  );

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'عاجلة':
      case 'حرج':
        return <span className="text-xs font-bold text-red-600 bg-red-50 dark:bg-red-950/40 px-2.5 py-0.5 rounded-md border border-red-200">أولوية عاجلة</span>;
      case 'عالية':
      case 'عاجل':
        return <span className="text-xs font-bold text-amber-600 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-0.5 rounded-md border border-amber-200">أولوية عالية</span>;
      case 'متوسطة':
        return <span className="text-xs font-medium text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 px-2.5 py-0.5 rounded-md border border-sky-200">أولوية متوسطة</span>;
      default:
        return <span className="text-xs font-medium text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-md">أولوية منخفضة</span>;
    }
  };

  const formatRelativeTime = (dateString: string): string => {
    try {
      const date = new Date(dateString);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMins < 1) return 'الآن';
      if (diffMins < 60) return `منذ ${diffMins} دقيقة`;
      if (diffHours < 24) return `منذ ${diffHours} ساعة`;
      if (diffDays === 1) return 'أمس';
      if (diffDays < 7) return `منذ ${diffDays} أيام`;
      return date.toLocaleDateString('ar-EG');
    } catch {
      return dateString;
    }
  };

  // Filtered & sorted tickets
  const filteredTickets = tickets
    .filter((t) => {
      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const tNum = (t.ticketNumber || t._id || '').toLowerCase();
        const sName = (t.studentName || '').toLowerCase();
        const sId = (t.studentId || '').toLowerCase();
        const title = (t.title || '').toLowerCase();
        if (!tNum.includes(query) && !sName.includes(query) && !sId.includes(query) && !title.includes(query)) {
          return false;
        }
      }

      // Category filter
      if (selectedCategory !== 'الكل' && t.category !== selectedCategory) {
        return false;
      }

      // Priority filter
      if (selectedPriority !== 'الكل' && t.priority !== selectedPriority) {
        return false;
      }

      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortBy === 'priority') {
        const priorityWeight: Record<string, number> = { عاجلة: 4, حرج: 4, عالية: 3, عاجل: 3, متوسطة: 2, منخفضة: 1, عادي: 1 };
        const weightA = priorityWeight[a.priority] || 0;
        const weightB = priorityWeight[b.priority] || 0;
        if (weightA !== weightB) {
          return weightB - weightA;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  // Render loading while verifying authentication
  if (showAuthLoader) {
    return (
      <SamsLoader
        variant="fullpage"
        label="جاري التحقق من هوية المستخدم..."
        subLabel="بوابة الشكاوى الأكاديمية"
      />
    );
  }

  // Render unauthorized view
  if (!token || !adminUser || adminUser.role === 'SUPER_ADMIN' || adminUser.role === 'SuperAdmin') {
    return (
      <div className="container mx-auto px-4 py-16 text-center max-w-lg">
        <div className="p-8 rounded-2xl bg-white dark:bg-[#0c1c30] border border-slate-200 dark:border-slate-800 shadow-xl">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-4">
            <ShieldCheckIcon className="w-8 h-8 text-slate-400" />
          </div>
          <h2 className="text-2xl font-bold text-[#0a2240] dark:text-slate-100 mb-2">
            غير مصرح بالدخول
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
            لوحة الشكاوى التشغيلية مخصصة لإدارة الشكاوى المركزية والفروع. حساب مدير النظام العام مخصص لإدارة المنظومة والكوادر.
          </p>
          <Link
            href="/admin/system"
            className="inline-flex items-center gap-2 px-6 py-2.5 font-bold text-white bg-[#0a2240] hover:bg-[#12335c] dark:bg-[#c59b27] dark:hover:bg-[#dfb136] dark:text-[#07182c] rounded-xl shadow-md transition-all"
          >
            الانتقال إلى بوابة إدارة المنظومة والكوادر
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-w-0 pb-16">
      {/* Top Bar Header */}
      <section className="bg-gradient-to-r from-[#0a2240] via-[#0d2e57] to-[#0a2240] text-white py-8 px-4 border-b border-[#c59b27]/30 shadow-md">
        <div className="container mx-auto max-w-[1600px] px-2 sm:px-4">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5 text-xs text-[#c59b27] font-semibold mb-1">
                <span>أكاديمية السادات للعلوم الإدارية</span>
                <span>•</span>
                <span>النظام الموحد للشكاوى والمقترحات</span>
              </div>
              <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
                لوحة المتابعة الإدارية والبت المركزي
              </h1>
            </div>

            {/* Admin identity pill & logout */}
            <div className="flex flex-wrap items-center gap-3 bg-white/10 backdrop-blur-xs p-3 rounded-2xl border border-white/10">
              <div className="w-10 h-10 rounded-full bg-[#c59b27] text-[#0a2240] font-black flex items-center justify-center text-lg">
                {adminUser.fullName.charAt(0)}
              </div>
              <div>
                <div className="text-sm font-bold text-slate-100">
                  {adminUser.fullName}
                </div>
                <div className="text-xs text-[#c59b27] font-medium">
                  {getRoleLabel(adminUser.role)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <main className="container mx-auto max-w-[1600px] px-2 sm:px-4 mt-8">
        {/* Metric summary counters (database-wide within user's tenancy scope) */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mb-8">
          <div className="p-4 rounded-xl bg-white dark:bg-[#0c1c30] border border-slate-300 dark:border-slate-800 shadow-md shadow-slate-900/5 dark:shadow-none">
            <span className="text-xs text-slate-500 dark:text-slate-300 block font-bold">إجمالي الشكاوى بالنطاق</span>
            <span className="text-2xl font-black text-[#0a2240] dark:text-white tabular-nums">
              {scopedStats ? scopedStats.total : '—'}
            </span>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-[#0c1c30] border border-slate-300 dark:border-slate-800 shadow-md shadow-slate-900/5 dark:shadow-none">
            <span className="text-xs text-blue-600 dark:text-blue-300 block font-bold">بانتظار التوجيه</span>
            <span className="text-2xl font-black text-[#1e50a2] dark:text-white tabular-nums">
              {scopedStats ? scopedStats.open : '—'}
            </span>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-[#0c1c30] border border-slate-300 dark:border-slate-800 shadow-md shadow-slate-900/5 dark:shadow-none">
            <span className="text-xs text-amber-600 dark:text-amber-300 block font-bold">قيد المعالجة</span>
            <span className="text-2xl font-black text-amber-600 dark:text-white tabular-nums">
              {scopedStats ? scopedStats.inProgress : '—'}
            </span>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-[#0c1c30] border border-orange-300 dark:border-orange-900/60 shadow-md shadow-orange-950/5 dark:shadow-none">
            <span className="text-xs text-orange-700 dark:text-orange-300 block font-bold">مُعاد فتحها (تحذير)</span>
            <span className="text-2xl font-black text-orange-600 dark:text-orange-300 tabular-nums">
              {scopedStats ? scopedStats.reopened : '—'}
            </span>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-[#0c1c30] border border-slate-300 dark:border-slate-800 shadow-md shadow-slate-900/5 dark:shadow-none">
            <span className="text-xs text-emerald-600 dark:text-emerald-300 block font-bold">تم الحل / مغلقة نهائياً</span>
            <span className="text-2xl font-black text-emerald-600 dark:text-white tabular-nums">
              {scopedStats ? scopedStats.resolved : '—'}
            </span>
          </div>
        </div>

        {/* Filters and search header */}
        <div className="bg-white dark:bg-[#0c1c30] p-4 md:p-6 rounded-2xl border border-sky-200 dark:border-slate-800 shadow-md shadow-sky-950/5 dark:shadow-none mb-6 space-y-4">
          <div className="flex flex-col md:flex-row gap-4 justify-between items-center">
            {/* Search input */}
            <div className="relative w-full md:w-96">
              <input
                type="text"
                placeholder="بحث برقم الشكوى، اسم الطالب، الرقم القومي..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-4 pr-10 py-2 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/80 dark:bg-sky-950/40 text-sm text-slate-900 dark:text-slate-100 placeholder:text-sky-700/60 dark:placeholder:text-sky-300/60 focus:outline-none focus:ring-2 focus:ring-[#1e50a2] focus:bg-white dark:focus:bg-slate-900 transition-all"
              />
              <SearchIcon className="absolute right-3.5 top-2.5 w-4 h-4 text-sky-600 dark:text-sky-400" />
            </div>

            {/* View Mode Toggle & Refresh button */}
            <div className="flex items-center gap-2">
              <div className="inline-flex items-center p-1 rounded-xl bg-sky-100/70 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    viewMode === 'table'
                      ? 'bg-white dark:bg-[#0c1c30] text-[#1e50a2] dark:text-[#c59b27] shadow-xs'
                      : 'text-sky-800 hover:text-sky-950 dark:text-sky-300'
                  }`}
                  title="عرض جدول الفرز السريع"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h18M3 14h18m-9-4v8m-8 0h18a2 2 0 002-2V6a2 2 0 00-2-2H3a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <span>جدول الفرز</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    viewMode === 'cards'
                      ? 'bg-white dark:bg-[#0c1c30] text-[#1e50a2] dark:text-[#c59b27] shadow-xs'
                      : 'text-sky-800 hover:text-sky-950 dark:text-sky-300'
                  }`}
                  title="عرض الكروت التفصيلية"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                  </svg>
                  <span>كروت</span>
                </button>
              </div>

              {/* Refresh button */}
              <button
                type="button"
                onClick={handleManualRefresh}
                disabled={isLoading}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-sky-900 dark:text-sky-200 bg-sky-100/80 hover:bg-sky-200/80 dark:bg-sky-950/60 dark:hover:bg-sky-900/60 border border-sky-200 dark:border-sky-800 rounded-xl transition-all cursor-pointer shadow-xs"
              >
                <svg className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span>تحديث البيانات</span>
              </button>
            </div>
          </div>

          {/* Status Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 border-t border-sky-100 dark:border-slate-800 pt-3">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  if (tab === selectedStatus) return;
                  setIsLoading(true);
                  setNextCursor(null);
                  setHasMore(false);
                  setSelectedTicketIds([]);
                  setSelectedStatus(tab);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  selectedStatus === tab
                    ? 'bg-[#0a2240] text-white dark:bg-[#c59b27] dark:text-[#07182c] shadow-xs'
                    : 'bg-sky-50 dark:bg-sky-950/40 text-sky-900 dark:text-sky-200 border border-sky-200/80 dark:border-sky-800/60 hover:bg-sky-100 dark:hover:bg-sky-900/50'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Advanced Filters & Sorting Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-sky-100 dark:border-slate-800 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              {/* Category Filter */}
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sky-900 dark:text-sky-300">التصنيف:</span>
                <select
                  value={selectedCategory}
                  onChange={(e) => {
                    const nextCategory = e.target.value;
                    if (nextCategory === selectedCategory) return;
                    resetPaginationBeforeFilter();
                    setSelectedCategory(nextCategory);
                  }}
                  className="py-1.5 px-3 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/90 dark:bg-sky-950/50 text-xs font-semibold text-sky-950 dark:text-sky-100 focus:ring-2 focus:ring-[#1e50a2] focus:outline-none cursor-pointer"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Priority Filter */}
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sky-900 dark:text-sky-300">الأولوية:</span>
                <select
                  value={selectedPriority}
                  onChange={(e) => {
                    const nextPriority = e.target.value;
                    if (nextPriority === selectedPriority) return;
                    resetPaginationBeforeFilter();
                    setSelectedPriority(nextPriority);
                  }}
                  className="py-1.5 px-3 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/90 dark:bg-sky-950/50 text-xs font-semibold text-sky-950 dark:text-sky-100 focus:ring-2 focus:ring-[#1e50a2] focus:outline-none cursor-pointer"
                >
                  {PRIORITIES.map((pri) => (
                    <option key={pri} value={pri}>
                      {pri}
                    </option>
                  ))}
                </select>
              </div>

              {/* Sort Order */}
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sky-900 dark:text-sky-300">الترتيب:</span>
                <select
                  value={sortBy}
                  onChange={(e) => {
                    const nextSort = e.target.value as 'newest' | 'oldest' | 'priority';
                    if (nextSort === sortBy) return;
                    const nextApiSort = nextSort === 'oldest' ? 'oldest' : 'newest';
                    if (nextApiSort !== apiSortBy) {
                      resetPaginationBeforeFilter();
                    }
                    setSortBy(nextSort);
                  }}
                  className="py-1.5 px-3 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/90 dark:bg-sky-950/50 text-xs font-semibold text-sky-950 dark:text-sky-100 focus:ring-2 focus:ring-[#1e50a2] focus:outline-none cursor-pointer"
                >
                  <option value="newest">الأحدث أولاً</option>
                  <option value="oldest">الأقدم أولاً (الأطول انتظاراً)</option>
                  <option value="priority">الأعلى أولوية (عاجلة ثم عالية)</option>
                </select>
              </div>

              {/* Reset Filters button */}
              {(selectedCategory !== 'الكل' || selectedPriority !== 'الكل' || searchQuery.trim() !== '') && (
                <button
                  type="button"
                  onClick={() => {
                    const willRefetch =
                      selectedCategory !== 'الكل' ||
                      selectedPriority !== 'الكل' ||
                      debouncedSearch !== '';
                    if (willRefetch) {
                      resetPaginationBeforeFilter();
                    }
                    setSelectedCategory('الكل');
                    setSelectedPriority('الكل');
                    setSearchQuery('');
                    setDebouncedSearch('');
                  }}
                  className="text-xs text-rose-600 dark:text-rose-400 hover:underline font-bold cursor-pointer"
                >
                  إعادة تعيين الفلاتر ✕
                </button>
              )}
            </div>

            {/* Results Counter Pill */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-200 text-xs font-medium shadow-xs">
              <span>النتائج المطابقة:</span>
              <span className="font-bold text-[#1e50a2] dark:text-[#c59b27]">{filteredTickets.length}</span>
              <span>شكوى</span>
            </div>
          </div>
        </div>

        {/* Error notice */}
        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm">
            {error}
          </div>
        )}

        {/* Tickets List */}
        {showTicketsLoader ? (
          <div className="rounded-xl bg-white dark:bg-[#0c1c30] border border-[#E2E8F0] dark:border-slate-800">
            <SamsLoader
              variant="inline"
              label="جاري تحميل البيانات..."
              subLabel="بوابة الشكاوى الأكاديمية"
            />
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="p-16 text-center rounded-2xl bg-white dark:bg-[#0c1c30] border border-slate-300 dark:border-slate-800 shadow-md shadow-slate-900/5 dark:shadow-none">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800/60 flex items-center justify-center mx-auto mb-3">
              <InboxIcon className="w-7 h-7 text-slate-400" />
            </div>
            <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200 mb-1">
              لا توجد شكاوى مطابقة
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              لم يتم العثور على أي شكاوى في نطاق اختصاصك أو وفقاً لمعايير التصفية المحددة.
            </p>
          </div>
        ) : viewMode === 'table' ? (
          /* Institutional Academic Enterprise Complaints Table */
          <div className="rounded-xl bg-white dark:bg-[#0c1c30] border border-[#E2E8F0] dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-[13px] border-collapse">
                <thead className="bg-[#0F2942] text-white">
                  <tr>
                    {canDispatch && (
                      <th scope="col" className="py-3.5 px-3.5 text-center whitespace-nowrap w-11">
                        <label className="relative inline-flex items-center justify-center cursor-pointer align-middle">
                          <input
                            type="checkbox"
                            checked={
                              filteredTickets.length > 0 &&
                              selectedTicketIds.length === filteredTickets.length
                            }
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedTicketIds(filteredTickets.map((t) => t._id));
                              } else {
                                setSelectedTicketIds([]);
                              }
                            }}
                            className="peer appearance-none w-4 h-4 rounded-[4px] border border-white/85 bg-transparent checked:bg-white checked:border-white focus:outline-none focus:ring-2 focus:ring-white/40 transition-colors cursor-pointer"
                            aria-label="تحديد جميع الشكاوى"
                            title="تحديد الكل"
                          />
                          <svg
                            className="pointer-events-none absolute w-3 h-3 text-[#0F2942] opacity-0 peer-checked:opacity-100 transition-opacity"
                            viewBox="0 0 12 12"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M2.5 6.2L5 8.7L9.5 3.5" />
                          </svg>
                        </label>
                      </th>
                    )}
                    <th scope="col" className="py-3.5 px-4 whitespace-nowrap text-[12px] font-semibold text-white">
                      <span className="inline-flex items-center gap-1.5">
                        <span>رقم الشكوى</span>
                        {renderHeaderSortIcon()}
                      </span>
                    </th>
                    <th scope="col" className="py-3.5 px-3.5 whitespace-nowrap text-[12px] font-semibold text-white">
                      <button
                        type="button"
                        onClick={() => {
                          const nextSort = sortBy === 'oldest' ? 'newest' : 'oldest';
                          resetPaginationBeforeFilter();
                          setSortBy(nextSort);
                        }}
                        className="inline-flex items-center gap-1.5 text-white hover:text-white/85 transition-colors cursor-pointer"
                        title="ترتيب حسب التاريخ"
                      >
                        <span>التاريخ / الانتظار</span>
                        {renderHeaderSortIcon(sortBy === 'oldest' ? 'asc' : sortBy === 'newest' ? 'desc' : undefined)}
                      </button>
                    </th>
                    <th scope="col" className="py-3.5 px-4 whitespace-nowrap text-[12px] font-semibold text-white">
                      <span className="inline-flex items-center gap-1.5">
                        <span>التصنيف</span>
                        {renderHeaderSortIcon()}
                      </span>
                    </th>
                    <th scope="col" className="py-3.5 px-4 whitespace-nowrap text-[12px] font-semibold text-white">
                      <span className="inline-flex items-center gap-1.5">
                        <span>توصية الذكاء الاصطناعي</span>
                        {renderHeaderSortIcon()}
                      </span>
                    </th>
                    <th scope="col" className="py-3.5 px-3.5 whitespace-nowrap text-[12px] font-semibold text-white">
                      <span className="inline-flex items-center gap-1.5">
                        <span>الجهة المعتمدة</span>
                        {renderHeaderSortIcon()}
                      </span>
                    </th>
                    <th scope="col" className="py-3.5 px-4 whitespace-nowrap text-[12px] font-semibold text-white">
                      <button
                        type="button"
                        onClick={() => setSortBy(sortBy === 'priority' ? 'newest' : 'priority')}
                        className="inline-flex items-center gap-1.5 text-white hover:text-white/85 transition-colors cursor-pointer"
                        title="ترتيب حسب الأولوية"
                      >
                        <span>الحالة والأولوية</span>
                        {renderHeaderSortIcon(sortBy === 'priority' ? 'priority' : undefined)}
                      </button>
                    </th>
                    <th scope="col" className="py-3.5 px-4 text-center whitespace-nowrap text-[12px] font-semibold text-white">
                      الإجراء السريع
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800 bg-white dark:bg-[#0c1c30]">
                  {filteredTickets.map((ticket) => {
                    const isSelected = drawerTicket?._id === ticket._id;
                    const isChecked = selectedTicketIds.includes(ticket._id);
                    const ticketBranch = getTicketBranch(ticket);
                    const ticketDept = getTicketDepartment(ticket);
                    const ticketEscPresident = isTicketEscalatedToPresident(ticket);
                    const ticketEscCentral = isTicketEscalatedToCentralHead(ticket);
                    const latestReopen = getLatestReopenEntry(ticket);
                    const isReopened = ticket.status === 'مُعاد فتحها';

                    const primaryMetaParts: string[] = [];
                    let deanMetaLine: string | null = null;
                    if (isReopened && latestReopen) {
                      primaryMetaParts.push(
                        `الإغلاق السابق: ${getShortAdminName(
                          latestReopen.previousResolvedBy || ticket.resolution?.resolvedBy,
                          ticketBranch?.name,
                        )}`,
                      );
                      if (!ticketEscCentral && ticket.branchDean?.fullName) {
                        deanMetaLine = `عميد الفرع: ${getShortAdminName(ticket.branchDean, ticketBranch?.name)}`;
                      }
                    } else if (
                      (ticket.status === 'تم الحل' ||
                        ticket.status === 'مغلقة نهائياً' ||
                        ticket.status === 'مرفوضة') &&
                      ticket.resolution?.justification
                    ) {
                      primaryMetaParts.push(
                        `التأكيد: ${getShortResolverName(ticket.resolution, ticketBranch?.name)}`,
                      );
                      if (
                        ticket.status === 'مغلقة نهائياً' &&
                        typeof ticket.resolution?.studentRating === 'number'
                      ) {
                        primaryMetaParts.push(`التقييم: ${ticket.resolution.studentRating}/5`);
                      }
                    }

                    const showResolveAction = canResolveTicket(ticket);
                    const showDispatchAction = canDispatchTicket(ticket);

                    return (
                      <tr
                        key={ticket._id}
                        onClick={() => setDrawerTicket(ticket)}
                        className={`transition-colors cursor-pointer bg-white dark:bg-[#0c1c30] hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40 ${
                          isSelected || isChecked ? 'bg-[#F8FAFC] dark:bg-slate-800/50' : ''
                        }`}
                      >
                        {/* Bulk selection checkbox */}
                        {canDispatch && (
                          <td
                            className="py-4 px-3.5 text-center whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <label className="relative inline-flex items-center justify-center cursor-pointer align-middle">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedTicketIds((prev) => [...prev, ticket._id]);
                                  } else {
                                    setSelectedTicketIds((prev) =>
                                      prev.filter((id) => id !== ticket._id),
                                    );
                                  }
                                }}
                                aria-label={`تحديد الشكوى ${ticket.ticketNumber || ticket._id}`}
                                className="peer appearance-none w-4 h-4 rounded-[4px] border border-[#CBD5E1] dark:border-slate-600 bg-white dark:bg-slate-900 checked:bg-[#0F2942] checked:border-[#0F2942] focus:outline-none focus:ring-2 focus:ring-[#0F2942]/25 transition-colors cursor-pointer"
                              />
                              <svg
                                className="pointer-events-none absolute w-3 h-3 text-white opacity-0 peer-checked:opacity-100 transition-opacity"
                                viewBox="0 0 12 12"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                              >
                                <path d="M2.5 6.2L5 8.7L9.5 3.5" />
                              </svg>
                            </label>
                          </td>
                        )}

                        {/* Ticket Number */}
                        <td className="py-4 px-4 whitespace-nowrap font-mono text-[13px] font-semibold text-[#0F2942] dark:text-slate-100">
                          #{ticket.ticketNumber || ticket._id.slice(-6)}
                        </td>

                        {/* Waiting time / date */}
                        <td className="py-4 px-3.5 whitespace-nowrap">
                          <div className="text-[13px] font-medium text-[#0F172A] dark:text-slate-200">
                            {formatRelativeTime(ticket.createdAt)}
                          </div>
                          <div className="text-[12px] text-[#64748B] dark:text-slate-400 mt-0.5">
                            {new Date(ticket.createdAt).toLocaleDateString('ar-EG')}
                          </div>
                        </td>

                        {/* Category */}
                        <td className="py-4 px-4 whitespace-nowrap">
                          <span className="text-[13px] font-medium text-[#334155] dark:text-slate-200">
                            {ticket.category}
                          </span>
                        </td>

                        {/* AI Recommendation */}
                        <td className="py-4 px-4 whitespace-nowrap">
                          {ticket.aiAnalysis?.recommendedBranch ? (
                            <div>
                              <div className="text-[13px] font-semibold text-[#0F172A] dark:text-slate-100">
                                {ticket.aiAnalysis.recommendedBranch}
                                {ticket.aiAnalysis.recommendedDepartment
                                  ? ` - ${ticket.aiAnalysis.recommendedDepartment}`
                                  : ''}
                              </div>
                              {typeof ticket.aiAnalysis.confidence === 'number' && (
                                <div className="text-[12px] text-[#64748B] dark:text-slate-400 mt-0.5">
                                  نسبة المطابقة: {Math.round(ticket.aiAnalysis.confidence * 100)}%
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-[12px] text-[#64748B] dark:text-slate-400">
                              قيد التحليل الآلي
                            </span>
                          )}
                        </td>

                        {/* Assigned Destination */}
                        <td className="py-4 px-3.5 whitespace-nowrap">
                          {ticketBranch ? (
                            <div>
                              <div className="text-[13px] font-semibold text-[#0F172A] dark:text-slate-100">
                                {ticketBranch.name}
                              </div>
                              {ticketDept && (
                                <div className="text-[12px] text-[#64748B] dark:text-slate-400 mt-0.5">
                                  {ticketDept.name}
                                </div>
                              )}
                            </div>
                          ) : ticket.status === 'تم الحل' || ticket.status === 'مغلقة نهائياً' ? (
                            <span className="text-[12px] font-medium text-[#334155] dark:text-slate-300">
                              معالجة مركزية مكتملة
                            </span>
                          ) : ticket.status === 'مرفوضة' ? (
                            <span className="text-[12px] font-medium text-[#334155] dark:text-slate-300">
                              قرار إداري مركزي
                            </span>
                          ) : (
                            <span className="text-[12px] text-[#64748B] dark:text-slate-400">
                              بانتظار التوجيه
                            </span>
                          )}
                        </td>

                        {/* Status & Priority */}
                        <td className="py-4 px-4 whitespace-nowrap">
                          <div className="flex flex-col gap-1.5 items-start">
                            {getStatusBadge(
                              ticket.status,
                              ticketEscPresident,
                              ticketEscCentral,
                              ticket.reopenCount,
                            )}
                            <div className="flex flex-col gap-0.5 text-[12px] text-[#64748B] dark:text-slate-400 font-normal">
                              <span>
                                {renderPriorityInline(ticket.priority)}
                                {primaryMetaParts.length > 0
                                  ? ` • ${primaryMetaParts.join(' • ')}`
                                  : ''}
                              </span>
                              {deanMetaLine && <span>• {deanMetaLine}</span>}
                            </div>
                          </div>
                        </td>

                        {/* Quick Actions */}
                        <td className="py-4 px-4 whitespace-nowrap text-center">
                          <div className="inline-flex items-center gap-2">
                            {showResolveAction && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setResolveTicketTarget(ticket);
                                }}
                                className="px-3.5 py-1.5 text-[12px] font-semibold text-white bg-[#0F2942] hover:bg-[#173B5E] dark:bg-[#1E4068] dark:hover:bg-[#275182] rounded-[6px] transition-colors cursor-pointer"
                                title="البت الإداري في الشكوى"
                              >
                                بت إداري
                              </button>
                            )}

                            {showDispatchAction && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDispatchTicketTarget(ticket);
                                }}
                                className={
                                  !isReopened && !showResolveAction
                                    ? 'px-3.5 py-1.5 text-[12px] font-semibold text-white bg-[#0F2942] hover:bg-[#173B5E] dark:bg-[#1E4068] dark:hover:bg-[#275182] rounded-[6px] transition-colors cursor-pointer'
                                    : 'px-3 py-1.5 text-[12px] font-medium text-[#334155] dark:text-slate-200 bg-white dark:bg-transparent hover:bg-[#F8FAFC] dark:hover:bg-slate-800 border border-[#CBD5E1] dark:border-slate-600 rounded-[6px] transition-colors cursor-pointer'
                                }
                                title="توجيه أو تصعيد الشكوى"
                              >
                                {isReopened ? 'إعادة توجيه' : 'توجيه'}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDrawerTicket(ticket);
                              }}
                              className="px-3 py-1.5 text-[12px] font-medium text-[#334155] dark:text-slate-200 bg-white dark:bg-transparent hover:bg-[#F8FAFC] dark:hover:bg-slate-800 border border-[#CBD5E1] dark:border-slate-600 rounded-[6px] transition-colors cursor-pointer"
                              title="معاينة تفاصيل الشكوى"
                            >
                              معاينة
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          /* Cards view */
          <div className="space-y-4">
            {filteredTickets.map((ticket) => {
              const isAiExpanded = expandedAiTicketId === ticket._id;
              const cardBranch = getTicketBranch(ticket);
              const cardDept = getTicketDepartment(ticket);
              const cardEscPresident = isTicketEscalatedToPresident(ticket);
              const cardEscCentral = isTicketEscalatedToCentralHead(ticket);
              const cardLatestReopen = getLatestReopenEntry(ticket);
              const cardEscReason = ticket.escalationReason || ticket.routing?.escalationReason;

              return (
                <div
                  key={ticket._id}
                  className={`p-5 md:p-6 rounded-2xl bg-white dark:bg-[#0c1c30] border shadow-md shadow-slate-900/5 dark:shadow-none hover:border-[#c59b27]/60 transition-all ${
                    ticket.status === 'مُعاد فتحها'
                      ? 'border-orange-400 dark:border-orange-700'
                      : 'border-slate-300 dark:border-slate-800'
                  }`}
                >
                  {/* Top metadata */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-3">
                      {canDispatch && (
                        <input
                          type="checkbox"
                          checked={selectedTicketIds.includes(ticket._id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedTicketIds((prev) => [...prev, ticket._id]);
                            } else {
                              setSelectedTicketIds((prev) => prev.filter((id) => id !== ticket._id));
                            }
                          }}
                          className="w-4 h-4 rounded text-[#1e50a2] focus:ring-[#c59b27] cursor-pointer ml-1"
                        />
                      )}
                      <span className="font-mono font-bold text-sm text-[#0a2240] dark:text-[#c59b27]">
                        #{ticket.ticketNumber || ticket._id.slice(-6)}
                      </span>
                      {getStatusBadge(
                        ticket.status,
                        cardEscPresident,
                        cardEscCentral,
                        ticket.reopenCount,
                      )}
                      {getPriorityBadge(ticket.priority)}
                    </div>

                    <div className="text-xs text-slate-400">
                      تاريخ التقديم: {new Date(ticket.createdAt).toLocaleString('ar-EG')}
                    </div>
                  </div>

                  {/* Reopen Warning Banner for Branch Dean / Central Complaints Head */}
                  {ticket.status === 'مُعاد فتحها' && cardLatestReopen && (
                    <div
                      className={`mt-3.5 p-3.5 rounded-xl border text-xs space-y-1.5 ${
                        cardEscCentral
                          ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                          : 'bg-orange-50 dark:bg-orange-950/40 border-orange-300 dark:border-orange-800 text-orange-900 dark:text-orange-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                        <span>
                          {cardEscCentral
                            ? `مصعدة مركزياً لتكرار الفتح — إعادة الفتح #${cardLatestReopen.reopenNumber} (الحد الأقصى)`
                            : `تنبيه لعميد الفرع${ticket.branchDean?.fullName ? `: ${getShortAdminName(ticket.branchDean, cardBranch?.name)}` : ''} — إعادة الفتح #${cardLatestReopen.reopenNumber}`}
                        </span>
                        <span className="bg-white/80 dark:bg-slate-900/70 px-2.5 py-0.5 rounded-lg border border-current/20">
                          الموظف الذي أغلقها سابقاً:{' '}
                          {getAdminPersonDisplay(
                            cardLatestReopen.previousResolvedBy || ticket.resolution?.resolvedBy,
                            cardBranch?.name,
                          )}
                        </span>
                      </div>
                      <p className="leading-relaxed">
                        <span className="font-bold">سبب اعتراض الطالب:</span> {cardLatestReopen.reason}
                      </p>
                    </div>
                  )}

                  {/* Prominent AI Recommendation Banner if available */}
                  {ticket.aiAnalysis?.recommendedBranch && (
                    <div className="mt-3.5 p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-300/80 dark:border-amber-800/60 flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2">
                        <CompassIcon className="w-4 h-4 text-[#c59b27] shrink-0" />
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          ترشيح الذكاء الاصطناعي للاختصاص:
                        </span>
                        <span className="text-xs font-bold text-[#1e50a2] dark:text-[#c59b27] bg-white dark:bg-slate-900 px-2.5 py-0.5 rounded-lg border border-slate-200 dark:border-slate-800 shadow-xs">
                          {ticket.aiAnalysis.recommendedBranch}
                          {ticket.aiAnalysis.recommendedDepartment ? ` - ${ticket.aiAnalysis.recommendedDepartment}` : ''}
                        </span>
                        {typeof ticket.aiAnalysis.confidence === 'number' && (
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            (ثقة: {Math.round(ticket.aiAnalysis.confidence * 100)}%)
                          </span>
                        )}
                      </div>

                      {canDispatch && (ticket.status === 'قيد الانتظار' || ticket.status === 'مفتوحة') && (
                        <button
                          type="button"
                          onClick={() => setDispatchTicketTarget(ticket)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#0a2240] hover:bg-[#12335c] rounded-lg shadow-xs border border-[#c59b27]/30 transition-all cursor-pointer"
                        >
                          <CompassIcon className="w-3.5 h-3.5 text-[#dfb136]" />
                          <span>تأكيد واعتماد التوجيه</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Body: Title and Student Info */}
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="md:col-span-2 space-y-3">
                      <div>
                        <span className="text-xs font-bold text-[#c59b27] block mb-1">
                          التصنيف: {ticket.category}
                        </span>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                          {ticket.subject || ticket.title || 'بدون عنوان'}
                        </h3>
                      </div>
                      <p className="text-sm text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/60 p-3.5 rounded-xl border border-slate-200/60 dark:border-slate-800 whitespace-pre-wrap leading-relaxed">
                        {ticket.description}
                      </p>

                      {/* Resolution notes if resolved */}
                      {ticket.resolution?.justification && (
                        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs space-y-1">
                          <span className="font-bold text-emerald-800 dark:text-emerald-300 block">
                            حيثيات البت الإداري — تأكيد ({getResolverDisplay(ticket.resolution, cardBranch?.name)}):
                          </span>
                          <p className="text-emerald-900 dark:text-emerald-200 leading-relaxed">
                            {ticket.resolution.justification}
                          </p>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                            {ticket.resolution.resolvedAt && (
                              <span>
                                تاريخ القرار:{' '}
                                {new Date(ticket.resolution.resolvedAt).toLocaleString('ar-EG')}
                              </span>
                            )}
                            {typeof ticket.resolution.studentRating === 'number' && (
                              <span className="font-bold text-[#a47f1c] dark:text-[#dfb136]">
                                تقييم الطالب: {'★'.repeat(ticket.resolution.studentRating)} (
                                {ticket.resolution.studentRating}/5)
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Escalation notice if escalated */}
                      {cardEscPresident && cardEscReason && (
                        <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900 text-xs">
                          <span className="font-bold text-purple-800 dark:text-purple-300 block mb-1">
                            موجب التصعيد لمكتب رئيس الأكاديمية:
                          </span>
                          <p className="text-purple-900 dark:text-purple-200">{cardEscReason}</p>
                        </div>
                      )}
                    </div>

                    {/* Simplified Student Identity & Assigned Destination */}
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                      <div>
                        <span className="text-slate-400 block mb-0.5">مقدم الشكوى:</span>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                            {ticket.studentName}
                          </span>
                          <button
                            type="button"
                            onClick={() => setDrawerTicket(ticket)}
                            className="text-[11px] text-[#1e50a2] dark:text-[#c59b27] font-semibold hover:underline cursor-pointer"
                          >
                            عرض البيانات الكاملة
                          </button>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                        <span className="text-slate-400 block mb-0.5">جهة الاختصاص المعتمدة:</span>
                        {cardBranch ? (
                          <div className="font-bold text-[#0a2240] dark:text-[#c59b27]">
                            {cardBranch.name || 'الفرع المحدد'}
                            {cardDept && ` - ${cardDept.name}`}
                          </div>
                        ) : ticket.status === 'تم الحل' || ticket.status === 'مغلقة نهائياً' ? (
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">معالجة مركزية مكتملة</span>
                        ) : ticket.status === 'مرفوضة' ? (
                          <span className="text-rose-700 dark:text-rose-400 font-semibold">قرار إداري مركزي</span>
                        ) : (
                          <span className="text-amber-600 dark:text-amber-400 font-medium">في انتظار التوجيه المركزي</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* AI Advisory Card Accordion */}
                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setExpandedAiTicketId(isAiExpanded ? null : ticket._id)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0a2240] dark:text-[#c59b27] hover:underline cursor-pointer"
                      >
                        <CompassIcon className="w-4 h-4 text-[#c59b27]" />
                        <span>{isAiExpanded ? 'إخفاء التحليل الاستشاري' : 'عرض تقرير تحليل الذكاء الاصطناعي المفصل'}</span>
                        <span className="text-xs">{isAiExpanded ? '▲' : '▼'}</span>
                      </button>

                      {/* Action buttons */}
                      <div className="flex items-center gap-2">
                        {canDispatchTicket(ticket) && (
                          <button
                            type="button"
                            onClick={() => setDispatchTicketTarget(ticket)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0a2240] hover:bg-[#12335c] rounded-xl shadow-xs border border-[#c59b27]/30 transition-all cursor-pointer"
                          >
                            <CompassIcon className="w-3.5 h-3.5 text-[#dfb136]" />
                            <span>توجيه / تصعيد الشكوى</span>
                          </button>
                        )}

                        {canResolveTicket(ticket) && (
                          <button
                            type="button"
                            onClick={() => setResolveTicketTarget(ticket)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs transition-all cursor-pointer"
                          >
                            <ScaleIcon className="w-3.5 h-3.5" />
                            <span>البت الإداري في الشكوى</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {isAiExpanded && (
                      <div className="mt-4">
                        <AiAdvisoryCard analysis={ticket.aiAnalysis} />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {/* Load More Button */}
                {/* Pagination Footer / Load More */}
        {!isLoading && tickets.length > 0 && (
          <div className="mt-6 flex flex-col items-center gap-2">
            {hasMore ? (
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={isLoadingMore}
                className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-bold text-white bg-[#0a2240] hover:bg-[#12335c] dark:bg-[#c59b27] dark:hover:bg-[#dfb136] dark:text-[#07182c] rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoadingMore && <RefreshIcon className="w-4 h-4 animate-spin" />}
                <span>{isLoadingMore ? 'جاري تحميل الشكاوى...' : 'عرض المزيد من الشكاوى'}</span>
              </button>
            ) : (
              <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">
                تم عرض جميع الشكاوى المحملة ({tickets.length})
              </span>
            )}
          </div>
        )}

      </main>

      {/* Floating Bulk Action Bar */}
      {canDispatch && selectedTicketIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-[#0a2240] text-white px-6 py-3.5 rounded-2xl shadow-2xl border border-[#c59b27]/50 flex items-center gap-4 animate-in slide-in-from-bottom duration-200 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#c59b27] animate-pulse" />
            <span className="text-xs font-bold text-slate-100">
              تم تحديد <span className="text-[#c59b27] font-black text-sm">{selectedTicketIds.length}</span> شكاوى
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsBulkDispatchOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#0a2240] bg-[#c59b27] hover:bg-[#dfb136] rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <CompassIcon className="w-3.5 h-3.5" />
            <span>توجيه جماعي للشكاوى المحددة</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedTicketIds([])}
            className="text-xs text-slate-300 hover:text-white underline cursor-pointer"
          >
            إلغاء التحديد
          </button>
        </div>
      )}

      {/* Centered Landscape Modal for Ticket Quick Inspection */}
      {drawerTicket && (() => {
        const modalBranch = drawerTicket.assignedBranch || drawerTicket.routing?.assignedBranchId || null;
        const modalDepartment = drawerTicket.assignedDepartment || drawerTicket.routing?.assignedDepartmentId || null;
        const modalIsEscalated = Boolean(
          drawerTicket.isEscalatedToPresident ?? drawerTicket.routing?.isEscalatedToPresident,
        );
        const modalEscalationReason =
          drawerTicket.escalationReason || drawerTicket.routing?.escalationReason;
        const modalTitle = drawerTicket.subject || drawerTicket.title || 'بدون عنوان';

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-150">
            {/* Native clickable backdrop for accessibility */}
            <button
              type="button"
              aria-label="إغلاق نافذة تفاصيل الشكوى"
              onClick={() => setDrawerTicket(null)}
              className="absolute inset-0 w-full h-full cursor-default"
            />

            <div
              className="relative z-10 w-full max-w-5xl max-h-[86vh] bg-white dark:bg-[#0c1c30] rounded-2xl shadow-2xl flex flex-col border border-[#0a2240]/30 dark:border-[#c59b27]/30 overflow-hidden animate-in zoom-in-95 duration-200"
              role="dialog"
              aria-modal="true"
              aria-labelledby="ticket-preview-modal-title"
            >
              {/* Signature Platform Blue Header */}
              <div className="px-6 py-4 bg-gradient-to-r from-[#0a2240] via-[#0d2e57] to-[#0a2240] text-white border-b-2 border-[#c59b27]/60 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="relative w-9 h-9 rounded-full overflow-hidden ring-2 ring-[#c59b27]/80 bg-white p-0.5 shrink-0">
                      <Image
                        src="/images/SAMS شعار الاكاديمية.jpeg"
                        alt="شعار أكاديمية السادات"
                        fill
                        sizes="36px"
                        className="object-contain"
                      />
                    </div>
                    <div>
                      <span className="block text-[10px] font-semibold text-[#dfb136] leading-none mb-0.5">
                        بطاقة معاينة الشكوى الرسمية
                      </span>
                      <span className="font-mono font-black text-base sm:text-lg text-white tracking-wide">
                        #{drawerTicket.ticketNumber || drawerTicket._id.slice(-6)}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {getStatusBadge(
                      drawerTicket.status,
                      modalIsEscalated,
                      isTicketEscalatedToCentralHead(drawerTicket),
                      drawerTicket.reopenCount,
                    )}
                    {getPriorityBadge(drawerTicket.priority)}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setDrawerTicket(null)}
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-200 hover:text-white bg-white/10 hover:bg-white/20 border border-white/15 transition-colors cursor-pointer"
                  title="إغلاق نافذة المعاينة"
                  aria-label="إغلاق نافذة المعاينة"
                >
                  <CloseIcon className="w-5 h-5" />
                </button>
              </div>

              {/* Landscape Body with Full-Body 30% Opacity Academy Logo Watermark */}
              <div className="relative flex-1 overflow-hidden flex flex-col bg-white dark:bg-[#0c1c30]">
                {/* Full-body Academy Logo Watermark (30% opacity) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden p-4"
                >
                  <div className="relative w-full h-full">
                    <Image
                      src="/images/SAMS شعار الاكاديمية.jpeg"
                      alt=""
                      fill
                      sizes="(max-width: 1024px) 90vw, 1024px"
                      className="object-contain opacity-30 mix-blend-multiply dark:mix-blend-normal"
                    />
                  </div>
                </div>

                {/* Scrollable Two-Column Landscape Content */}
                <div className="relative z-10 flex-1 overflow-y-auto p-5 sm:p-6">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    {/* Right / Main Column: Subject, Description, AI & Decisions */}
                    <div className="lg:col-span-7 space-y-4">
                      {/* Category and Title */}
                      <div className="p-4 rounded-xl bg-white dark:bg-[#0a192c] border border-slate-200 dark:border-slate-700 shadow-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                          <span className="text-xs font-bold text-[#c59b27]">
                            التصنيف: {drawerTicket.category}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            تاريخ التقديم: {new Date(drawerTicket.createdAt).toLocaleString('ar-EG')} ({formatRelativeTime(drawerTicket.createdAt)})
                          </span>
                        </div>
                        <h2
                          id="ticket-preview-modal-title"
                          className="text-lg sm:text-xl font-black text-[#0a2240] dark:text-white leading-snug"
                        >
                          {modalTitle}
                        </h2>
                      </div>

                      {/* Full Description */}
                      <div className="p-4 rounded-xl bg-white dark:bg-[#0a192c] border border-slate-200 dark:border-slate-700 shadow-xs">
                        <h4 className="text-xs font-bold text-[#0a2240] dark:text-[#dfb136] mb-2">
                          نص وموضوع الشكوى:
                        </h4>
                        <div className="text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
                          {drawerTicket.description}
                        </div>
                      </div>

                      {/* Reopen Alert & History Box (100% solid opaque) */}
                      {drawerTicket.reopenHistory && drawerTicket.reopenHistory.length > 0 && (
                        <div className="p-4 rounded-xl bg-orange-50 dark:bg-orange-950 border border-orange-300 dark:border-orange-800 shadow-xs text-xs space-y-2">
                          <div className="font-bold text-orange-900 dark:text-orange-200">
                            {isTicketEscalatedToCentralHead(drawerTicket)
                              ? `مصعدة مركزياً لتكرار الفتح — سجل إعادة الفتح (${drawerTicket.reopenCount || drawerTicket.reopenHistory.length}/2)`
                              : `تنبيه لعميد الفرع${drawerTicket.branchDean?.fullName ? `: ${getShortAdminName(drawerTicket.branchDean, modalBranch?.name)}` : ''} — سجل إعادة الفتح (${drawerTicket.reopenCount || drawerTicket.reopenHistory.length}/2)`}
                          </div>
                          <div className="space-y-2">
                            {drawerTicket.reopenHistory.map((entry) => (
                              <div
                                key={`${entry.reopenNumber}-${entry.reopenedAt}`}
                                className="p-3 rounded-lg bg-white dark:bg-[#0a192c] border border-orange-200 dark:border-orange-800 space-y-1"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-orange-800 dark:text-orange-300">
                                  <span>
                                    إعادة الفتح #{entry.reopenNumber} — أُغلقت سابقاً بواسطة:{' '}
                                    {getAdminPersonDisplay(entry.previousResolvedBy, modalBranch?.name)}
                                  </span>
                                  <span className="text-[10px] font-normal text-slate-500">
                                    {new Date(entry.reopenedAt).toLocaleString('ar-EG')}
                                  </span>
                                </div>
                                <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                                  سبب اعتراض الطالب: {entry.reason}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Resolution notes if resolved or rejected */}
                      {drawerTicket.resolution?.justification && (
                        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950 border border-emerald-200 dark:border-emerald-800 shadow-xs text-xs space-y-1.5">
                          <span className="font-bold text-emerald-800 dark:text-emerald-300 block">
                            حيثيات البت الإداري — تأكيد ({getResolverDisplay(drawerTicket.resolution, modalBranch?.name)}):
                          </span>
                          <p className="text-emerald-900 dark:text-emerald-100 leading-relaxed">
                            {drawerTicket.resolution.justification}
                          </p>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-emerald-700 dark:text-emerald-400">
                            {drawerTicket.resolution.resolvedAt && (
                              <span>
                                تاريخ القرار:{' '}
                                {new Date(drawerTicket.resolution.resolvedAt).toLocaleString('ar-EG')}
                              </span>
                            )}
                            {drawerTicket.status === 'تم الحل' &&
                              drawerTicket.resolution.confirmationDeadline && (
                                <span className="font-bold text-amber-800 dark:text-amber-300">
                                  مهلة تأكيد الطالب حتى:{' '}
                                  {new Date(
                                    drawerTicket.resolution.confirmationDeadline,
                                  ).toLocaleString('ar-EG')}
                                </span>
                              )}
                            {drawerTicket.status === 'مغلقة نهائياً' && (
                              <span className="font-bold text-teal-800 dark:text-teal-300">
                                {drawerTicket.resolution.closureType === 'STUDENT_CONFIRMED'
                                  ? 'إغلاق بتأكيد الطالب'
                                  : 'إغلاق تلقائي بعد 72 ساعة'}
                              </span>
                            )}
                          </div>
                          {typeof drawerTicket.resolution.studentRating === 'number' && (
                            <div className="pt-1.5 border-t border-emerald-200 dark:border-emerald-800 text-xs font-bold text-[#a47f1c] dark:text-[#dfb136]">
                              تقييم الطالب: {'★'.repeat(drawerTicket.resolution.studentRating)}
                              {'☆'.repeat(5 - drawerTicket.resolution.studentRating)} (
                              {drawerTicket.resolution.studentRating}/5)
                              {drawerTicket.resolution.studentFeedback && (
                                <span className="block font-normal text-emerald-900 dark:text-emerald-200 mt-0.5">
                                  ملاحظة الطالب: {drawerTicket.resolution.studentFeedback}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Escalation notice if escalated */}
                      {modalIsEscalated && modalEscalationReason && (
                        <div className="p-4 rounded-xl bg-purple-50 dark:bg-purple-950 border border-purple-200 dark:border-purple-800 shadow-xs text-xs">
                          <span className="font-bold text-purple-800 dark:text-purple-300 block mb-1">
                            موجب التصعيد لمكتب رئيس الأكاديمية:
                          </span>
                          <p className="text-purple-900 dark:text-purple-100 leading-relaxed">
                            {modalEscalationReason}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Left / Side Column: Student Details, Routing, AI Recommendation */}
                    <div className="lg:col-span-5 space-y-4">
                      {/* Student Identity Card */}
                      <div className="p-4 rounded-xl bg-white dark:bg-[#0a192c] border border-slate-200 dark:border-slate-700 shadow-xs space-y-2.5 text-xs">
                        <h4 className="font-bold text-[#0a2240] dark:text-[#dfb136] pb-1.5 border-b border-slate-200 dark:border-slate-700">
                          بيانات مقدم الشكوى:
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">الاسم:</span>
                            <span className="font-bold text-slate-900 dark:text-slate-100">{drawerTicket.studentName}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">الهاتف:</span>
                            <span className="font-mono text-slate-800 dark:text-slate-200" dir="ltr">
                              {drawerTicket.studentPhone || 'غير مسجل'}
                            </span>
                          </div>
                          <div className="sm:col-span-2">
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">البريد الإلكتروني:</span>
                            <span className="font-mono text-slate-800 dark:text-slate-200 break-all block">
                              {drawerTicket.studentEmail}
                            </span>
                          </div>
                          {drawerTicket.studentId && (
                            <div className="sm:col-span-2">
                              <span className="text-slate-500 dark:text-slate-400 block text-[11px]">الرقم القومي / الجامعي:</span>
                              <span className="font-mono text-slate-800 dark:text-slate-200">{drawerTicket.studentId}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Assigned Destination & Branch Dean */}
                      <div className="p-4 rounded-xl bg-white dark:bg-[#0a192c] border border-slate-200 dark:border-slate-700 shadow-xs space-y-2.5">
                        <div>
                          <span className="text-xs text-[#0a2240] dark:text-[#dfb136] block mb-1 font-bold">
                            جهة الاختصاص المعتمدة:
                          </span>
                          {modalBranch ? (
                            <div className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                              {modalBranch.name}
                              {modalDepartment && ` - ${modalDepartment.name}`}
                            </div>
                          ) : drawerTicket.status === 'تم الحل' || drawerTicket.status === 'مغلقة نهائياً' ? (
                            <span className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
                              معالجة مركزية مكتملة
                            </span>
                          ) : drawerTicket.status === 'مرفوضة' ? (
                            <span className="text-xs text-rose-700 dark:text-rose-400 font-semibold">
                              قرار إداري مركزي
                            </span>
                          ) : (
                            <span className="text-xs text-amber-700 dark:text-amber-400 font-semibold italic">
                              في انتظار التوجيه المركزي
                            </span>
                          )}
                        </div>

                        {drawerTicket.branchDean?.fullName && (
                          <div className="pt-2 border-t border-slate-200 dark:border-slate-700 text-xs">
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">
                              عميد الفرع المسؤول:
                            </span>
                            <span className="font-bold text-[#0F2942] dark:text-slate-100">
                              {getShortAdminName(drawerTicket.branchDean, modalBranch?.name)}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* AI Recommendation Section */}
                      <div className="p-4 rounded-xl bg-white dark:bg-[#0a192c] border border-slate-200 dark:border-slate-700 shadow-xs">
                        <h4 className="text-xs font-bold text-[#0a2240] dark:text-[#dfb136] mb-2 flex items-center gap-1.5">
                          <CompassIcon className="w-4 h-4 text-[#c59b27]" />
                          <span>تحليل واقتراح الذكاء الاصطناعي:</span>
                        </h4>
                        <AiAdvisoryCard analysis={drawerTicket.aiAnalysis} />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Footer Actions */}
              <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex items-center justify-between gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setDrawerTicket(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-all cursor-pointer"
                >
                  إغلاق
                </button>

                <div className="flex items-center gap-2">
                  {canDispatchTicket(drawerTicket) && (
                    <button
                      type="button"
                      onClick={() => {
                        const t = drawerTicket;
                        setDrawerTicket(null);
                        setDispatchTicketTarget(t);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0a2240] hover:bg-[#12335c] rounded-xl shadow-xs border border-[#c59b27]/40 transition-all cursor-pointer"
                    >
                      <CompassIcon className="w-3.5 h-3.5 text-[#dfb136]" />
                      <span>توجيه / تصعيد الشكوى</span>
                    </button>
                  )}

                  {canResolveTicket(drawerTicket) && (
                    <button
                      type="button"
                      onClick={() => {
                        const t = drawerTicket;
                        setDrawerTicket(null);
                        setResolveTicketTarget(t);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs transition-all cursor-pointer"
                    >
                      <ScaleIcon className="w-3.5 h-3.5" />
                      <span>البت الإداري في الشكوى</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modals */}
      {dispatchTicketTarget && (
        <DispatchModal
          key={dispatchTicketTarget._id}
          ticket={dispatchTicketTarget}
          branches={branches}
          isOpen={true}
          token={token || ''}
          onClose={() => setDispatchTicketTarget(null)}
          onSuccess={() => {
            setDispatchTicketTarget(null);
            handleManualRefresh();
          }}
        />
      )}

      {resolveTicketTarget && (
        <ResolveModal
          ticket={resolveTicketTarget}
          isOpen={true}
          token={token || ''}
          onClose={() => setResolveTicketTarget(null)}
          onSuccess={() => {
            setResolveTicketTarget(null);
            handleManualRefresh();
          }}
        />
      )}

      {/* Bulk Dispatch Modal */}
      {isBulkDispatchOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative w-full max-w-lg bg-white dark:bg-[#0c1c30] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-6 sm:p-8 animate-in fade-in duration-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <CompassIcon className="w-5 h-5 text-[#c59b27]" />
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  توجيه جماعي للشكاوى المحددة ({selectedTicketIds.length} شكوى)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsBulkDispatchOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg cursor-pointer"
              >
                <CloseIcon className="w-5 h-5" />
              </button>
            </div>

            {bulkError && (
              <div className="mt-4 p-3 text-xs text-red-700 bg-red-100 dark:bg-red-950/60 dark:text-red-300 rounded-xl border border-red-200 dark:border-red-900">
                {bulkError}
              </div>
            )}

            <form onSubmit={handleBulkDispatchSubmit} className="space-y-4 mt-4 text-xs">
              <div>
                <label htmlFor="bulk-branch-select" className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  الفرع المستهدف بالتوجيه الجماعي:
                </label>
                <select
                  id="bulk-branch-select"
                  value={bulkBranchId}
                  onChange={(e) => setBulkBranchId(e.target.value)}
                  className="w-full py-2 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-[#c59b27] focus:outline-none"
                >
                  {branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="bulk-dept-select" className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  القسم أو الإدارة المختصة (اختياري):
                </label>
                <select
                  id="bulk-dept-select"
                  value={bulkDeptId}
                  onChange={(e) => setBulkDeptId(e.target.value)}
                  disabled={bulkDepartments.length === 0}
                  className="w-full py-2 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-[#c59b27] focus:outline-none"
                >
                  <option value="">كافة أقسام الفرع / غير محدد</option>
                  {bulkDepartments.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="bulk-priority-select" className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  اعتماد درجة الأولوية الرسمية (اختياري):
                </label>
                <select
                  id="bulk-priority-select"
                  value={bulkPriority}
                  onChange={(e) => setBulkPriority(e.target.value as TicketPriority | '')}
                  className="w-full py-2 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-[#c59b27] focus:outline-none"
                >
                  <option value="">الإبقاء على الأولوية الحالية</option>
                  <option value="عاجلة">عاجلة</option>
                  <option value="عالية">عالية</option>
                  <option value="متوسطة">متوسطة</option>
                  <option value="منخفضة">منخفضة</option>
                </select>
              </div>

              <div>
                <label htmlFor="bulk-dispatch-note" className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  ملاحظات التوجيه الجماعي:
                </label>
                <textarea
                  id="bulk-dispatch-note"
                  value={bulkDispatchNote}
                  onChange={(e) => setBulkDispatchNote(e.target.value)}
                  placeholder="ملاحظات أو توجيهات موحدة لكافة الشكاوى المحددة..."
                  rows={3}
                  className="w-full py-2 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-[#c59b27] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsBulkDispatchOpen(false)}
                  disabled={isBulkSubmitting}
                  className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isBulkSubmitting || !bulkBranchId}
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-[#0a2240] hover:bg-[#12335c] rounded-xl shadow-md cursor-pointer disabled:opacity-50"
                >
                  {isBulkSubmitting ? (
                    <>
                      <RefreshIcon className="w-3.5 h-3.5 animate-spin" />
                      <span>جاري إرسال التوجيه الجماعي...</span>
                    </>
                  ) : (
                    <>
                      <CompassIcon className="w-3.5 h-3.5 text-[#dfb136]" />
                      <span>تأكيد التوجيه لـ ({selectedTicketIds.length}) شكوى</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
