const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

export interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  role: string;
  branchId?: string | null;
  departmentId?: string | null;
}

export interface BranchItem {
  _id: string;
  name: string;
  code: string;
  isActive: boolean;
}

export interface DepartmentItem {
  _id: string;
  name: string;
  code: string;
  branchId: string;
  isActive: boolean;
}

export type TicketPriority = 'منخفضة' | 'متوسطة' | 'عالية' | 'عاجلة';

export interface DispatchPayload {
  assignedBranchId?: string;
  assignedDepartmentId?: string;
  isEscalatedToPresident?: boolean;
  escalationReason?: string;
  dispatchNote?: string;
  priority?: TicketPriority;
}

export interface ResolvePayload {
  status: 'تم الحل' | 'مرفوضة';
  justification: string;
}

export interface ResolvedByAdmin {
  _id?: string;
  fullName?: string;
  email?: string;
  role?: string;
  branchId?: {
    _id?: string;
    name?: string;
    code?: string;
  } | string | null;
}

export interface ReopenHistoryEntry {
  reason: string;
  previousResolvedBy?: ResolvedByAdmin | string | null;
  previousJustification?: string;
  previousResolvedAt?: string | null;
  reopenNumber: number;
  escalatedToCentralHead: boolean;
  reopenedAt: string;
}

export interface AdminTicket {
  _id: string;
  ticketNumber: string;
  studentName: string;
  studentId: string;
  studentEmail: string;
  studentPhone?: string;
  subject?: string;
  title?: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  routing?: {
    assignedBranchId?: {
      _id: string;
      name: string;
      code?: string;
    } | null;
    assignedDepartmentId?: {
      _id: string;
      name: string;
      code?: string;
    } | null;
    isEscalatedToPresident?: boolean;
    escalationReason?: string;
    isEscalatedToCentralHead?: boolean;
    centralEscalationReason?: string;
    centralEscalatedAt?: string | null;
  } | null;
  assignedBranch?: {
    _id: string;
    name: string;
    code?: string;
  } | null;
  assignedDepartment?: {
    _id: string;
    name: string;
    code?: string;
  } | null;
  isEscalatedToPresident?: boolean;
  escalationReason?: string;
  resolution?: {
    justification?: string;
    resolvedBy?: ResolvedByAdmin | string | null;
    resolvedByRole?: string;
    resolvedAt?: string | null;
    confirmationDeadline?: string | null;
    closedAt?: string | null;
    closureType?: 'STUDENT_CONFIRMED' | 'AUTO_CLOSED' | null;
    studentRating?: number | null;
    studentFeedback?: string;
  } | null;
  reopenCount?: number;
  reopenHistory?: ReopenHistoryEntry[];
  branchDean?: ResolvedByAdmin | null;
  aiAnalysis?: {
    summary?: string;
    recommendedBranch?: string;
    recommendedDepartment?: string;
    confidence?: number;
    analyzedAt?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface DispatchResponse {
  message: string;
  ticket: AdminTicket;
}

export interface ResolveResponse {
  message: string;
  ticket: AdminTicket;
}

export interface PaginatedTicketResponse{
  items: AdminTicket[];
  nextCursor: string | null;
  hasMore: boolean;
  limit: number;
}

export interface ScopedTicketStats {
  total: number;
  open: number;
  inProgress: number;
  reopened: number;
  resolved: number;
  rejected: number;
}

export async function fetchScopedTicketStats(token: string): Promise<ScopedTicketStats> {
  const res = await fetch(`${API_BASE_URL}/tickets/admin/scoped-stats`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    cache: 'no-store',
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'فشل تحميل إحصائيات الشكاوى');
  }
  return data;
}


export interface FetchScopedTicketParams {
  status?: string;
  category?: string;
  priority?: string;
  search?: string;
  sortBy?: 'newest' | 'oldest';
  cursor?: string | null;
  limit?: number;
}

export async function fetchScopedTickets(token: string, params: FetchScopedTicketParams = {}): Promise<PaginatedTicketResponse> {
  const url = new URL(`${API_BASE_URL}/tickets/admin/scoped`);
  if (params.status && params.status !== 'الكل') {
    url.searchParams.append('status', params.status);
  }
  if (params.category && params.category !== 'الكل') {
    url.searchParams.append('category', params.category);
  }
  if (params.priority && params.priority !== 'الكل') {
    url.searchParams.append('priority', params.priority);
  }
  if (params.search && params.search.trim()) {
    url.searchParams.append('search', params.search.trim());
  }
  if (params.sortBy) {
    url.searchParams.append('sortBy', params.sortBy);
  }
  if (params.cursor) {
    url.searchParams.append('cursor', params.cursor);
  }

  url.searchParams.append('limit', String(Math.min(params.limit ?? 20, 20)));
  

  const res = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    cache: 'no-store',
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'فشل تحميل الشكاوى');
  }
  return data;
}

