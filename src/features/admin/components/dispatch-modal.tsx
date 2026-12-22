'use client';

import React, { useState, useEffect } from 'react';
import {
  AdminTicket,
  BranchItem,
  DepartmentItem,
  TicketPriority,
  fetchDepartments,
  dispatchTicket,
} from '../lib/admin-api';
import { CompassIcon, CloseIcon } from '@/components/ui/icons';

const OFFICIAL_PRIORITY_OPTIONS: TicketPriority[] = [
  'منخفضة',
  'متوسطة',
  'عالية',
  'عاجلة',
];

interface DispatchModalProps {
  ticket: AdminTicket | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  branches: BranchItem[];
  token: string;
}

export function DispatchModal({
  ticket,
  isOpen,
  onClose,
  onSuccess,
  branches,
  token,
}: DispatchModalProps) {
  const aiBranchMatch = ticket?.aiAnalysis?.recommendedBranch
    ? branches.find(
        (b) =>
          b.name.trim().toLowerCase() === ticket.aiAnalysis?.recommendedBranch?.trim().toLowerCase() ||
          b.name.includes(ticket.aiAnalysis?.recommendedBranch || '') ||
          (ticket.aiAnalysis?.recommendedBranch && ticket.aiAnalysis.recommendedBranch.includes(b.name))
      )
    : undefined;

  const initialBranchId = aiBranchMatch?._id || (branches.length > 0 ? branches[0]._id : '');
  const initialPriority: TicketPriority = OFFICIAL_PRIORITY_OPTIONS.includes(
    ticket?.priority as TicketPriority,
  )
    ? (ticket?.priority as TicketPriority)
    : 'متوسطة';

  const [selectedBranchId, setSelectedBranchId] = useState(initialBranchId);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState('');
  const [selectedPriority, setSelectedPriority] = useState<TicketPriority>(initialPriority);
  const [isEscalated, setIsEscalated] = useState(false);
  const [escalationReason, setEscalationReason] = useState('');
  const [dispatchNote, setDispatchNote] = useState('');

  const [isLoadingDepartments, setIsLoadingDepartments] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleApplyAi = async () => {
    if (!ticket?.aiAnalysis) return;
    const { recommendedBranch, recommendedDepartment } = ticket.aiAnalysis;

    if (recommendedBranch) {
      const branchMatch = branches.find(
        (b) =>
          b.name.trim().toLowerCase() === recommendedBranch.trim().toLowerCase() ||
          b.name.includes(recommendedBranch) ||
          recommendedBranch.includes(b.name)
      );

      if (branchMatch) {
        setSelectedBranchId(branchMatch._id);
        setIsEscalated(false);
        setIsLoadingDepartments(true);

        try {
          const depts = await fetchDepartments(branchMatch._id);
          setDepartments(depts);
          if (recommendedDepartment && depts.length > 0) {
            const deptMatch = depts.find(
              (d) =>
                d.name.trim().toLowerCase() === recommendedDepartment.trim().toLowerCase() ||
                d.name.includes(recommendedDepartment) ||
                recommendedDepartment.includes(d.name)
            );
            setSelectedDeptId(deptMatch ? deptMatch._id : depts[0]._id);
          } else if (depts.length > 0) {
            setSelectedDeptId(depts[0]._id);
          }
        } catch {
          // ignore error
        } finally {
          setIsLoadingDepartments(false);
        }
      }
    }
  };

  // Synchronize initial branch if branches loaded after mount
  const activeBranchId = selectedBranchId || (branches.length > 0 ? branches[0]._id : '');

  // Load departments whenever activeBranchId changes
  useEffect(() => {
    let ignore = false;
    if (!activeBranchId) {
      return;
    }

    fetchDepartments(activeBranchId)
      .then((data) => {
        if (!ignore) {
          setDepartments(data);
          const aiDeptName = ticket?.aiAnalysis?.recommendedDepartment;
          if (aiDeptName && data.length > 0) {
            const deptMatch = data.find(
              (d) =>
                d.name.trim().toLowerCase() === aiDeptName.trim().toLowerCase() ||
                d.name.includes(aiDeptName) ||
                aiDeptName.includes(d.name)
            );
            setSelectedDeptId(deptMatch ? deptMatch._id : data[0]._id);
          } else {
            setSelectedDeptId(data.length > 0 ? data[0]._id : '');
          }
        }
      })
      .catch(() => {
        if (!ignore) {
          setDepartments([]);
          setSelectedDeptId('');
        }
      })
      .finally(() => {
        if (!ignore) {
          setIsLoadingDepartments(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [activeBranchId, ticket?.aiAnalysis?.recommendedDepartment]);

  if (!isOpen || !ticket) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');

    try {
      await dispatchTicket(token, ticket._id, {
        isEscalatedToPresident: isEscalated,
        escalationReason: isEscalated ? escalationReason : undefined,
        assignedBranchId: !isEscalated ? activeBranchId : undefined,
        assignedDepartmentId: !isEscalated ? selectedDeptId : undefined,
        dispatchNote: dispatchNote || undefined,
        priority: selectedPriority,
      });

      onSuccess();
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'فشل توجيه الشكوى';
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white dark:bg-[#0c1c30] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-6 sm:p-8 animate-in fade-in duration-200">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <CompassIcon className="w-5 h-5 text-[#c59b27]" />
            <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
              توجيه الشكوى أو التصعيد (الإدارة المركزية)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg cursor-pointer"
          >
            <CloseIcon className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 mb-4 p-3 bg-slate-50 dark:bg-slate-900/60 rounded-xl text-xs text-slate-600 dark:text-slate-300">
          <span className="font-bold">رقم الشكوى:</span> {ticket.ticketNumber} •{' '}
          <span className="font-bold">الطالب:</span> {ticket.studentName}
        </div>

        {error && (
          <div className="mb-4 p-3 text-xs text-red-700 bg-red-100 dark:bg-red-950/60 dark:text-red-300 rounded-xl border border-red-200 dark:border-red-900">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* AI Advisory Recommendation & Quick Apply */}
          {ticket.aiAnalysis && (ticket.aiAnalysis.recommendedBranch || ticket.aiAnalysis.recommendedDepartment) && (
            <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5 font-bold text-blue-950 dark:text-blue-200">
                  <CompassIcon className="w-4 h-4 text-[#c59b27]" />
                  <span>
                    توجيه الذكاء الاصطناعي المقترح
                    {typeof ticket.aiAnalysis.confidence === 'number' && (
                      <span className="text-blue-700 dark:text-blue-300 font-normal mr-1">
                        (درجة الثقة: {Math.round(ticket.aiAnalysis.confidence * 100)}%)
                      </span>
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleApplyAi}
                  className="px-2.5 py-1 text-[11px] font-bold text-white bg-[#0a2240] hover:bg-[#12335c] dark:bg-[#c59b27] dark:hover:bg-[#dfb136] dark:text-[#07182c] rounded-lg shadow-xs transition-all cursor-pointer"
                >
                  اعتماد التوجيه المقترح
                </button>
              </div>
              <div className="text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-4 gap-y-1">
                <div>
                  <span className="text-slate-400">الفرع الموصى به:</span>{' '}
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {ticket.aiAnalysis.recommendedBranch || 'غير محدد'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">القسم المقترح:</span>{' '}
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {ticket.aiAnalysis.recommendedDepartment || 'غير محدد'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Official Priority Assignment (Central Triage Gate) */}
          <div>
            <label htmlFor="dispatch-priority" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              اعتماد درجة الأولوية الرسمية *
            </label>
            <select
              id="dispatch-priority"
              required
              value={selectedPriority}
              onChange={(e) => setSelectedPriority(e.target.value as TicketPriority)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#c59b27]"
            >
              {OFFICIAL_PRIORITY_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              تُعتمد الأولوية الرسمية من قِبل الإدارة المركزية بعد فحص مضمون الشكوى (الافتراضي: متوسطة).
            </p>
          </div>

          {/* Toggle Escalation to President */}
          <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-900/70 bg-amber-50/60 dark:bg-amber-950/30 flex items-center justify-between">
            <label htmlFor="dispatch-escalate" className="cursor-pointer">
              <span className="block text-sm font-bold text-amber-900 dark:text-amber-200">
                تصعيد مباشر لمكتب رئيس الأكاديمية
              </span>
              <span className="text-xs text-amber-700 dark:text-amber-400">
                للحالات الاستثنائية والقرارات السيادية التي تتطلب بت العميد/رئيس الأكاديمية
              </span>
            </label>
            <input
              id="dispatch-escalate"
              type="checkbox"
              checked={isEscalated}
              onChange={(e) => setIsEscalated(e.target.checked)}
              className="w-5 h-5 text-[#c59b27] rounded focus:ring-[#c59b27] cursor-pointer"
            />
          </div>

          {isEscalated ? (
            <div>
              <label htmlFor="escalation-reason" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                سبب ومبررات التصعيد لرئيس الأكاديمية *
              </label>
              <textarea
                id="escalation-reason"
                required
                rows={3}
                minLength={5}
                value={escalationReason}
                onChange={(e) => setEscalationReason(e.target.value)}
                placeholder="وضح بإيجاز سبب استحقاق الشكوى للعرض المباشر على مكتب رئيس الأكاديمية..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#c59b27]"
              />
            </div>
          ) : (
            <>
              {/* Branch Selection */}
              <div>
                <label htmlFor="dispatch-branch" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  الفرع المستهدف بالتوجيه *
                </label>
                <select
                  id="dispatch-branch"
                  required
                  value={activeBranchId}
                  onChange={(e) => {
                    setSelectedBranchId(e.target.value);
                    setIsLoadingDepartments(true);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#c59b27]"
                >
                  {branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </select>
              </div>

              {/* Department Selection */}
              <div>
                <label htmlFor="dispatch-department" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  القسم المختص بالفرع *
                </label>
                <select
                  id="dispatch-department"
                  required
                  value={selectedDeptId}
                  onChange={(e) => setSelectedDeptId(e.target.value)}
                  disabled={isLoadingDepartments || departments.length === 0}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#c59b27] disabled:opacity-50"
                >
                  {departments.length === 0 ? (
                    <option value="">لا توجد أقسام مسجلة لهذا الفرع</option>
                  ) : (
                    departments.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name} ({d.code})
                      </option>
                    ))
                  )}
                </select>
              </div>

              {/* Optional Dispatch Note */}
              <div>
                <label htmlFor="dispatch-note" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  ملاحظات أو تعليمات إدارية للتوجيه (اختياري)
                </label>
                <input
                  id="dispatch-note"
                  type="text"
                  value={dispatchNote}
                  onChange={(e) => setDispatchNote(e.target.value)}
                  placeholder="مثال: يرجى موافاة الإدارة المركزية بالإفادة خلال 48 ساعة"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#c59b27]"
                />
              </div>
            </>
          )}

          <div className="pt-3 flex gap-3 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 rounded-xl"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSubmitting || (!isEscalated && !selectedDeptId)}
              className="px-6 py-2.5 text-xs font-bold text-white bg-[#0a2240] hover:bg-[#12335c] dark:bg-[#c59b27] dark:hover:bg-[#dfb136] dark:text-[#07182c] rounded-xl shadow-md transition-all disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? 'جاري الاعتماد...' : isEscalated ? 'تأكيد التصعيد لرئيس الأكاديمية' : 'تأكيد التوجيه للفرع'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
