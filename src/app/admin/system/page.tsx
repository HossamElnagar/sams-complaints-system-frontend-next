'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  AdminUser,
  BranchItem,
  DepartmentItem,
  StaffItem,
  StaffStats,
  fetchBranches,
  fetchDepartments,
  fetchStaffMembers,
  fetchStaffStats,
  toggleStaffActive,
} from '@/features/admin/lib/admin-api';
import { AddStaffModal } from '@/features/admin/components/add-staff-modal';
import { AddBranchModal } from '@/features/admin/components/add-branch-modal';
import { SamsLoader } from '@/components/ui/sams-loader';
import { useMinimumLoading } from '@/hooks/use-minimum-loading';
import {
  ShieldCheckIcon,
  UserPlusIcon,
  BuildingIcon,
  UserIcon,
  CheckCircleIcon,
  SearchIcon,
} from '@/components/ui/icons';

const ROLE_BADGE_MAP: Record<string, { label: string; color: string }> = {
  SUPER_ADMIN: { label: 'مدير النظام العام', color: 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300' },
  CENTRAL_COMPLAINTS_HEAD: { label: 'رئيسة الإدارة المركزية', color: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
  ACADEMY_PRESIDENT: { label: 'رئيس الأكاديمية', color: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300' },
  BRANCH_DEAN: { label: 'عميد الفرع', color: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300' },
  DEPARTMENT_STAFF: { label: 'موظف القسم المختص', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' },
};

export default function SystemManagementPage() {
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState(true);

  // Data states
  const [staff, setStaff] = useState<StaffItem[]>([]);
  const [stats, setStats] = useState<StaffStats | null>(null);
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);

  // Filter states
  const [search, setSearch] = useState('');
  const [selectedBranchFilter, setSelectedBranchFilter] = useState('');
  const [selectedDeptFilter, setSelectedDeptFilter] = useState('');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState('');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('');

  // Modals
  const [isAddStaffOpen, setIsAddStaffOpen] = useState(false);
  const [isAddBranchOpen, setIsAddBranchOpen] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);

  const showAuthLoader = useMinimumLoading(isAuthChecking, 600);
  const showStaffLoader = useMinimumLoading(isLoading, 600);

  // Authentication check
  useEffect(() => {
    let ignore = false;
    void Promise.resolve().then(() => {
      if (ignore) return;
      const storedToken = sessionStorage.getItem('sams_token');
      const storedAdmin = sessionStorage.getItem('sams_admin');

      if (storedToken && storedAdmin) {
        try {
          const parsedAdmin: AdminUser = JSON.parse(storedAdmin);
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
  }, []);

  // Fetch branches once
  useEffect(() => {
    let ignore = false;
    fetchBranches()
      .then((data) => {
        if (!ignore) setBranches(data);
      })
      .catch(() => {
        // Branch filter list remains empty on initial fetch failure
      });
    return () => {
      ignore = true;
    };
  }, []);

  const handleBranchFilterChange = (branchId: string) => {
    setSelectedBranchFilter(branchId);
    setSelectedDeptFilter('');
    if (branchId) {
      fetchDepartments(branchId)
        .then((data) => setDepartments(data))
        .catch(() => setDepartments([]));
    } else {
      setDepartments([]);
    }
  };

  // Fetch staff list & stats
  useEffect(() => {
    let ignore = false;
    if (!token) return;

    void Promise.resolve().then(() => {
      if (ignore) return;
      setIsLoading(true);

      Promise.all([
        fetchStaffMembers(token, {
          branchId: selectedBranchFilter || undefined,
          departmentId: selectedDeptFilter || undefined,
          role: selectedRoleFilter || undefined,
          search: search.trim() || undefined,
          isActive: selectedStatusFilter || undefined,
        }),
        fetchStaffStats(token),
      ])
        .then(([staffList, staffStats]) => {
          if (!ignore) {
            setStaff(staffList);
            setStats(staffStats);
            setIsLoading(false);
          }
        })
        .catch((err) => {
          if (!ignore) {
            setActionError(err.message || 'فشل تحميل بيانات المنظومة');
            setIsLoading(false);
          }
        });
    });

    return () => {
      ignore = true;
    };
  }, [
    token,
    selectedBranchFilter,
    selectedDeptFilter,
    selectedRoleFilter,
    selectedStatusFilter,
    search,
    refreshTrigger,
  ]);

  const handleToggleActive = async (staffId: string) => {
    if (!token) return;
    try {
      await toggleStaffActive(token, staffId);
      setRefreshTrigger((prev) => prev + 1);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'فشل تعديل حالة الحساب');
    }
  };

  // Auth checking view
  if (showAuthLoader) {
    return (
      <SamsLoader
        variant="fullpage"
        label="جاري التحقق من صلاحيات مدير النظام..."
        subLabel="بوابة الشكاوى الأكاديمية"
      />
    );
  }

  // Access check: ONLY SUPER_ADMIN
  const isSuperAdmin =
    adminUser?.role === 'SUPER_ADMIN' || adminUser?.role === 'SuperAdmin';

  if (!token || !adminUser || !isSuperAdmin) {
    return (
      <div className="container mx-auto px-4 py-16 text-center max-w-lg">
        <div className="p-8 rounded-2xl bg-white dark:bg-[#0c1c30] border border-slate-200 dark:border-slate-800 shadow-xl">
          <div className="w-14 h-14 rounded-2xl bg-red-100 dark:bg-red-950/60 flex items-center justify-center mx-auto mb-4">
            <ShieldCheckIcon className="w-8 h-8 text-red-600 dark:text-red-400" />
          </div>
          <h2 className="text-2xl font-bold text-[#0a2240] dark:text-slate-100 mb-2">
            غير مصرح بالدخول
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
            لوحة إدارة المنظومة وإعدادات الكوادر مخصصة حصرياً للمسؤول الرئيسي (IT Super Admin).
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-2.5 font-bold text-white bg-[#0a2240] hover:bg-[#12335c] dark:bg-[#c59b27] dark:hover:bg-[#dfb136] dark:text-[#07182c] rounded-xl shadow-md transition-all"
          >
            العودة للرئيسية وتسجيل الدخول
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-w-0 pb-16">
      {/* ─────────────────────────────────────────────────────────────
          1. Header Banner
      ───────────────────────────────────────────────────────────── */}
      <section className="bg-gradient-to-r from-[#0a2240] via-[#0d2e57] to-[#0a2240] text-white py-8 px-4 border-b border-[#c59b27]/30 shadow-md">
        <div className="container mx-auto max-w-7xl">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5 text-xs text-[#c59b27] font-semibold mb-1">
                <span>أكاديمية السادات للعلوم الإدارية</span>
                <span>•</span>
                <span>بوابة مدير النظام العام (IT Super Admin)</span>
              </div>
              <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white">
                إدارة المنظومة والفروع والكوادر
              </h1>
              <p className="text-xs text-slate-300 mt-1">
                إدارة الهيكل التنظيمي، تعيين وتوزيع الصلاحيات، ومتابعة الحسابات الفعالة
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setIsAddStaffOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-[#1e50a2] hover:bg-[#163f80] border border-blue-400/40 rounded-xl shadow-xs transition-all cursor-pointer"
              >
                <UserPlusIcon className="w-4 h-4 text-white" />
                <span className="font-bold text-white">إضافة موظف جديد</span>
              </button>

              <button
                type="button"
                onClick={() => setIsAddBranchOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-[#1e50a2] hover:bg-[#163f80] border border-blue-400/40 rounded-xl shadow-xs transition-all cursor-pointer"
              >
                <BuildingIcon className="w-4 h-4 text-white" />
                <span className="font-bold text-white">إضافة فرع / قسم</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          2. KPI Panels
      ───────────────────────────────────────────────────────────── */}
      <main className="container mx-auto max-w-7xl px-4 mt-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-white dark:bg-[#0c1c30] border border-slate-300 dark:border-slate-800 shadow-md shadow-slate-900/5 dark:shadow-none flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-1">
                إجمالي المشغلين والكوادر
              </span>
              <span className="text-2xl font-black text-[#122b48] dark:text-white">
                {stats?.totalAdmins ?? '—'}
              </span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-[#1e50a2]/30 flex items-center justify-center">
              <UserIcon className="w-6 h-6 text-[#1e50a2] dark:text-white" />
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-[#0c1c30] border border-slate-300 dark:border-slate-800 shadow-md shadow-slate-900/5 dark:shadow-none flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-1">
                الحسابات النشطة بالمنظومة
              </span>
              <span className="text-2xl font-black text-[#122b48] dark:text-white">
                {stats?.activeAdmins ?? '—'}
              </span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-[#1e50a2]/30 flex items-center justify-center">
              <CheckCircleIcon className="w-6 h-6 text-[#1e50a2] dark:text-white" />
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-[#0c1c30] border border-slate-300 dark:border-slate-800 shadow-md shadow-slate-900/5 dark:shadow-none flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-1">
                الفروع الأكاديمية النشطة
              </span>
              <span className="text-2xl font-black text-[#122b48] dark:text-white">
                {stats?.activeBranches ?? branches.length}
              </span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-[#1e50a2]/30 flex items-center justify-center">
              <BuildingIcon className="w-6 h-6 text-[#1e50a2] dark:text-white" />
            </div>
          </div>
        </div>

        {/* ─────────────────────────────────────────────────────────────
            3. Directory Tools & Filters (Figma Match)
        ───────────────────────────────────────────────────────────── */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[#0c1c30] border border-slate-300 dark:border-slate-800 shadow-md shadow-slate-900/5 dark:shadow-none space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <ShieldCheckIcon className="w-5 h-5 text-[#c59b27]" />
              <h2 className="font-bold text-base text-slate-900 dark:text-slate-100">
                دليل مشغلي ومسؤولي المنظومة
              </h2>
            </div>
            <div className="text-xs text-slate-400">
              عدد النتائج: <span className="font-bold text-slate-700 dark:text-slate-200">{staff.length}</span> موظف
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 text-xs">
            {/* Search Input */}
            <div className="relative md:col-span-2">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="البحث بالاسم أو البريد الإلكتروني..."
                className="w-full pl-3 pr-9 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#c59b27]"
              />
              <SearchIcon className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
            </div>

            {/* Branch Filter */}
            <select
              value={selectedBranchFilter}
              onChange={(e) => handleBranchFilterChange(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            >
              <option value="">كل الفروع...</option>
              {branches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>

            {/* Department Filter */}
            <select
              disabled={!selectedBranchFilter || departments.length === 0}
              value={selectedDeptFilter}
              onChange={(e) => setSelectedDeptFilter(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:opacity-50"
            >
              <option value="">كل الأقسام...</option>
              {departments.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name} ({d.code})
                </option>
              ))}
            </select>

            {/* Role Filter */}
            <select
              value={selectedRoleFilter}
              onChange={(e) => setSelectedRoleFilter(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            >
              <option value="">كل الأدوار...</option>
              <option value="SUPER_ADMIN">مدير النظام العام</option>
              <option value="CENTRAL_COMPLAINTS_HEAD">رئيسة الشكاوى المركزية</option>
              <option value="ACADEMY_PRESIDENT">رئيس الأكاديمية</option>
              <option value="BRANCH_DEAN">عميد الفرع</option>
              <option value="DEPARTMENT_STAFF">موظف القسم</option>
            </select>

            {/* Status Filter */}
            <select
              value={selectedStatusFilter}
              onChange={(e) => setSelectedStatusFilter(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            >
              <option value="">كل الحالات...</option>
              <option value="true">نشط فقط</option>
              <option value="false">معطل فقط</option>
            </select>
          </div>
        </div>

        {actionError && (
          <div className="p-4 rounded-xl bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300 border border-red-200 dark:border-red-900 text-xs">
            {actionError}
          </div>
        )}

        {/* ─────────────────────────────────────────────────────────────
            4. Staff Table (Figma Operators Table)
        ───────────────────────────────────────────────────────────── */}
        <div className="rounded-2xl bg-white dark:bg-[#0c1c30] border border-slate-300 dark:border-slate-800 shadow-md shadow-slate-900/5 dark:shadow-none overflow-hidden">
          {showStaffLoader ? (
            <SamsLoader
              variant="inline"
              label="جاري تحميل سجل المشغلين والكوادر..."
              subLabel="بوابة الشكاوى الأكاديمية"
            />
          ) : staff.length === 0 ? (
            <div className="p-16 text-center text-slate-400">
              <UserIcon className="w-12 h-12 mx-auto mb-2 opacity-30" />
              <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                لا يوجد موظفون مطابقون لمعايير البحث الحالية
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSelectedBranchFilter('');
                  setSelectedDeptFilter('');
                  setSelectedRoleFilter('');
                }}
                className="mt-3 text-xs text-[#c59b27] hover:underline"
              >
                إعادة ضبط عوامل التصفية
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold">
                  <tr>
                    <th className="py-3.5 px-4">اسم الموظف / الحساب</th>
                    <th className="py-3.5 px-4">الدور والصلاحية</th>
                    <th className="py-3.5 px-4">نطاق التكليف (الفرع والقسم)</th>
                    <th className="py-3.5 px-4">الحالة</th>
                    <th className="py-3.5 px-4">تاريخ الإضافة</th>
                    <th className="py-3.5 px-4 text-left">إجراءات الحساب</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {staff.map((member) => {
                    const roleInfo = ROLE_BADGE_MAP[member.role] || {
                      label: member.role,
                      color: 'bg-slate-100 text-slate-800',
                    };

                    return (
                      <tr
                        key={member._id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
                      >
                        <td className="py-4 px-4">
                          <div className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                            {member.fullName}
                          </div>
                          <div className="font-mono text-slate-400 text-xs mt-0.5" dir="ltr">
                            {member.email}
                          </div>
                        </td>

                        <td className="py-4 px-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold ${roleInfo.color}`}
                          >
                            {roleInfo.label}
                          </span>
                        </td>

                        <td className="py-4 px-4 text-slate-700 dark:text-slate-300">
                          {member.branchId ? (
                            <div>
                              <span className="font-semibold">{member.branchId.name}</span>
                              {member.departmentId && (
                                <span className="text-slate-400"> - {member.departmentId.name}</span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">نطاق وطني مركزي (شامل)</span>
                          )}
                        </td>

                        <td className="py-4 px-4">
                          {member.isActive ? (
                            <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-bold">
                              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                              <span>مفعل</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-slate-400 font-semibold">
                              <span className="w-2 h-2 rounded-full bg-slate-400" />
                              <span>معطل</span>
                            </span>
                          )}
                        </td>

                        <td className="py-4 px-4 text-slate-400">
                          {new Date(member.createdAt).toLocaleDateString('ar-EG')}
                        </td>

                        <td className="py-4 px-4 text-left">
                          {member.role === 'SUPER_ADMIN' && member.email === adminUser.email ? (
                            <span className="text-[11px] text-slate-400 italic">حسابك الحالي</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleToggleActive(member._id)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                member.isActive
                                  ? 'bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300'
                                  : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300'
                              }`}
                            >
                              {member.isActive ? 'تجميد الحساب' : 'تفعيل الحساب'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* ─────────────────────────────────────────────────────────────
          5. Modals Integration
      ───────────────────────────────────────────────────────────── */}
      {isAddStaffOpen && (
        <AddStaffModal
          isOpen={true}
          branches={branches}
          token={token || ''}
          onClose={() => setIsAddStaffOpen(false)}
          onSuccess={() => {
            setIsAddStaffOpen(false);
            setRefreshTrigger((prev) => prev + 1);
          }}
        />
      )}

      {isAddBranchOpen && (
        <AddBranchModal
          isOpen={true}
          branches={branches}
          token={token || ''}
          onClose={() => setIsAddBranchOpen(false)}
          onSuccess={() => {
            setIsAddBranchOpen(false);
            // Refresh branches
            fetchBranches()
              .then((data) => setBranches(data))
              .catch(() => {
                // Non-fatal: existing branch list remains visible
              });
            setRefreshTrigger((prev) => prev + 1);
          }}
        />
      )}
    </div>
  );
}
