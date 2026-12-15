'use client';

import React, { useState } from 'react';
import { createBranch, createDepartment, BranchItem } from '../lib/admin-api';
import { BuildingIcon, CloseIcon } from '@/components/ui/icons';

interface AddBranchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  branches: BranchItem[];
  token: string;
}

export function AddBranchModal({
  isOpen,
  onClose,
  onSuccess,
  branches,
  token,
}: AddBranchModalProps) {
  const [tab, setTab] = useState<'branch' | 'department'>('branch');

  // Branch states
  const [branchName, setBranchName] = useState('');
  const [branchCode, setBranchCode] = useState('');

  // Department states
  const [targetBranchId, setTargetBranchId] = useState(branches.length > 0 ? branches[0]._id : '');
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');

    try {
      if (tab === 'branch') {
        await createBranch(token, {
          name: branchName.trim(),
          code: branchCode.trim().toUpperCase(),
          isActive: true,
        });
      } else {
        if (!targetBranchId) {
          setError('يرجى اختيار الفرع');
          setIsSubmitting(false);
          return;
        }
        await createDepartment(token, {
          name: deptName.trim(),
          code: deptCode.trim().toUpperCase(),
          branchId: targetBranchId,
          isActive: true,
        });
      }

      onSuccess();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل تنفيذ العملية');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="relative w-full max-w-md bg-white dark:bg-[#0c1c30] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-6 animate-in fade-in duration-200">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <BuildingIcon className="w-5 h-5 text-[#c59b27]" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              إدارة الهيكل الإداري
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
          >
            <CloseIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="flex gap-2 p-1 mt-4 bg-slate-100 dark:bg-slate-900 rounded-xl">
          <button
            type="button"
            onClick={() => setTab('branch')}
            className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
              tab === 'branch'
                ? 'bg-white dark:bg-[#0c1c30] text-[#0a2240] dark:text-[#c59b27] shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            إضافة فرع جديد
          </button>
          <button
            type="button"
            onClick={() => setTab('department')}
            className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
              tab === 'department'
                ? 'bg-white dark:bg-[#0c1c30] text-[#0a2240] dark:text-[#c59b27] shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            إضافة قسم بالفرع
          </button>
        </div>

        {error && (
          <div className="mt-3 p-3 text-xs text-red-700 bg-red-100 dark:bg-red-950/60 rounded-xl">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {tab === 'branch' ? (
            <>
              <div>
                <label htmlFor="branch-name-input" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  اسم الفرع الأكاديمي *
                </label>
                <input
                  id="branch-name-input"
                  type="text"
                  required
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  placeholder="مثال: فرع الزقازيق"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>
              <div>
                <label htmlFor="branch-code-input" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  كود الفرع (إنجليزي 3 أحرف) *
                </label>
                <input
                  id="branch-code-input"
                  type="text"
                  required
                  maxLength={5}
                  value={branchCode}
                  onChange={(e) => setBranchCode(e.target.value.toUpperCase())}
                  placeholder="ZGZ"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono text-left uppercase"
                  dir="ltr"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label htmlFor="dept-branch-select" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  الفرع المستهدف *
                </label>
                <select
                  id="dept-branch-select"
                  required
                  value={targetBranchId}
                  onChange={(e) => setTargetBranchId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                >
                  {branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="dept-name-input" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  اسم القسم أو الإدارة *
                </label>
                <input
                  id="dept-name-input"
                  type="text"
                  required
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  placeholder="مثال: شؤون الخريجين"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>
              <div>
                <label htmlFor="dept-code-input" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  كود القسم (إنجليزي) *
                </label>
                <input
                  id="dept-code-input"
                  type="text"
                  required
                  maxLength={6}
                  value={deptCode}
                  onChange={(e) => setDeptCode(e.target.value.toUpperCase())}
                  placeholder="GRAD"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono text-left uppercase"
                  dir="ltr"
                />
              </div>
            </>
          )}

          <div className="pt-2 flex gap-2 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 dark:bg-slate-800 rounded-xl"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-xs font-bold text-white bg-[#0a2240] hover:bg-[#12335c] dark:bg-[#c59b27] dark:hover:bg-[#dfb136] dark:text-[#07182c] rounded-xl shadow-xs disabled:opacity-50"
            >
              {isSubmitting ? 'جاري الحفظ...' : tab === 'branch' ? 'تأكيد إضافة الفرع' : 'تأكيد إضافة القسم'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