export async function dispatchTicket(
  token: string,
  ticketId: string,
  payload: DispatchPayload,
): Promise<DispatchResponse> {
  const res = await fetch(`${API_BASE_URL}/tickets/${ticketId}/dispatch`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    throw new Error(errorMsg || 'فشل توجيه الشكوى');
  }
  return data;
}

export async function resolveTicket(
  token: string,
  ticketId: string,
  payload: ResolvePayload,
): Promise<ResolveResponse> {
  const res = await fetch(`${API_BASE_URL}/tickets/${ticketId}/resolve`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    throw new Error(errorMsg || 'فشل تسجيل قرار البت');
  }
  return data;
}

export async function fetchBranches(): Promise<BranchItem[]> {
  const res = await fetch(`${API_BASE_URL}/branches`, {
    cache: 'no-store',
  });
  const data = await res.json();
  if (!res.ok) return [];
  return data;
}

export async function fetchDepartments(branchId: string): Promise<DepartmentItem[]> {
  const res = await fetch(`${API_BASE_URL}/departments/branch/${branchId}`, {
    cache: 'no-store',
  });
  const data = await res.json();
  if (!res.ok) return [];
  return data;
}

export interface StaffItem {
  _id: string;
  fullName: string;
  email: string;
  role: string;
  branchId?: {
    _id: string;
    name: string;
    code: string;
  } | null;
  departmentId?: {
    _id: string;
    name: string;
    code: string;
  } | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StaffStats {
  totalAdmins: number;
  activeAdmins: number;
  activeBranches: number;
  roleBreakdown: Record<string, number>;
}

export interface CreateStaffPayload {
  fullName: string;
  email: string;
  password: string;
  role: string;
  branchId?: string | null;
  departmentId?: string | null;
  isActive?: boolean;
}

export async function fetchStaffMembers(
  token: string,
  filters?: {
    branchId?: string;
    departmentId?: string;
    role?: string;
    search?: string;
    isActive?: string;
  },
): Promise<StaffItem[]> {
  const query = new URLSearchParams();
  if (filters?.branchId) query.set('branchId', filters.branchId);
  if (filters?.departmentId) query.set('departmentId', filters.departmentId);
  if (filters?.role) query.set('role', filters.role);
  if (filters?.search) query.set('search', filters.search);
  if (filters?.isActive !== undefined && filters?.isActive !== '') {
    query.set('isActive', filters.isActive);
  }

  const qs = query.toString();
  const url = `${API_BASE_URL}/admins${qs ? `?${qs}` : ''}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: 'no-store',
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'فشل جلب قائمة الموظفين');
  }
  return data;
}

export async function fetchStaffStats(token: string): Promise<StaffStats> {
  const res = await fetch(`${API_BASE_URL}/admins/stats`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: 'no-store',
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'فشل جلب إحصائيات النظام');
  }
  return data;
}

export async function createStaffMember(
  token: string,
  payload: CreateStaffPayload,
): Promise<StaffItem> {
  const res = await fetch(`${API_BASE_URL}/admins`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    throw new Error(errorMsg || 'فشل إضافة الموظف');
  }
  return data;
}

export async function toggleStaffActive(token: string, id: string): Promise<StaffItem> {
  const res = await fetch(`${API_BASE_URL}/admins/${id}/toggle-active`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'فشل تعديل حالة الحساب');
  }
  return data;
}

export async function createBranch(
  token: string,
  payload: { name: string; code: string; isActive?: boolean },
): Promise<BranchItem> {
  const res = await fetch(`${API_BASE_URL}/branches`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    throw new Error(errorMsg || 'فشل إضافة الفرع');
  }
  return data;
}

export async function createDepartment(
  token: string,
  payload: { name: string; code: string; branchId: string; isActive?: boolean },
): Promise<DepartmentItem> {
  const res = await fetch(`${API_BASE_URL}/departments`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    throw new Error(errorMsg || 'فشل إضافة القسم');
  }
  return data;
}

export async function changeStaffPassword(
  token: string,
  payload: { currentPassword: string; newPassword: string },
): Promise<{ message: string }> {
  const res = await fetch(`${API_BASE_URL}/auth/change-password`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    throw new Error(errorMsg || 'فشل تغيير كلمة المرور');
  }
  return data;
}
