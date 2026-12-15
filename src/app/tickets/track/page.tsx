'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  fetchTicketByNumber,
  confirmTicketResolution,
  reopenStudentTicket,
  TicketDetails,
} from '@/features/tickets/lib/ticket-api';
import { AiAdvisoryCard } from '@/features/tickets/components/ai-advisory-card';
import { ShieldCheckIcon, SearchIcon, CheckCircleIcon, ClockIcon } from '@/components/ui/icons';

const RATING_LABELS: Record<number, string> = {
  1: 'غير راضٍ إطلاقاً',
  2: 'بحاجة لتحسين',
  3: 'مقبول',
  4: 'جيد جداً',
  5: 'ممتاز',
};

function getRoleArabicLabel(role?: string): string {
  switch (role) {
    case 'ACADEMY_PRESIDENT':
      return 'مكتب رئيس الأكاديمية';
    case 'CENTRAL_COMPLAINTS_HEAD':
      return 'الإدارة المركزية للشكاوى';
    case 'BRANCH_DEAN':
      return 'عميد الفرع';
    case 'DEPARTMENT_STAFF':
      return 'الإدارة / القسم المختص';
    default:
      return 'المسؤول المختص';
  }
}

function getRemainingWindowText(deadlineIso?: string | null): string | null {
  if (!deadlineIso) return null;
  const diffMs = new Date(deadlineIso).getTime() - Date.now();
  if (Number.isNaN(diffMs) || diffMs <= 0) return 'انتهت المهلة (سيتم الإغلاق التلقائي)';
  const totalHours = Math.ceil(diffMs / (1000 * 60 * 60));
  if (totalHours < 24) return `متبقي حوالي ${totalHours} ساعة`;
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return remHours > 0 ? `متبقي ${days} يوم و ${remHours} ساعة` : `متبقي ${days} يوم`;
}

