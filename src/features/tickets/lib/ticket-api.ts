const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

export interface CreateTicketPayload {
  studentName: string;
  studentEmail: string;
  studentPhone: string;
  subject: string;
  description: string;
  category?: string;
  branch: string;
  branchId?: string;
}

export interface TicketResponse {
  message: string;
  ticketNumber: string;
  status: string;
}

export interface PublicTicketResolution {
  justification?: string;
  resolvedAt?: string | null;
  confirmationDeadline?: string | null;
  closedAt?: string | null;
  closureType?: 'STUDENT_CONFIRMED' | 'AUTO_CLOSED' | null;
  studentRating?: number | null;
  studentFeedback?: string;
  resolvedBy?: {
    fullName?: string;
    role?: string;
  } | null;
}

export interface PublicReopenEntry {
  reopenNumber: number;
  reason: string;
  escalatedToCentralHead: boolean;
  reopenedAt: string;
}

export interface TicketDetails {
  _id: string;
  ticketNumber: string;
  studentName: string;
  studentEmail?: string;
  studentPhone?: string;
  subject: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  branch?: string;
  branchId?: { _id?: string; name?: string; code?: string } | null;
  routing?: {
    assignedBranchId?: { _id?: string; name?: string; code?: string } | null;
    assignedDepartmentId?: { _id?: string; name?: string; code?: string } | null;
    isEscalatedToPresident?: boolean;
    isEscalatedToCentralHead?: boolean;
    centralEscalationReason?: string;
  } | null;
  resolution?: PublicTicketResolution | null;
  reopenCount?: number;
  maxReopenCount?: number;
  canStudentConfirm?: boolean;
  canStudentReopen?: boolean;
  reopenHistory?: PublicReopenEntry[];
  verificationHints?: {
    maskedEmail?: string | null;
    maskedPhone?: string | null;
  };
  createdAt: string;
  updatedAt: string;
  aiAnalysis?: {
    summary?: string;
    recommendedBranch?: string;
    recommendedDepartment?: string;
    confidence?: number;
    analyzedAt?: string;
  };
  timeline?: Array<{
    action: string;
    note?: string;
    timestamp: string;
  }>;
}

export interface ConfirmResolutionPayload {
  ticketNumber: string;
  verification: string;
  rating: number;
  feedback?: string;
}

export interface ReopenTicketPayload {
  ticketNumber: string;
  verification: string;
  reason: string;
}

export async function submitTicket(payload: CreateTicketPayload): Promise<TicketResponse> {
  const res = await fetch(`${API_BASE_URL}/tickets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    throw new Error(errorMsg || 'فشل إنشاء الشكوى');
  }

  return data;
}

export async function fetchTicketByNumber(ticketNumber: string): Promise<TicketDetails> {
  const res = await fetch(
    `${API_BASE_URL}/tickets/track?ticketNumber=${encodeURIComponent(ticketNumber.trim())}`,
    {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
    },
  );

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'الشكوى غير موجودة');
  }

  return data;
}

export async function confirmTicketResolution(
  payload: ConfirmResolutionPayload,
): Promise<{ message: string; ticket: TicketDetails }> {
  const res = await fetch(`${API_BASE_URL}/tickets/track/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    throw new Error(errorMsg || 'تعذر تأكيد حل الشكوى');
  }

  return data;
}

export async function reopenStudentTicket(
  payload: ReopenTicketPayload,
): Promise<{
  message: string;
  escalatedToCentralHead: boolean;
  reopenCount: number;
  ticket: TicketDetails;
}> {
  const res = await fetch(`${API_BASE_URL}/tickets/track/reopen`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    const errorMsg = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    throw new Error(errorMsg || 'تعذر إعادة فتح الشكوى');
  }

  return data;
}
