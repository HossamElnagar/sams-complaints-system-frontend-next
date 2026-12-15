'use client';

import React, { useState } from 'react';
import {
  BranchItem,
  DepartmentItem,
  fetchDepartments,
  createStaffMember,
} from '../lib/admin-api';
import { UserPlusIcon, CloseIcon, RefreshIcon } from '@/components/ui/icons';

interface AddStaffModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  branches: BranchItem[];
  token: string;
}

const ROLES_OPTIONS = [
  { value: 'DEPARTMENT_STAFF', label: 'موظف القسم المختص (البت المباشر)' },
  { value: 'BRANCH_DEAN', label: 'عميد الفرع (الإشراف والبت بالفرع)' },
  { value: 'CENTRAL_COMPLAINTS_HEAD', label: 'رئيسة الإدارة المركزية (التوجيه والتصعيد)' },
  { value: 'ACADEMY_PRESIDENT', label: 'رئيس الأكاديمية (البت السيادي والمؤشرات)' },
  { value: 'SUPER_ADMIN', label: 'مدير النظام العام (إدارة المنظومة والكوادر)' },
];

function generateRandomPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%';
  const randomValues = new Uint32Array(12);
  crypto.getRandomValues(randomValues);
  let res = '';
  for (let i = 0; i < 12; i++) {
    res += chars.charAt(randomValues[i] % chars.length);
  }
  return res;
}

export function AddStaffModal({
  isOpen,
  onClose,
  onSuccess,
  branches,
  token,
}: AddStaffModalProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState(() => generateRandomPassword());
  const [role, setRole] = useState('DEPARTMENT_STAFF');
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [selectedDeptId, setSelectedDeptId] = useState('');
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);

  const [isLoadingDepartments, setIsLoadingDepartments] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const generatePassword = () => {
    setPassword(generateRandomPassword());
  };

  const handleBranchChange = (branchId: string) => {
    setSelectedBranchId(branchId);
    if (!branchId) {
      setDepartments([]);
      setSelectedDeptId('');
      return;
    }

    setIsLoadingDepartments(true);
    fetchDepartments(branchId)
      .then((data) => {
        setDepartments(data);
        setSelectedDeptId(data.length > 0 ? data[0]._id : '');
      })
      .catch(() => {
        setDepartments([]);
        setSelectedDeptId('');
      })
      .finally(() => {
        setIsLoadingDepartments(false);
      });
  };

  if (!isOpen) return null;

  const requiresBranch = role === 'BRANCH_DEAN' || role === 'DEPARTMENT_STAFF';
  const requiresDept = role === 'DEPARTMENT_STAFF';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');

    if (requiresBranch && !selectedBranchId) {
      setError('يرجى اختيار الفرع التابع له الموظف');
      setIsSubmitting(false);
      return;
    }

    if (requiresDept && !selectedDeptId) {
      setError('يرجى اختيار القسم التابع له الموظف');
      setIsSubmitting(false);
      return;
    }

    try {
      await createStaffMember(token, {
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        role,
        branchId: requiresBranch ? selectedBranchId : null,
        departmentId: requiresDept ? selectedDeptId : null,
        isActive: true,
      });

      onSuccess();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل إضافة الموظف');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white dark:bg-[#0c1c30] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-6 sm:p-8 animate-in fade-in duration-200">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#c59b27]/15 flex items-center justify-center">
              <UserPlusIcon className="w-5 h-5 text-[#c59b27]" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                إضافة موظف / مشغل جديد
              </h3>
              <p className="text-xs text-slate-500">
                حدد البيانات الشخصية والدور الإداري ونطاق التكليف
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg"
          >
            <CloseIcon className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 text-xs text-red-700 bg-red-100 dark:bg-red-950/60 dark:text-red-300 rounded-xl border border-red-200 dark:border-red-900">
            {error}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="staff-fullname-input" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              الاسم الكامل واللقب *
            </label>
            <input
              id="staff-fullname-input"
              type="text"
              required
              minLength={3}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="مثال: د. حسام النجار"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#c59b27]"
            />
          </div>

          <div>
            <label htmlFor="staff-email-input" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              البريد الإلكتروني المؤسسي *
            </label>
            <input
              id="staff-email-input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@academy.edu"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#c59b27] font-mono text-left"
              dir="ltr"
            />
          </div>

          <div>
            <label htmlFor="staff-password-input" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              كلمة المرور المؤقتة *
            </label>
            <div className="flex gap-2">
              <input
                id="staff-password-input"
                type="text"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="كلمة المرور..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#c59b27] font-mono text-left"
                dir="ltr"
              />
              <button
                type="button"
                onClick={generatePassword}
                title="توليد كلمة مرور عشوائية"
                className="px-3 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 shrink-0 inline-flex items-center gap-1.5"
              >
                <RefreshIcon className="w-4 h-4 text-[#c59b27]" />
                <span>توليد</span>
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="staff-role-select" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              الدور الوظيفي والصلاحية *
            </label>
            <select
              id="staff-role-select"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#c59b27]"
            >
              {ROLES_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          {requiresBranch && (
            <div>
              <label htmlFor="staff-branch-select" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                الفرع التابع له *
              </label>
              <select
                id="staff-branch-select"
                required={requiresBranch}
                value={selectedBranchId}
                onChange={(e) => handleBranchChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#c59b27]"
              >
                <option value="">اختر الفرع...</option>
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            </div>
          )}

          {requiresDept && (
            <div>
              <label htmlFor="staff-dept-select" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                القسم التابع له بالفرع *
              </label>
              <select
                id="staff-dept-select"
                required={requiresDept}
                disabled={!selectedBranchId || isLoadingDepartments || departments.length === 0}
                value={selectedDeptId}
                onChange={(e) => setSelectedDeptId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#c59b27] disabled:opacity-50"
              >
                {!selectedBranchId ? (
                  <option value="">اختر الفرع أولاً...</option>
                ) : departments.length === 0 ? (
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
              disabled={isSubmitting}
              className="px-6 py-2.5 text-xs font-bold text-white bg-[#0a2240] hover:bg-[#12335c] dark:bg-[#c59b27] dark:hover:bg-[#dfb136] dark:text-[#07182c] rounded-xl shadow-md transition-all disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? 'جاري الإضافة...' : 'إضافة وتفعيل الحساب'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
