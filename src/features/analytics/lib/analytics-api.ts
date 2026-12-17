import type { AdminTicket } from '../../admin/lib/admin-api';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

export type AnalyticsRange = '7d' | '30d' | '90d' | 'all';
export type BranchHealthStatus = 'excellent' | 'warning' | 'critical' | 'no_data';

export interface ExecutiveSummary {
  range?: AnalyticsRange;
  totalTickets: number;
  openTickets: number;
  inProgressTickets: number;
  resolvedTickets: number;
  pendingConfirmationTickets: number;
  closedTickets: number;
  reopenedTickets: number;
  everReopenedTickets: number;
  centralEscalatedReopens: number;
  rejectedTickets: number;
  overdueTickets: number;
  escalatedCount: number;
  resolutionRate: number;
  reopenRate: number;
  slaComplianceRate: number | null;
  averageResolutionHours: number;
  averageStudentRating: number | null;
  ratedTicketsCount: number;
}

export interface BranchAnalytics {
  branchId: string;
  name: string;
  code: string;
  total: number;
  resolved: number;
  closed: number;
  inProgress: number;
  reopened: number;
  rejected: number;
  overdueCount: number;
  everReopened: number;
  escalated: number;
  resolutionRate: number;
  rejectionRate: number;
  reopenRate: number;
  avgResponseHours: number | null;
  slaComplianceRate: number | null;
  healthStatus: BranchHealthStatus;
}

export interface DepartmentAnalytics {
  departmentId: string;
  name: string;
  code: string;
  total: number;
  resolved: number;
  inProgress: number;
  reopened: number;
  rejected: number;
  overdueCount: number;
  resolutionRate: number;
  reopenRate: number;
  avgResponseHours: number | null;
  slaComplianceRate: number | null;
}

export interface StalledTicket {
  _id: string;
  ticketNumber: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  departmentName: string;
  createdAt: string;
  dispatchedAt: string | null;
  elapsedHours: number;
  isOverdue: boolean;
  reopenCount: number;
}

export interface BranchScorecard {
  range: AnalyticsRange;
  branch: {
    branchId: string;
    name: string;
    code: string;
  };
  kpis: {
    total: number;
    resolved: number;
    closed: number;
    inProgress: number;
    reopened: number;
    rejected: number;
    overdueCount: number;
    everReopened: number;
    escalated: number;
    resolutionRate: number;
    rejectionRate: number;
    reopenRate: number;
    avgResponseHours: number | null;
    academyAvgResponseHours: number | null;
    benchmarkDeltaPercent: number | null;
    slaComplianceRate: number | null;
    averageStudentRating: number | null;
    ratedTicketsCount: number;
    healthStatus: BranchHealthStatus;
  };
  departmentBreakdown: DepartmentAnalytics[];
  categoryBreakdown: CategoryAnalytics[];
  stalledTickets: StalledTicket[];
}

export interface StaffReopenAnalytics {
  staffId: string;
  fullName: string;
  email: string;
  role: string;
  branchName: string;
  totalResolutions: number;
  confirmedOrActiveResolutions: number;
  reopenedCount: number;
  reopenRate: number;
  averageRating: number | null;
  ratedCount: number;
}

export interface CategoryAnalytics {
  category: string;
  count: number;
  percentage: number;
}

function appendRangeParam(url: string, range?: AnalyticsRange): string {
  if (!range || range === 'all') return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}range=${encodeURIComponent(range)}`;
}

export async function fetchExecutiveSummary(
  token: string,
  range: AnalyticsRange = 'all',
): Promise<ExecutiveSummary> {
  const res = await fetch(appendRangeParam(`${API_BASE_URL}/analytics/summary`, range), {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    cache: 'no-store',
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'فشل تحميل المؤشرات التنفيذية');
  }
  return data;
}

export async function fetchBranchBreakdown(
  token: string,
  range: AnalyticsRange = 'all',
): Promise<BranchAnalytics[]> {
  const res = await fetch(appendRangeParam(`${API_BASE_URL}/analytics/branches`, range), {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    cache: 'no-store',
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'فشل تحميل إحصائيات الفروع');
  }
  return data;
}

export async function fetchBranchScorecard(
  token: string,
  branchId: string,
  range: AnalyticsRange = 'all',
): Promise<BranchScorecard> {
  const res = await fetch(
    appendRangeParam(
      `${API_BASE_URL}/analytics/branches/${encodeURIComponent(branchId)}`,
      range,
    ),
    {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
    },
  );

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'فشل تحميل بطاقة أداء الفرع');
  }
  return data;
}

export async function fetchStaffReopenMetrics(
  token: string,
  range: AnalyticsRange = 'all',
): Promise<StaffReopenAnalytics[]> {
  const res = await fetch(appendRangeParam(`${API_BASE_URL}/analytics/staff-reopen`, range), {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    cache: 'no-store',
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'فشل تحميل مؤشرات إعادة الفتح للموظفين');
  }
  return data;
}

export async function fetchCategoryBreakdown(
  token: string,
  range: AnalyticsRange = 'all',
): Promise<CategoryAnalytics[]> {
  const res = await fetch(appendRangeParam(`${API_BASE_URL}/analytics/categories`, range), {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    cache: 'no-store',
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'فشل تحميل تصنيفات الشكاوى');
  }
  return data;
}

export async function fetchPresidentEscalations(
  token: string,
  limit = 20,
  cursor?: string | null,
): Promise<{
  items: AdminTicket[];
  nextCursor: string | null;
  hasMore: boolean;
  limit: number;
}> {
  const params = new URLSearchParams();
  params.set('limit', String(Math.min(limit, 20)));
  if (cursor) {
    params.set('cursor', cursor);
  }

  const res = await fetch(`${API_BASE_URL}/analytics/escalations?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    cache: 'no-store',
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'فشل تحميل الحالات المصعدة لرئاسة الأكاديمية');
  }
  return data;
}

export async function downloadCsvReport(
  token: string,
  range: AnalyticsRange = 'all',
): Promise<void> {
  const res = await fetch(appendRangeParam(`${API_BASE_URL}/analytics/export/csv`, range), {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    throw new Error('فشل تصدير ملف التقرير');
  }

  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sams-complaints-report-${range}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}