function TrackTicketContent() {
  const searchParams = useSearchParams();
  const queryTicketNumber = searchParams.get('ticketNumber') || '';

  const [ticketNumber, setTicketNumber] = useState(queryTicketNumber);
  const [ticket, setTicket] = useState<TicketDetails | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // Two-step closure & reopen state
  const [actionMode, setActionMode] = useState<'confirm' | 'reopen'>('confirm');
  const [verification, setVerification] = useState('');
  const [rating, setRating] = useState<number>(5);
  const [feedback, setFeedback] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [isActionSubmitting, setIsActionSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const resetActionForms = () => {
    setActionMode('confirm');
    setVerification('');
    setRating(5);
    setFeedback('');
    setReopenReason('');
    setActionError('');
    setActionSuccess('');
  };

  useEffect(() => {
    let ignore = false;
    if (queryTicketNumber) {
      fetchTicketByNumber(queryTicketNumber.trim())
        .then((data) => {
          if (!ignore) {
            setTicket(data);
            setError('');
            resetActionForms();
          }
        })
        .catch((err: unknown) => {
          if (!ignore) {
            const message =
              err instanceof Error ? err.message : 'لم يتم العثور على شكوى مسجلة بهذا الرقم.';
            setError(message);
            setTicket(null);
          }
        });
    }
    return () => {
      ignore = true;
    };
  }, [queryTicketNumber]);

  const handleManualSearch = async (numToSearch: string) => {
    const trimmed = numToSearch.trim();
    if (!trimmed) {
      setError('يرجى إدخال رقم الشكوى');
      return;
    }

    setIsLoading(true);
    setError('');
    setTicket(null);
    resetActionForms();

    try {
      const data = await fetchTicketByNumber(trimmed);
      setTicket(data);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'لم يتم العثور على شكوى مسجلة بهذا الرقم. يرجى التأكد من الرمز.';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmResolution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticket) return;

    if (!verification.trim()) {
      setActionError('يرجى إدخال آخر 4 أرقام من الهاتف المسجل أو البريد الإلكتروني للتحقق من هويتك.');
      return;
    }

    setIsActionSubmitting(true);
    setActionError('');
    setActionSuccess('');

    try {
      const result = await confirmTicketResolution({
        ticketNumber: ticket.ticketNumber,
        verification: verification.trim(),
        rating,
        feedback: feedback.trim() || undefined,
      });
      setTicket(result.ticket);
      setActionSuccess(result.message);
      setVerification('');
      setFeedback('');
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'تعذر تأكيد حل الشكوى');
    } finally {
      setIsActionSubmitting(false);
    }
  };

  const handleReopenTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticket) return;

    if (!verification.trim()) {
      setActionError('يرجى إدخال آخر 4 أرقام من الهاتف المسجل أو البريد الإلكتروني للتحقق من هويتك.');
      return;
    }

    if (reopenReason.trim().length < 15) {
      setActionError('يرجى توضيح سبب عدم حل المشكلة بما لا يقل عن 15 حرفاً.');
      return;
    }

    setIsActionSubmitting(true);
    setActionError('');
    setActionSuccess('');

    try {
      const result = await reopenStudentTicket({
        ticketNumber: ticket.ticketNumber,
        verification: verification.trim(),
        reason: reopenReason.trim(),
      });
      setTicket(result.ticket);
      setActionSuccess(result.message);
      setVerification('');
      setReopenReason('');
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'تعذر إعادة فتح الشكوى');
    } finally {
      setIsActionSubmitting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'مغلقة نهائياً':
        return 'bg-teal-100 text-teal-900 dark:bg-teal-950/80 dark:text-teal-300 border-teal-400';
      case 'تم الحل':
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border-emerald-300';
      case 'مُعاد فتحها':
        return 'bg-orange-100 text-orange-900 dark:bg-orange-950/80 dark:text-orange-300 border-orange-400';
      case 'قيد المعالجة':
        return 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border-amber-300';
      case 'مرفوضة':
        return 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border-rose-300';
      default:
        return 'bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300 border-blue-300';
    }
  };

  const displayBranchName =
    ticket?.routing?.assignedBranchId?.name ||
    ticket?.branchId?.name ||
    ticket?.branch ||
    'غير محدد';

  const remainingWindow = getRemainingWindowText(ticket?.resolution?.confirmationDeadline);
  const currentReopenCount = ticket?.reopenCount ?? 0;
  const maxReopenCount = ticket?.maxReopenCount ?? 2;
  const canStudentConfirm =
    ticket?.canStudentConfirm ?? ticket?.status === 'تم الحل';
  const canStudentReopen =
    ticket?.canStudentReopen ??
    (ticket?.status === 'تم الحل' && currentReopenCount < maxReopenCount);

  return (
    <div className="py-12 lg:py-16 bg-slate-50 dark:bg-[#06111f] min-h-[calc(100vh-80px)]">
      <div className="container mx-auto px-4 lg:px-8 max-w-3xl">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#c59b27]/20 border border-[#c59b27]/40 text-[#a47f1c] dark:text-[#dfb136] text-xs font-bold mb-3">
            <ShieldCheckIcon className="w-3.5 h-3.5" />
            <span>استعلام وتتبع إلكتروني</span>
          </div>
          <h1 className="text-3xl font-extrabold text-[#0a2240] dark:text-slate-100 mb-2">
            متابعة مسار الشكوى
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            أدخل الرقم المرجعي الموحد الذي استلمته عند تقديم الشكوى (مثال: TCK-SEED-0018)
          </p>
        </div>

        {/* Search Input Box */}
        <div className="bg-white dark:bg-[#0c1c30] rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 p-4 sm:p-6 mb-8">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleManualSearch(ticketNumber);
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <input
              type="text"
              value={ticketNumber}
              onChange={(e) => setTicketNumber(e.target.value)}
              placeholder="اكتب رقم الشكوى هنا (مثال: TCK-...)"
              className="flex-1 px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#c59b27] font-mono"
              dir="ltr"
            />
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center justify-center gap-2 px-8 py-3 font-bold text-white bg-[#0a2240] hover:bg-[#12335c] dark:bg-[#c59b27] dark:hover:bg-[#dfb136] dark:text-[#07182c] rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-50"
            >
              <SearchIcon className="w-4 h-4" />
              <span>{isLoading ? 'جاري البحث...' : 'استعلام'}</span>
            </button>
          </form>

          {error && (
            <div className="mt-4 p-4 text-sm text-red-700 bg-red-100 dark:bg-red-950/60 dark:text-red-300 rounded-xl border border-red-200 dark:border-red-900">
              {error}
            </div>
          )}
        </div>

        {/* Ticket Details Result */}
        {ticket && (
          <div className="bg-white dark:bg-[#0c1c30] rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-6 sm:p-8 animate-in fade-in duration-300 space-y-6">
            {/* Header info */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
              <div>
                <span className="text-xs text-slate-400 font-semibold uppercase">
                  رقم الشكوى
                </span>
                <h3
                  className="text-xl sm:text-2xl font-mono font-bold text-[#0a2240] dark:text-[#dfb136]"
                  dir="ltr"
                >
                  {ticket.ticketNumber}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-4 py-1.5 rounded-full text-xs font-bold border ${getStatusBadge(ticket.status)}`}
                >
                  {ticket.status === 'تم الحل' ? 'تم الحل (بانتظار تأكيدك)' : ticket.status}
                </span>
                {currentReopenCount > 0 && (
                  <span className="px-3 py-1.5 rounded-full text-xs font-bold bg-orange-50 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300 border border-orange-300 dark:border-orange-800">
                    أُعيد فتحها ({currentReopenCount}/{maxReopenCount})
                  </span>
                )}
              </div>
            </div>

            {/* Action feedback banner */}
            {actionSuccess && (
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-sm font-semibold flex items-start gap-2.5">
                <CheckCircleIcon className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>{actionSuccess}</span>
              </div>
            )}

            {/* Metadata Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 text-xs">
              <div>
                <span className="block text-slate-400 mb-0.5">الفرع</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {displayBranchName}
                </span>
              </div>
              <div>
                <span className="block text-slate-400 mb-0.5">التصنيف</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {ticket.category}
                </span>
              </div>
              <div>
                <span className="block text-slate-400 mb-0.5">الأولوية</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {ticket.priority}
                </span>
              </div>
              <div>
                <span className="block text-slate-400 mb-0.5">تاريخ التقديم</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {new Date(ticket.createdAt).toLocaleDateString('ar-EG')}
                </span>
              </div>
            </div>

            {/* Subject & Description */}
            <div>
              <h4 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-2">
                {ticket.subject}
              </h4>
              <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed bg-slate-50/60 dark:bg-slate-900/40 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                {ticket.description}
              </p>
            </div>

            {/* Official Resolution Summary */}
            {ticket.resolution?.justification && (
              <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                    <CheckCircleIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>قرار وحيثيات البت الإداري</span>
                  </h4>
                  {ticket.resolution.resolvedBy?.fullName && (
                    <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-white/80 dark:bg-emerald-900/50 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800">
                      {ticket.resolution.resolvedBy.fullName} —{' '}
                      {getRoleArabicLabel(ticket.resolution.resolvedBy.role)}
                    </span>
                  )}
                </div>

                <p className="text-sm text-emerald-950 dark:text-emerald-100 leading-relaxed whitespace-pre-wrap">
                  {ticket.resolution.justification}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] text-emerald-700 dark:text-emerald-400 border-t border-emerald-200/70 dark:border-emerald-800/70">
                  {ticket.resolution.resolvedAt && (
                    <span>
                      تاريخ تسجيل القرار:{' '}
                      {new Date(ticket.resolution.resolvedAt).toLocaleString('ar-EG')}
                    </span>
                  )}
                  {ticket.status === 'تم الحل' && remainingWindow && (
                    <span className="inline-flex items-center gap-1 font-bold text-amber-800 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-950/60 px-2.5 py-0.5 rounded-full">
                      <ClockIcon className="w-3.5 h-3.5" />
                      <span>نافذة التأكيد: {remainingWindow}</span>
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Two-Step Closure Interactive Confirmation / Reopen Box */}
            {canStudentConfirm && (
              <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-[#0a2240]/[0.03] to-[#c59b27]/[0.08] dark:from-[#0a2240]/60 dark:to-[#0c1c30] border-2 border-[#c59b27]/50 space-y-5">
                <div>
                  <h4 className="text-base font-extrabold text-[#0a2240] dark:text-[#dfb136] mb-1">
                    تأكيد إغلاق الشكوى أو الاعتراض على الحل
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    دخلت الشكوى نافذة التأكيد (72 ساعة). في حال عدم الرد قبل انتهاء المهلة سيقوم
                    النظام بإغلاقها تلقائياً. يرجى التحقق من هويتك ثم اختيار الإجراء المناسب:
                  </p>
                </div>

                {/* Identity Verification Input */}
                <div className="p-4 rounded-xl bg-white dark:bg-[#081525] border border-slate-200 dark:border-slate-700 space-y-2">
                  <label
                    htmlFor="student-verification-input"
                    className="block text-xs font-bold text-[#0a2240] dark:text-slate-100"
                  >
                    التحقق من هوية مقدم الشكوى (إلزامي):
                  </label>
                  <input
                    id="student-verification-input"
                    type="text"
                    value={verification}
                    onChange={(e) => setVerification(e.target.value)}
                    placeholder="أدخل آخر 4 أرقام من موبايلك أو بريدك الإلكتروني المسجل بالشكوى"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#c59b27]"
                    dir="ltr"
                  />
                  {(ticket.verificationHints?.maskedPhone ||
                    ticket.verificationHints?.maskedEmail) && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      تلميح البيانات المسجلة:{' '}
                      {ticket.verificationHints.maskedPhone && (
                        <span className="font-mono mx-1" dir="ltr">
                          {ticket.verificationHints.maskedPhone}
                        </span>
                      )}
                      {ticket.verificationHints.maskedPhone &&
                        ticket.verificationHints.maskedEmail &&
                        ' أو '}
                      {ticket.verificationHints.maskedEmail && (
                        <span className="font-mono mx-1" dir="ltr">
                          {ticket.verificationHints.maskedEmail}
                        </span>
                      )}
                    </p>
                  )}
                </div>

                {/* Two Choice Mode Switcher */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setActionMode('confirm');
                      setActionError('');
                    }}
                    className={`p-3.5 rounded-xl border-2 text-sm font-bold transition-all cursor-pointer text-center ${
                      actionMode === 'confirm'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-md'
                        : 'bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                    }`}
                  >
                    ✅ تم حل المشكلة (تأكيد وتقييم)
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActionMode('reopen');
                      setActionError('');
                    }}
                    className={`p-3.5 rounded-xl border-2 text-sm font-bold transition-all cursor-pointer text-center ${
                      actionMode === 'reopen'
                        ? 'bg-rose-600 text-white border-rose-600 shadow-md'
                        : 'bg-white dark:bg-slate-900 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                    }`}
                  >
                    ❌ المشكلة لم تُحل (إعادة فتح)
                  </button>
                </div>

                {actionError && (
                  <div className="p-3.5 rounded-xl bg-red-100 dark:bg-red-950/60 border border-red-300 dark:border-red-900 text-red-800 dark:text-red-200 text-xs font-semibold">
                    {actionError}
                  </div>
                )}

                {actionMode === 'confirm' ? (
                  <form onSubmit={handleConfirmResolution} className="space-y-4">
                    <div className="p-4 rounded-xl bg-white dark:bg-[#081525] border border-slate-200 dark:border-slate-700 space-y-3">
                      <span className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                        تقييمك لجودة وسرعة الحل (1 إلى 5 نجوم):
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setRating(star)}
                            aria-label={`تقييم ${star} من 5 نجوم`}
                            className={`px-3 py-2 rounded-xl border text-sm font-bold transition-all cursor-pointer flex items-center gap-1 ${
                              star <= rating
                                ? 'bg-[#c59b27]/20 border-[#c59b27] text-[#a47f1c] dark:text-[#dfb136]'
                                : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400'
                            }`}
                          >
                            <span>★</span>
                            <span>{star}</span>
                          </button>
                        ))}
                        <span className="text-xs font-bold text-[#0a2240] dark:text-[#dfb136] mr-2">
                          {RATING_LABELS[rating]}
                        </span>
                      </div>

                      <div>
                        <label
                          htmlFor="student-confirm-feedback"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                        >
                          ملاحظة إضافية (اختياري):
                        </label>
                        <textarea
                          id="student-confirm-feedback"
                          rows={2}
                          maxLength={500}
                          value={feedback}
                          onChange={(e) => setFeedback(e.target.value)}
                          placeholder="شاركنا رأيك في الخدمة المقدمة..."
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isActionSubmitting || !verification.trim()}
                      className="w-full py-3 px-5 rounded-xl font-bold text-sm text-white bg-emerald-600 hover:bg-emerald-700 shadow-md transition-all cursor-pointer disabled:opacity-50"
                    >
                      {isActionSubmitting
                        ? 'جاري تأكيد الإغلاق...'
                        : 'تأكيد حل المشكلة وإغلاق الشكوى نهائياً'}
                    </button>
                  </form>
                ) : !canStudentReopen ? (
                  <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs leading-relaxed font-semibold">
                    تم استنفاد الحد الأقصى المسموح به لإعادة فتح الشكوى ({maxReopenCount} مرات). تم
                    تصعيد الشكوى مسبقاً للإدارة المركزية للمتابعة، ولا يمكن إعادة فتحها مجدداً؛ يمكنك
                    تأكيد الحل أعلاه أو انتظار الإغلاق التلقائي.
                  </div>
                ) : (
                  <form onSubmit={handleReopenTicket} className="space-y-4">
                    <div className="p-4 rounded-xl bg-white dark:bg-[#081525] border border-rose-200 dark:border-rose-900 space-y-3">
                      <div className="text-xs font-semibold text-rose-800 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 p-3 rounded-lg border border-rose-200 dark:border-rose-900">
                        {currentReopenCount === 0
                          ? 'المحاولة 1 من 2: ستعود الشكوى بحالة "مُعاد فتحها" مع إرسال تنبيه تحذيري إلى عميد الفرع ومراجعة الموظف الذي أغلقها.'
                          : 'المحاولة 2 من 2 (الحد الأقصى): سيتم تصعيد الشكوى تلقائياً إلى رئيسة الإدارة المركزية للشكاوى للبت الحاسم.'}
                      </div>

                      <div>
                        <label
                          htmlFor="student-reopen-reason"
                          className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1"
                        >
                          سبب الاعتراض وتوضيح ما لم يتم حله (إلزامي — 15 حرفاً على الأقل):
                        </label>
                        <textarea
                          id="student-reopen-reason"
                          required
                          rows={3}
                          maxLength={1000}
                          value={reopenReason}
                          onChange={(e) => setReopenReason(e.target.value)}
                          placeholder="اشرح بوضوح لماذا ما زالت المشكلة قائمة رغم تسجيل الحل..."
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500"
                        />
                        <div className="flex items-center justify-between text-[11px] mt-1 text-slate-400">
                          <span>الحد الأدنى: 15 حرفاً</span>
                          <span
                            className={
                              reopenReason.trim().length >= 15
                                ? 'text-emerald-600 font-bold'
                                : 'text-rose-500 font-semibold'
                            }
                          >
                            {reopenReason.trim().length} حرف
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={
                        isActionSubmitting ||
                        !verification.trim() ||
                        reopenReason.trim().length < 15
                      }
                      className="w-full py-3 px-5 rounded-xl font-bold text-sm text-white bg-rose-600 hover:bg-rose-700 shadow-md transition-all cursor-pointer disabled:opacity-50"
                    >
                      {isActionSubmitting
                        ? 'جاري تسجيل الاعتراض...'
                        : 'إعادة فتح الشكوى وإرسال الاعتراض'}
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Final Closure Summary Card */}
            {ticket.status === 'مغلقة نهائياً' && ticket.resolution && (
              <div className="p-5 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-300 dark:border-teal-800 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold text-sm text-teal-900 dark:text-teal-200">
                    تم إغلاق الشكوى نهائياً
                  </span>
                  <span className="px-2.5 py-1 rounded-full font-bold bg-white dark:bg-teal-900/60 text-teal-800 dark:text-teal-200 border border-teal-200 dark:border-teal-700">
                    {ticket.resolution.closureType === 'STUDENT_CONFIRMED'
                      ? 'بتأكيد مقدم الشكوى'
                      : 'إغلاق تلقائي بعد انقضاء مهلة التأكيد'}
                  </span>
                </div>

                {typeof ticket.resolution.studentRating === 'number' && (
                  <div className="flex items-center gap-2 pt-1">
                    <span className="font-bold text-teal-900 dark:text-teal-200">
                      تقييم الطالب:
                    </span>
                    <span className="text-base text-[#c59b27] tracking-wider" aria-label={`${ticket.resolution.studentRating} من 5 نجوم`}>
                      {'★'.repeat(ticket.resolution.studentRating)}
                      {'☆'.repeat(5 - ticket.resolution.studentRating)}
                    </span>
                    <span className="font-bold text-teal-800 dark:text-teal-300">
                      ({ticket.resolution.studentRating}/5)
                    </span>
                  </div>
                )}

                {ticket.resolution.studentFeedback && (
                  <p className="text-teal-900 dark:text-teal-100 bg-white/70 dark:bg-teal-950/60 p-3 rounded-xl border border-teal-200/80 dark:border-teal-800">
                    ملاحظة الطالب: {ticket.resolution.studentFeedback}
                  </p>
                )}

                {ticket.resolution.closedAt && (
                  <div className="text-[11px] text-teal-700 dark:text-teal-400 pt-1">
                    تاريخ الإغلاق النهائي:{' '}
                    {new Date(ticket.resolution.closedAt).toLocaleString('ar-EG')}
                  </div>
                )}
              </div>
            )}

            {/* Reopen History Card */}
            {ticket.reopenHistory && ticket.reopenHistory.length > 0 && (
              <div className="p-5 rounded-2xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900 space-y-3">
                <h4 className="text-sm font-bold text-orange-900 dark:text-orange-200">
                  سجل اعتراضات وإعادة فتح الشكوى ({ticket.reopenHistory.length}/{maxReopenCount})
                </h4>
                <div className="space-y-2.5">
                  {ticket.reopenHistory.map((item) => (
                    <div
                      key={`${item.reopenNumber}-${item.reopenedAt}`}
                      className="p-3 rounded-xl bg-white dark:bg-[#081525] border border-orange-200 dark:border-orange-900/70 text-xs space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-orange-800 dark:text-orange-300">
                          إعادة الفتح رقم #{item.reopenNumber}
                          {item.escalatedToCentralHead
                            ? ' — تصعيد تلقائي للإدارة المركزية'
                            : ' — تنبيه لعميد الفرع'}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {new Date(item.reopenedAt).toLocaleString('ar-EG')}
                        </span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                        {item.reason}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* AI Advisory Analysis Card */}
            {ticket.aiAnalysis && (
              <div>
                <AiAdvisoryCard analysis={ticket.aiAnalysis} />
              </div>
            )}

            {/* Timeline */}
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#c59b27]" />
                سجل مراحل المتابعة والقرارات
              </h4>

              {ticket.timeline && ticket.timeline.length > 0 ? (
                <div className="space-y-4 border-r-2 border-slate-200 dark:border-slate-800 pr-4 mr-2">
                  {ticket.timeline.map(
                    (entry: { action: string; note?: string; timestamp: string }, idx: number) => (
                      <div key={idx} className="relative">
                        <div className="absolute -right-[23px] top-1 w-3 h-3 rounded-full bg-[#c59b27] ring-4 ring-white dark:ring-[#0c1c30]" />
                        <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
                          {entry.action}
                        </div>
                        {entry.note && (
                          <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                            {entry.note}
                          </div>
                        )}
                        <div className="text-[11px] text-slate-400 mt-1">
                          {new Date(entry.timestamp).toLocaleString('ar-EG')}
                        </div>
                      </div>
                    ),
                  )}
                </div>
              ) : (
                <div className="text-xs text-slate-500 italic">
                  الشكوى قيد المراجعة والفحص الإداري الأولي.
                </div>
              )}
            </div>
          </div>
        )}

        <div className="text-center mt-8">
          <Link
            href="/"
            className="text-sm font-semibold text-[#1b497e] dark:text-[#dfb136] hover:underline"
          >
            ← العودة للصفحة الرئيسية
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function TrackPage() {
  return (
    <Suspense
      fallback={<div className="p-12 text-center text-sm text-slate-500">جاري التحميل...</div>}
    >
      <TrackTicketContent />
    </Suspense>
  );
}
